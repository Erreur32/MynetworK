# Nginx reverse proxy and WebSockets

**English** | [Français](NGINX_WEBSOCKET_CONFIG.fr.md) | [Back to README](../README.md)

MynetworK pushes live data over WebSockets served on the same port as the web UI (container port `3000`, published on the host as `DASHBOARD_PORT`, `7505` in the examples). Behind a reverse proxy, the proxy must forward the WebSocket upgrade, otherwise the live widgets stay empty.

| Endpoint | Content | Access |
|---|---|---|
| `/ws/connection` | Freebox connection status and events | any logged-in user |
| `/ws/unifi` | UniFi live data (bandwidth, top clients) | any logged-in user |
| `/ws/logs` | Live server logs | admins only |

The browser opens the socket on the same origin as the page (`wss://` when the page is served over HTTPS) and sends its session token as a `?token=` query parameter. The server answers `401` without a valid token, `403` on `/ws/logs` for a non-admin, and `404` on an unknown `/ws/` path.

## Problem

Without the upgrade headers, the browser console shows:

```
WebSocket connection to 'wss://mynetwork.example.com/ws/connection' failed: Invalid frame header
[WS Client] Disconnected: 1006
```

## Solution

A single `location /` is enough: it covers the UI, the API and `/ws/*`. The `map` block (in the `http` context, for example at the top of the site file) sends `Connection: upgrade` only for WebSocket requests and keeps normal requests clean.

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
    http2 on;   # nginx >= 1.25.1; on older versions use "listen 443 ssl http2;"
    server_name mynetwork.example.com;

    ssl_certificate     /etc/ssl/certs/mynetwork.crt;
    ssl_certificate_key /etc/ssl/private/mynetwork.key;

    location / {
        proxy_pass http://192.168.1.150:7505;   # host IP and DASHBOARD_PORT
        proxy_http_version 1.1;

        # WebSocket upgrade (required)
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # Standard headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Keep idle sockets open (the default 60s closes them)
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }
}
```

A plain HTTP variant, with comments, is in [nginx.example.conf](nginx.example.conf).

**Nginx Proxy Manager:** on the proxy host, enable **Websockets Support** (Details tab). Nothing else is needed.

**`PUBLIC_URL`** (optional): set it to the public address, for example `https://mynetwork.example.com`. It is only used for the URLs printed in the startup logs; the browser always connects to the origin it was loaded from.

## Security notes

- **Token in the URL:** the session token travels in the WebSocket query string, so it ends up in the proxy access log. Keep that log private, or use a `log_format` without `$request_uri` for `/ws/`.
- **LAN-only endpoints:** MCP (`/api/mcp`), REST API tokens and the Prometheus export accept only clients from the local network. By default the app checks the TCP peer, which is the proxy itself (a private address), so every client coming through the proxy looks local. If the proxy is published on the Internet, list its address in `MCP_TRUSTED_PROXIES` so the real client address (from `X-Forwarded-For`) is checked instead. See [MCP: behind a reverse proxy](MCP.md#behind-a-reverse-proxy).

## Verification

1. Test and reload nginx: `sudo nginx -t && sudo systemctl reload nginx`
2. In the browser developer tools, **Network** tab, filter **WS**: `/ws/connection` must show status `101 Switching Protocols`.
3. From any machine, check that the upgrade reaches the app (a `401 Unauthorized` is the expected answer without a token; any other answer, often `404`, means the proxy did not forward the upgrade):
   ```bash
   curl -i -N https://mynetwork.example.com/ws/connection \
     -H "Connection: Upgrade" -H "Upgrade: websocket" \
     -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=="
   ```
4. Errors on the proxy side: `sudo tail -f /var/log/nginx/error.log`
