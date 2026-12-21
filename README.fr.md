<div align="center">

<img src="src/icons/logo_mynetwork.svg" alt="MynetworK" width="96" height="96" />

# MynetworK

**Dashboard réseau multi-sources : Freebox, UniFi et scanner réseau au même endroit.**

![MynetworK](https://img.shields.io/badge/MynetworK-0.13.18-111827?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-PRODUCTION-374151?style=for-the-badge)
[![GHCR](https://img.shields.io/badge/GHCR-mynetwork-0ea5e9?style=for-the-badge&logo=docker&logoColor=white)](https://github.com/Erreur32/MynetworK/pkgs/container/mynetwork)
![License](https://img.shields.io/badge/License-MIT-111827?style=for-the-badge)

![React](https://img.shields.io/badge/React-19-111827?style=for-the-badge&logo=react&logoColor=38bdf8)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-111827?style=for-the-badge&logo=typescript&logoColor=60a5fa)
![Docker](https://img.shields.io/badge/Docker-Ready-1f2937?style=for-the-badge&logo=docker&logoColor=38bdf8)

[![OSSF Scorecard](https://img.shields.io/ossf-scorecard/github.com/Erreur32/MynetworK?style=for-the-badge&label=Scorecard)](https://scorecard.dev/viewer/?uri=github.com/Erreur32/MynetworK)
[![CodeQL](https://img.shields.io/badge/CodeQL-active-brightgreen?style=for-the-badge&logo=github)](https://github.com/Erreur32/MynetworK/security/code-scanning)
[![SonarCloud](https://img.shields.io/sonar/quality_gate/Erreur32_MynetworK?server=https%3A%2F%2Fsonarcloud.io&style=for-the-badge&logo=sonarcloud&logoColor=white&label=Sonar)](https://sonarcloud.io/summary/overall?id=Erreur32_MynetworK)
[![Snyk](https://img.shields.io/github/actions/workflow/status/Erreur32/MynetworK/snyk.yml?branch=main&style=for-the-badge&logo=snyk&label=Snyk)](https://github.com/Erreur32/MynetworK/actions/workflows/snyk.yml)

[English](README.md) | **Français**

[Démarrage rapide](#démarrage-rapide) · [Fonctionnalités](#fonctionnalités) · [Documentation](#documentation) · [MCP](#serveur-mcp) · [Home Assistant](#home-assistant)

<sub>Propulsé par</sub><br/>
<img src="img-capture/free-sas.png" alt="Freebox" height="32" />
&nbsp;&nbsp;
<img src="img-capture/ubiquiti-networks.svg" alt="Ubiquiti UniFi" height="32" />

</div>

---

![Dashboard MynetworK](https://github.com/Erreur32/MynetworK/blob/main/img-capture/dashboard.png?raw=true)

## Vue d'ensemble

**MynetworK** réunit les données de votre réseau domestique ou de petit bureau dans un seul dashboard auto-hébergé :

- **Freebox** : gestion complète des Ultra, Delta et Pop via l'API officielle Freebox OS.
- **UniFi** : équipements, clients, trafic, menaces et WAN, depuis un contrôleur local ou l'API Site Manager.
- **Scan réseau** : découverte de tous les appareils du LAN, avec détection du fabricant, historique et latence.

Il tourne dans un seul conteneur Docker, stocke tout en local dans SQLite et n'envoie rien à l'extérieur.

## Fonctionnalités

| | |
|---|---|
| 📊 **Dashboard unifié** | Vue en direct de toutes les sources, graphiques en WebSocket |
| 🔌 **Plugins** | Freebox, UniFi et scan réseau, chacun activé et configuré séparément |
| 🗺️ **Topologie** | Graphe interactif du réseau, exportable en PNG, SVG ou PDF |
| 🔎 **Recherche IP** | Tout ce qu'on sait d'une adresse IP ou MAC sur une seule page |
| 👥 **Utilisateurs et rôles** | Admin, user et viewer, avec un journal d'activité complet |
| 🤖 **Serveur MCP** | Un client IA (Claude, Cursor...) interroge et pilote votre réseau |
| 🔑 **Jetons API** | Accès REST en lecture seule pour d'autres services, plus les exports Prometheus et InfluxDB |
| 🌐 **Anglais et français** | Au choix depuis l'en-tête |

Détail par source : **[Docs/FEATURES.fr.md](Docs/FEATURES.fr.md)**

<details>
<summary>🖼️ <strong>Plus de captures</strong></summary>

![Recherche IP](https://github.com/Erreur32/MynetworK/blob/main/img-capture/search_ip.png?raw=true)

![Scan réseau](https://github.com/Erreur32/MynetworK/blob/main/img-capture/Scan_network.png?raw=true)

![Onglet UniFi](https://github.com/Erreur32/MynetworK/blob/main/img-capture/unifi_tab.png?raw=true)

![Topologie](https://github.com/Erreur32/MynetworK/blob/main/img-capture/mynetwork_topology.png?raw=true)

</details>

## Démarrage rapide

**1. Créez un fichier `.env`** avec un secret robuste (obligatoire : sans lui, le serveur ne démarre pas) :

```bash
echo "JWT_SECRET=$(openssl rand -base64 32)" > .env
chmod 600 .env
```

**2. Créez un `docker-compose.yml` :**

```yaml
services:
  mynetwork:
    image: ghcr.io/erreur32/mynetwork:latest
    container_name: mynetwork
    restart: unless-stopped
    ports:
      - "${DASHBOARD_PORT:-7505}:3000"
    environment:
      JWT_SECRET: ${JWT_SECRET}
      FREEBOX_HOST: ${FREEBOX_HOST:-mafreebox.freebox.fr}
      FREEBOX_TOKEN_FILE: /app/data/freebox_token.json
      HOST_ROOT_PATH: /host
    volumes:
      - ./data:/app/data
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /etc/hostname:/host/etc/hostname:ro
      - /etc/hosts:/host/etc/hosts:ro
    cap_drop: [ALL]
    cap_add: [NET_RAW, NET_ADMIN, SETUID, SETGID]
```

**3. Lancez-le :**

```bash
docker compose up -d
```

**4. Connectez-vous** sur `http://<IP-DU-SERVEUR>:7505` avec `admin` / `admin123`, **changez le mot de passe tout de suite**, puis activez vos sources dans la page **Plugins**.

Healthcheck, reverse proxy, fichier `.conf`, rotation du secret et toutes les variables : **[Docs/INSTALLATION.fr.md](Docs/INSTALLATION.fr.md)**

## Serveur MCP

MynetworK intègre un serveur [Model Context Protocol](https://modelcontextprotocol.io) natif : un client IA comme Claude Code ou Claude Desktop peut lire les données Freebox, UniFi et du scan, et lancer quelques actions sans risque (bloquer un client, couper le WiFi, lancer un scan).

- **LAN uniquement**, avec un jeton dédié par client, une expiration au choix et un mode lecture seule.
- Des outils de lecture et d'écriture pour la Freebox, UniFi et le scanner ; aucun ne supprime de données.

```bash
claude mcp add --transport http mynetwork http://<IP-LAN>:7505/api/mcp \
  --header "Authorization: Bearer <jeton>"
```

Jetons, tous les clients, la liste complète des outils et des exemples : **[Docs/MCP.fr.md](Docs/MCP.fr.md)**

## Home Assistant

Une version dédiée et complète existe sous forme d'add-on Home Assistant, compatible Ingress :

[![Add-on Home Assistant](https://img.shields.io/badge/Home%20Assistant-Add--on-41C483?style=for-the-badge&logo=homeassistant&logoColor=white)](https://github.com/Erreur32/HA_mynetwork)

## Documentation

| Sujet | Français | English |
|---|---|---|
| Installation et configuration | [INSTALLATION.fr.md](Docs/INSTALLATION.fr.md) | [INSTALLATION.md](Docs/INSTALLATION.md) |
| Fonctionnalités en détail | [FEATURES.fr.md](Docs/FEATURES.fr.md) | [FEATURES.md](Docs/FEATURES.md) |
| Serveur MCP | [MCP.fr.md](Docs/MCP.fr.md) | [MCP.md](Docs/MCP.md) |
| Jetons API REST en lecture seule | | [API-TOKENS.md](docs/API-TOKENS.md) |
| Sécurité et dépendances | [DEPENDENCIES.fr.md](Docs/DEPENDENCIES.fr.md) | [DEPENDENCIES.md](Docs/DEPENDENCIES.md) |
| Connexion Freebox | [CONNEXION_FREEBOX.fr.md](Docs/CONNEXION_FREEBOX.fr.md) | [CONNEXION_FREEBOX.md](Docs/CONNEXION_FREEBOX.md) |
| Configuration UniFi | [CONFIGURATION_UNIFI.fr.md](Docs/CONFIGURATION_UNIFI.fr.md) | [CONFIGURATION_UNIFI.md](Docs/CONFIGURATION_UNIFI.md) |
| Variables d'environnement | [VARIABLES_ENVIRONNEMENT.fr.md](Docs/VARIABLES_ENVIRONNEMENT.fr.md) | [VARIABLES_ENVIRONNEMENT.md](Docs/VARIABLES_ENVIRONNEMENT.md) |
| Nginx et WebSocket | [NGINX_WEBSOCKET_CONFIG.fr.md](Docs/NGINX_WEBSOCKET_CONFIG.fr.md) | [NGINX_WEBSOCKET_CONFIG.md](Docs/NGINX_WEBSOCKET_CONFIG.md) |
| Dépannage en production | [TROUBLESHOOTING_PROD.fr.md](Docs/TROUBLESHOOTING_PROD.fr.md) | [TROUBLESHOOTING_PROD.md](Docs/TROUBLESHOOTING_PROD.md) |
| Réinitialisation complète | [RESET_DOCKER_PROD.fr.md](Docs/RESET_DOCKER_PROD.fr.md) | [RESET_DOCKER_PROD.md](Docs/RESET_DOCKER_PROD.md) |
| Notes de version | | [CHANGELOG.md](CHANGELOG.md) |

Tous les guides : [Docs/README.md](Docs/README.md).

## Architecture

| Couche | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind, Zustand, react-i18next |
| Backend | Node.js, Express 5, TypeScript, WebSockets |
| Stockage | SQLite (better-sqlite3) dans le volume `./data` |
| Extensibilité | Système de plugins : [server/plugins/GUIDE_PLUGINS.md](server/plugins/GUIDE_PLUGINS.md) |

## Sécurité

Authentification JWT avec secret obligatoire, bcrypt, rôles, limitation de débit, protection contre la force brute, conteneur durci (`cap_drop: ALL`, utilisateur non root, pas de socket Docker) et une CI avec CodeQL, Snyk, SonarCloud et dependency review. Détails : [Docs/DEPENDENCIES.fr.md](Docs/DEPENDENCIES.fr.md).

Une faille ? Merci de la signaler en privé, comme indiqué dans [SECURITY.md](SECURITY.md).

## Contribuer

Les contributions sont les bienvenues. Merci de :

- suivre le style existant (TypeScript partout, indentation de 4 espaces, camelCase, commentaires en anglais) ;
- ajouter les clés de traduction dans `src/locales/en` et `src/locales/fr` ;
- lancer `npx tsc` et `npm run build` avant d'ouvrir une pull request ;
- documenter les nouvelles fonctionnalités.

Développement : `npm install`, puis `npm run dev` (client et serveur sur le port 3003).

## Licence

[MIT](LICENSE)

## Remerciements

- **[FreeboxOS-Ultra-Dashboard](https://github.com/HGHugo/FreeboxOS-Ultra-Dashboard)** de [HGHugo](https://github.com/HGHugo), le projet dont MynetworK est parti. Un grand merci.
- [Free](https://www.free.fr) et le [SDK Freebox](https://dev.freebox.fr) pour l'API ouverte.
- [Ubiquiti](https://www.ui.com) pour UniFi.
- La communauté open source derrière les bibliothèques utilisées ici.
