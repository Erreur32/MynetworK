# Full Docker production reset

**English** | [Français](RESET_DOCKER_PROD.fr.md) | [Back to README](../README.md)

How to start again from a clean state with the production image. The commands are run from the folder that holds `docker-compose.yml`.

## Where the data lives

All state is in the `./data` folder on the host (bind mount to `/app/data`), not in a named Docker volume:

| File | Content |
|---|---|
| `dashboard.db` (+ `dashboard.db-wal`, `dashboard.db-shm`) | SQLite database: users, plugin settings, API and MCP tokens, history, logs |
| `freebox_token.json` | Freebox app token (pairing) |
| `oui.txt` | IEEE vendor database for the network scan (downloaded again automatically) |

`docker compose down -v` does **not** erase this folder: only moving or deleting `./data` resets the app. The `.env` file (with `JWT_SECRET`) is separate and survives the reset.

## Procedure

### 1. Stop the container

```bash
docker compose down
```

### 2. Set the data aside

Moving the folder is both the backup and the reset, and it can be undone:

```bash
mv data data.bak-$(date +%Y%m%d-%H%M%S)
```

### 3. Check `.env`

```bash
cat .env
```

It must contain at least `JWT_SECRET` (the server refuses to start without it). If the file is missing:

```bash
cat > .env << EOF
JWT_SECRET=$(openssl rand -base64 32)
DASHBOARD_PORT=7505
EOF
```

Keep an existing `JWT_SECRET`: a new one is only needed if the old one leaked.

### 4. Pull the latest image and start

```bash
docker compose pull
docker compose up -d
```

Docker creates an empty `./data`, and the entrypoint gives it to the `node` user.

### 5. Check the logs

```bash
docker logs -f mynetwork
```

On an empty database the server creates the default admin account (`admin` / `admin123`, unless `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` are set). Log in and **change the password right away**.

## Copy-paste version

```bash
docker compose down
mv data data.bak-$(date +%Y%m%d-%H%M%S)
grep -q '^JWT_SECRET=' .env || echo "JWT_SECRET=$(openssl rand -base64 32)" >> .env
docker compose pull
docker compose up -d
docker logs -f mynetwork
```

## After the reset

```bash
docker compose ps                         # mynetwork must become "healthy" (about 40 s)
curl http://localhost:7505/api/health     # {"status":"ok","version":"..."}
ls -la data/                              # dashboard.db owned by the node user (UID 1000)
```

Then, in the web UI:
1. **Users:** only the default admin exists; recreate the other accounts.
2. **Freebox:** pair again (a new app token must be approved on the Freebox screen). See [CONNEXION_FREEBOX.md](CONNEXION_FREEBOX.md).
3. **UniFi and network scan:** enable and configure the plugins again on the **Plugins** page.
4. **API and MCP tokens:** the old ones no longer exist; create new ones and update the clients.

## Restore a backup

```bash
docker compose down
mv data data.reset-$(date +%Y%m%d-%H%M%S)   # set the fresh data aside
mv data.bak-YYYYMMDD-HHMMSS data             # put the backup back
docker compose up -d
```

To back up without resetting, stop the container first (SQLite keeps recent writes in `dashboard.db-wal`), then copy the whole folder:

```bash
docker compose stop
tar czf mynetwork-data-$(date +%Y%m%d-%H%M%S).tar.gz data
docker compose start
```
