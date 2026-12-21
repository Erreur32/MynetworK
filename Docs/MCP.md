# MCP server (Model Context Protocol)

**English** | [Français](MCP.fr.md) | [Back to README](../README.md)

MynetworK ships a native [MCP](https://modelcontextprotocol.io) server. An MCP client (Claude Code, Claude Desktop, Cursor, a custom agent...) can query and control your Freebox, your UniFi controller and the network scanner directly, without going through the web UI.

## Contents

- [Security model](#security-model)
- [1. Create an access token](#1-create-an-access-token)
- [2. Connect a client](#2-connect-a-client)
- [Available tools](#available-tools)
- [Examples](#examples)
- [Behind a reverse proxy](#behind-a-reverse-proxy)
- [Disabling MCP](#disabling-mcp)

## Security model

| Layer | What it does |
|---|---|
| **LAN-only** | Requests are accepted only from private networks (RFC 1918), loopback and Tailscale (`100.64.0.0/10`). The endpoint is not meant to be published through a reverse proxy. |
| **Dedicated bearer token** | MCP tokens are separate from the web session (JWT) and from the read-only REST [API tokens](../docs/API-TOKENS.md). Each kind is refused on the other's endpoint (401). |
| **Named tokens, optional expiry** | Create one token per client or device, each with its own name and lifetime, and revoke them one by one. |
| **Access level** | A token is either **full** (default) or **read-only**, changeable at any time from the token list. A read-only token only sees read tools, and any write tool added in a future version stays blocked for it. |
| **Per-tool overrides** | An admin can enable or disable any single tool for a given token. Changes apply to open sessions immediately. |
| **No destructive writes** | Write tools never delete data. Some are disruptive by nature (a reboot briefly cuts connectivity), and their description says so. |

The **MCP** tab of the admin panel shows whether MCP is enabled, the endpoint URL, active sessions, and each token's status and last use.

## 1. Create an access token

**From the web UI (recommended):** Settings > MCP > General > **New token**. Give it a name, pick a lifetime (or unlimited), then copy the token. It is shown only once: if you lose it, revoke it and create a new one. Switch it to read-only, or fine-tune individual tools, from the token list.

**From the command line**, when the admin panel is unreachable:

```bash
# Docker (default container name: "mynetwork")
docker exec -it -u node mynetwork node_modules/.bin/tsx scripts/mcp-token.ts

# Local development (npm run dev, no container)
npm run mcp:token
```

Each CLI run creates a new token named `CLI`, with no expiry, without touching the tokens created from the UI. The `-u node` flag is required in Docker: [MCP_DEV_SETUP.md](MCP_DEV_SETUP.md) explains why.

## 2. Connect a client

The server speaks the standard MCP **Streamable HTTP** transport at:

```
http://<LAN-IP>:<PORT>/api/mcp
```

Replace `<LAN-IP>` and `<PORT>` with your server's LAN address and dashboard port (7505 by default), and `<token>` with the token from step 1.

### Claude Code (CLI)

```bash
claude mcp add --transport http mynetwork http://<LAN-IP>:<PORT>/api/mcp \
  --header "Authorization: Bearer <token>"
```

Or in a project's `.mcp.json`:

```json
{
  "mcpServers": {
    "mynetwork": {
      "type": "http",
      "url": "http://<LAN-IP>:<PORT>/api/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

### Claude Desktop

Paid plans (Pro, Max, Team, Enterprise) can add it under **Settings > Connectors**, which speaks Streamable HTTP natively.

On the free plan, or with any client that only supports stdio, bridge it with [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "mynetwork": {
      "command": "npx",
      "args": [
        "mcp-remote@latest",
        "http://<LAN-IP>:<PORT>/api/mcp",
        "--header",
        "Authorization: Bearer <token>"
      ]
    }
  }
}
```

### Other clients

Any MCP client with Streamable HTTP support (Cursor, Continue, agents built on the MCP SDK...) only needs the URL and the `Authorization` header above. For stdio-only clients, use the same `mcp-remote` bridge.

## Available tools

### Freebox

| Tool | Type | Description |
|---|---|---|
| `freebox_get_system_info` | read | Hardware and firmware, available update |
| `freebox_get_connection_status` | read | WAN state, bandwidth, IP addresses |
| `freebox_get_wifi_status` | read | Global WiFi state, MAC filter mode |
| `freebox_get_wifi_stations` | read | Devices connected over WiFi |
| `freebox_get_lan_hosts` | read | Hosts seen on the LAN |
| `freebox_get_dhcp_config` | read | DHCP server settings |
| `freebox_get_dhcp_leases` | read | Dynamic and static leases |
| `freebox_get_switch_ports` | read | Switch port state |
| `freebox_get_call_log` | read | Call history |
| `freebox_get_contacts` | read | Phone contacts |
| `freebox_set_wifi_enabled` | write | Turn WiFi on or off |
| `freebox_toggle_wifi_bss` | write | Enable or disable a single BSS |
| `freebox_add_dhcp_static_lease` | write | Add a static DHCP lease |
| `freebox_reboot` | write, disruptive | Reboot the Freebox |

### UniFi

| Tool | Type | Description |
|---|---|---|
| `unifi_get_sites` | read | Controller sites |
| `unifi_get_system_info` | read | Controller and gateway information |
| `unifi_get_devices` | read | Access points, switches, gateways |
| `unifi_get_clients` | read | Connected clients |
| `unifi_get_wlans` | read | WiFi networks |
| `unifi_get_network_config` | read | Networks and VLANs |
| `unifi_get_port_forwarding_rules` | read | Port forwarding rules |
| `unifi_get_bandwidth_report` | read | Bandwidth report |
| `unifi_get_top_traffic` | read | Top clients by traffic |
| `unifi_block_client` / `unifi_unblock_client` | write | Block or unblock a client |
| `unifi_set_wlan_enabled` | write | Enable or disable a WLAN |
| `unifi_restart_device` | write, disruptive | Restart a UniFi device |

### Network scanner

| Tool | Type | Description |
|---|---|---|
| `scan_get_stats` | read | Scan statistics |
| `scan_get_devices` | read | Discovered devices |
| `scan_get_device_by_ip` | read | One device by IP |
| `scan_get_machine_details` | read | Full details of a machine (all sources) |
| `scan_get_blacklist` | read | Blacklisted IPs |
| `scan_trigger_scan` | write | Start a network scan |
| `scan_rescan_ip` | write | Rescan a single IP |
| `scan_add_manual_ip` | write | Add an IP by hand |
| `scan_update_hostname` | write | Rename a host |
| `scan_blacklist_add` / `scan_blacklist_remove` | write | Manage the blacklist |

## Examples

Values below are illustrative.

**Freebox, read: which devices are on WiFi**

```
> freebox_get_wifi_stations
```

```json
{
  "success": true,
  "result": [
    { "mac": "AA:BB:CC:11:22:33", "hostname": "laptop", "ip": "192.168.1.42", "band": "5G", "rssi": -52, "connected_since": 3841 },
    { "mac": "AA:BB:CC:44:55:66", "hostname": "phone", "ip": "192.168.1.57", "band": "2G4", "rssi": -67, "connected_since": 120 }
  ]
}
```

**UniFi, write: block a client**

```
> unifi_block_client { "mac": "AA:BB:CC:77:88:99" }
```

```json
{ "success": true, "result": { "mac": "AA:BB:CC:77:88:99", "blocked": true } }
```

## Behind a reverse proxy

The LAN check looks at the TCP peer address and ignores `X-Forwarded-For` by default. If a reverse proxy is the only path to the app and you want the real client address checked, list the proxy in `MCP_TRUSTED_PROXIES` (IPv4 or CIDR, comma-separated):

```yaml
environment:
  MCP_TRUSTED_PROXIES: 172.18.0.1
```

The same setting applies to REST API tokens and to the Prometheus export.

## Disabling MCP

MCP is enabled by default. Set `MCP_ENABLED=false` in the container environment to turn the endpoint off entirely.
