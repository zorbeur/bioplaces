# Terroir & Clic — Marché Local & Livraison en Temps Réel

[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4.22-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-libSQL-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

**Terroir & Clic** est une application web full-stack de commerce local en circuit court reliant directement **producteurs agricoles**, **acheteurs** et **livreurs de proximité**. La plateforme associe un catalogue dynamique (détail et tarifs dégressifs de gros), une gestion transactionnelle des stocks en base SQLite, un suivi de livraison géolocalisé avec messagerie temps réel par WebSocket et un contrôle d'accès par rôle.

---

## Sommaire

- [Aperçu des fonctionnalités](#aperçu-des-fonctionnalités)
  - [Espace Acheteur / Client](#espace-acheteur--client)
  - [Espace Producteur / Vendeur](#espace-producteur--vendeur)
  - [Espace Livreur](#espace-livreur)
  - [Espace Administration](#espace-administration)
- [Périmètre & limites opérationnelles actuelles](#périmètre--limites-opérationnelles-actuelles)
- [Sécurité, authentification et gouvernance](#sécurité-authentification-et-gouvernance)
- [Architecture technique](#architecture-technique)
- [Base de données SQLite & API](#base-de-données-sqlite--api)
- [Structure du projet](#structure-du-projet)
- [Variables d'environnement](#variables-denvironnement)
- [Installation et démarrage en local](#installation-et-démarrage-en-local)
- [Déploiement avec Docker (1 commande)](#déploiement-avec-docker-1-commande)
- [Ergonomie mobile & PWA](#ergonomie-mobile--pwa)

---

## Aperçu des fonctionnalités

### Espace Acheteur / Client
- **Catalogue du terroir** : Navigation par catégories (Maraîchage & Légumes, Fruits Tropicaux, Épicerie & Céréales, Épices & Infusions, Artisanat & Terroir), recherche instantanée et tri par note ou tarif.
- **Tarifs dégressifs de gros (`src/utils/pricing.ts`)** : Remises calculées de manière identique côté client et côté serveur (`-12%` dès 10 unités, `-22%` dès 30 unités sur un même produit) avec simulateur de lots sur chaque fiche.
- **Panier, parrainage & validation sécurisée** : Calcul serveur du sous-total remisé, déduction éventuelle d'un code de parrainage valide (`TERROIR-...`) sur la première commande non annulée, frais de livraison, seuil de gratuité et acompte. La connexion est requise pour commander et discuter.
- **Suivi de commande & GPS en direct** :
  - Géolocalisation navigateur du client lors de la commande ou saisie manuelle d'adresse.
  - Timeline en temps réel (`Reçue` → `En préparation` → `Livraison vélo cargo` → `Livrée`), affichage de la position GPS réelle transmise par le livreur via WebSocket lorsqu'il active le partage, QR Code de retrait et reçu exportable PDF.
  - Messagerie WebSocket chiffrée en AES-GCM (`/ws/delivery`) avec le livreur et messagerie directe avec le producteur (déchiffrée côté producteur).
- **Fidélité & notation** : Score d'activité réel attribué par le serveur (`+10 pts` à la livraison confirmée, `+15 pts` lors d'un avis client, `+25 pts` pour le parrain à la livraison du filleul) et mise à jour directe de la note moyenne et du nombre d'avis des produits notés.

### Espace Producteur / Vendeur
- **Validation administrative préalable** : Les nouveaux comptes producteurs sont créés en attente et activés après approbation par l'administrateur.
- **Gestion d'étal** : Création, modification et suppression des fiches produits (tarifs, unités, stock disponible, pourcentage d'acompte, galerie multi-photos).
- **Statistiques & carnet d'expéditions** : Graphiques calculés exclusivement à partir des commandes réelles non annulées sur 6 semaines, carte de répartition des commandes géolocalisées, affectation jusqu'à 3 livreurs partenaires agréés via leur identifiant `DRV-...` et messagerie client.

### Espace Livreur
- **Dossier de candidature contrôlé** : Déclaration du véhicule (vélo cargo, vélo, scooter, utilitaire) et import des pièces justificatives (pièce d'identité et papier du véhicule avec aperçu binaire compressé) vérifiées par l'administration.
- **Feuille de route, GPS en direct & validation de remise** : Suivi des courses attribuées, partage GPS navigateur en temps réel vers le client, messagerie WebSocket en direct et clôture de livraison après saisie et vérification stricte côté serveur du code de remise client (`TERROIR-QR-XXXXXX`).
- **Classement (Leaderboard)** : Suivi du score réel et du nombre de livraisons effectuées parmi les coursiers agréés.

### Espace Administration
- **Initialisation sécurisée du 1er administrateur** : Lors du premier démarrage sur base vierge, l'onglet dédié **Admin 1er accès** permet de créer le premier compte superviseur (protégé optionnellement par `ADMIN_PASSCODE`). L'inscription admin est verrouillée dès qu'un administrateur existe.
- **Modération RBAC & pièces justificatives** : Approbation ou rejet des dossiers producteurs et livreurs (avec visualisation des pièces soumises et motif par document), changement de rôle et suspension de comptes.
- **Curation, état serveur & paramètres globaux** : Suppression de produits non conformes, vérification en direct de `GET /api/health` (latence, connexion SQLite, uptime), journaux système, purge des commandes et configuration des seuils financiers et catégories.

---

## Périmètre & limites opérationnelles actuelles

- **Règlement d'acompte simulé** : L'endpoint `POST /api/orders/:id/deposit` enregistre la confirmation d'acompte en base sans connexion à un prestataire bancaire externe (carte ou Mobile Money). L'interface mentionne explicitement qu'il s'agit d'une confirmation simulée.
- **Validation de remise par saisie de code** : La clôture d'une livraison s'appuie sur la saisie du code client `TERROIR-QR-XXXXXX` vérifié côté serveur, sans flux vidéo caméra de lecture QR embarqué.
- **Pièces justificatives livreur** : Les images importées sont compressées en DataURL dans le navigateur (et les PDF jusqu'à 380 Ko sont conservés pour aperçu admin ; au-delà, seul le nom du fichier est enregistré).

---

## Sécurité, authentification et gouvernance

- **Authentification robuste** : Mots de passe hachés côté serveur avec `bcryptjs`, sessions signées par **JWT** (`jsonwebtoken`) transmises via cookie sécurisé (`HttpOnly`, `SameSite=None`, `Partitioned`) et en-tête `Authorization: Bearer`.
- **Google OAuth 2.0 réel** : Intégration optionnelle via `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (désactivée automatiquement tant que les identifiants serveur ne sont pas configurés).
- **Calculs & transactions serveur** : Les totaux de commande, remises de gros, remises de parrainage, frais de livraison et acomptes sont recalculés côté serveur à partir de la base SQLite. Les stocks sont décrémentés atomiquement à la commande et restitués automatiquement si la commande est annulée.
- **Contrôle d'accès strict** :
  - Chaque route REST et canal WebSocket vérifie l'identité JWT, le statut de suspension (`isBanned`), le rôle et l'appartenance à la ressource (client acheteur, producteur concerné, livreur assigné ou administrateur).
  - La transition finale `delivering -> delivered` par un livreur exige l'agrément actif du livreur, son affectation à la commande et la correspondance exacte du `deliveryCode` côté serveur.
- **Chiffrement applicatif & durcissement HTTP** : Les messages de consigne utilisent Web Crypto `AES-GCM` 256 bits avec clé dérivée par commande (`PBKDF2`). Les routes HTTP utilisent `helmet`, la validation par schémas **Zod**, des requêtes SQL paramétrées (`@libsql/client`) et la protection CSRF sur les mutations.

---

## Architecture technique

| Couche | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6.4, Tailwind CSS v4, Motion, Lucide React, Recharts, `jspdf`, `html2canvas`, `canvas-confetti` |
| **Backend** | Node.js 20, Express 4.22, WebSockets (`ws`), Zod 4, Helmet 8, `tsx` (dev), `esbuild` (bundle prod) |
| **Base de données** | SQLite local persistant via `@libsql/client` (`data/db.sqlite`) |
| **Conteneurisation** | Docker multi-stage (`node:20-alpine`) & Docker Compose avec volume persistant et healthcheck |

---

## Base de données SQLite & API

### Tables SQLite (`src/api/db.ts`)
- `users` : Comptes utilisateurs, rôles (`buyer`, `seller`, `driver`, `admin`), approbation producteur/livreur, justificatifs (`driverProfile` JSON), score.
- `products` : Catalogue local, propriétaire (`sellerId`), tarifs, unités, stock, images, notes moyennes (`rating`) et nombre d'avis (`reviewCount`).
- `orders` : Commandes, articles JSON, sous-total, remise parrainage (`referralDiscount`, `referralCodeUsed`), frais de livraison, coordonnées GPS, livreur assigné, statut, acompte et messages JSON.
- `platform_settings` : Paramètres financiers, catégories et nom commercial de la place de marché.
- `app_meta` : Métadonnées système (dont le verrouillage `adminClaimed` après création du 1er administrateur).
- `logs` : Journal d'audit des événements système et administratifs.

### Principaux endpoints REST (`/api`)
- `GET /api/health` — Statut HTTP, connexion SQLite, compteurs commandes/produits et uptime processus
- `GET /api/auth/admin-status` & `POST /api/auth/claim-admin` — Vérification et création initiale du premier administrateur
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` — Authentification par e-mail/mot de passe
- `GET /api/auth/google/config`, `GET /api/auth/google/url`, `GET /api/auth/google/callback` — Flux OAuth Google
- `GET /api/products`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` — Gestion du catalogue
- `GET /api/orders`, `POST /api/orders`, `PATCH /api/orders/:id/status`, `POST /api/orders/:id/deposit`, `PATCH /api/orders/:id/assign-driver`, `POST /api/orders/:id/rating`, `POST /api/orders/:id/messages`, `DELETE /api/orders` — Cycle complet des commandes
- `GET /api/users/me`, `GET /api/users/leaderboard`, `GET /api/users/drivers/lookup/:driverId`, `GET /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/ban`, `PATCH /api/users/me/drivers` — Profils, recherche livreur agréé, classements et modération
- `GET /api/settings`, `PUT /api/settings`, `GET /api/logs`, `POST /api/logs` — Paramètres plateforme et journaux
- `WS /ws/delivery` — Canal temps réel authentifié pour consignes et diffusion GPS livreur

---

## Structure du projet

```text
.
├── server.ts                          # Serveur Express, middleware Vite (dev) & WebSocket
├── index.html                         # Point d'entrée HTML & balises PWA / méta
├── metadata.json                      # Permissions navigateur et métadonnées
├── package.json                       # Dépendances et scripts npm
├── vite.config.ts                     # Configuration Vite & Tailwind CSS v4
├── Dockerfile                         # Image multi-stage de production (node:20-alpine)
├── docker-compose.yml                 # Orchestration 1 commande + volume SQLite
├── .env.example                       # Modèle des variables d'environnement
├── public/
│   ├── manifest.json                  # Manifeste PWA
│   └── sw.js                          # Service Worker (cache network-first + notifications)
└── src/
    ├── App.tsx                        # Shell applicatif, navigation responsive, panier & vues
    ├── index.css                      # Configuration Tailwind CSS v4 & mode sombre
    ├── types.ts                       # Modèles TypeScript partagés
    ├── data/
    │   └── products.ts                # Catalogue initial d'amorçage
    ├── utils/
    │   ├── crypto.ts                  # Chiffrement/déchiffrement client AES-GCM 256 bits
    │   └── pricing.ts                 # Règles partagées des tarifs dégressifs de gros
    ├── services/
    │   ├── api.ts                     # Client HTTP API REST & gestion de jeton en mémoire
    │   └── useDeliveryWebSocket.ts    # Hook WebSocket temps réel (messages, GPS, présence)
    ├── api/
    │   ├── db.ts                      # Initialisation schéma SQLite & requêtes libSQL
    │   ├── websocket.ts               # Serveur WebSocket authentifié (/ws/delivery)
    │   ├── middleware/
    │   │   ├── auth.ts                # Vérification JWT & contrôle d'accès par rôle
    │   │   └── validate.ts            # Validation des requêtes via Zod
    │   ├── routes/
    │   │   ├── auth.ts                # Routes Auth, Google OAuth & claim-admin
    │   │   ├── orders.ts              # Commandes, tarification serveur, stock & messages
    │   │   ├── products.ts            # CRUD produits & contrôle propriétaire
    │   │   ├── settings.ts            # Paramètres plateforme & journaux
    │   │   └── users.ts               # Utilisateurs, modération & classement livreurs
    │   └── utils/
    │       ├── jwt.ts                 # Signature/vérification JWT & cookies
    │       └── oauthState.ts          # États anti-CSRF OAuth signés
    └── components/
        ├── AdminDashboard.tsx         # Console d'administration, état serveur & modération
        ├── AuthPanel.tsx              # Connexion, inscription multi-rôles & 1er accès admin
        ├── Confetti.tsx               # Animation visuelle de confirmation de commande
        ├── DeliveryHeatmap.tsx        # Carte de répartition des commandes géolocalisées
        ├── DeliveryLiveChat.tsx       # Messagerie WebSocket en direct avec le livreur
        ├── DocumentUploader.tsx       # Import & compression des justificatifs livreur
        ├── DriverDashboard.tsx        # Portail livreur, partage GPS & validation remise
        ├── FideliteBadgeWidget.tsx    # Paliers honorifiques, score réel & parrainage
        ├── InAppToast.tsx             # Notifications toast applicatives
        ├── LeaderboardSection.tsx     # Classement des livreurs agréés
        ├── OrderMap.tsx               # Sélection GPS & aperçu position réelle
        ├── OrderTracker.tsx           # Suivi temps réel, QR pass, PDF & chat producteur
        ├── ProductCard.tsx            # Carte produit catalogue
        ├── ProductWholesaleWidget.tsx # Simulateur de lots de gros & conditionnements
        └── SellerDashboard.tsx        # Portail producteur, étal, commandes & livreurs
```

---

## Variables d'environnement

Copiez `.env.example` vers `.env` si vous souhaitez personnaliser les secrets en production :

| Variable | Description | Défaut |
| --- | --- | --- |
| `PORT` | Port HTTP d'écoute du serveur Express | `3000` |
| `NODE_ENV` | Environnement d'exécution (`development` ou `production`) | `development` |
| `DB_PATH` | Chemin du fichier SQLite persistant | `data/db.sqlite` (`/app/data/db.sqlite` en Docker) |
| `JWT_SECRET` | Clé secrète de signature JWT (recommandé en production) | Secret aléatoire en mémoire si vide |
| `ADMIN_PASSCODE` | Code serveur optionnel protégeant le formulaire `Admin 1er accès` | Vide (libre jusqu'au 1er admin) |
| `ADMIN_EMAIL` | E-mail administrateur optionnel | Vide |
| `APP_URL` | URL publique de l'application (callback OAuth) | `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` | Identifiant client Google OAuth 2.0 (optionnel) | Vide |
| `GOOGLE_CLIENT_SECRET` | Secret client Google OAuth 2.0 (optionnel) | Vide |

---

## Installation et démarrage en local

### Prérequis
- **Node.js** `20+`
- **npm** `9+`

### 1. Installer les dépendances
```bash
npm install
```

### 2. Configurer l'environnement (optionnel en local)
```bash
cp .env.example .env
```

### 3. Démarrer en mode développement
```bash
npm run dev
```
L'application et l'API sont accessibles sur **`http://localhost:3000`**.

### 4. Vérifier, compiler et lancer en production
```bash
# Vérification TypeScript
npm run lint

# Build client Vite + bundle serveur Node.js (dist/server.cjs)
npm run build

# Démarrage en production
npm start
```

---

## Déploiement avec Docker (1 commande)

L'ensemble de la stack (client compilé, serveur Express, WebSockets et base SQLite persistante) est prêt pour Docker :

```bash
docker compose up --build -d
```

L'application est immédiatement disponible sur **`http://localhost:3000`** et ses données sont conservées dans le volume Docker `terroir_clic_data` (`/app/data/db.sqlite`).

Consultez [`README.docker.md`](./README.docker.md) pour la gestion du volume, des logs et des variables d'environnement Docker.

---

## Ergonomie mobile & PWA

- **Navigation adaptative** : En-tête compact anti-débordement sur smartphone, tiroir de navigation mobile (menu hamburger) et barre inférieure fixe à 5 entrées (ou 2 entrées dédiées aux espaces professionnels).
- **Mise en page responsive** : Grilles flexibles (`360px` à grand écran), fiches produits et modales adaptées au tactile, tableaux défilables horizontalement dans les portails de gestion.
- **Mode clair / sombre** : Bascule dynamique et thème cohérent dans toute l'interface.
- **Installation PWA** : Manifeste Web, Service Worker (`public/sw.js`) et instructions guidées pour Android et iOS Safari.
