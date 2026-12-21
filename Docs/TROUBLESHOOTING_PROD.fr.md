# Dépannage de la production Docker

[English](TROUBLESHOOTING_PROD.md) | **Français** | [Retour au README](../README.fr.md)

Problèmes courants avec l'image de production (`ghcr.io/erreur32/mynetwork`) et leurs solutions. Les commandes supposent le nom de conteneur par défaut `mynetwork` et se lancent depuis le dossier qui contient `docker-compose.yml`.

## Premières vérifications

```bash
docker compose ps                                                # état et santé (healthy / unhealthy)
docker logs --tail 100 mynetwork                                 # dernières lignes de log
curl http://localhost:7505/api/health                            # {"status":"ok","version":"..."}
```

Remplacer `7505` par votre `DASHBOARD_PORT`. Le health check intégré appelle `/api/health` dans le conteneur toutes les 30 secondes.

---

## 1. Le conteneur redémarre en boucle

### Symptôme
`docker compose ps` affiche `Restarting`, et les logs contiennent :

```
JWT_SECRET environment variable is required. Generate one with: openssl rand -base64 32
```

### Cause
`JWT_SECRET` est obligatoire : le serveur refuse de démarrer sans lui.

### Solution
Le mettre dans le fichier `.env` à côté de `docker-compose.yml`, puis recréer le conteneur :

```bash
echo "JWT_SECRET=$(openssl rand -base64 32)" >> .env
docker compose up -d
```

Garder ensuite la même valeur : la changer déconnecte tous les utilisateurs.

---

## 2. WebSocket "Invalid frame header"

### Symptôme
```
WebSocket connection to 'wss://mynetwork.example.com/ws/connection' failed: Invalid frame header
[WS Client] Disconnected: 1006
```

### Cause
Le reverse proxy ne transmet pas l'upgrade WebSocket.

### Solution
Ajouter au proxy les en-têtes d'upgrade (`Upgrade`, `Connection`) et des timeouts longs, ou activer **Websockets Support** dans Nginx Proxy Manager. Configuration complète et test `curl` : [NGINX_WEBSOCKET_CONFIG.fr.md](NGINX_WEBSOCKET_CONFIG.fr.md).

Une socket refusée en `401` veut dire que la session a expiré (se reconnecter) ; un `403` sur `/ws/logs` veut dire que le compte n'est pas administrateur.

---

## 3. UniFi ne fonctionne pas

Le plugin UniFi a deux modes, au choix sur la page **Plugins** :
- **Controller** (local) : URL, identifiant, mot de passe et site (`default` si vide).
- **Site Manager** (cloud) : une clé d'API créée sur `unifi.ui.com`.

### Diagnostic

```bash
# 1. Messages UniFi dans les logs
docker logs mynetwork 2>&1 | grep -i unifi

# 2. Contrôleur joignable depuis le conteneur ? (curl et wget sont dans l'image)
docker exec mynetwork curl -sk -o /dev/null -w "%{http_code}\n" https://192.168.1.1:8443
docker exec mynetwork curl -sk -o /dev/null -w "%{http_code}\n" https://192.168.1.1   # UniFi OS (UDM, Cloud Key Gen2)

# 3. Réglages enregistrés, sans le mot de passe ni la clé d'API
docker exec -u node mynetwork node -e "const db=require('better-sqlite3')('/app/data/dashboard.db',{readonly:true});const r=db.prepare(\"SELECT enabled,settings FROM plugin_configs WHERE plugin_id='unifi'\").get();if(!r){console.log('not configured')}else{const s=JSON.parse(r.settings);console.log({enabled:r.enabled,apiMode:s.apiMode,url:s.url,site:s.site,username:s.username})}"
```

Les réglages UniFi sont dans la base SQLite (`./data/dashboard.db`), pas dans des variables d'environnement. Le bouton **Tester** des réglages du plugin (page Plugins) est la vérification de bout en bout la plus rapide.

### Causes possibles

| Cause | Signe | Correction |
|---|---|---|
| Contrôleur injoignable depuis le conteneur | l'étape 2 expire, mais fonctionne depuis l'hôte | Vérifier le pare-feu du contrôleur (autoriser l'IP de l'hôte Docker), ou essayer `network_mode: host` (voir plus bas) |
| Erreur SSL/TLS | `SSL/TLS error detected` dans les logs | Utiliser l'URL exacte du contrôleur ; essayer `http://` si le contrôleur l'accepte |
| Mauvais type de contrôleur | connexion refusée avec les bons identifiants | Les consoles UniFi OS répondent sur le port `443`, le contrôleur classique sur `8443` |
| Site Manager sans clé d'API | `Site Manager mode selected but API key is missing` | Coller la clé d'API dans les réglages du plugin |

---

## 4. Scan réseau : pas d'adresse MAC ni de fabricant

Le conteneur a besoin des capacités `NET_RAW` et `NET_ADMIN` pour le ping, `arping` et `ip neigh` (elles sont dans le `docker-compose.yml` par défaut ; les retirer casse le scan).

Dans le réseau **bridge** par défaut, le conteneur ne peut pas envoyer lui-même de requêtes ARP sur le LAN : il lit donc la table ARP de l'hôte par le montage `/proc` en lecture seule (`/host/proc/net/arp`). Les appareils avec lesquels l'hôte n'a pas échangé récemment peuvent rester sans adresse MAC.

Pour une détection complète des MAC et des fabricants, et quand le contrôleur UniFi ou la Freebox sont difficiles à joindre depuis le bridge, passer en réseau hôte :

```yaml
services:
  mynetwork:
    # ...
    network_mode: host   # retirer la section "ports:"
```

Avec `network_mode: host`, le mappage de ports est ignoré : l'application écoute directement sur le port `3000` de l'hôte, il faut donc y pointer le navigateur et le reverse proxy.

---

## 5. Ce que le conteneur ne peut pas faire (voulu)

Depuis la v0.7.80, le conteneur n'a plus accès au socket Docker ni au montage `/:/host`. Il ne voit que `/proc`, `/sys`, `/etc/hostname` et `/etc/hosts` de l'hôte, en lecture seule. En conséquence :
- le widget Système n'affiche ni l'occupation des disques de l'hôte ni la version de Docker (retiré exprès, ce n'est pas un bug) ;
- le conteneur tourne avec `cap_drop: ALL` plus `NET_RAW`, `NET_ADMIN`, `SETUID` et `SETGID` (les deux dernières permettent à l'entrypoint de corriger le propriétaire de `./data` puis de passer à l'utilisateur `node`).

---

## 6. Lancer une commande dans le conteneur

L'application tourne sous l'utilisateur `node`, et `npm`/`npx` sont retirés de l'image d'exécution. Utiliser `node` ou `tsx` directement, en tant que `node` :

```bash
docker exec -it -u node mynetwork sh
docker exec -u node mynetwork node_modules/.bin/tsx scripts/mcp-token.ts   # exemple : jeton MCP en ligne de commande
```

Passer par `node` compte pour tout ce qui écrit dans `/app/data` : un fichier créé là en root n'est plus modifiable par l'application jusqu'au prochain redémarrage.

---

## Liste de contrôle

- [ ] `JWT_SECRET` défini dans `.env`, conteneur `healthy` dans `docker compose ps`
- [ ] `curl http://localhost:7505/api/health` répond `"status":"ok"`
- [ ] Le reverse proxy transmet les WebSockets ([NGINX_WEBSOCKET_CONFIG.fr.md](NGINX_WEBSOCKET_CONFIG.fr.md))
- [ ] Logs UniFi vérifiés : `docker logs mynetwork 2>&1 | grep -i unifi`
- [ ] Contrôleur UniFi joignable depuis le conteneur (`docker exec mynetwork curl -k ...`)
- [ ] Le bouton **Tester** du plugin UniFi réussit
