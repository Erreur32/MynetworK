# Serveur MCP (Model Context Protocol)

[English](MCP.md) | **Français** | [Retour au README](../README.fr.md)

MynetworK intègre un serveur [MCP](https://modelcontextprotocol.io) natif. Un client MCP (Claude Code, Claude Desktop, Cursor, un agent maison...) peut interroger et piloter directement votre Freebox, votre contrôleur UniFi et le scanner réseau, sans passer par l'interface web.

## Sommaire

- [Modèle de sécurité](#modèle-de-sécurité)
- [1. Créer un jeton d'accès](#1-créer-un-jeton-daccès)
- [2. Connecter un client](#2-connecter-un-client)
- [Outils disponibles](#outils-disponibles)
- [Exemples](#exemples)
- [Derrière un reverse proxy](#derrière-un-reverse-proxy)
- [Désactiver MCP](#désactiver-mcp)

## Modèle de sécurité

| Couche | Rôle |
|---|---|
| **Réseau local uniquement** | Les requêtes ne sont acceptées que depuis les réseaux privés (RFC 1918), la boucle locale et Tailscale (`100.64.0.0/10`). Le point d'accès n'est pas fait pour être publié derrière un reverse proxy. |
| **Jeton bearer dédié** | Les jetons MCP sont distincts de la session web (JWT) et des [jetons d'API](../docs/API-TOKENS.md) REST en lecture seule. Chaque type est refusé sur le point d'accès de l'autre (401). |
| **Jetons nommés, expiration facultative** | Créez un jeton par client ou par appareil, chacun avec son nom et sa durée de vie, et révoquez-les un par un. |
| **Niveau d'accès** | Un jeton est soit **complet** (par défaut), soit en **lecture seule**, modifiable à tout moment depuis la liste des jetons. Un jeton en lecture seule ne voit que les outils de lecture, et tout outil d'écriture ajouté dans une future version lui reste bloqué. |
| **Réglage par outil** | Un administrateur peut activer ou désactiver chaque outil pour un jeton donné. Les changements s'appliquent immédiatement aux sessions ouvertes. |
| **Aucune écriture destructive** | Les outils d'écriture ne suppriment jamais de données. Certains sont perturbants par nature (un redémarrage coupe brièvement la connexion), et leur description le précise. |

L'onglet **MCP** du panneau d'administration indique si MCP est activé, l'URL du point d'accès, les sessions actives, ainsi que l'état et la dernière utilisation de chaque jeton.

## 1. Créer un jeton d'accès

**Depuis l'interface web (recommandé) :** Paramètres > MCP > Général > **Nouveau jeton**. Donnez-lui un nom, choisissez une durée de vie (ou illimitée), puis copiez le jeton. Il n'est affiché qu'une seule fois : si vous le perdez, révoquez-le et créez-en un nouveau. Passez-le en lecture seule, ou réglez finement chaque outil, depuis la liste des jetons.

**En ligne de commande**, quand le panneau d'administration est inaccessible :

```bash
# Docker (nom de conteneur par défaut : "mynetwork")
docker exec -it -u node mynetwork node_modules/.bin/tsx scripts/mcp-token.ts

# Développement local (npm run dev, sans conteneur)
npm run mcp:token
```

Chaque exécution en ligne de commande crée un nouveau jeton nommé `CLI`, sans expiration, sans toucher aux jetons créés depuis l'interface. L'option `-u node` est obligatoire dans Docker : [MCP_DEV_SETUP.md](MCP_DEV_SETUP.md) explique pourquoi.

## 2. Connecter un client

Le serveur utilise le transport MCP standard **Streamable HTTP** à l'adresse :

```
http://<LAN-IP>:<PORT>/api/mcp
```

Remplacez `<LAN-IP>` et `<PORT>` par l'adresse locale de votre serveur et le port du dashboard (7505 par défaut), et `<token>` par le jeton obtenu à l'étape 1.

### Claude Code (CLI)

```bash
claude mcp add --transport http mynetwork http://<LAN-IP>:<PORT>/api/mcp \
  --header "Authorization: Bearer <token>"
```

Ou dans le fichier `.mcp.json` d'un projet :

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

Les offres payantes (Pro, Max, Team, Enterprise) peuvent l'ajouter dans **Settings > Connectors**, qui gère nativement Streamable HTTP.

Avec l'offre gratuite, ou avec tout client qui ne gère que stdio, passez par la passerelle [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) dans `claude_desktop_config.json` :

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

### Autres clients

Tout client MCP compatible Streamable HTTP (Cursor, Continue, agents construits sur le SDK MCP...) n'a besoin que de l'URL et de l'en-tête `Authorization` ci-dessus. Pour les clients limités à stdio, utilisez la même passerelle `mcp-remote`.

## Outils disponibles

### Freebox

| Outil | Type | Description |
|---|---|---|
| `freebox_get_system_info` | lecture | Matériel et firmware, mise à jour disponible |
| `freebox_get_connection_status` | lecture | État du WAN, débit, adresses IP |
| `freebox_get_wifi_status` | lecture | État global du WiFi, mode du filtrage MAC |
| `freebox_get_wifi_stations` | lecture | Appareils connectés en WiFi |
| `freebox_get_lan_hosts` | lecture | Hôtes vus sur le réseau local |
| `freebox_get_dhcp_config` | lecture | Réglages du serveur DHCP |
| `freebox_get_dhcp_leases` | lecture | Baux dynamiques et statiques |
| `freebox_get_switch_ports` | lecture | État des ports du switch |
| `freebox_get_call_log` | lecture | Journal des appels |
| `freebox_get_contacts` | lecture | Contacts téléphoniques |
| `freebox_set_wifi_enabled` | écriture | Activer ou couper le WiFi |
| `freebox_toggle_wifi_bss` | écriture | Activer ou désactiver un BSS précis |
| `freebox_add_dhcp_static_lease` | écriture | Ajouter un bail DHCP statique |
| `freebox_reboot` | écriture, perturbant | Redémarrer la Freebox |

### UniFi

| Outil | Type | Description |
|---|---|---|
| `unifi_get_sites` | lecture | Sites du contrôleur |
| `unifi_get_system_info` | lecture | Informations sur le contrôleur et la passerelle |
| `unifi_get_devices` | lecture | Points d'accès, switches, passerelles |
| `unifi_get_clients` | lecture | Clients connectés |
| `unifi_get_wlans` | lecture | Réseaux WiFi |
| `unifi_get_network_config` | lecture | Réseaux et VLAN |
| `unifi_get_port_forwarding_rules` | lecture | Règles de redirection de ports |
| `unifi_get_bandwidth_report` | lecture | Rapport de bande passante |
| `unifi_get_top_traffic` | lecture | Clients les plus consommateurs |
| `unifi_block_client` / `unifi_unblock_client` | écriture | Bloquer ou débloquer un client |
| `unifi_set_wlan_enabled` | écriture | Activer ou désactiver un WLAN |
| `unifi_restart_device` | écriture, perturbant | Redémarrer un équipement UniFi |

### Scanner réseau

| Outil | Type | Description |
|---|---|---|
| `scan_get_stats` | lecture | Statistiques des scans |
| `scan_get_devices` | lecture | Appareils découverts |
| `scan_get_device_by_ip` | lecture | Un appareil à partir de son IP |
| `scan_get_machine_details` | lecture | Détails complets d'une machine (toutes sources) |
| `scan_get_blacklist` | lecture | IP en liste noire |
| `scan_trigger_scan` | écriture | Lancer un scan du réseau |
| `scan_rescan_ip` | écriture | Rescanner une seule IP |
| `scan_add_manual_ip` | écriture | Ajouter une IP à la main |
| `scan_update_hostname` | écriture | Renommer un hôte |
| `scan_blacklist_add` / `scan_blacklist_remove` | écriture | Gérer la liste noire |

## Exemples

Les valeurs ci-dessous sont données à titre d'illustration.

**Freebox, lecture : quels appareils sont en WiFi**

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

**UniFi, écriture : bloquer un client**

```
> unifi_block_client { "mac": "AA:BB:CC:77:88:99" }
```

```json
{ "success": true, "result": { "mac": "AA:BB:CC:77:88:99", "blocked": true } }
```

## Derrière un reverse proxy

Le contrôle « réseau local » se fonde sur l'adresse du pair TCP et ignore `X-Forwarded-For` par défaut. Si un reverse proxy est le seul chemin vers l'application et que vous voulez contrôler l'adresse réelle du client, déclarez le proxy dans `MCP_TRUSTED_PROXIES` (IPv4 ou CIDR, séparés par des virgules) :

```yaml
environment:
  MCP_TRUSTED_PROXIES: 172.18.0.1
```

Ce réglage s'applique aussi aux jetons d'API REST et à l'export Prometheus.

## Désactiver MCP

MCP est activé par défaut. Définissez `MCP_ENABLED=false` dans l'environnement du conteneur pour couper complètement le point d'accès.
