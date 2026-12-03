# moto-scoot.tn

Marketplace moto et scooter en Tunisie : annonces neuf et occasion, fiches techniques, comparateur, actualités et guides.

🌐 **Site :** https://moto-scoot.tn

## Stack

| Partie | Technologies |
|---|---|
| Front | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query |
| Serveur front / SEO | `server.ts` (rendu HTML des pages détail), fonctions `api/*` sur Vercel |
| API | Node.js, Express, PostgreSQL, Socket.IO (dossier `BackendNodeJs/`) |
| Images | Pipeline unique `/api/uploads` (Multer + Sharp) |
| Connexion | Clerk |
| Mesure d'audience | PostHog (après accord cookies) |
| Hébergement | Vercel (front) |

## Organisation du dépôt

```
components/     Composants React (pages, admin, annonces…)
services/       Appels à l'API
utils/          Fonctions partagées et tests
api/            Fonctions Vercel (aperçus, HTML SEO)
server.ts       Serveur Node du front
BackendNodeJs/  API Express + migrations SQL
public/         Fichiers statiques
```

## Démarrer en local

### Front

```bash
npm install
cp .env.example .env   # puis remplir les valeurs
npm run dev
```

### API

```bash
cd BackendNodeJs
npm install
cp .env.example .env   # puis remplir les valeurs
npm run migrate
npm run dev
```

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run dev` | Lance le front en local |
| `npm run build` | Construit le site pour la production |
| `npm run lint` | Vérifie les types TypeScript |
| `npm test` | Lance les tests du front |
| `cd BackendNodeJs && npm test` | Lance les tests de l'API |

## Règles de contribution

- Une modification = une branche = une pull request.
- Les règles du projet sont dans [`AGENTS.md`](AGENTS.md).
- Ne jamais committer de fichier `.env` ni de clé secrète.
