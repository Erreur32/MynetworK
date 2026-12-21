# Fonctionnalités

[English](FEATURES.md) | **Français** | [Retour au README](../README.fr.md)

## Sommaire

- [Dashboard unifié](#dashboard-unifié)
- [Freebox](#freebox)
- [UniFi](#unifi)
- [Scan réseau](#scan-réseau)
- [Topologie](#topologie)
- [Recherche IP](#recherche-ip)
- [Utilisateurs, rôles et journaux](#utilisateurs-rôles-et-journaux)
- [Intégrations](#intégrations)
- [Interface](#interface)

## Dashboard unifié

- Une seule vue pour toutes les sources activées : débit, connexions, appareils, alertes.
- Graphiques en direct alimentés par WebSockets, historique de bande passante, test de débit.
- Système de plugins : chaque source (Freebox, UniFi, scan réseau) s'active, se configure et se vérifie indépendamment depuis la page **Plugins**.

## Freebox

Gestion complète via l'API officielle Freebox OS. Compatible **Ultra**, **Delta** et **Pop**.

- Connexion, WiFi (réseaux, stations, contrôle parental), réseau local, DHCP, redirection de ports, VPN
- Téléchargements, explorateur de fichiers, TV et enregistrements, téléphonie (appels, contacts), machines virtuelles
- Vérification des mises à jour du firmware
- Appairage et gestion de session : [CONNEXION_FREEBOX.fr.md](CONNEXION_FREEBOX.fr.md)

## UniFi

Supervision et pilotage d'un réseau UniFi, via le contrôleur local (node-unifi) ou l'API Site Manager (cloud). Multi-site.

| Onglet | Contenu |
|---|---|
| **Vue d'ensemble** | Cartes des équipements (ports, SFP, uplink, LED, RX/TX), WAN, test de débit |
| **Clients** | Clients connectés, signal, trafic |
| **Switches** | État des ports, PoE, erreurs de ports |
| **Trafic** | Clients les plus consommateurs (en direct, aujourd'hui, depuis le début) |
| **Menaces** | Événements IDS/IPS par gravité et par période, en tableau ou sur une carte |
| **NAT** | Règles de redirection de ports |
| **Analyse** | Synthèse détaillée du réseau UniFi |

Les badges de l'en-tête affichent le débit, la disponibilité et le nombre d'équipements. Configuration : [CONFIGURATION_UNIFI.fr.md](CONFIGURATION_UNIFI.fr.md).

## Scan réseau

- Découverte de tout le réseau local : IP, MAC, nom d'hôte, ports ouverts.
- Détection du fabricant à partir de la base Wireshark `manuf` (mise à jour automatiquement), des données Freebox et UniFi, ou d'une API externe.
- Priorité configurable entre les sources pour les noms d'hôte et les fabricants.
- Scans complets et rafraîchissements planifiés, historique et graphiques par appareil.
- Suivi de la latence par appareil.
- Tableau interactif : tri, filtres, recherche, modification du nom d'hôte sur place, liste noire, IP ajoutées à la main.

## Topologie

- Graphe interactif du réseau (`/topology`) construit à partir des données Freebox, UniFi et du scan.
- Disposition en arbre ou hiérarchique, placement manuel enregistré sur le serveur, rafraîchissement quotidien.
- Export en PNG, SVG ou PDF, généré entièrement dans le navigateur.

## Recherche IP

Tout ce qui est connu sur une IP ou une adresse MAC, sur une seule page : résultats du scan, données Freebox et UniFi, latence, historique.

## Utilisateurs, rôles et journaux

- Authentification JWT, mots de passe hachés avec bcrypt, liste noire des jetons conservée entre les redémarrages.
- Trois rôles : **admin**, **user**, **viewer**. Les secrets (clés WiFi...) sont masqués pour les non-administrateurs.
- Protection contre la force brute et liste noire d'IP.
- Journal d'activité de chaque action, filtrable par utilisateur, plugin, action, niveau et période.

## Intégrations

| Intégration | Description | Documentation |
|---|---|---|
| **Serveur MCP** | Permet à un client IA (Claude, Cursor...) d'interroger et de piloter le réseau | [MCP.fr.md](MCP.fr.md) |
| **Jetons d'API REST en lecture seule** | Jetons `mwk_api_` pour d'autres services (inventaire, supervision, domotique) | [API-TOKENS.md](../docs/API-TOKENS.md) |
| **Export Prometheus** | `/api/metrics/prometheus`, activé depuis Administration > Exporter, réseau local uniquement | [INSTALLATION.fr.md](INSTALLATION.fr.md#reverse-proxy-nginx) |
| **Export InfluxDB** | Line protocol sur `/api/metrics/influxdb` (admin) | |
| **Home Assistant** | Add-on dédié avec prise en charge d'Ingress | [HA_mynetwork](https://github.com/Erreur32/HA_mynetwork) |

## Interface

- Anglais (par défaut) et français, à choisir depuis l'en-tête : [INTERNATIONALIZATION.md](INTERNATIONALIZATION.md).
- Thèmes et fond animé, configurables depuis les paramètres.
