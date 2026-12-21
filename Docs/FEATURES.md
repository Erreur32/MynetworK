# Features

**English** | [Français](FEATURES.fr.md) | [Back to README](../README.md)

## Contents

- [Unified dashboard](#unified-dashboard)
- [Freebox](#freebox)
- [UniFi](#unifi)
- [Network scan](#network-scan)
- [Topology](#topology)
- [IP search](#ip-search)
- [Users, roles and logs](#users-roles-and-logs)
- [Integrations](#integrations)
- [Interface](#interface)

## Unified dashboard

- One view across every enabled source: throughput, connections, devices, alerts.
- Live charts fed over WebSockets, bandwidth history, speed test.
- Plugin system: each source (Freebox, UniFi, network scan) can be enabled, configured and checked on its own from the **Plugins** page.

## Freebox

Full management through the official Freebox OS API. Compatible with **Ultra**, **Delta** and **Pop**.

- Connection, WiFi (networks, stations, parental control), LAN, DHCP, port forwarding, VPN
- Downloads, file browser, TV and recordings, phone (calls, contacts), virtual machines
- Firmware update check
- Pairing and session handling: [CONNEXION_FREEBOX.md](CONNEXION_FREEBOX.md)

## UniFi

Monitoring and control of a UniFi network, through the local controller (node-unifi) or the Site Manager API (cloud). Multi-site.

| Tab | Content |
|---|---|
| **Overview** | Device cards (ports, SFP, uplink, LED, RX/TX), WAN, speed test |
| **Clients** | Connected clients, signal, traffic |
| **Switches** | Port state, PoE, port errors |
| **Traffic** | Top clients by traffic (live, today, all time) |
| **Threats** | IDS/IPS events by severity and period, as a table or on a map |
| **NAT** | Port forwarding rules |
| **Analysis** | Detailed summary of the UniFi network |

Header badges show throughput, uptime and device count. Setup: [CONFIGURATION_UNIFI.md](CONFIGURATION_UNIFI.md).

## Network scan

- Discovery of the whole local network: IP, MAC, hostname, open ports.
- Vendor detection from the Wireshark `manuf` database (auto-updated), Freebox and UniFi data, or an external API.
- Configurable priority between sources for hostnames and vendors.
- Scheduled full scans and refreshes, history and per-device charts.
- Latency monitoring per device.
- Interactive table: sort, filters, search, inline hostname editing, blacklist, manually added IPs.

## Topology

- Interactive graph of the network (`/topology`) built from Freebox, UniFi and scan data.
- Tree or hierarchical layout, manual placement saved on the server, daily refresh.
- Export to PNG, SVG or PDF, generated entirely in the browser.

## IP search

Everything known about an IP or a MAC in one page: scan results, Freebox and UniFi data, latency, history.

## Users, roles and logs

- JWT authentication, passwords hashed with bcrypt, token blacklist kept across restarts.
- Three roles: **admin**, **user**, **viewer**. Secrets (WiFi keys...) are masked for non-admins.
- Brute-force protection and IP blacklist.
- Activity log of every action, with filters by user, plugin, action, level and period.

## Integrations

| Integration | Description | Documentation |
|---|---|---|
| **MCP server** | Lets an AI client (Claude, Cursor...) query and control the network | [MCP.md](MCP.md) |
| **Read-only REST API tokens** | `mwk_api_` tokens for other services (inventory, monitoring, home automation) | [API-TOKENS.md](../docs/API-TOKENS.md) |
| **Prometheus export** | `/api/metrics/prometheus`, enabled from Administration > Exporter, LAN only | [INSTALLATION.md](INSTALLATION.md#reverse-proxy-nginx) |
| **InfluxDB export** | Line protocol at `/api/metrics/influxdb` (admin) | |
| **Home Assistant** | Dedicated add-on with Ingress support | [HA_mynetwork](https://github.com/Erreur32/HA_mynetwork) |

## Interface

- English (default) and French, switchable from the header: [INTERNATIONALIZATION.md](INTERNATIONALIZATION.md).
- Themes and animated background, configurable from the settings.
