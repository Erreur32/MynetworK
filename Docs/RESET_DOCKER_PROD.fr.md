# Réinitialisation complète de la production Docker

[English](RESET_DOCKER_PROD.md) | **Français** | [Retour au README](../README.fr.md)

Comment repartir d'un état propre avec l'image de production. Les commandes se lancent depuis le dossier qui contient `docker-compose.yml`.

## Où sont les données

Tout l'état est dans le dossier `./data` de l'hôte (montage vers `/app/data`), pas dans un volume Docker nommé :

| Fichier | Contenu |
|---|---|
| `dashboard.db` (+ `dashboard.db-wal`, `dashboard.db-shm`) | Base SQLite : utilisateurs, réglages des plugins, jetons d'API et MCP, historique, logs |
| `freebox_token.json` | Jeton d'application Freebox (appairage) |
| `oui.txt` | Base des fabricants IEEE pour le scan réseau (retéléchargée automatiquement) |

`docker compose down -v` n'efface **pas** ce dossier : seul le fait de déplacer ou supprimer `./data` réinitialise l'application. Le fichier `.env` (avec `JWT_SECRET`) est à part et survit à la réinitialisation.

## Procédure

### 1. Arrêter le conteneur

```bash
docker compose down
```

### 2. Mettre les données de côté

Déplacer le dossier sert à la fois de sauvegarde et de remise à zéro, et se défait facilement :

```bash
mv data data.bak-$(date +%Y%m%d-%H%M%S)
```

### 3. Vérifier `.env`

```bash
cat .env
```

Il doit contenir au moins `JWT_SECRET` (le serveur refuse de démarrer sans lui). Si le fichier manque :

```bash
cat > .env << EOF
JWT_SECRET=$(openssl rand -base64 32)
DASHBOARD_PORT=7505
EOF
```

Garder un `JWT_SECRET` existant : il n'en faut un nouveau que si l'ancien a fuité.

### 4. Récupérer la dernière image et démarrer

```bash
docker compose pull
docker compose up -d
```

Docker crée un `./data` vide, et l'entrypoint le donne à l'utilisateur `node`.

### 5. Vérifier les logs

```bash
docker logs -f mynetwork
```

Sur une base vide, le serveur crée le compte administrateur par défaut (`admin` / `admin123`, sauf si `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` sont définis). Se connecter et **changer le mot de passe tout de suite**.

## Version à copier-coller

```bash
docker compose down
mv data data.bak-$(date +%Y%m%d-%H%M%S)
grep -q '^JWT_SECRET=' .env || echo "JWT_SECRET=$(openssl rand -base64 32)" >> .env
docker compose pull
docker compose up -d
docker logs -f mynetwork
```

## Après la réinitialisation

```bash
docker compose ps                         # mynetwork doit passer "healthy" (environ 40 s)
curl http://localhost:7505/api/health     # {"status":"ok","version":"..."}
ls -la data/                              # dashboard.db appartient à l'utilisateur node (UID 1000)
```

Ensuite, dans l'interface web :
1. **Utilisateurs :** seul l'administrateur par défaut existe ; recréer les autres comptes.
2. **Freebox :** refaire l'appairage (un nouveau jeton d'application est à valider sur l'écran de la Freebox). Voir [CONNEXION_FREEBOX.fr.md](CONNEXION_FREEBOX.fr.md).
3. **UniFi et scan réseau :** réactiver et reconfigurer les plugins sur la page **Plugins**.
4. **Jetons d'API et MCP :** les anciens n'existent plus ; en créer de nouveaux et mettre à jour les clients.

## Restaurer une sauvegarde

```bash
docker compose down
mv data data.reset-$(date +%Y%m%d-%H%M%S)   # mettre de côté les données neuves
mv data.bak-AAAAMMJJ-HHMMSS data             # remettre la sauvegarde en place
docker compose up -d
```

Pour sauvegarder sans réinitialiser, arrêter d'abord le conteneur (SQLite garde les écritures récentes dans `dashboard.db-wal`), puis copier tout le dossier :

```bash
docker compose stop
tar czf mynetwork-data-$(date +%Y%m%d-%H%M%S).tar.gz data
docker compose start
```
