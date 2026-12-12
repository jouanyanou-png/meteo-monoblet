# État : 03-tableau-de-bord-maman
> Mis à jour le 12/12/2026

## En cours
- 5 briques en ligne : accueil, météo, investissements, musiques, « Mes chaînes » (/fil, fermée jusqu'au jour J).
- Météo (refaite le 12/12) :
  - Météo-France relu sur sa nouvelle page (il était figé au 10/12) : toutes les heures d'aujourd'hui et demain, plus forte rafale sur 3 h.
  - Météo Languedoc sur Alès (Le Vigan trop venté), sans colonne ni estimation de rafales.
  - Pas de 3 h gardé ; version heure par heure dans la branche git `version-heure-par-heure`.
  - Meteociel bloque toujours le robot : secours GFS (ciel calculé depuis les nuages, ~2 dessins sur 3 identiques) + vraie page Meteociel en iframe sous les tableaux.
  - Les 4 tableaux se partagent toute la largeur de l'écran.
- Accueil, investissements, voix, dictée : inchangés (voir ETAT précédent dans le journal du 08/12).

## Prochaine étape
- Retour de sa mère sur la météo corrigée et la page Meteociel en bas.
- Décider : Météo Agricole, dessin exact de l'heure (comme le site) ou le plus nuageux des 3 heures (règle actuelle) ?
- Brique « Dossiers en attente » (onglets) : testée d'abord dans 01-tableau-de-bord.
- Jour J (quand sa mère a Claude) : voir PLAN-fil-telegram.md.

## En attente (de qui, de quoi)
- Yanou : envoyer le message à Meteociel (formulaire meteociel.fr/contact, brouillon donné le 12/12) et transmettre leur réponse.
- Yanou : navigateur de sa mère sous Linux ; jour J à choisir avec elle.
- Commits de la clôture non envoyés sur GitHub (push à faire avec l'OK de Yanou).
