# 03-tableau-de-bord-maman

## Le projet
- But : le tableau de bord de la mère de Yanou, qui gère la maison. Méthode : de petites briques, elle les teste, on garde celles qui lui font gagner du temps.
- En ligne : https://meteo-monoblet.vercel.app (Vercel, équipe l-economie). Code : github.com/jouanyanou-png/meteo-monoblet (dépôt PUBLIC : aucune donnée privée dedans).
- Pour elle, « neuroergonomique » : gros boutons, une action à la fois, pas de fenêtre qui bloque, « Annuler » plutôt que confirmer.

## Briques en service
- `/` accueil.html : résumé météo 4 jours, cours or/argent/DJT/Bitcoin, dernière actu Trump.
- `/meteo` meteo.html : 4 tableaux (Meteociel, Météo-France, Météo Agricole, Météo Languedoc sur Alès, sans rafales) en pas de 3 h (choix de Yanou : un site moins régulier est recopié sur les lignes qu'il couvre), colonne Meteociel = sa vraie page découpée en iframes (positions MC_DECOUPE dans meteo.html, à remesurer si leur site change, sur un écran à l'échelle 1,25 : la page est toujours dessinée à cette échelle puis étirée, via --mc-zoom), recherche d'un autre lieu (Open-Meteo). Données : recuperer_meteo.py → donnees.js. Météo-France : page « v3 » depuis le 10/12/2026 (si elle change encore, la colonne affiche « lu le … »).
- `/investissements` : recuperer_bourse.py → bourse.js (prix du jour or/argent via Swissquote, DJT Yahoo, actus Trump) ; cryptos en direct (CoinGecko). Afficher les cours seulement, jamais de conseil.
- `/musiques` : liens YouTube lus dans la page, rangés en dossiers ; liste dans musiques.json via l'API GitHub (variable Vercel GITHUB_TOKEN).
- `/fil` fil.html + api/fil.js : « Mes chaînes », fil Telegram trié et résumé par Claude, lu dans le dépôt PRIVÉ github.com/jouanyanou-png/fil-maman (code dans le sous-dossier fil-maman/, ignoré par le dépôt public). Fermée jusqu'au jour J : voir PLAN-fil-telegram.md.
- Voix : voix.js + api/voix.js (Microsoft Thierry, msedge-tts) ; dictée : dictee.js.
- Meteociel filtre les robots (429) : ne pas contourner, même si Yanou le propose (ni nouveau robot, ni copie automatique via Chrome) ; secours GFS Open-Meteo (ciel calculé depuis les nuages). Demande d'autorisation possible via meteociel.fr/contact.
- Les demandes de modification de sa mère passent par le terminal, pas par le chatbot (décidé le 06/12/2026).
- Assistant : passe par le PC de Yanou (projet terminal-maison, encore dans OneDrive/Projet IA), marche seulement PC allumé, sans le contexte perso de Yanou.

## Comment ça tourne
- Les données sont mises à jour par une GitHub Action (.github/workflows/meteo.yml) qui commit donnees.js et bourse.js toutes les heures. Donc AVANT de travailler : `git pull` (la copie locale est vite en retard).
- Après une modif de page : `git push` (avec l'OK de Yanou), puis redéployer sur Vercel à la main (pas d'intégration Git) : create_deployment, slug l-economie, gitSource github, branche main.
- Tâche Windows « Meteo Monoblet » : désactivée (remplacée par la GitHub Action), pointe sur ce dossier.

## Règles du projet
- Ne jamais utiliser le jeton caché de l'API Météo-France (refusé).
- Vocaux de sa mère : transcrire avec faster-whisper (modèle small, décoder l'ogg avec av).
- Ce dossier a son propre dépôt git (sauvegardes ici, pas dans celui de l'atelier).
