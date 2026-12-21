# UniFi Controller Configuration for MynetworK

**English** | [Français](CONFIGURATION_UNIFI.fr.md) | [Back to README](../README.md)

This guide explains how to connect the UniFi plugin of MynetworK to your UniFi controller (classic Network Application or UniFi OS gateway such as UDM / UCG).

---

## 📋 Table of contents

1. [Prerequisites](#prerequisites)
2. [Creating a local UniFi user (IMPORTANT)](#creating-a-local-unifi-user-important)
3. [Configuring the plugin in MynetworK](#configuring-the-plugin-in-mynetwork)
4. [Connection test](#connection-test)
5. [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before you begin, ensure you have:

- ✅ A UniFi controller reachable from the machine (or container) running MynetworK
- ✅ Administrator rights on the UniFi controller
- ✅ The full controller URL (e.g. `https://192.168.1.100:8443` for a classic controller, `https://192.168.1.1` for a UniFi OS gateway)
- ✅ The UniFi site name (usually `default`)
- ✅ An administrator account in MynetworK (plugin configuration is admin only)

---

## Creating a local UniFi user (IMPORTANT)

### ⚠️ Why use a local user?

**Using a LOCAL user account instead of a UniFi cloud (Ubiquiti SSO) account is strongly recommended**:

- ✅ **No 2FA issues**: Cloud accounts usually require MFA, which MynetworK cannot answer; the login is then rejected
- ✅ **More reliable**: Local accounts talk directly to the controller API without depending on cloud services
- ✅ **Better security**: You keep full control over the credentials

### 📝 Steps to create a local user

The exact menu names vary between UniFi Network versions; the idea stays the same.

1. **Log in to your UniFi controller** web interface (e.g. `https://192.168.1.100:8443` or `https://unifi.example.com`)

2. **Open the admin management page**
   - Recent versions: **Settings** → **Admins & Users** (on UniFi OS: **UniFi OS Settings** → **Admins & Users**)
   - Older versions: **Settings** → **Administration** → **Administrators**

3. **Create a new admin**
   - Click **Add Admin** (or **+ Add Administrator**)
   - Choose **Restrict to local access only** (or account type **Local**, never **Cloud** / **SSO**)

4. **Configure the user**
   - **Username**: a simple name (e.g. `mynetwork`, `api-user`)
   - **Password**: a strong, unique password
   - **Role**: an administrator role (**Super Admin** / **Full Management**, depending on the version), so that every device, client and statistic is readable
   - **Two-factor authentication**: disabled for this user

5. **Save and test**
   - Click **Add** (or **Save**)
   - Log in to the controller web interface with these credentials to confirm they work

### 🔒 Security best practices

- Use a dedicated user only for MynetworK, with a unique password
- Revoke this user if you stop using MynetworK
- The password is stored in the MynetworK database (`data/` volume) and never returned to non-admin users: protect that volume and its backups

---

## Configuring the plugin in MynetworK

### 1. Open configuration

1. Log in to MynetworK with an administrator account
2. Open the user menu (your avatar, top right) and click **Administration**
3. Select the **Plugins** tab
4. Find the **UniFi Controller** card
5. Click the **Configure** (⚙️) icon on the card

### 2. Fill in the configuration form

The **Configuration UniFi Controller** modal opens. Fill in the following fields.

#### Connection mode

- **Local Controller (URL/User/Pass)**: local controller API (classic controller or UniFi OS gateway). This guide covers this mode.
- **Site Manager API (API Key)**: UniFi cloud API (`api.ui.com`). Only the **Site Manager API Key** field is shown; create the key at [unifi.ui.com/api](https://unifi.ui.com/api).

#### UniFi Controller URL

- **Format**: `https://IP_OR_DOMAIN[:PORT]`
- **Examples**:
  - Classic controller (Network Application, self-hosted or Cloud Key): `https://192.168.1.100:8443`
  - UniFi OS gateway (UDM, UDM Pro, UCG...): `https://192.168.1.1` (port 443)
  - Behind a domain: `https://unifi.example.com:8443`

⚠️ **Important**:
- Always include the protocol (`http://` or `https://`), otherwise the form refuses the URL
- Include the port when it is not 443 (classic controllers use `8443`)
- MynetworK detects the deployment type by itself: it tries the UniFi OS login (`/api/auth/login`) first, then the classic one (`/api/login`)
- Self-signed certificates are accepted for the local controller (no certificate to install)

#### Username / Password

- The local user created above
- The 👁️ icon shows or hides the password

#### UniFi Site

- **Default value**: `default`
- With several sites, enter the site **ID**, not its display name. It is the part after `/site/` in the controller URL when that site is open (e.g. `https://192.168.1.100:8443/manage/site/abc123de/dashboard` gives `abc123de`); the first site is always `default`

### 3. Test the connection

Before saving, test the connection:

1. Click **Test** (“Test connection without saving”): the values of the form are tried without being saved
2. If the test succeeds, a green “Connection successful! You can now save.” message appears
3. If it fails, a red message with the error details appears: see [Troubleshooting](#troubleshooting)

### 4. Save the configuration

1. Click **Save**: the configuration is stored, the connection is tested again, then the modal closes
2. Turn on the **Active** switch of the UniFi card if it is off
3. The card then shows **Connected** (green badge), with the deployment type (UniFiOS Gateway, Network Controller or Site Manager) and the device counts

---

## Connection test

### Check connection status

1. **On the plugin card** (Administration → Plugins):
   - Green **Connected** badge: the plugin is enabled and connected
   - Yellow **Not connected** badge: the plugin is enabled but the connection failed
   - Grey **Disabled** badge: the plugin is not enabled (even when configured)

2. **On the UniFi page**:
   - Once the plugin is connected, the UniFi page can be opened from the dashboard
   - Devices, clients, Wi‑Fi networks, traffic and threats are shown in its tabs (the former **CARD** tab is part of **Overview** since v0.13.0)

### Test the connection again

At any time, click the **Test connection** (🔄) icon on the UniFi card in **Administration** → **Plugins**. The result appears at the top of the plugin list and the badge is updated.

### Other access paths

The UniFi data is also available outside the web UI, read only:
- through the MCP server: see [MCP.md](MCP.md)
- through the REST API with an API token: see [API-TOKENS.md](../docs/API-TOKENS.md)

---

## Troubleshooting

### ❌ Login failed (401 / 403)

1. **Incorrect credentials**
   - ✅ Check username and password
   - ✅ Log in to the controller web interface with the same credentials

2. **Cloud user instead of local**
   - ✅ Make sure the account is restricted to local access (not a Ubiquiti SSO account)

3. **2FA / MFA enabled**
   - ✅ Disable it for this user, or create a new local user without 2FA

4. **Insufficient role**
   - ✅ Give the user an admin role (see above)

### ❌ "Unable to connect to UniFi controller" / network error

1. **Wrong port or URL**
   - ✅ Classic controller: port `8443`; UniFi OS gateway: port `443` (no port in the URL)
   - ✅ Open the URL from a browser on the same network

2. **Controller unreachable from the container**
   - ✅ The MynetworK container must be able to reach the controller IP (bridge network by default: check routing and firewall rules between the Docker host and the controller)
   - ✅ From the Docker host: `curl -k https://192.168.1.100:8443` should answer

### ❌ "/api/login endpoint was not found" (404)

- ✅ The URL does not point to a UniFi controller, or points to a sub-path: use the root URL of the controller (no `/manage`, no `/network`)

### ❌ Site not found / no data

- ✅ Check the site ID (see [UniFi Site](#unifi-site)); it is case sensitive
- ✅ Use `default` if you only have one site

### ❌ Plugin stays "Not connected" after configuration

1. **Check the logs**: **Administration** → **Logs** (enable debug logs there for details), or `docker logs <container>`; UniFi lines start with `[UniFi]` or `[UniFiPlugin]`
2. **Test again** with the 🔄 icon on the card
3. **Check the configuration**: open the modal again, check every field, then **Save**
4. **Restart the plugin**: turn the **Active** switch off, wait a few seconds, turn it on again

### 🔍 Further checks

- ✅ **MynetworK version**: use a recent release
- ✅ **Controller logs**: look for rejected logins on the controller side
- ✅ **Connectivity**: `ping` or `curl -k` from the Docker host to the controller

---

## 📚 Additional resources

- [Getting Started with the Official UniFi API](https://help.ui.com/hc/en-us/articles/30076656117655-Getting-Started-with-the-Official-UniFi-API)
- [Site Manager API](https://developer.ui.com/site-manager-api/gettingstarted/)
- [UniFi Network Application](https://help.ui.com/hc/en-us/categories/360000024273-UniFi-Network-Application)

If problems continue, open an issue on the GitHub repository with the MynetworK version, the controller type and version, and the error message (without credentials).

---

## ✅ Configuration checklist

- [ ] A local user was created in the UniFi controller (no cloud account, no 2FA)
- [ ] The user has an admin role
- [ ] The controller URL is correct (protocol, and port `8443` for a classic controller)
- [ ] Username and password are correct
- [ ] The site ID is correct (or `default`)
- [ ] **Test** succeeds in the configuration modal
- [ ] The configuration is saved
- [ ] The **Active** switch is on
- [ ] The card shows **Connected**
- [ ] UniFi data appears on the UniFi page
