# État : 03-tableau-de-bord-maman
> Mis à jour le 06/12/2026

## En cours
- 5 briques en ligne : accueil, météo, investissements, musiques, « Mes chaînes » (/fil, fermée jusqu'au jour J).
- Chats (accueil et météo) : pas de suggestions, une ligne « zone de texte qui grandit + 🎤 + ➤ », « 🔄 Relancer » en haut. Le micro écoute jusqu'au clic (⏹ coupe, ➤ envoie).
- Voix : bouton « 🔊 Écouter » sous chaque réponse, voix Microsoft Thierry (fr-CA) via api/voix.js (msedge-tts, non officiel), voix du navigateur en secours. Lecture automatique si la question a été dictée.
- Accueil : Point du jour et ligne Dehors retirés ; cours avec icônes dessinées (lingots or/argent, courbe DJT, pièce Bitcoin) et grosse pastille ▲ verte / ▼ rouge « +11 € aujourd'hui ».
- Meteociel bloque notre robot (429 « trafic de bots ») depuis le 06/12 7 h : sa colonne est remplie par le même modèle GFS via Open-Meteo (10 jours, libellé « secours »). Bug de date après minuit corrigé.

## Prochaine étape
- Avoir le retour de sa mère sur la voix Thierry, la dictée et les nouveaux cours.
- Jour J (quand sa mère a Claude) : clés Claude + Telegram, secrets du dépôt privé fil-maman, FIL_CODE et FIL_GITHUB_TOKEN sur Vercel, allumer l'Action horaire.
- Ensuite : brique « Dossiers en attente ».

## En attente (de qui, de quoi)
- Yanou : choisir le jour J avec sa mère ; ajouter si besoin `Bash(git push:*)` dans /permissions (sinon OK à chaque envoi).
- Meteociel : levée du blocage (rien à faire, le robot reprend tout seul).
