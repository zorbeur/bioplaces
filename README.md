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

- [Aperçu des fonctionnalités](#-aperçu-des-fonctionnalités)
  - [Espace Acheteur / Client](#espace-acheteur--client)
  - [Espace Producteur / Vendeur](#espace-producteur--vendeur)
  - [Espace Livreur](#espace-livreur)
  - [Espace Administration](#espace-administration)
- [Sécurité, authentification et gouvernance](#-sécurité-authentification-et-gouvernance)
- [Architecture technique](#-architecture-technique)
- [Base de données SQLite & API](#-base-de-données-sqlite--api)
- [Structure du projet](#-structure-du-projet)
- [Variables d'environnement](#-variables-denvironnement)
- [Installation et démarrage en local](#-installation-et-démarrage-en-local)
- [Déploiement avec Docker (1 commande)](#-déploiement-avec-docker-1-commande)
- [Ergonomie mobile & PWA](#-ergonomie-mobile--pwa)

---

## Aperçu des fonctionnalités

### Espace Acheteur / Client
- **Catalogue du terroir** : Navigation par catégories (Maraîchage & Légumes, Fruits Tropicaux, Épicerie & Céréales, Épices & Infusions, Artisanat & Terroir), recherche instantanée et tri par note ou tarif.
- **Simulateur de gros & tarifs dégressifs** : Calcul dynamique des remises par palier (`Détail`, `Semi-gros -12%` dès 10 unités, `Gros -22%` dès 30 unités) avec fiches de colisage coopératif.
- **Panier & validation sécurisée** : Calcul automatique du sous-total, des frais de port, du seuil de livraison offerte et des éventuels acomptes. La connexion est requise pour passer commande et accéder au suivi.
- **Suivi de commande & GPS en direct** :
  - Géolocalisation navigateur ou saisie manuelle d'adresse.
  - Timeline en temps réel (`Reçue` → `En préparation` → `Livraison vélo cargo` → `Livrée`), QR Code de retrait et reçu exportable PDF.
  - Consignes instantanées au livreur via **WebSocket** (`/ws/delivery`) et messagerie directe avec le producteur.
- **Fidélité, parrainage & notation** : Cumul de points d'activité, code de parrainage et évaluation étoilée des livraisons terminées.

### Espace Producteur / Vendeur
- **Validation administrative préalable** : Les nouveaux comptes producteurs sont créés en attente et activés après approbation par l'administrateur.
- **Gestion d'étal** : Création, modification et suppression des fiches produits (tarifs, unités, stock disponible, pourcentage d'acompte, galerie multi-photos).
- **Carnet d'expéditions & livreurs partenaires** : Préparation des commandes, affectation à des livreurs agréés (jusqu'à 3 partenaires liés via leur identifiant unique `DRV-...`), carte de densité des livraisons et messagerie client.

### Espace Livreur
- **Dossier de candidature contrôlé** : Déclaration du véhicule (vélo cargo, vélo, scooter, utilitaire) et import des pièces justificatives (pièce d'identité et papier du véhicule) vérifiées par l'administration.
- **Feuille de route & validation QR** : Suivi des courses attribuées, tchat WebSocket en direct avec l'acheteur et clôture de livraison par validation du QR Code de commande.
- **Classement (Leaderboard)** : Suivi du score et du nombre de livraisons effectuées parmi les coursiers agréés.

### Espace Administration
- **Initialisation sécurisée du 1er administrateur** : Lors du premier démarrage sur base vierge, un onglet dédié **Admin 1er accès** permet de créer le premier compte superviseur (protégé optionnellement par `ADMIN_PASSCODE`). L'inscription est verrouillée dès qu'un administrateur existe.
- **Modération RBAC** : Approbation ou rejet des dossiers producteurs et livreurs (avec motif par pièce justificative), promotion/changement de rôle et suspension de comptes.
- **Curation & paramètres globaux** : Suppression de produits non conformes, configuration du nom de la place de marché, seuils financiers (livraison gratuite, panier minimum, acompte par défaut, récompense parrainage), gestion des catégories, journaux système et purge des commandes.

---

## Sécurité, authentification et gouvernance

- **Authentification robuste** : Mots de passe hachés côté serveur avec `bcryptjs`, sessions signées par **JWT** (`jsonwebtoken`) transmises via cookie sécurisé (`HttpOnly`, `SameSite=None`, `Partitioned`) et en-tête `Authorization: Bearer`.
- **Google OAuth 2.0 réel** : Intégration optionnelle via `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (désactivée automatiquement tant que les identifiants serveur ne sont pas configurés).
- **Calculs & transactions serveur** : Les totaux de commande, remises de gros, frais de livraison et acomptes sont recalculés côté serveur à partir de la base SQLite. Les stocks sont décrémentés atomiquement à la commande et restitués automatiquement si la commande est annulée.
- **Contrôle d'accès strict** :
  - Chaque route REST et canal WebSocket vérifie l'identité JWT, le statut de suspension (`isBanned`), le rôle et l'appartenance à la ressource (client acheteur, producteur concerné, livreur assigné ou administrateur).
  - La transition finale `delivering -> delivered` est réservée au livreur agréé assigné ou à l'administrateur.
- **Protection HTTP & validation** : En-têtes durcis via `helmet`, validation stricte des entrées par schémas **Zod**, requêtes SQL paramétrées (`@libsql/client`) et protection CSRF sur les mutations.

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
- `users` : Comptes utilisateurs, rôles (`buyer`, `seller`, `driver`, `admin`), approbation producteur/livreur, pièces justificatives, score.
- `products` : Catalogue local, propriétaire (`sellerId`), tarifs, unités, stock, images, notes.
- `orders` : Commandes, articles JSON, montants calculés serveur, coordonnées GPS, livreur assigné, statut et paiement d'acompte.
- `order_messages` : Historique de messagerie client ↔ producteur rattaché aux commandes.
- `settings` : Configuration globale de la place de marché et drapeau de bootstrap administrateur (`adminClaimed`).
- `logs` : Journal d'audit des actions système et administratives.

### Principaux endpoints REST (`/api`)
- `GET /api/health` — Vérification de disponibilité serveur et SQLite
- `GET /api/auth/admin-status` & `POST /api/auth/claim-admin` — Vérification et création initiale du premier administrateur
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` — Authentification par e-mail/mot de passe
- `GET /api/auth/google/config`, `GET /api/auth/google/url`, `GET /api/auth/google/callback` — Flux OAuth Google
- `GET /api/products`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` — Gestion du catalogue
- `GET /api/orders`, `POST /api/orders`, `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/deposit`, `PATCH /api/orders/:id/assign-driver`, `POST /api/orders/:id/rating`, `POST /api/orders/:id/messages` — Cycle complet des commandes
- `GET /api/users/me`, `GET /api/users/leaderboard`, `GET /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/me/drivers` — Profils, classements et modération
- `GET /api/settings`, `PUT /api/settings`, `GET /api/logs`, `POST /api/logs` — Paramètres globaux et journaux
- `WS /ws/delivery` — Canal temps réel authentifié pour consignes et suivi de livraison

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
│   └── sw.js                          # Service Worker
└── src/
    ├── App.tsx                        # Shell applicatif, navigation responsive, panier & vues
    ├── index.css                      # Configuration Tailwind CSS v4 & mode sombre
    ├── types.ts                       # Modèles TypeScript partagés
    ├── data/
    │   └── products.ts                # Catalogue initial d'amorçage
    ├── services/
    │   └── api.ts                     # Client HTTP API REST & gestion de jeton en mémoire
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
        ├── AdminDashboard.tsx         # Console d'administration, graphiques & modération
        ├── AuthPanel.tsx              # Connexion, inscription multi-rôles & 1er accès admin
        ├── Confetti.tsx               # Animation visuelle de confirmation de commande
        ├── DeliveryHeatmap.tsx        # Visualisation des zones de livraison
        ├── DeliveryLiveChat.tsx       # Messagerie WebSocket en direct avec le livreur
        ├── DocumentUploader.tsx       # Import des pièces justificatives livreur
        ├── DriverDashboard.tsx        # Portail livreur, validation QR & suivi
        ├── FideliteBadgeWidget.tsx    # Badges de fidélité & impact carbone
        ├── InAppToast.tsx             # Notifications toast applicatives
        ├── LeaderboardSection.tsx     # Classement des livreurs agréés
        ├── OrderMap.tsx               # Sélection GPS & prévisualisation cartographique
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
- **Installation PWA** : Manifeste Web et instructions guidées pour Android et iOS Safari.
