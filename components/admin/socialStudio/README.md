# Social Media Studio V3.18 — intégration back-office

Onglet **Pilotage › Social Media Studio**, juste après Audience (super-admin seulement, pas dans `MODERATOR_TABS`).
Spec normative : `spec/moto-scoot-social-media-studio-v3.18.spec.json` (copie identique, vérifiée par test dans `studioSpec.ts`).

## Fichiers

| Fichier | Rôle |
|---|---|
| `SocialMediaStudioTab.tsx` | Conteneur : onglets Statistics / Versus, réglages à gauche, aperçu Canvas à droite, export PNG / JSON |
| `StatsPanel.tsx`, `VersusPanel.tsx`, `StudioControls.tsx` | Panneaux de réglages et contrôles partagés |
| `studioState.ts` | Réducteur : brouillon par module × format, marges manuelles par format (partagées), Safe Zones par module × format |
| `studioConfig.ts`, `studioSpec.ts` | 7 formats, presets, contrôles, issus de la spec |
| `canvasEngine.ts` | Portage fidèle de `drawStats` / `drawVersus` du HTML de référence + rapport d'erreurs |
| `specValues.ts` | Lecture des valeurs françaises, unités, comparabilité, vainqueur |
| `studioDataContract.ts`, `studioData.ts` | Contrat de données + adaptateur réel (`apiClient`) |
| `studioExport.ts` | Nom de fichier, PNG (`toBlob`), JSON versionné |
| `public/social-studio/logo-m.png` | Logo extrait du HTML de référence |
| `BackendNodeJs/src/controllers/socialStudioController.js` + `utils/studio*.js` | Routes admin en lecture seule |

## Routes (admin JWT, `authenticate` + `requireAdmin`, lecture seule, `no-store`)

- `GET /api/admin/social-studio/catalog?category=SCOOTER|MOTO` → contrat `catalog`.
  Modèles éligibles : `available_in_tunisia = TRUE` et fiche publiée. Tous, sans limite.
- `GET /api/admin/social-studio/rankings?kind=brands|models&period=…&month=YYYY-MM&from&to&category&timezone=Africa/Tunis&limit=10` → contrat `rankings`.
  Réponse : `metric, periodLabel, periodStart, periodEndExclusive, dataThrough, partial, totalConsultations, groupsCount, generatedAt, items[{id,label,count,percentage}]`.
  400 si paramètre invalide, 503 si la table `page_views` manque.

## Règles métier

- **Consultation** : mêmes règles que l'onglet Audience (`services/catalogPopularity.js`, réutilisé).
  - Une consultation = un visiteur sur un modèle, toutes années confondues, un jour (heure de Tunis).
  - Les orthographes sont fusionnées (« CF Moto » = « CFMOTO »), et le nom affiché vient de la table `brands`.
  - Une marque = la somme des consultations de ses modèles éligibles, comme le demande la spec. Marques et modèles partagent donc le même total.
  - Seuls les visiteurs ayant accepté la mesure d'audience sont enregistrés. Les robots sont filtrés à l'entrée.
  - Les adresses de pages sont résolues une fois côté Node, puis comptées avec une jointure d'égalité : une année entière reste une seule passe indexée sur `page_views`.
- **Intervalles** : chaque période est un intervalle `[début, fin)` en Africa/Tunis. « N derniers jours » couvre N jours, aujourd'hui compris. Les semaines commencent le lundi. Une période en cours est marquée partielle, avec son vrai intervalle.
- **Poids et prix du catalogue** : le poids et sa base (« ordre de marche » ou « à sec ») viennent du même chiffre. Quand le texte donne deux poids, le studio garde celui en ordre de marche. « 12.500 DT » se lit 12 500 DT, comme sur le site.
- **Pourcentages** : chaque pourcentage est calculé sur le total de tout le périmètre éligible, pris avant la coupe Top 10. Ils ne sont jamais ramenés à 100 %. Le front rejette une réponse incohérente (`validateRanking`).
- **Versus** : chaque côté a sa source (catalogue ou saisie manuelle). On peut permuter et restaurer les côtés. Le même id ne peut pas être choisi des deux côtés. Les unités sont normalisées. Une valeur n'est mise en avant que si la comparaison est valide : même unité, même base de poids et même protocole de consommation.
- **Aucune donnée de démonstration.** Une erreur reste affichée avec un bouton Réessayer. L'export est bloqué tant que l'aperçu contient une erreur.
- **Export JSON** : il contient les réglages, le preset, les données affichées et les ids sources. Il ne contient jamais les octets d'une photo importée (`embedded: false`), ni token, ni événement brut.

## Points non vérifiés / limites

- Le SQL des classements n'a pas été exécuté sur une vraie base, faute de PostgreSQL en local. La production n'a pas encore ces routes.
- Le trafic interne et admin n'est pas exclu, comme dans l'onglet Audience.
- Les fiches retirées ou archivées sont exclues aussi des périodes passées, car le statut n'a pas d'historique.
- Certaines photos de catalogue sont hébergées sans CORS (ex. malaguti.tn). L'export affiche alors une erreur explicite. Contournement : importer la photo à la main.
- Presets non validés, avec Safe Zones actives :
  - Statistics en Story et TikTok (`is`, `fs`, `tp`, `ts`) : « Classement trop serré » ou rangs sous 15 px. Ces formules viennent du prototype et sont gardées telles quelles.
  - Versus en TikTok Post : « Hauteur des lignes insuffisante ». Le preset `tp` par défaut, en marges manuelles, passe.

## Vérifier en local

```bash
npx tsx --test utils/socialStudio.test.ts
```
```bash
cd BackendNodeJs && node --test tests/socialStudio.test.js
```

Ensuite :

1. Lancer l'API avec une base qui contient `page_views` et `tech_specs`.
2. Lancer le front avec `npm run dev`.
3. Se connecter en super-admin.
4. Ouvrir Pilotage › Social Media Studio.
5. Choisir une période qui a des consultations, puis exporter en PNG et en JSON.
6. Dans Versus, choisir deux modèles du catalogue et vérifier les unités et la mise en avant.
