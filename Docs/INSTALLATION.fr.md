# Installation et configuration

[English](INSTALLATION.md) | **Français** | [Retour au README](../README.fr.md)

## Sommaire

- [Prérequis](#prérequis)
- [Docker Compose](#docker-compose)
- [Le fichier `.env` et `JWT_SECRET`](#le-fichier-env-et-jwt_secret)
- [Première connexion](#première-connexion)
- [Mise à jour](#mise-à-jour)
- [Fichier de configuration externe (facultatif)](#fichier-de-configuration-externe-facultatif)
- [Reverse proxy (Nginx)](#reverse-proxy-nginx)
- [Variables d'environnement](#variables-denvironnement)

## Prérequis

- Docker et Docker Compose
- Un accès réseau local à votre Freebox et/ou à votre contrôleur UniFi

## Docker Compose

Créez un fichier `docker-compose.yml` :

```yaml
services:
  mynetwork:
    image: ghcr.io/erreur32/mynetwork:latest
    container_name: mynetwork
    restart: unless-stopped

    ports:
      # Port du dashboard sur l'hôte (par défaut : 7505)
      - "${DASHBOARD_PORT:-7505}:3000"

    environment:
      # Obligatoire, aucune valeur de repli en production (voir plus bas)
      JWT_SECRET: ${JWT_SECRET}

      CONFIG_FILE_PATH: ${CONFIG_FILE_PATH:-/app/config/mynetwork.conf}
      FREEBOX_HOST: ${FREEBOX_HOST:-mafreebox.freebox.fr}
      FREEBOX_TOKEN_FILE: /app/data/freebox_token.json

      # Métriques de l'hôte (montages en lecture seule ci-dessous)
      HOST_ROOT_PATH: ${HOST_ROOT_PATH:-/host}

      # Seulement avec un reverse proxy
      # PUBLIC_URL: https://dashboard.example.com

    volumes:
      # Données persistantes : base SQLite, jeton Freebox, base des fabricants
      - ./data:/app/data
      # Métriques de l'hôte, en lecture seule : CPU, RAM, réseau, table ARP, nom d'hôte
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /etc/hostname:/host/etc/hostname:ro
      - /etc/hosts:/host/etc/hosts:ro

    # Moindre privilège : tout retirer, ne rajouter que ce dont le scanner a besoin
    cap_drop:
      - ALL
    cap_add:
      - NET_RAW    # ping, ARP
      - NET_ADMIN  # table ARP
      - SETUID     # l'entrypoint bascule sur l'utilisateur "node"
      - SETGID

    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
```

Puis démarrez-le :

```bash
docker compose up -d
docker compose logs -f     # suivre les logs
```

Le dashboard est accessible sur `http://localhost:7505` depuis l'hôte, ou sur `http://<SERVER-IP>:7505` depuis le réseau local.

> [!IMPORTANT]
> **Depuis la v0.7.80**, les montages `/:/host:ro` et `docker.sock` ont été retirés pour des raisons de sécurité. Si vous mettez à jour depuis une version plus ancienne, consultez le [CHANGELOG](../CHANGELOG.md#0780---2026-04-15) pour la migration.

## Le fichier `.env` et `JWT_SECRET`

`JWT_SECRET` signe et vérifie chaque jeton de connexion. Quiconque le connaît peut forger un jeton valide et obtenir un accès administrateur complet. **Il est obligatoire : le serveur refuse de démarrer sans lui.**

Docker Compose lit un fichier `.env` placé à côté de `docker-compose.yml` :

```bash
# 1. Générer un secret robuste (32 octets ou plus)
openssl rand -base64 32

# 2. Créer .env
cat > .env <<'EOF'
JWT_SECRET=paste_the_generated_secret_here
DASHBOARD_PORT=7505
FREEBOX_HOST=mafreebox.freebox.fr
# PUBLIC_URL=https://mynetwork.example.com
EOF

# 3. Restreindre l'accès au fichier
chmod 600 .env
```

Sous Windows PowerShell, générez le secret avec :

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

Pour utiliser un autre fichier, indiquez-le explicitement : `docker compose --env-file .env.production up -d`.

### Vérifier qu'il est bien pris en compte

Si le conteneur s'arrête juste après son démarrage, consultez les logs :

```bash
docker compose logs mynetwork | grep -i jwt_secret
```

*« JWT_SECRET environment variable is required »* signifie que la variable n'est pas arrivée jusqu'au conteneur : vérifiez que `.env` se trouve bien à côté de `docker-compose.yml`, ou passez-le avec `--env-file`.

### Bonnes pratiques

- Au moins 32 caractères (64 recommandés), issus d'un générateur aléatoire, jamais un mot de passe.
- Un secret par instance, et des secrets différents pour le développement et la production.
- Ne jamais commiter `.env` ; utilisez un gestionnaire de secrets pour les déploiements sensibles.

### Rotation

1. Générez un nouveau secret et remplacez-le dans `.env`.
2. Redémarrez : `docker compose up -d --force-recreate`.
3. Tous les utilisateurs doivent se reconnecter : les jetons existants sont invalidés.

Changez-le régulièrement (tous les 6 à 12 mois), ou immédiatement si vous soupçonnez une fuite.

## Première connexion

1. Ouvrez le dashboard.
2. Connectez-vous avec `admin` / `admin123` (modifiables avec `DEFAULT_ADMIN_USERNAME` et `DEFAULT_ADMIN_PASSWORD` avant le premier démarrage).
3. **Changez le mot de passe immédiatement.**
4. Activez et configurez vos sources depuis la page **Plugins** : [Freebox](CONNEXION_FREEBOX.fr.md), [UniFi](CONFIGURATION_UNIFI.fr.md), scan réseau.

## Mise à jour

```bash
docker compose pull
docker compose up -d
```

La version en cours s'affiche dans le pied de page de l'interface et dans les logs du conteneur au démarrage. Les données de `./data` sont conservées d'une mise à jour à l'autre ; sauvegardez-les comme n'importe quelle base de données.

## Fichier de configuration externe (facultatif)

La configuration peut aussi être placée dans un fichier `.conf`, pratique pour la versionner ou la copier d'une instance à l'autre.

1. Créez-le à partir de l'exemple :
   ```bash
   cp config/mynetwork.conf.example config/mynetwork.conf
   ```
2. Montez-le en lecture seule :
   ```yaml
   volumes:
     - ./config/mynetwork.conf:/app/config/mynetwork.conf:ro
   ```
3. Au démarrage, si le fichier existe, il est importé dans la base de données ; sinon, la configuration actuelle y est exportée.

Points d'accès de l'API (admin) : `GET /api/config/export`, `POST /api/config/import`, `GET /api/config/file`, `POST /api/config/sync`.

## Reverse proxy (Nginx)

Sans reverse proxy, rien à faire : l'application répond sur le port publié.

Avec un reverse proxy, définissez `PUBLIC_URL` sur l'adresse publique (pas celle du conteneur), et transmettez les WebSockets :

```yaml
environment:
  PUBLIC_URL: https://mynetwork.example.com
```

```nginx
server {
    listen 80;
    server_name mynetwork.example.com;

    location / {
        proxy_pass http://192.168.1.150:7505;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

- Exemple complet HTTP/HTTPS : [nginx.example.conf](nginx.example.conf)
- Détails sur les WebSockets : [NGINX_WEBSOCKET_CONFIG.fr.md](NGINX_WEBSOCKET_CONFIG.fr.md)
- MCP, les jetons d'API et l'export Prometheus sont limités au réseau local. Si le proxy est le seul chemin vers l'application, voir `MCP_TRUSTED_PROXIES` dans le [guide MCP](MCP.fr.md#derrière-un-reverse-proxy).

## Variables d'environnement

Les plus courantes :

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `JWT_SECRET` | aucune (obligatoire) | Signe les jetons de connexion |
| `DASHBOARD_PORT` | `7505` | Port publié sur l'hôte |
| `PUBLIC_URL` | vide | URL publique derrière un reverse proxy |
| `FREEBOX_HOST` | `mafreebox.freebox.fr` | Adresse de la Freebox |
| `TZ` | `Europe/Paris` | Fuseau horaire des logs et des tâches planifiées |
| `HOST_IP` | détectée automatiquement | IP de l'hôte affichée dans l'interface et les logs |
| `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` | `admin` / `admin123` | Premier compte administrateur, créé une seule fois |
| `MCP_ENABLED` | `true` | Active ou désactive le point d'accès MCP |
| `MCP_TRUSTED_PROXIES` | vide | Proxies dont le `X-Forwarded-For` est pris en compte pour le contrôle « réseau local » |

Liste complète : [VARIABLES_ENVIRONNEMENT.fr.md](VARIABLES_ENVIRONNEMENT.fr.md). Problèmes en production : [TROUBLESHOOTING_PROD.fr.md](TROUBLESHOOTING_PROD.fr.md), réinitialisation complète : [RESET_DOCKER_PROD.fr.md](RESET_DOCKER_PROD.fr.md).
