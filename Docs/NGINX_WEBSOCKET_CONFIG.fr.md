# Reverse proxy Nginx et WebSockets

[English](NGINX_WEBSOCKET_CONFIG.md) | **Français** | [Retour au README](../README.fr.md)

MynetworK pousse les données en direct par des WebSockets servis sur le même port que l'interface web (port `3000` du conteneur, publié sur l'hôte en `DASHBOARD_PORT`, `7505` dans les exemples). Derrière un reverse proxy, celui-ci doit transmettre l'upgrade WebSocket, sinon les widgets en direct restent vides.

| Point d'accès | Contenu | Accès |
|---|---|---|
| `/ws/connection` | État de la connexion Freebox et événements | tout utilisateur connecté |
| `/ws/unifi` | Données UniFi en direct (débit, top clients) | tout utilisateur connecté |
| `/ws/logs` | Logs du serveur en direct | administrateurs seulement |

Le navigateur ouvre la socket sur la même origine que la page (`wss://` quand la page est servie en HTTPS) et envoie son jeton de session dans le paramètre `?token=`. Le serveur répond `401` sans jeton valide, `403` sur `/ws/logs` pour un non-administrateur et `404` sur un chemin `/ws/` inconnu.

## Problème

Sans les en-têtes d'upgrade, la console du navigateur affiche :

```
WebSocket connection to 'wss://mynetwork.example.com/ws/connection' failed: Invalid frame header
[WS Client] Disconnected: 1006
```

## Solution

Un seul `location /` suffit : il couvre l'interface, l'API et `/ws/*`. Le bloc `map` (dans le contexte `http`, par exemple en haut du fichier du site) n'envoie `Connection: upgrade` que pour les requêtes WebSocket et laisse les requêtes normales propres.

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    server_name mynetwork.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    http2 on;   # nginx >= 1.25.1 ; sur les versions plus anciennes : "listen 443 ssl http2;"
    server_name mynetwork.example.com;

    ssl_certificate     /etc/ssl/certs/mynetwork.crt;
    ssl_certificate_key /etc/ssl/private/mynetwork.key;

    location / {
        proxy_pass http://192.168.1.150:7505;   # IP de l'hôte et DASHBOARD_PORT
        proxy_http_version 1.1;

        # Upgrade WebSocket (obligatoire)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # En-têtes standards
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Garder les sockets inactives ouvertes (le défaut de 60 s les ferme)
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }
}
```

Une variante en HTTP simple, commentée, se trouve dans [nginx.example.conf](nginx.example.conf).

**Nginx Proxy Manager :** sur le proxy host, activer **Websockets Support** (onglet Details). Rien d'autre à faire.

**`PUBLIC_URL`** (facultatif) : l'adresse publique, par exemple `https://mynetwork.example.com`. Elle ne sert qu'aux URL affichées dans les logs de démarrage ; le navigateur se connecte toujours à l'origine d'où la page a été chargée.

## Sécurité

- **Jeton dans l'URL :** le jeton de session passe dans la query string du WebSocket, il finit donc dans le log d'accès du proxy. Garder ce log privé, ou utiliser pour `/ws/` un `log_format` sans `$request_uri`.
- **Points d'accès réservés au LAN :** le MCP (`/api/mcp`), les jetons d'API REST et l'export Prometheus n'acceptent que les clients du réseau local. Par défaut l'application regarde l'adresse TCP du pair, qui est le proxy lui-même (adresse privée) : tout client passé par le proxy paraît donc local. Si le proxy est publié sur Internet, déclarer son adresse dans `MCP_TRUSTED_PROXIES` pour que la vraie adresse du client (lue dans `X-Forwarded-For`) soit contrôlée. Voir [MCP : derrière un reverse proxy](MCP.fr.md#derrière-un-reverse-proxy).

## Vérification

1. Tester et recharger nginx : `sudo nginx -t && sudo systemctl reload nginx`
2. Dans les outils de développement du navigateur, onglet **Réseau**, filtre **WS** : `/ws/connection` doit afficher le statut `101 Switching Protocols`.
3. Depuis n'importe quelle machine, vérifier que l'upgrade arrive jusqu'à l'application (sans jeton, la réponse attendue est `401 Unauthorized` ; toute autre réponse, souvent `404`, veut dire que le proxy n'a pas transmis l'upgrade) :
   ```bash
   curl -i -N https://mynetwork.example.com/ws/connection \
     -H "Connection: Upgrade" -H "Upgrade: websocket" \
     -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=="
   ```
4. Erreurs côté proxy : `sudo tail -f /var/log/nginx/error.log`
