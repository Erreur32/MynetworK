# Read-only REST API tokens

MyNetwork can issue **read-only API tokens** so that another service on your
network (an inventory, monitoring or home-automation tool) can read the
network inventory without a user account or password.

They are separate from MCP tokens:

| | API token | MCP token |
|---|---|---|
| Prefix | `mwk_api_` + 64 hex characters | 64 hex characters |
| Works on | the REST routes listed below, GET/HEAD only | `/api/mcp` only |
| Managed in | Administration > API tokens | Administration > MCP |

An MCP token is refused on the REST API (401), and an API token is refused on
`/api/mcp` (401).

## Creating a token

From the web UI: **Administration > API tokens**. Give it a name (for example
`MyServices`), pick a validity period, then copy the token. It is shown only
once: if you lose it, revoke it and create a new one.

From the command line (for example inside the container):

```bash
docker exec -it -u node <container> node_modules/.bin/tsx scripts/mcp-token.ts --api
```

The CLI creates a token named `CLI` with no expiry.

## Using a token

Send it in the standard header:

```bash
curl -H "Authorization: Bearer mwk_api_0123...cdef" \
  http://192.168.1.10:7505/api/network-scan/history
```

```python
import requests

BASE = "http://192.168.1.10:7505"
HEADERS = {"Authorization": "Bearer mwk_api_0123...cdef"}

r = requests.get(f"{BASE}/api/network-scan/history",
                 params={"status": "online", "limit": 1000},
                 headers=HEADERS, timeout=10)
r.raise_for_status()
for device in r.json()["result"]["items"]:
    print(device["ip"], device.get("mac"), device.get("hostname"))
```

## Rules

These rules are always enforced, in this order:

1. **Network.** Requests are accepted only from private networks (RFC 1918),
   loopback and Tailscale (100.64.0.0/10), the same list as MCP. The check
   uses the real TCP peer address, not `X-Forwarded-For`, unless that peer is
   listed in `MCP_TRUSTED_PROXIES` (IPv4/CIDR list): then the client address is
   read from `X-Forwarded-For`, skipping trusted proxies from the right.
   Otherwise the response is `403 API_TOKEN_NETWORK`.
2. **Valid token.** Unknown, expired and revoked tokens get
   `401 API_TOKEN_INVALID`.
3. **Read only.** Only `GET` and `HEAD` are accepted. Any other method gets
   `403 API_TOKEN_READ_ONLY`.
4. **Allowlisted routes only.** Any route not listed below gets
   `403 API_TOKEN_ROUTE_NOT_ALLOWED`, never 404, so a client can tell a
   permission problem from a typo. Admin routes always refuse API tokens.
5. **No credentials in responses.** Any field whose name contains `key`,
   `pass`, `secret`, `token`, `auth`, `psk` or `cookie` is removed at every
   depth before the response is sent. This also drops a few harmless fields,
   for example Freebox `flags.authorized` on WiFi stations.

The usual per-IP rate limits apply: 300 requests per minute on most routes,
60 per minute on `/api/network-scan/*`. Each token also has its own limits:
300 requests per minute in total, and 30 per minute for the expensive calls
(`/api/search/ip-details/:ip` and `top-traffic?mode=live`). Past a limit the
API answers `429 RATE_LIMITED` with a `Retry-After` header (seconds).

`/api/lan/devices`, `/api/wifi/stations` and `/api/dhcp/leases` accept an
opt-in compact form: `?compact=1`, plus optional `active=1`, `limit=N` (1 to
1000) and `search=` (case-insensitive). It returns `{success, result, total}`
with the same summaries as the MCP tools; `total` counts the matches before
`limit`. Without `compact` the output is unchanged.

Each request updates the token's "last used" date, shown in the admin UI at
most once per minute. Audit log entries show the token as `api:<name>`.

### Error format

```json
{ "success": false, "error": { "code": "API_TOKEN_ROUTE_NOT_ALLOWED", "message": "Route not available to API tokens: /api/users" } }
```

## Available routes

The single source of truth is `API_TOKEN_ALLOWED_ROUTES` in
`server/middleware/apiTokenAuth.ts`.

| Route | Source | Notes |
|---|---|---|
| `GET /api/health` | MyNetwork | Public, no token needed |
| `GET /api/network-scan/history` | MyNetwork scanner DB | Full inventory, paginated |
| `GET /api/network-scan/stats` | MyNetwork scanner DB | Counters: total, online, offline, unknown, last scan |
| `GET /api/network-scan/:ip` | MyNetwork scanner DB | One device, IPv4 only |
| `GET /api/search/ip-details/:ip` | MyNetwork | One machine, all sources merged (scan, Freebox, UniFi), IPv4 only |
| `GET /api/lan/devices` | Freebox | LAN hosts on all interfaces |
| `GET /api/dhcp/leases` | Freebox | Dynamic DHCP leases (no DHCP config) |
| `GET /api/wifi/stations` | Freebox | Connected WiFi stations |
| `GET /api/connection/summary` | Freebox | Line state, rates, box health, storage, FTTH, WiFi and VMs (public IPv4/IPv6 included; no serial or MAC) |
| `GET /api/topology` | MyNetwork | Last computed topology snapshot |
| `GET /api/plugins/unifi/clients` | UniFi | Connected clients, compact summary |
| `GET /api/plugins/unifi/devices` | UniFi | APs, switches, gateways, compact summary |
| `GET /api/plugins/unifi/top-traffic` | UniFi | Clients using the most traffic: live rate, volume today or since tracking started |
| `GET /api/plugins/unifi/card-devices` | UniFi | Switches, gateways and APs with the per-port detail read by the front-panel cards |
| `GET /api/plugins/unifi/system` | UniFi | UniFi Network version and update, gateway health, WAN links, last speed test |
| `GET /api/updates/status` | MyNetwork | Installed and latest MynetworK version (shared cached check) |

All responses use the `{ "success": true, "result": ... }` envelope. In the
field lists below, `?` marks a field that may be missing or `null`.

### `GET /api/health`

```json
{ "status": "ok", "timestamp": "2026-10-09T21:00:00.000Z" }
```

### `GET /api/network-scan/history`

Query parameters (all optional):

| Parameter | Values | Default |
|---|---|---|
| `status` | `online`, `offline`, `unknown` | all |
| `ip` | partial IP, e.g. `192.168.1` | all |
| `search` | text matched against IP, MAC, hostname, vendor | none |
| `limit` | 1 to 1000 | 100 |
| `offset` | integer | 0 |
| `sortBy` | `ip`, `last_seen`, `first_seen`, `status`, `ping_latency`, `hostname`, `mac`, `vendor` | `last_seen` |
| `sortOrder` | `asc`, `desc` | `desc` |

Blacklisted IPs and IPs outside the configured scan ranges are excluded. Use
`offset` to page through more than 1000 devices.

Common queries: offline IPs `?status=offline`, worst latencies first
`?status=online&sortBy=ping_latency&sortOrder=desc&limit=10`.

```json
{
  "success": true,
  "result": {
    "items": [
      {
        "id": 42,
        "ip": "192.168.1.20",
        "mac": "aa:bb:cc:dd:ee:ff",
        "hostname": "nas",
        "vendor": "Synology",
        "hostnameSource": "freebox",
        "vendorSource": "scanner",
        "status": "online",
        "pingLatency": 1.4,
        "firstSeen": "2026-03-01T10:00:00.000Z",
        "lastSeen": "2026-10-09T20:58:12.000Z",
        "scanCount": 812,
        "additionalInfo": { "openPorts": [22, 80, 443] }
      }
    ],
    "total": 57,
    "limit": 100,
    "offset": 0
  }
}
```

| Field | Type | Description |
|---|---|---|
| `id` | number | Internal row id |
| `ip` | string | IPv4 address (unique key) |
| `mac`? | string | MAC address |
| `hostname`? | string | Best known hostname |
| `vendor`? | string | Manufacturer |
| `hostnameSource`? / `vendorSource`? | string | Where the value came from: `freebox`, `unifi`, `scanner`, `system`, `api`, `manual` |
| `vendorIcon`? | string | Manual icon override (`simple:<slug>`, `lucide:<name>`, `custom:<data-url>`) |
| `status` | string | `online`, `offline` or `unknown` |
| `pingLatency`? | number | Last ping latency in ms |
| `firstSeen` / `lastSeen` | string | ISO 8601 |
| `scanCount` | number | Number of scans that saw the device |
| `additionalInfo`? | object | Free-form scanner data (open ports, OS hints...), shape not guaranteed |

### `GET /api/network-scan/stats`

```json
{ "success": true, "result": { "total": 57, "online": 41, "offline": 15, "unknown": 1, "lastScan": "2026-10-18T00:04:57.000Z" } }
```

`lastScan` is omitted when no scan ran yet.

### `GET /api/plugins/unifi/top-traffic`

Query parameters (all optional): `mode` (`live`, `today`, `alltime`, default
`today`) and `limit` (1 to 50, default 10). `today` and `alltime` read the volume
MynetworK accumulates itself (bytes); `alltime` starts when tracking started, there is
no retroactive history. `live` asks the controller for the instantaneous rate.
Invalid values: `400 INVALID_MODE` or `400 INVALID_LIMIT`. `live` with UniFi not
connected: `503 UNIFI_UNAVAILABLE`.

```json
{
  "success": true,
  "result": [
    { "mac": "aa:bb:cc:dd:ee:01", "name": "Pc Gamer", "ip": "192.168.1.50", "vendor": "ASUSTek",
      "rxBytes": 5368709120, "txBytes": 734003200 }
  ]
}
```

With `mode=live` each item carries `download` and `upload` instead of `rxBytes` and
`txBytes`, in KB/s.

### `GET /api/network-scan/:ip`

Example: `GET /api/network-scan/192.168.1.20`. `result` is a single item with
the same shape as above. Unknown IP: `404 IP_NOT_FOUND`.

### `GET /api/search/ip-details/:ip`

The same aggregation as the machine panel of the Search page, in one call,
reduced to a compact projection (raw Freebox and UniFi objects are not
returned). Example: `GET /api/search/ip-details/192.168.1.20`. Sections are
`null` when the source does not know the IP. A live ping is done on each call,
so `scanner.status` and `scanner.pingLatency` are current, not the stored ones.
IPs outside the configured scan ranges are not pinged (the stored values are
returned), unless they are already recorded by the scanner, for example added
by hand.

```json
{
  "success": true,
  "result": {
    "ip": "192.168.1.20",
    "scanner": { "mac": "aa:bb:cc:dd:ee:02", "hostname": "pc-gamer", "vendor": "ASUSTek", "status": "online",
      "pingLatency": 0.775, "firstSeen": "2026-09-01T10:00:00.000Z", "lastSeen": "2026-10-18T00:04:57.000Z", "scanCount": 120,
      "openPorts": [{ "port": 445, "protocol": "tcp" }, { "port": 135, "protocol": "tcp" }],
      "lastPortScan": "2026-10-18T00:04:57.000Z" },
    "freebox": { "name": "pc-gamer", "mac": "aa:bb:cc:dd:ee:02", "active": true,
      "dhcp": { "ip": "192.168.1.20", "static": false, "expires": 1760130000 }, "portForwarding": [] },
    "unifi": {
      "client": { "name": "Pc Gamer", "is_wired": true, "sw_mac": "aa:bb:cc:00:00:02", "sw_port": 1 },
      "switch": { "name": "USW Flex 2.5G Salon", "mac": "aa:bb:cc:00:00:02", "ip": "192.168.1.4", "model": "USW Flex 2.5G" }
    }
  }
}
```

Other keys: `freebox.portForwarding[]` (`id`, `enabled`, `comment`, `lan_port`,
`wan_port_start`, `wan_port_end`, `ip_proto`, `src_ip`), `unifi.device` (when
the IP is a UniFi device), `unifi.ap` (`name`, `mac`, `ip`, `model`, for WiFi
clients). Port labels and categories (SMB, System...) are not provided.
Invalid IP: `400 INVALID_IP`.

### `GET /api/lan/devices`

Freebox LAN hosts from every interface, relayed from the Freebox OS API
(`/lan/browser/<interface>/`) with an added `interface` field. Exact fields
depend on the Freebox firmware. The main ones:

| Field | Type | Description |
|---|---|---|
| `id` | string | Freebox host id |
| `interface` | string | LAN interface name (e.g. `pub`), added by MyNetwork |
| `primary_name` | string | Display name |
| `host_type` | string | e.g. `workstation`, `smartphone`, `nas`... |
| `vendor_name`? | string | Manufacturer |
| `l2ident` | object | `{ "id": "<MAC>", "type": "mac_address" }` |
| `l3connectivities` | array | `[{ "addr", "af": "ipv4"/"ipv6", "active", "reachable", "last_activity", "last_time_reachable" }]` |
| `active` / `reachable` / `persistent` | boolean | Current state |
| `first_activity` / `last_activity` / `last_time_reachable` | number | Unix seconds |
| `access_point`? | object | Connection details (`connectivity_type`: `ethernet`/`wifi`, band, signal...) |
| `names`? | array | Names learned from mDNS/DHCP/NetBIOS |

When the Freebox is unreachable or not paired, the response is the Freebox
error envelope: `{ "success": false, "msg": "...", "error_code": "..." }`.

### `GET /api/dhcp/leases`

Freebox dynamic DHCP leases (`/dhcp/dynamic_lease/`). Static lease and DHCP
server configuration are not exposed.

| Field | Type | Description |
|---|---|---|
| `mac` | string | Client MAC |
| `ip` | string | Leased IPv4 |
| `hostname`? | string | Hostname sent by the client |
| `is_static` | boolean | True if a static lease matches |
| `assign_time` / `refresh_time` | number | Unix seconds |
| `lease_remaining` | number | Seconds left |
| `host`? | object | Matching LAN host (same shape as `/api/lan/devices`) |

### `GET /api/wifi/stations`

Freebox WiFi stations currently associated, gathered from every access point
(`/wifi/ap/<id>/stations/`) with an added `ap_id` field.

| Field | Type | Description |
|---|---|---|
| `id` / `mac` | string | Station MAC |
| `bssid` | string | Access point BSSID |
| `hostname`? | string | Station name |
| `host`? | object | Matching LAN host |
| `signal` | number | dBm |
| `rx_rate` / `tx_rate` | number | Current rates |
| `rx_bytes` / `tx_bytes` | number | Byte counters |
| `conn_duration` / `inactive` | number | Seconds |
| `state` | string | Association state |
| `flags`? | object | Capability flags (`authorized` is removed by the credential filter) |

### `GET /api/connection/summary`

Line state and box health in one call, built from the Freebox connection
status and system info. The public IPv4/IPv6 are included; other identifiers
(serial number, MAC addresses, remote-access domain) are left out.

```json
{
  "success": true,
  "result": {
    "connection": { "state": "up", "type": "ethernet", "media": "ftth", "ipv4": "203.0.113.7", "ipv6": "2001:db8::1", "rate_down": 1200, "rate_up": 300,
                    "bandwidth_down": 8000000000, "bandwidth_up": 700000000, "bytes_down": 0, "bytes_up": 0 },
    "system": { "model": "Freebox Ultra", "firmware": "4.9.4", "latest_firmware": "4.9.16", "update_available": true,
                "uptime": 86400, "disk_status": "active", "lan_ip": "192.168.1.254",
                "sensors": [{ "id": "temp_cpu0", "name": "CPU 0", "value": 52 }],
                "fans": [{ "id": "fan0", "name": "Fan", "value": 1800 }] },
    "storage": { "disks": [{ "id": 1, "model": "SSD", "state": "enabled", "smart_ok": null, "temperature": 38, "total_bytes": 240000000000 }],
                 "partitions": [{ "label": "Freebox", "fstype": "ext4", "state": "mounted", "total_bytes": 230000000000,
                                  "used_bytes": 23000000000, "free_bytes": 207000000000, "used_pct": 10 }] },
    "ftth": { "sfp_present": true, "sfp_has_signal": true, "link": true, "sfp_pwr_rx": -18.5, "sfp_pwr_tx": 2.1 },
    "wifi": { "enabled": true, "stations_count": 12,
              "networks": [{ "ssid": "MyBox", "enabled": true, "hidden": false, "state": "active", "band": "5g" }],
              "aps": [{ "name": "wifi0", "state": "active", "band": "2d4g", "channel": 6, "width": "20" }] },
    "vms": [{ "id": 0, "name": "debian", "status": "running", "vcpus": 2, "memory_mb": 2048, "disk_type": "qcow2",
              "disk_total_bytes": 21474836480, "disk_used_bytes": 3000000000, "os": "debian" }],
    "vm_system": { "total_memory_mb": 8192, "used_memory_mb": 2048, "memory_pct": 25, "total_cpus": 4, "used_cpus": 2, "cpu_pct": 50 },
    "dhcp": { "enabled": true, "ip_range_start": "192.168.1.10", "ip_range_end": "192.168.1.200", "gateway": "192.168.1.254",
              "netmask": "255.255.255.0", "dns": ["192.168.1.254"] },
    "firmware_update": { "server": { "installed": "4.9.4", "latest": "4.9.16", "update_available": true, "date": "1 octobre 2026",
                                     "changelog": "Corrections: ...", "url": "https://dev.freebox.fr/blog/" },
                         "player": null, "last_check": "2026-10-17T10:00:00.000Z" },
    "health": { "sensors": [{ "id": "temp_cpu0", "name": "CPU 0", "value": 52 }], "fans": [{ "id": "fan0", "name": "Fan", "value": 1800 }],
                "max_temperature": 52, "disk_status": "active", "max_used_pct": 10, "line_up": true, "fibre_signal": true, "fibre_link": true },
    "hosts": 127, "hosts_active": 42,
    "switch": { "ports_total": 4, "ports_up": 2, "ports": [{ "id": 1, "link_up": true, "speed_mbps": 1000, "duplex": "full" }] },
    "missing_rights": []
  }
}
```

| Field | Type | Description |
|---|---|---|
| `connection.state`? | string | `up`, `down`, `going_up`, `going_down` |
| `connection.media`? / `type`? | string | `ftth`, `xdsl`, `backup_4g` / `ethernet`, `rfc2684`, `pppoatm` |
| `connection.ipv4`? / `ipv6`? | string | Public WAN addresses of the line |
| `connection.rate_down` / `rate_up`? | number | Current rate, bytes/s |
| `connection.bandwidth_down` / `bandwidth_up`? | number | Line capacity, bit/s |
| `system.firmware`? | string | Installed Freebox Server firmware |
| `system.latest_firmware`? | string | Latest Freebox Server firmware published on dev.freebox.fr/blog |
| `system.update_available` | boolean or null | `true` when `latest_firmware` is newer than `firmware`. `null` when unknown (blog check not run yet or disabled): the box does not report pending updates itself |
| `system.uptime`? | number | Seconds since the box started |
| `system.sensors` / `fans` | array | `{ id, name, value }`, °C and rpm |
| `system.lan_ip`? | string | LAN address of the box, for a reliable match with other sources |
| `system.board_name`? / `user_main_storage`? | string | Board name, main storage location |
| `storage` | object or null | `disks` (`id`, `model`, `state`, `smart_ok`, `temperature` in °C, `total_bytes`) and `partitions` (`label`, `fstype`, `state`, sizes in bytes, `used_pct` 0 to 100 computed by MynetworK, `null` when the total is unknown). Serial numbers are never returned |
| `ftth` | object or null | Only present when `connection.media` is `ftth`: `sfp_present`, `sfp_has_signal`, `link`, `sfp_pwr_rx` / `sfp_pwr_tx` in dBm. The line IPv4/IPv6 are in `connection` |
| `wifi` | object or null | `enabled`, `stations_count`, `aps` (`name`, `state`, `band`, `channel`, `width`) and `networks` (`ssid`, `enabled`, `hidden`, `state`, `band`). Main networks only: the guest network, keys and passphrases are never returned |
| `hosts` / `hosts_active` | number or null | Devices known to the box, and those currently active, over all LAN interfaces |
| `switch` | object or null | Built-in switch: `ports_total`, `ports_up` and per port `id`, `link_up`, `speed_mbps`, `duplex`. MAC lists are never returned |
| `dhcp` | object or null | `enabled`, `ip_range_start`, `ip_range_end`, `gateway`, `netmask`, `dns`. Static leases are not included |
| `firmware_update` | object or null | From the dev.freebox.fr blog check. `server` (`installed`, `latest`, `update_available`, `date`, `changelog`, `url`) and `player` (same, without `installed`), `last_check`. `null` until the check has run |
| `health` | object | Same values as elsewhere, grouped: `sensors`, `fans`, `max_temperature` (°C), `disk_status`, `max_used_pct`, `line_up`, `fibre_signal`, `fibre_link`. Existing fields are unchanged |
| `vms` | array or null | Freebox Delta / Ultra only, absent otherwise: `id`, `name`, `status`, `vcpus`, `memory_mb`, `disk_type`, `disk_total_bytes` (virtual size), `disk_used_bytes` (actual size), `os` |
| `vm_system` | object or null | Memory (MB) and CPUs, total and used, available to VMs, with `memory_pct` and `cpu_pct` (0 to 100, `null` when the total is unknown). This is capacity allocated to VMs, not the load of the box itself: the Freebox does not report its own CPU or memory usage (use `system.sensors` for CPU temperature) |
| `missing_rights` | string[] | Freebox permissions the paired app lacks (e.g. `settings`, `vm`). The matching blocks are `null`, the rest of the response stays valid |

Optional blocks are cached for 30 seconds. An unknown value is `null`, never `false`.

Any field may be `null` when the box firmware does not report it.

### `GET /api/topology`

The last computed snapshot (daily, or after an admin refresh). `result` is
`null` before the first computation.

```json
{
  "success": true,
  "result": {
    "nodes": [
      { "id": "aa:bb:cc:dd:ee:ff", "kind": "switch", "label": "USW Lite 8", "ip": "192.168.1.2",
        "mac": "aa:bb:cc:dd:ee:ff", "vendor": "Ubiquiti", "sources": ["unifi"],
        "metadata": { "model": "USL8LP", "modelDisplay": "USW Lite 8 PoE", "active": true,
                      "ports": [{ "idx": 1, "up": true, "speed": 1000, "poe": false }] } }
    ],
    "edges": [
      { "id": "e1", "source": "aa:bb:cc:dd:ee:ff", "target": "11:22:33:44:55:66",
        "medium": "ethernet", "linkSpeedMbps": 1000, "portIndex": 1, "source_plugin": "unifi" }
    ],
    "sources": ["freebox", "unifi", "scan-reseau"],
    "computed_at": "2026-10-09T04:00:00.000Z",
    "schema_version": 19
  }
}
```

| Node field | Type | Description |
|---|---|---|
| `id` | string | Stable id (usually the MAC) |
| `kind` | string | `gateway`, `switch`, `ap`, `repeater`, `client`, `vm-host`, `port-overflow`, `unknown` |
| `label` | string | Display name |
| `ip`? / `mac`? / `vendor`? | string | Identity |
| `sources` | array | `freebox`, `unifi`, `scan-reseau` |
| `metadata`? | object | `model`, `modelDisplay`, `firmware`, `active`, `last_seen` (unix s), `ssid`, `band`, `signal`, `ports[]`... Open-ended |

| Edge field | Type | Description |
|---|---|---|
| `source` / `target` | string | Node ids. Edges go from child to parent |
| `medium` | string | `ethernet`, `wifi`, `uplink`, `virtual` |
| `linkSpeedMbps`? | number | Negotiated speed |
| `portIndex`? / `localPortIndex`? | number | Port on the source / target device |
| `ssid`? / `band`? / `signal`? | | WiFi links |
| `source_plugin` | string | Plugin that reported the link |

### `GET /api/plugins/unifi/clients`

Query parameters (all optional): `type` (`all`, `wifi`, `wired`, default
`all`), `search` (max 200 chars, matched against name, hostname, IP, MAC),
`limit` (1 to 1000). `total` is the number of matches before `limit`.

```json
{
  "success": true,
  "result": [
    { "name": "Pixel 8", "hostname": "pixel-8", "mac": "aa:bb:cc:dd:ee:01", "ip": "192.168.1.31",
      "oui": "Google", "network": "LAN", "wired": false, "essid": "Home", "ap_mac": "aa:bb:cc:00:00:01",
      "radio": "na", "channel": 36, "signal_dbm": -58, "satisfaction": 98,
      "link_rx_rate_kbps": 866700, "link_tx_rate_kbps": 780000,
      "live_rx_bytes_per_sec": 1200, "live_tx_bytes_per_sec": 800,
      "rx_bytes": 123456789, "tx_bytes": 98765432, "uptime": 5400, "last_seen": 1760043600 }
  ],
  "total": 1
}
```

| Field | Type | Description |
|---|---|---|
| `name` | string | Alias, else hostname, IP or MAC |
| `hostname`? / `mac` / `ip`? / `oui`? | string | Identity |
| `network`? | string | UniFi network name |
| `switch_name`? / `switch_ip`? | string | Switch the wired client is plugged into (resolved from `switch_mac`) |
| `wired` | boolean | Wired or wireless |
| `guest`? | boolean | Present (true) only for guest clients |
| `essid`? / `ap_mac`? / `radio`? / `channel`? / `signal_dbm`? | | WiFi clients |
| `switch_mac`? / `switch_port`? | | Wired clients |
| `satisfaction`? | number | 0 to 100 |
| `link_rx_rate_kbps`? / `link_tx_rate_kbps`? | number | Negotiated link speed, not throughput |
| `live_rx_bytes_per_sec`? / `live_tx_bytes_per_sec`? | number | Current throughput |
| `rx_bytes`? / `tx_bytes`? | number | Counters |
| `uptime`? | number | Seconds |
| `last_seen`? | number | Unix seconds |

### `GET /api/plugins/unifi/devices`

Query parameters (all optional): `type` (`all`, `ap`, `switch`, `gateway`,
default `all`), `search`, `limit`, as for clients.

```json
{
  "success": true,
  "result": [
    { "name": "AP Salon", "model": "U6LR", "type": "uap", "mac": "aa:bb:cc:00:00:01", "ip": "192.168.1.5",
      "state": "connected", "version": "6.6.77", "upgradable": true, "upgrade_to_firmware": "6.7.31", "uptime": 864000, "clients": 12, "satisfaction": 97,
      "cpu_pct": 4.1, "mem_pct": 38.2,
      "uplink": { "type": "wire", "mac": "aa:bb:cc:00:00:02", "port": 3, "speed": 1000 },
      "radios": [{ "radio": "na", "channel": 36, "clients": 9, "satisfaction": 98 }],
      "last_seen": 1760043600 }
  ],
  "total": 1
}
```

| Field | Type | Description |
|---|---|---|
| `name` / `model` / `type` | string | `type`: `uap` (AP), `usw` (switch), `ugw`/`udm`/`uxg` (gateway) |
| `mac` / `ip`? | string | Identity |
| `state` | string or number | `connected`, or the raw UniFi state code |
| `version`? | string | Firmware |
| `upgradable` | boolean or null | `true` when a firmware update is available, `false` when up to date, `null` when the controller does not report it |
| `upgrade_to_firmware` | string or null | Target firmware version, `null` when there is none or it is unknown |
| `lan_ip`? | string or null | Gateways only: address on the main LAN (`ip` is often the WAN address). `null` when not reported |
| `uptime`? / `clients`? / `satisfaction`? | number | |
| `cpu_pct`? / `mem_pct`? | number | Health, percent |
| `temperature`? | number | °C, highest sensor reading (gateways, some switches) |
| `uplink`? | object | `{ type, mac, port, speed }` |
| `ports`? | object | `{ total, up }` (switches, gateways) |
| `radios`? | array | `[{ radio, channel, clients, satisfaction }]` (APs) |
| `last_seen`? | number | Unix seconds |

When UniFi is not configured or unreachable:
`503 { "success": false, "error": { "code": "UNIFI_UNAVAILABLE", ... } }`.
Raw controller objects are never exposed through this API.

### `GET /api/plugins/unifi/card-devices`

The data behind the CARD tab (front-panel cards): one entry per switch, gateway
or access point, never clients. `result` is an array. Same field names as the
UniFi controller, only the listed ones are copied. Numbers are JSON numbers,
a field the controller does not send is omitted. UniFi not connected:
`503 UNIFI_UNAVAILABLE`. The result is cached for 3 seconds server side, poll
every 5 to 30 s.

```json
{
  "success": true,
  "result": [
    { "mac": "aa:bb:cc:00:00:02", "name": "Plex", "model": "USWED37", "model_name": "USW Flex 2.5G 8 PoE",
      "hw_version": "1", "type": "usw", "ip": "192.168.1.4", "state": 1, "version": "7.0.50",
      "uptime": 12345, "num_sta": 4, "general_temperature": 41,
      "system-stats": { "cpu": 13.2, "mem": 40.5, "temps": { "CPU": 48 } },
      "uplink": { "type": "wire", "uplink_mac": "aa:bb:cc:00:00:01", "uplink_remote_port": 6, "port_idx": 10, "speed": 10000 },
      "upgradable": true, "upgrade_to_firmware": "7.0.66",
      "port_table": [
        { "port_idx": 1, "name": "Port 1", "ifname": "eth0", "up": true, "speed": 2500, "media": "GE",
          "port_poe": true, "poe_enable": true, "poe_power": 3.2, "rx_bytes-r": 11116, "tx_bytes-r": 185617 },
        { "port_idx": 10, "name": "SFP+ 1", "up": true, "speed": 10000, "media": "SFP+", "is_uplink": true,
          "lldp_table": [{ "chassis_id": "aa:bb:cc:00:00:01" }] }
      ] }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| `mac` / `name` / `model` / `type` | string | Identity. `type` is `usw`, `ugw`, `udm`, `uxg`, `uck`, `uap`, `u6` or `u7` |
| `model_name`? / `shortname`? / `hw_version`? | string | Readable model name and hardware revision |
| `ip`? | string | LAN address. For a gateway only its LAN address, never the WAN one |
| `state` | number | 1 = online |
| `version`? / `uptime`? / `num_sta`? / `user-num_sta`? / `num_port`? | | Firmware, seconds, client counts, port count |
| `general_temperature`? | number | Degrees Celsius |
| `system-stats`? | object | `{ cpu, mem, temps: { CPU } }`, percentages and degrees |
| `uplink`? | object | `{ type, uplink_mac, uplink_remote_port, port_idx, speed }`: `port_idx` is the device's own uplink port |
| `upgradable`? / `upgrade_to_firmware`? | boolean / string | Firmware update |
| `wan1`? / `wan2`? | object | Gateways: `{ name, ifname, port_idx, up, speed, type, ip, ipv6 }`: `ip` / `ipv6` are the public WAN addresses (first global IPv6); gateway and DNS servers are left out |
| `port_table` | array | One row per port, also filled from `eth_port_table` or `ports` when the controller uses those names |

Port row: `port_idx`, `name`?, `ifname`?, `up`?, `speed`? (Mbit/s), `media`?, `is_uplink`?,
`port_poe`?, `poe_enable`?, `poe_power`? (W), `rx_bytes-r`? and `tx_bytes-r`? (bytes per
second), `lldp_table`? (`[{ chassis_id }]`, only neighbours that are UniFi devices known to
the controller).

### `GET /api/plugins/unifi/system`

No query parameters. Controller information from `stat/sysinfo` (UniFi
Network application) plus the health of the first gateway found.

```json
{
  "success": true,
  "result": {
    "name": "UniFi Network", "hostname": "udm", "version": "9.4.19", "previous_version": "9.3.45",
    "update_available": true, "update_downloaded": false, "console_version": "4.3.6", "uptime": 864000,
    "gateway": { "name": "UDM Pro", "model": "UDMPRO", "type": "udm", "version": "4.3.6",
      "upgradable": false, "upgrade_to_firmware": null, "lan_ip": "192.168.32.1", "uptime": 864000,
      "cpu_pct": 12.4, "mem_pct": 61.2, "mem_total": 4124114944, "mem_used": 2523959296, "temperature": 58 }
  }
}
```

| Field | Type | Description |
|---|---|---|
| `name`? / `hostname`? | string | Controller display name and hostname |
| `version`? | string | UniFi Network application version |
| `previous_version`? | string | Version before the last update |
| `update_available` | boolean or null | `true` when a UniFi Network update is available, `null` when not reported |
| `update_downloaded` | boolean or null | Update already downloaded |
| `console_version`? | string | UniFi OS console version (UniFi OS consoles only) |
| `uptime`? | number | Controller uptime, seconds |
| `gateway` | object or null | `null` without a UniFi gateway (software controller) |
| `gateway.version` / `upgradable` / `upgrade_to_firmware` | | Gateway firmware and pending update, same rules as `/devices` |
| `gateway.lan_ip`? | string | Address on the main LAN |
| `gateway.uptime`? / `cpu_pct`? / `mem_pct`? / `temperature`? | number | Seconds, percent, percent, °C |
| `gateway.mem_total`? / `mem_used`? | number | Bytes |

Same `503 UNIFI_UNAVAILABLE` as above when UniFi is not configured or
unreachable. With the cloud Site Manager connection most fields are `null`.

### `GET /api/updates/status`

MynetworK update check, same cache as the interface: at most one GitHub lookup per check interval, and no way to force one.

```json
{ "success": true, "result": { "enabled": true, "current_version": "0.10.73", "latest_version": "0.10.73",
                               "update_available": false, "docker_ready": true, "last_check": "2026-10-17T10:00:00.000Z" } }
```

`update_available` is `null` when the check is disabled or found no version: unknown, not "up to date".

### UniFi gateway additions (`GET /api/plugins/unifi/system`, `gateway`)

- `wan`: list of `{ name, up, speed_mbps, latency_ms }` per WAN link (public IPs are never returned)
- `speedtest`: `{ download_mbps, upload_mbps, latency_ms, date }` of the gateway's last speed test, `null` if it never ran one
