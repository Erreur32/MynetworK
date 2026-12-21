# Variables d'environnement

[English](VARIABLES_ENVIRONNEMENT.md) | **Français** | [Retour au README](../README.fr.md)

Toutes les variables lues par le serveur, avec leur valeur par défaut et leur effet. Pour une première installation, seule `JWT_SECRET` est obligatoire : voir [INSTALLATION.fr.md](INSTALLATION.fr.md).

## Sommaire

- [D'où viennent les variables](#doù-viennent-les-variables)
- [Essentiel](#essentiel)
- [Réseau et reverse proxy](#réseau-et-reverse-proxy)
- [Freebox](#freebox)
- [Scan réseau](#scan-réseau)
- [MCP et accès machine](#mcp-et-accès-machine)
- [Métriques de l'hôte et Docker](#métriques-de-lhôte-et-docker)
- [Home Assistant](#home-assistant)
- [Débogage et développement](#débogage-et-développement)
- [Modes d'exécution](#modes-dexécution)

## D'où viennent les variables

Avec Docker Compose, de la plus prioritaire à la moins prioritaire :

1. Les variables exportées dans le shell qui lance `docker compose`.
2. Le fichier `.env` placé à côté de `docker-compose.yml` (lu automatiquement), ou celui passé avec `--env-file`.
3. Les valeurs par défaut écrites dans le compose (`${VAR:-défaut}`).

Seules les variables listées sous `environment:` arrivent dans le conteneur. Hors Docker (`npm run dev`), le serveur lit le `.env` à la racine du projet via `dotenv`.

> [!WARNING]
> Ne commitez jamais `.env` : il contient `JWT_SECRET`.

## Essentiel

| Variable | Défaut | Effet |
|---|---|---|
| `JWT_SECRET` | aucun, **obligatoire** | Signe les jetons de connexion. Sans elle, le serveur refuse de démarrer. À générer avec `openssl rand -base64 32`. |
| `JWT_EXPIRES_IN` | `7d` | Durée de session, utilisée si aucune valeur n'est fixée dans Administration > Sécurité. |
| `DEFAULT_ADMIN_USERNAME` | `admin` | Premier compte administrateur, créé seulement si la table des utilisateurs est vide. |
| `DEFAULT_ADMIN_PASSWORD` | `admin123` | Son mot de passe : à changer dès la première connexion. |
| `DEFAULT_ADMIN_EMAIL` | `admin@localhost` | Son e-mail. |
| `TZ` | `Europe/Paris` (compose) | Fuseau horaire des logs et des tâches planifiées. |
| `CONFIG_FILE_PATH` | `/app/config/mynetwork.conf` | Fichier `.conf` facultatif, voir [INSTALLATION.fr.md](INSTALLATION.fr.md#fichier-de-configuration-externe-facultatif). |
| `DATABASE_PATH` | `data/dashboard.db` | Fichier de la base SQLite. |
| `LANGUAGE`, `THEME` | `fr`, `dark` | Valeurs écrites à la première génération du fichier `.conf`. |

## Réseau et reverse proxy

| Variable | Défaut | Effet |
|---|---|---|
| `DASHBOARD_PORT` | `7505` | Port publié sur l'hôte (compose seulement ; dans le conteneur, l'app écoute sur 3000). |
| `PORT` / `SERVER_PORT` | `3000` en production, `3003` en développement | Port d'écoute du serveur. À laisser tel quel sous Docker. |
| `PUBLIC_URL` (alias `DASHBOARD_URL`) | vide | URL publique quand l'app est derrière un reverse proxy. Réglable aussi dans Administration > Général. |
| `HOST_IP` | détectée | IP de l'hôte affichée dans l'interface et les logs, si la détection depuis le conteneur se trompe. |
| `SHOW_PORTS` | `true` | `false` masque les ports dans les URL affichées au démarrage. |
| `REQUIRE_HTTPS` | `false` | Indicateur renvoyé par les réglages de sécurité ; il n'impose pas HTTPS à lui seul. |

## Freebox

| Variable | Défaut | Effet |
|---|---|---|
| `FREEBOX_HOST` | `mafreebox.freebox.fr` | Nom d'hôte de la Freebox. |
| `FREEBOX_URL` | `https://<FREEBOX_HOST>` | URL complète de l'API, prioritaire sur `FREEBOX_HOST`. |
| `FREEBOX_LOCAL_IP` | `192.168.1.254` | Adresse LAN de la Freebox. |
| `FREEBOX_TOKEN_FILE` | `/app/data/freebox_token.json` sous Docker | Emplacement du jeton d'appairage. À garder dans le volume `data`. |
| `FREEBOX_API_VERSION` | `v14` | Version de l'API Freebox OS. |
| `FREEBOX_APP_ID`, `FREEBOX_APP_NAME`, `FREEBOX_APP_VERSION`, `FREEBOX_DEVICE_NAME` | `fr.mynetwork.dashboard`, ... | Identité affichée sur la Freebox à l'appairage. Changer `FREEBOX_APP_ID` impose un nouvel appairage. |

Détails de l'appairage : [CONNEXION_FREEBOX.fr.md](CONNEXION_FREEBOX.fr.md).

## Scan réseau

| Variable | Défaut | Effet |
|---|---|---|
| `DEFAULT_SCAN_RANGE` | `192.168.1.0/24` | Plage proposée par défaut pour les scans (modifiable dans l'interface). |
| `DEFAULT_PING_TARGET` | `8.8.8.8` | Cible de latence par défaut. |

## MCP et accès machine

| Variable | Défaut | Effet |
|---|---|---|
| `MCP_ENABLED` | `true` | `false` coupe le point d'accès `/api/mcp`. |
| `MCP_TRUSTED_PROXIES` | vide | Liste IPv4 ou CIDR des reverse proxies dont le `X-Forwarded-For` est cru par les contrôles « LAN uniquement » (MCP, jetons API, export Prometheus). Vide : l'adresse TCP du pair est utilisée. Voir [MCP.fr.md](MCP.fr.md#derrière-un-reverse-proxy). |

## Métriques de l'hôte et Docker

| Variable | Défaut | Effet |
|---|---|---|
| `HOST_ROOT_PATH` | `/host` | Où sont montés en lecture seule `/proc`, `/sys` et les fichiers `/etc` de l'hôte. |
| `CONTAINER_NAME` | auto | Nom du conteneur affiché au démarrage. |
| `GITHUB_TOKEN` | vide | Facultatif, relève la limite GitHub de la vérification des mises à jour. |

## Home Assistant

| Variable | Défaut | Effet |
|---|---|---|
| `INGRESS_MODE` / `ADDON_INGRESS` | non défini | `1` quand l'app tourne en add-on Home Assistant derrière Ingress (posé par l'add-on). |

## Débogage et développement

| Variable | Effet |
|---|---|
| `NODE_ENV` | `production` dans l'image ; `development` avec `npm run dev`. |
| `DEBUG`, `DEBUG_VERBOSE`, `DEBUG_SYSTEM` | `true` pour des logs système détaillés. |
| `DEBUG_UPGRADE` | `true` pour journaliser les demandes d'upgrade WebSocket. |
| `VITE_PORT` | Port du serveur Vite (développement seulement). |
| `MOCK_FREEBOX_MODEL` | Force le modèle de Freebox détecté (développement seulement). |

## Modes d'exécution

| | `npm run dev` | `docker compose` (production) |
|---|---|---|
| Lance | Node.js et Vite sur l'hôte | L'image GHCR |
| Variables | `.env` à la racine + shell | `environment:` du compose, alimenté par `.env` |
| Ports | Vite sur `5173`, API sur `3003` | Hôte `7505` vers conteneur `3000` |

`docker-compose.local.yml` construit l'image en local depuis le `Dockerfile`, pour tester une modification dans un conteneur.
