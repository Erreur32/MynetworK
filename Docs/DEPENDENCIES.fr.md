# Sécurité et dépendances

[English](DEPENDENCIES.md) | **Français** | [Retour au README](../README.fr.md)

MynetworK tourne entièrement sur votre machine et ne communique qu'avec les équipements que vous configurez (Freebox, contrôleur UniFi, votre réseau local). Il n'envoie jamais rien à l'extérieur.

Pour signaler une vulnérabilité, consultez [SECURITY.md](../SECURITY.md) : merci de passer par un avis de sécurité privé GitHub, pas par une issue publique.

## Sommaire

- [Sécurité de l'application](#sécurité-de-lapplication)
- [Durcissement du conteneur](#durcissement-du-conteneur)
- [Chaîne d'approvisionnement](#chaîne-dapprovisionnement)
- [Dépendances backend](#dépendances-backend)
- [Dépendances frontend](#dépendances-frontend)
- [Confidentialité](#confidentialité)

## Sécurité de l'application

| Domaine | Mesure |
|---|---|
| **Authentification** | JWT signé avec un `JWT_SECRET` obligatoire, mots de passe hachés avec bcrypt, jetons révoqués conservés dans SQLite entre les redémarrages |
| **Autorisations** | Rôles (admin, user, viewer) ; les scans réseau et l'administration exigent le rôle admin ; secrets masqués pour les non-administrateurs |
| **Protection contre les abus** | Limitation de débit (globale, scans, par jeton, WebSocket), protection contre la force brute, liste noire d'IP |
| **HTTP** | En-têtes de sécurité via `helmet` (CSP, X-Frame-Options...), CORS strict |
| **Entrées** | Validation partagée des IP, plages et noms d'hôte ; les commandes shell passent par `execFile()` avec des tableaux d'arguments, jamais par une chaîne shell |
| **Accès machine** | MCP, les jetons d'API et l'export Prometheus sont limités au réseau local et à Tailscale ; les jetons MCP et d'API sont distincts, à portée limitée et révocables |
| **Traçabilité** | Chaque action est journalisée avec l'utilisateur, le plugin et le niveau |

## Durcissement du conteneur

- `cap_drop: ALL`, puis seuls `NET_RAW`, `NET_ADMIN` (scanner), `SETUID` et `SETGID` (abandon des privilèges) sont rajoutés.
- L'application tourne sous l'utilisateur non privilégié `node`.
- Aucun montage de la racine de l'hôte ni du socket Docker (retirés en v0.7.80) ; les métriques de l'hôte proviennent de `/proc`, `/sys` et de deux fichiers de `/etc`, montés en lecture seule.
- Ni `npm` ni `npx` dans l'image d'exécution, pour réduire la surface d'attaque.
- Aucun accès sortant à Internet n'est nécessaire au fonctionnement.

## Chaîne d'approvisionnement

| Outil | Rôle |
|---|---|
| **Dependabot** | Alertes de sécurité et pull requests de correction |
| **Snyk** | Analyse des dépendances à chaque pull request et à chaque push sur `main` |
| **CodeQL** | Analyse statique (GitHub code scanning) |
| **SonarCloud** | Qualité du code et barrière de sécurité à chaque pull request et à chaque push sur `main` |
| **Claude Code security review** | Revue de sécurité de chaque pull request |
| **Dependency review** | Bloque les pull requests qui ajoutent des dépendances vulnérables |
| **OpenSSF Scorecard** | Bonnes pratiques de sécurité du dépôt |
| **`npm run security:cve`** | Scan local des CVE (cve-lite + OSV), échoue sur les failles critiques |

`package-lock.json` est commité. L'image Docker est construite par GitHub Actions à partir d'un commit tagué et publiée sur GHCR : vous pouvez donc remonter de ce qui tourne jusqu'à son code source.

## Dépendances backend

| Paquet | Usage | Remarques |
|---|---|---|
| `express` | Serveur HTTP | |
| `helmet` | En-têtes de sécurité | Défense en profondeur |
| `express-rate-limit` | Limitation de débit de l'API et des routes d'écriture | Compatible IPv6 |
| `compression` | Réponses gzip | |
| `cors` | Règles CORS | Valeurs par défaut restrictives |
| `bcrypt` | Hachage des mots de passe | |
| `jsonwebtoken` | Émission et vérification des JWT | |
| `better-sqlite3` | Base de données locale (réglages, sessions, scans, topologie) | Stockée dans le volume `./data` : sauvegardez-la |
| `node-cron` | Scans planifiés et rafraîchissement de la topologie | Local uniquement |
| `ws` | WebSockets pour les mises à jour en direct | Même port que HTTP |
| `@modelcontextprotocol/sdk` | Serveur MCP | Réseau local uniquement |

## Dépendances frontend

| Paquet | Usage | Remarques |
|---|---|---|
| `react` / `react-dom` | Interface | |
| `react-router-dom` | Routage côté client | |
| `zustand` | Gestion d'état | |
| `i18next` / `react-i18next` | Anglais et français | |
| `recharts` | Graphiques du dashboard | Embarque des modules `d3-*` |
| `@xyflow/react` | Graphe interactif de la topologie | Embarque `d3-zoom`, `d3-drag`... |
| `dagre` | Disposition en arbre de la topologie | |
| `html-to-image` / `jspdf` | Export PNG, SVG et PDF de la topologie | Navigateur uniquement |
| `leaflet` + `leaflet.markercluster` | Carte des menaces | |
| `react-markdown` + `remark-gfm` | Changelog intégré à l'application | Contenu assaini |
| `lucide-react` | Icônes | |
| `sonner` | Notifications toast | |

La liste complète se trouve dans [`package.json`](../package.json).

## Confidentialité

- **Aucune télémétrie** : aucun paquet n'appelle de serveur tiers pendant le fonctionnement de l'application.
- **Les exports restent locaux** : les fichiers PNG, SVG et PDF sont générés dans votre navigateur et jamais envoyés ailleurs.
- **Les instantanés de topologie** ne contiennent que les données déjà visibles par vos plugins activés.
