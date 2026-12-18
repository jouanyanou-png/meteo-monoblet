# État : 03-tableau-de-bord-maman
> Mis à jour le 18/12/2026

## En cours
- 5 briques en ligne : accueil, météo, investissements, musiques, « Mes chaînes » (/fil, fermée jusqu'au jour J).
- Météo (refaite le 12/12) :
  - Météo-France relu sur sa nouvelle page (il était figé au 10/12) : toutes les heures d'aujourd'hui et demain, plus forte rafale sur 3 h.
  - Météo Languedoc sur Alès (Le Vigan trop venté), sans colonne ni estimation de rafales.
  - Pas de 3 h gardé ; version heure par heure dans la branche git `version-heure-par-heure`.
  - Meteociel bloque toujours le robot : la colonne Meteociel montre sa vraie page découpée et recollée (sans humidité ni pression, 3 jours + tendances = 10 jours), défile avec les autres. Depuis le 18/12 les 2 pages se suivent sans coupure : un seul en-tête, fixe en haut, et une seule case pour le jour au raccord. La moyenne de l'accueil garde le secours GFS.
  - Les 4 tableaux se partagent toute la largeur de l'écran.
  - Vérifié le 15/12 contre les sites (Météo-France, Agricole, Languedoc) : températures, icônes et vent correspondent.
  - Voyant dans le titre de chaque tableau (15/12) : vert à jour, orange ancien, rouge en panne ; Meteociel « en direct ».
  - Vérif quotidienne vers 18 h 35 jusqu'au 29/12 (tâche de ce terminal, s'arrête s'il est fermé), notes dans verif-meteo.md.
- Investissements (15/12) : barre « Les 3 graphiques » au-dessus (durée pour or, argent, DJT ensemble), boutons de chaque carte indépendants.
- Accueil, voix, dictée : inchangés (voir ETAT précédent dans le journal du 08/12).

## Prochaine étape
- Lire le bilan de verif-meteo.md le 29/12.
- Icône « couvert et averses » : montre un petit soleil (non corrigé, à décider si ça gêne).
- Retour de sa mère sur le raccord Meteociel (non testé sur son Linux). À revoir à une autre heure : si le tableau de Meteociel finit à une autre heure, le jour peut réapparaître 2 fois.
- Si Meteociel change sa mise en page, la découpe se décale : remesurer (MC_DECOUPE et retouches .mc-raccord, meteo.html).
- Décider : Météo Agricole, dessin exact de l'heure (comme le site) ou le plus nuageux des 3 heures (règle actuelle) ?
- Brique « Dossiers en attente » (onglets) : testée d'abord dans 01-tableau-de-bord.
- Jour J (quand sa mère a Claude) : voir PLAN-fil-telegram.md.

## En attente (de qui, de quoi)
- Yanou : envoyer le message à Meteociel (formulaire meteociel.fr/contact, brouillon donné le 12/12) et transmettre leur réponse.
- Yanou : navigateur de sa mère sous Linux ; jour J à choisir avec elle.
