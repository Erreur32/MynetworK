# Freebox Connection and Session Management

**English** | [Français](CONNEXION_FREEBOX.fr.md) | [Back to README](../README.md)

This document explains how MynetworK pairs with a Freebox, how the Freebox session is kept alive, what happens when it expires, and where the pairing token is stored.

---

## 🔌 Pairing MynetworK with the Freebox

Pairing is done once, from the web UI, by an administrator:

1. Open the user menu (avatar, top right) → **Administration** → **Plugins** tab
2. Turn on the **Active** switch of the **Freebox** card
3. The Freebox connection window opens automatically (its labels are in French only):
   - choose **mafreebox.freebox.fr** (default) or **IP Locale** (e.g. `192.168.1.254`, then reached in `http://`)
   - click **Enregistrer l'application** (register the application)
4. A message appears on the Freebox LCD screen: select **Oui** with the arrows and confirm
5. Once authorised, the window shows **Se connecter** (log in): the session opens and the window closes

Then, in Freebox OS (**Paramètres** → **Gestion des accès** → **Applications**), select **MynetworK Dashboard** and grant the **Modification des réglages de la Freebox** permission. Without it, MynetworK shows a "Missing permission" warning on the Plugins page and some features (settings changes, RRD history, extended stats) are unavailable.

If the token is no longer valid (application deleted in Freebox OS, token file lost), the window shows **Réinitialiser et ré-enregistrer** (reset and register again): it deletes the stored token so that pairing can start over.

> The Freebox URL only accepts `mafreebox.freebox.fr` or a private IP address (192.168.x.x, 10.x.x.x, 172.16 to 31.x.x); any other host is refused.

---

## 🔐 Freebox Session System

### Architecture

The Freebox session system works in two steps:

1. **Application registration** (`app_token`)
   - Done once, via `POST /api/auth/register` (the "Enregistrer l'application" button)
   - Stored in a token file (see [Where the token is stored](#-where-the-token-is-stored))
   - Persists across restarts

2. **Session opening** (`session_token`)
   - Via `POST /api/auth/login`, then automatically by the server
   - Stored in memory only
   - Expires after a period of inactivity, hence the keep-alive below

All `/api/auth/*` routes manage the Freebox pairing (not the MynetworK user login) and require an administrator account.

### Connection flow

```
1. Server start: initializeAllPlugins() starts every enabled plugin
   ↓
2. FreeboxPlugin.start(): reload the app_token from the token file
   ↓
3. Not registered → stop here (pairing required)
   ↓
4. checkSession() → if invalid, login() opens a new session
   ↓
5. Start the keep-alive (every 2 minutes)
   and the native Freebox WebSocket (API v8+)
```

A successful `POST /api/auth/login` from the UI also restarts the plugin (if enabled), which restarts the keep-alive.

---

## 🔄 Keep-Alive and Automatic Renewal

The session is kept and renewed at three levels:

1. **Keep-alive** (`FreeboxPlugin.startKeepAlive()`), every 2 minutes while the plugin is enabled and registered:
   - session valid → light request (`getSystemInfo()`) to keep it alive
   - session expired, or keep-alive request failed → `login()`
   - plugin disabled or token removed → the keep-alive stops itself

2. **API layer** (`server/services/freeboxApi.ts`): when the Freebox answers `auth_required` or `invalid_session`, the request triggers one shared re-login and is then replayed once. After a failed renewal, the next attempt waits 30 seconds, so a revoked token does not cause a login on every request.

3. **`getStats()`**: if there is no session at all, it opens one before fetching the data.

### Code

```typescript
// server/plugins/freebox/FreeboxPlugin.ts (simplified)
private startKeepAlive(): void {
    this.keepAliveInterval = setInterval(async () => {
        if (!this.isEnabled() || !this.apiService.isRegistered()) {
            this.stopKeepAlive();
            return;
        }
        const isLoggedIn = await this.apiService.checkSession();
        if (!isLoggedIn) {
            await this.apiService.login(); // Automatic reconnection
        } else {
            await this.apiService.getSystemInfo(); // Session keep-alive
        }
    }, this.KEEP_ALIVE_INTERVAL_MS); // 2 minutes
}
```

---

## 📊 Stats Retrieval

### `getStats()` method

The `getStats()` method of `FreeboxPlugin`:

1. **Refuses to run** if the plugin is disabled, not configured or not registered (error)
2. **Opens a session** if none is open
3. **Fetches the data in three groups**, each with `Promise.allSettled`, to avoid overloading slow models (Revolution):
   - connection status and system info
   - DHCP config, dynamic leases and static leases
   - LAN hosts, port forwarding rules and Wi‑Fi BSS
4. **Caches the result for 10 seconds** (shared by all pollers); the cache is dropped as soon as a write goes through the Freebox API
5. **Deduplicates concurrent calls**: a second caller reuses the request in progress

### What is shown without a session?

- If the session cannot be opened, `getStats()` returns **minimal stats** (empty devices, no DHCP, no port forwarding). These minimal answers are never cached.
- If the session expires during the calls, DHCP and port forwarding data are **dropped** from the answer.
- DHCP and port forwarding therefore never appear without a valid session. If you still see them, it is data already displayed by the frontend before the session was lost.

---

## 💾 Where the Token Is Stored

The `app_token` file path is resolved by `server/config.ts`, in this order:

| Case | Path |
|------|------|
| `FREEBOX_TOKEN_FILE` is set | its value (the provided `docker-compose.yml` sets `/app/data/freebox_token.json`) |
| `NODE_ENV=development` (`npm run dev`) | `data/freebox_token.json` in the project root |
| Running in Docker (working directory `/app`) | `/app/data/freebox_token.json` |
| Any other case | `.freebox_token` in the project root |

In Docker, keep the `./data:/app/data` volume: without it the token is lost at each container re-creation and pairing must be done again.

Other Freebox variables (`FREEBOX_HOST`, `FREEBOX_API_VERSION`, default `v14`, `FREEBOX_APP_ID`...) are described in [VARIABLES_ENVIRONNEMENT.md](VARIABLES_ENVIRONNEMENT.md).

---

## 🐛 Development vs Production

The plugin behaves the same way in development (`npm run dev`) and in Docker: at server start, **only enabled plugins are started**, and only a started plugin runs the keep-alive. The differences come from the environment:

- **Token file**: dev uses `data/freebox_token.json`, Docker uses `/app/data/freebox_token.json`. A token paired in one environment is not seen by the other unless the same file is shared.
- **Database**: a fresh dev database has the Freebox plugin disabled; turn on its **Active** switch in **Administration** → **Plugins**.
- **One app per token**: each pairing creates an application in Freebox OS. If dev and production use different tokens, both appear in **Gestion des accès** → **Applications**.

---

## 🔍 Diagnostics

### Plugin started and connected

```bash
docker logs <container> 2>&1 | grep FreeboxPlugin
# Expected at start (each line is prefixed by a timestamp):
[FreeboxPlugin] Is registered: true
[FreeboxPlugin] Plugin started successfully
```

`Is registered: false` means pairing is required (see [Pairing](#-pairing-mynetwork-with-the-freebox)).

### Session renewal

```bash
# Logged at info level:
[FreeboxPlugin] Session expired, renewing...
[FreeboxAPI] Session expired, renewing...
[FreeboxAPI] Session renewal failed: ...
```

Detailed lines (`Starting session keep-alive (every 2 min)`, `Session renewed successfully`) are debug level: enable debug logs in **Administration** → **Logs** to see them.

### Plugin and session state through the API

```bash
GET /api/plugins/freebox   # enabled, configured, connectionStatus
GET /api/auth/check        # isRegistered, isLoggedIn, permissions (admin only)
```

---

## 📝 Recommendations

1. Keep the Freebox plugin **enabled**: the keep-alive only runs for an enabled plugin
2. In Docker, keep the `./data` volume so the token survives container updates
3. After deleting the application in Freebox OS, use **Réinitialiser et ré-enregistrer** instead of editing the token file by hand

---

## 🔗 References

- `server/plugins/freebox/FreeboxPlugin.ts`: plugin logic (start, keep-alive, stats)
- `server/services/freeboxApi.ts`: Freebox API client (token file, login, session renewal)
- `server/services/freeboxNativeWebSocket.ts`: native Freebox events (API v8+)
- `server/services/pluginManager.ts`: plugin manager
- `server/routes/auth.ts`: Freebox pairing and session routes (`/api/auth/*`)
- `server/config.ts`: token file path and Freebox variables
- `src/components/modals/LoginModal.tsx`: Freebox connection window
