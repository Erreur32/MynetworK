# Configuration du contrôleur UniFi pour MynetworK

[English](CONFIGURATION_UNIFI.md) | **Français** | [Retour au README](../README.fr.md)

Ce guide explique comment relier le plugin UniFi de MynetworK à votre contrôleur UniFi (Network Application classique ou passerelle UniFi OS comme UDM / UCG).

---

## 📋 Table des matières

1. [Prérequis](#prérequis)
2. [Création d'un utilisateur local UniFi (IMPORTANT)](#création-dun-utilisateur-local-unifi-important)
3. [Configuration du plugin dans MynetworK](#configuration-du-plugin-dans-mynetwork)
4. [Test de connexion](#test-de-connexion)
5. [Dépannage](#dépannage)

---

## Prérequis

Avant de commencer, vérifiez que vous disposez de :

- ✅ Un contrôleur UniFi joignable depuis la machine (ou le conteneur) qui fait tourner MynetworK
- ✅ Des droits administrateur sur le contrôleur UniFi
- ✅ L'URL complète du contrôleur (ex. `https://192.168.1.100:8443` pour un contrôleur classique, `https://192.168.1.1` pour une passerelle UniFi OS)
- ✅ Le nom du site UniFi (généralement `default`)
- ✅ Un compte administrateur dans MynetworK (la configuration des plugins est réservée aux admins)

---

## Création d'un utilisateur local UniFi (IMPORTANT)

### ⚠️ Pourquoi utiliser un utilisateur local ?

**Il est fortement recommandé d'utiliser un compte LOCAL plutôt qu'un compte cloud UniFi (Ubiquiti SSO)** :

- ✅ **Pas de souci de 2FA** : les comptes cloud exigent en général une MFA, à laquelle MynetworK ne peut pas répondre ; la connexion est alors refusée
- ✅ **Plus fiable** : un compte local parle directement à l'API du contrôleur, sans dépendre des services cloud
- ✅ **Plus sûr** : vous gardez la maîtrise complète des identifiants

### 📝 Étapes pour créer un utilisateur local

Les noms exacts des menus changent selon la version de UniFi Network ; le principe reste le même.

1. **Connectez-vous à l'interface web de votre contrôleur UniFi** (ex. `https://192.168.1.100:8443` ou `https://unifi.example.com`)

2. **Ouvrez la gestion des administrateurs**
   - Versions récentes : **Settings** → **Admins & Users** (sur UniFi OS : **UniFi OS Settings** → **Admins & Users**)
   - Anciennes versions : **Settings** → **Administration** → **Administrators**

3. **Créez un nouvel administrateur**
   - Cliquez sur **Add Admin** (ou **+ Add Administrator**)
   - Choisissez **Restrict to local access only** (ou le type de compte **Local**, jamais **Cloud** / **SSO**)

4. **Configurez l'utilisateur**
   - **Username** : un nom simple (ex. `mynetwork`, `api-user`)
   - **Password** : un mot de passe fort et unique
   - **Role** : un rôle administrateur (**Super Admin** / **Full Management** selon la version), pour que tous les équipements, clients et statistiques soient lisibles
   - **Authentification à deux facteurs** : désactivée pour cet utilisateur

5. **Enregistrez et testez**
   - Cliquez sur **Add** (ou **Save**)
   - Connectez-vous à l'interface web du contrôleur avec ces identifiants pour vérifier qu'ils fonctionnent

### 🔒 Bonnes pratiques de sécurité

- Utilisez un utilisateur dédié à MynetworK, avec un mot de passe unique
- Révoquez cet utilisateur si vous n'utilisez plus MynetworK
- Le mot de passe est stocké dans la base de MynetworK (volume `data/`) et n'est jamais renvoyé aux utilisateurs non admins : protégez ce volume et ses sauvegardes

---

## Configuration du plugin dans MynetworK

### 1. Accéder à la configuration

1. Connectez-vous à MynetworK avec un compte administrateur
2. Ouvrez le menu utilisateur (votre avatar, en haut à droite) et cliquez sur **Administration**
3. Sélectionnez l'onglet **Plugins**
4. Repérez la carte **UniFi Controller**
5. Cliquez sur l'icône **Configurer** (⚙️) de la carte

### 2. Remplir le formulaire de configuration

La fenêtre **Configuration UniFi Controller** s'ouvre. Remplissez les champs suivants.

#### Mode de connexion

- **Controller Local (URL/User/Pass)** : API locale du contrôleur (contrôleur classique ou passerelle UniFi OS). Ce guide couvre ce mode.
- **Site Manager API (Clé API)** : API cloud UniFi (`api.ui.com`). Seul le champ **Clé API Site Manager** s'affiche ; créez la clé sur [unifi.ui.com/api](https://unifi.ui.com/api).

#### URL du Contrôleur UniFi

- **Format** : `https://IP_OU_DOMAINE[:PORT]`
- **Exemples** :
  - Contrôleur classique (Network Application auto-hébergée ou Cloud Key) : `https://192.168.1.100:8443`
  - Passerelle UniFi OS (UDM, UDM Pro, UCG...) : `https://192.168.1.1` (port 443)
  - Derrière un domaine : `https://unifi.example.com:8443`

⚠️ **Important** :
- Indiquez toujours le protocole (`http://` ou `https://`), sinon le formulaire refuse l'URL
- Indiquez le port quand ce n'est pas 443 (les contrôleurs classiques utilisent `8443`)
- MynetworK détecte seul le type de déploiement : il essaie d'abord la connexion UniFi OS (`/api/auth/login`), puis la connexion classique (`/api/login`)
- Les certificats auto-signés sont acceptés pour le contrôleur local (aucun certificat à installer)

#### Nom d'utilisateur / Mot de passe

- L'utilisateur local créé plus haut
- L'icône 👁️ affiche ou masque le mot de passe

#### Site UniFi

- **Valeur par défaut** : `default`
- Avec plusieurs sites, saisissez l'**identifiant** du site, pas son nom affiché. C'est la partie qui suit `/site/` dans l'URL du contrôleur quand ce site est ouvert (ex. `https://192.168.1.100:8443/manage/site/abc123de/dashboard` donne `abc123de`) ; le premier site s'appelle toujours `default`

### 3. Tester la connexion

Avant d'enregistrer, testez la connexion :

1. Cliquez sur **Tester** (« Tester la connexion sans sauvegarder ») : les valeurs du formulaire sont essayées sans être enregistrées
2. Si le test réussit, un message vert « Connexion réussie ! Vous pouvez maintenant sauvegarder. » s'affiche
3. S'il échoue, un message rouge donne le détail de l'erreur : voir [Dépannage](#dépannage)

### 4. Enregistrer la configuration

1. Cliquez sur **Sauvegarder** : la configuration est enregistrée, la connexion est testée à nouveau, puis la fenêtre se ferme
2. Activez l'interrupteur **Actif** de la carte UniFi s'il est éteint
3. La carte affiche alors **Connecté** (badge vert), avec le type de déploiement (UniFiOS Gateway, Network Controller ou Site Manager) et le nombre d'équipements

---

## Test de connexion

### Vérifier le statut de connexion

1. **Sur la carte du plugin** (Administration → Plugins) :
   - Badge vert **Connecté** : le plugin est activé et connecté
   - Badge jaune **Non connecté** : le plugin est activé mais la connexion a échoué
   - Badge gris **Désactivé** : le plugin n'est pas activé (même s'il est configuré)

2. **Sur la page UniFi** :
   - Une fois le plugin connecté, la page UniFi s'ouvre depuis le tableau de bord
   - Équipements, clients, réseaux Wi‑Fi, trafic et menaces s'affichent dans ses onglets (l'ancien onglet **CARD** fait partie de **Overview** depuis la v0.13.0)

### Retester la connexion

À tout moment, cliquez sur l'icône **Tester la connexion** (🔄) de la carte UniFi dans **Administration** → **Plugins**. Le résultat s'affiche en haut de la liste des plugins et le badge est mis à jour.

### Autres accès

Les données UniFi sont aussi disponibles hors de l'interface web, en lecture seule :
- par le serveur MCP : voir [MCP.fr.md](MCP.fr.md)
- par l'API REST avec un jeton d'API : voir [API-TOKENS.md](../docs/API-TOKENS.md)

---

## Dépannage

### ❌ Échec de connexion (401 / 403)

1. **Identifiants incorrects**
   - ✅ Vérifiez le nom d'utilisateur et le mot de passe
   - ✅ Connectez-vous à l'interface web du contrôleur avec les mêmes identifiants

2. **Compte cloud au lieu d'un compte local**
   - ✅ Vérifiez que le compte est limité à l'accès local (pas un compte Ubiquiti SSO)

3. **2FA / MFA activée**
   - ✅ Désactivez-la pour cet utilisateur, ou créez un nouvel utilisateur local sans 2FA

4. **Rôle insuffisant**
   - ✅ Donnez un rôle administrateur à l'utilisateur (voir plus haut)

### ❌ « Unable to connect to UniFi controller » / erreur réseau

1. **Mauvais port ou mauvaise URL**
   - ✅ Contrôleur classique : port `8443` ; passerelle UniFi OS : port `443` (pas de port dans l'URL)
   - ✅ Ouvrez l'URL dans un navigateur depuis le même réseau

2. **Contrôleur injoignable depuis le conteneur**
   - ✅ Le conteneur MynetworK doit pouvoir joindre l'IP du contrôleur (réseau bridge par défaut : vérifiez le routage et le pare-feu entre l'hôte Docker et le contrôleur)
   - ✅ Depuis l'hôte Docker, `curl -k https://192.168.1.100:8443` doit répondre

### ❌ « /api/login endpoint was not found » (404)

- ✅ L'URL ne pointe pas vers un contrôleur UniFi, ou pointe vers un sous-chemin : utilisez l'URL racine du contrôleur (sans `/manage` ni `/network`)

### ❌ Site introuvable / aucune donnée

- ✅ Vérifiez l'identifiant du site (voir [Site UniFi](#site-unifi)) ; la casse compte
- ✅ Utilisez `default` si vous n'avez qu'un seul site

### ❌ Le plugin reste « Non connecté » après configuration

1. **Consultez les logs** : **Administration** → **Logs** (activez-y les logs de debug pour plus de détails), ou `docker logs <conteneur>` ; les lignes UniFi commencent par `[UniFi]` ou `[UniFiPlugin]`
2. **Retestez** avec l'icône 🔄 de la carte
3. **Vérifiez la configuration** : rouvrez la fenêtre, contrôlez chaque champ, puis **Sauvegarder**
4. **Redémarrez le plugin** : éteignez l'interrupteur **Actif**, attendez quelques secondes, rallumez-le

### 🔍 Vérifications supplémentaires

- ✅ **Version de MynetworK** : utilisez une version récente
- ✅ **Logs du contrôleur** : cherchez les connexions refusées côté contrôleur
- ✅ **Connectivité** : `ping` ou `curl -k` depuis l'hôte Docker vers le contrôleur

---

## 📚 Ressources supplémentaires

- [Getting Started with the Official UniFi API](https://help.ui.com/hc/en-us/articles/30076656117655-Getting-Started-with-the-Official-UniFi-API)
- [Site Manager API](https://developer.ui.com/site-manager-api/gettingstarted/)
- [UniFi Network Application](https://help.ui.com/hc/en-us/categories/360000024273-UniFi-Network-Application)

Si le problème persiste, ouvrez une issue sur le dépôt GitHub avec la version de MynetworK, le type et la version du contrôleur, et le message d'erreur (sans les identifiants).

---

## ✅ Checklist de configuration

- [ ] Un utilisateur local a été créé dans le contrôleur UniFi (pas de compte cloud, pas de 2FA)
- [ ] L'utilisateur a un rôle administrateur
- [ ] L'URL du contrôleur est correcte (protocole, et port `8443` pour un contrôleur classique)
- [ ] Le nom d'utilisateur et le mot de passe sont corrects
- [ ] L'identifiant du site est correct (ou `default`)
- [ ] **Tester** réussit dans la fenêtre de configuration
- [ ] La configuration est enregistrée
- [ ] L'interrupteur **Actif** est allumé
- [ ] La carte affiche **Connecté**
- [ ] Les données UniFi apparaissent sur la page UniFi
