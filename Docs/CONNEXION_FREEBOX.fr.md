# Connexion Freebox et gestion des sessions

[English](CONNEXION_FREEBOX.md) | **Français** | [Retour au README](../README.fr.md)

Ce document explique comment MynetworK s'appaire avec une Freebox, comment la session Freebox est maintenue, ce qui se passe quand elle expire, et où le jeton d'appairage est rangé.

---

## 🔌 Appairer MynetworK avec la Freebox

L'appairage se fait une seule fois, depuis l'interface web, par un administrateur :

1. Ouvrez le menu utilisateur (avatar, en haut à droite) → **Administration** → onglet **Plugins**
2. Activez l'interrupteur **Actif** de la carte **Freebox**
3. La fenêtre de connexion Freebox s'ouvre d'elle-même :
   - choisissez **mafreebox.freebox.fr** (par défaut) ou **IP Locale** (ex. `192.168.1.254`, alors jointe en `http://`)
   - cliquez sur **Enregistrer l'application**
4. Un message apparaît sur l'écran LCD de la Freebox : sélectionnez **Oui** avec les flèches et validez
5. Une fois l'autorisation accordée, la fenêtre affiche **Se connecter** : la session s'ouvre et la fenêtre se ferme

Ensuite, dans Freebox OS (**Paramètres** → **Gestion des accès** → **Applications**), sélectionnez **MynetworK Dashboard** et accordez la permission **Modification des réglages de la Freebox**. Sans elle, MynetworK affiche l'avertissement « Permission manquante » sur la page Plugins et certaines fonctions (modification des réglages, historique RRD, statistiques étendues) ne sont pas disponibles.

Si le jeton n'est plus valide (application supprimée dans Freebox OS, fichier de jeton perdu), la fenêtre propose **Réinitialiser et ré-enregistrer** : le jeton enregistré est supprimé pour pouvoir refaire l'appairage.

> L'URL de la Freebox n'accepte que `mafreebox.freebox.fr` ou une adresse IP privée (192.168.x.x, 10.x.x.x, 172.16 à 31.x.x) ; tout autre hôte est refusé.

---

## 🔐 Système de session Freebox

### Architecture

Le système de session Freebox fonctionne en deux étapes :

1. **Enregistrement de l'application** (`app_token`)
   - Fait une seule fois, via `POST /api/auth/register` (le bouton « Enregistrer l'application »)
   - Stocké dans un fichier de jeton (voir [Où est rangé le jeton](#-où-est-rangé-le-jeton))
   - Conservé entre les redémarrages

2. **Ouverture de session** (`session_token`)
   - Via `POST /api/auth/login`, puis automatiquement par le serveur
   - Gardé en mémoire uniquement
   - Expire après une période d'inactivité, d'où le keep-alive ci-dessous

Toutes les routes `/api/auth/*` gèrent l'appairage Freebox (pas la connexion des utilisateurs MynetworK) et exigent un compte administrateur.

### Flux de connexion

```
1. Démarrage du serveur : initializeAllPlugins() démarre chaque plugin activé
   ↓
2. FreeboxPlugin.start() : relit l'app_token depuis le fichier de jeton
   ↓
3. Pas enregistré → arrêt ici (appairage nécessaire)
   ↓
4. checkSession() → si invalide, login() ouvre une nouvelle session
   ↓
5. Démarrage du keep-alive (toutes les 2 minutes)
   et du WebSocket natif Freebox (API v8+)
```

Un `POST /api/auth/login` réussi depuis l'interface redémarre aussi le plugin (s'il est activé), ce qui relance le keep-alive.

---

## 🔄 Keep-alive et renouvellement automatique

La session est maintenue et renouvelée à trois niveaux :

1. **Keep-alive** (`FreeboxPlugin.startKeepAlive()`), toutes les 2 minutes tant que le plugin est activé et enregistré :
   - session valide → requête légère (`getSystemInfo()`) pour la garder active
   - session expirée, ou requête de keep-alive en échec → `login()`
   - plugin désactivé ou jeton supprimé → le keep-alive s'arrête de lui-même

2. **Couche API** (`server/services/freeboxApi.ts`) : quand la Freebox répond `auth_required` ou `invalid_session`, la requête déclenche une reconnexion partagée, puis elle est rejouée une fois. Après un renouvellement en échec, la tentative suivante attend 30 secondes, pour qu'un jeton révoqué ne provoque pas une connexion à chaque requête.

3. **`getStats()`** : s'il n'y a aucune session, elle en ouvre une avant de récupérer les données.

### Code

```typescript
// server/plugins/freebox/FreeboxPlugin.ts (simplifié)
private startKeepAlive(): void {
    this.keepAliveInterval = setInterval(async () => {
        if (!this.isEnabled() || !this.apiService.isRegistered()) {
            this.stopKeepAlive();
            return;
        }
        const isLoggedIn = await this.apiService.checkSession();
        if (!isLoggedIn) {
            await this.apiService.login(); // Automatic reconnection
        } else {
            await this.apiService.getSystemInfo(); // Session keep-alive
        }
    }, this.KEEP_ALIVE_INTERVAL_MS); // 2 minutes
}
```

---

## 📊 Récupération des stats

### Méthode `getStats()`

La méthode `getStats()` de `FreeboxPlugin` :

1. **Refuse de s'exécuter** si le plugin est désactivé, non configuré ou non enregistré (erreur)
2. **Ouvre une session** si aucune n'est ouverte
3. **Récupère les données en trois groupes**, chacun avec `Promise.allSettled`, pour ne pas surcharger les modèles lents (Revolution) :
   - état de la connexion et infos système
   - configuration DHCP, baux dynamiques et baux statiques
   - hôtes du LAN, règles de redirection de ports et BSS Wi‑Fi
4. **Garde le résultat en cache 10 secondes** (partagé par tous les appelants) ; le cache est vidé dès qu'une écriture passe par l'API Freebox
5. **Mutualise les appels simultanés** : un second appelant réutilise la requête en cours

### Qu'est-ce qui s'affiche sans session ?

- Si la session ne peut pas être ouverte, `getStats()` renvoie des **stats minimales** (aucun appareil, pas de DHCP, pas de redirection de ports). Ces réponses minimales ne sont jamais mises en cache.
- Si la session expire pendant les appels, les données DHCP et de redirection de ports sont **retirées** de la réponse.
- Le DHCP et la redirection de ports n'apparaissent donc jamais sans session valide. Si vous les voyez encore, ce sont des données déjà affichées par le frontend avant la perte de la session.

---

## 💾 Où est rangé le jeton

Le chemin du fichier `app_token` est déterminé par `server/config.ts`, dans cet ordre :

| Cas | Chemin |
|-----|--------|
| `FREEBOX_TOKEN_FILE` est défini | sa valeur (le `docker-compose.yml` fourni met `/app/data/freebox_token.json`) |
| `NODE_ENV=development` (`npm run dev`) | `data/freebox_token.json` à la racine du projet |
| Exécution sous Docker (répertoire de travail `/app`) | `/app/data/freebox_token.json` |
| Tout autre cas | `.freebox_token` à la racine du projet |

Sous Docker, gardez le volume `./data:/app/data` : sans lui, le jeton est perdu à chaque recréation du conteneur et l'appairage est à refaire.

Les autres variables Freebox (`FREEBOX_HOST`, `FREEBOX_API_VERSION`, `v14` par défaut, `FREEBOX_APP_ID`...) sont décrites dans [VARIABLES_ENVIRONNEMENT.fr.md](VARIABLES_ENVIRONNEMENT.fr.md).

---

## 🐛 Développement et production

Le plugin se comporte de la même façon en développement (`npm run dev`) et sous Docker : au démarrage du serveur, **seuls les plugins activés sont démarrés**, et seul un plugin démarré fait tourner le keep-alive. Les différences viennent de l'environnement :

- **Fichier de jeton** : le dev utilise `data/freebox_token.json`, Docker `/app/data/freebox_token.json`. Un jeton appairé dans un environnement n'est pas vu par l'autre, sauf si le même fichier est partagé.
- **Base de données** : dans une base de dev neuve, le plugin Freebox est désactivé ; activez son interrupteur **Actif** dans **Administration** → **Plugins**.
- **Une application par jeton** : chaque appairage crée une application dans Freebox OS. Si le dev et la production utilisent des jetons différents, les deux apparaissent dans **Gestion des accès** → **Applications**.

---

## 🔍 Diagnostic

### Plugin démarré et connecté

```bash
docker logs <conteneur> 2>&1 | grep FreeboxPlugin
# Attendu au démarrage (chaque ligne est précédée de l'heure) :
[FreeboxPlugin] Is registered: true
[FreeboxPlugin] Plugin started successfully
```

`Is registered: false` signifie qu'il faut appairer (voir [Appairer](#-appairer-mynetwork-avec-la-freebox)).

### Renouvellement de session

```bash
# Journalisé au niveau info :
[FreeboxPlugin] Session expired, renewing...
[FreeboxAPI] Session expired, renewing...
[FreeboxAPI] Session renewal failed: ...
```

Les lignes détaillées (`Starting session keep-alive (every 2 min)`, `Session renewed successfully`) sont au niveau debug : activez les logs de debug dans **Administration** → **Logs** pour les voir.

### État du plugin et de la session par l'API

```bash
GET /api/plugins/freebox   # enabled, configured, connectionStatus
GET /api/auth/check        # isRegistered, isLoggedIn, permissions (admin seulement)
```

---

## 📝 Recommandations

1. Gardez le plugin Freebox **activé** : le keep-alive ne tourne que pour un plugin activé
2. Sous Docker, gardez le volume `./data` pour que le jeton survive aux mises à jour du conteneur
3. Après avoir supprimé l'application dans Freebox OS, utilisez **Réinitialiser et ré-enregistrer** plutôt que de modifier le fichier de jeton à la main

---

## 🔗 Références

- `server/plugins/freebox/FreeboxPlugin.ts` : logique du plugin (démarrage, keep-alive, stats)
- `server/services/freeboxApi.ts` : client de l'API Freebox (fichier de jeton, connexion, renouvellement de session)
- `server/services/freeboxNativeWebSocket.ts` : événements natifs Freebox (API v8+)
- `server/services/pluginManager.ts` : gestionnaire de plugins
- `server/routes/auth.ts` : routes d'appairage et de session Freebox (`/api/auth/*`)
- `server/config.ts` : chemin du fichier de jeton et variables Freebox
- `src/components/modals/LoginModal.tsx` : fenêtre de connexion Freebox
