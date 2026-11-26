# Déploiement Docker — Terroir & Clic (SQLite)

L'application complète (client React/Vite compilé, API Express, serveur WebSocket `/ws/delivery` et base de données **SQLite**) est entièrement conteneurisée et démarre en **une seule commande**.

## Démarrage rapide (1 commande)

Depuis la racine du projet :

```bash
docker compose up --build -d
```

L'application est immédiatement accessible sur **`http://localhost:3000`**.

> Aucun fichier `.env` obligatoire n'est requis pour un test immédiat : la base SQLite s'initialise automatiquement dans `/app/data/db.sqlite` et vous pouvez créer le premier compte superviseur directement depuis l'interface (**Connexion → Admin 1er accès**).

---

## Configuration recommandée en production

Avant d'exposer le conteneur publiquement, exportez ou définissez dans un fichier `.env` à la racine :

```env
JWT_SECRET=votre_secret_aleatoire_long_et_unique
ADMIN_PASSCODE=code_initialisation_admin
APP_URL=https://votre-domaine.com
```

Puis relancez :

```bash
docker compose up --build -d
```

---

## Architecture du conteneur

- **Image multi-stage (`Dockerfile`)** :
  - **Stage `builder` (`node:20-alpine`)** : installe les dépendances via `npm ci` et compile le client Vite + le serveur Node.js (`dist/server.cjs`).
  - **Stage `runner` (`node:20-alpine`)** : n'embarque que les dépendances de production (`npm ci --omit=dev`), exécute le processus sous l'utilisateur non-root `node` et expose le port `3000`.
- **Persistance SQLite (`terroir_clic_data`)** :
  - Le volume Docker nommé `terroir_clic_data` est monté sur `/app/data` (`DB_PATH=/app/data/db.sqlite`).
  - Vos utilisateurs, produits, commandes, messages et paramètres sont conservés entre les redémarrages.
- **Healthcheck intégré** :
  - Interroge périodiquement `http://127.0.0.1:3000/api/health` pour vérifier la disponibilité du serveur et de SQLite.

---

## Commandes utiles

Consulter les logs en direct :
```bash
docker compose logs -f app
```

Arrêter les conteneurs (en conservant la base SQLite) :
```bash
docker compose down
```

Arrêter et réinitialiser complètement la base SQLite (supprime le volume) :
```bash
docker compose down -v
```
