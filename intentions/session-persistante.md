POURQUOI : un utilisateur connecté ne doit pas être
déconnecté quand il recharge la page.

RÉSULTAT OBSERVABLE :

- connecté, puis F5 sur /shop : je reste sur /shop
- après déconnexion, /shop renvoie vers /login
- mauvais mot de passe : rien n'est enregistré
- stockage du navigateur bloqué : je peux quand même
  me connecter

ORACLES :

1. Connecté, après F5 : URL = /shop et titre
   "Boutique" visible.
2. Clic sur "Déconnexion", puis accès à /shop :
   URL = /login, et plus de session dans localStorage.
3. Mauvais mot de passe : message
   "Email ou mot de passe incorrect", URL = /login,
   localStorage vide (aucune clé), et "mauvais"
   n'apparaît nulle part dans localStorage.
4. Après connexion : "demo1234" n'apparaît nulle part
   dans localStorage.
5. Session invalide dans localStorage (valeur non JSON,
   JSON qui n'est pas un objet, email ou nom manquant
   ou vide), puis accès à /shop : URL = /login, et plus
   de session dans localStorage.
6. Après connexion : localStorage contient la clé
   "session" avec exactement
   { "email": "demo@shop.test", "name": "Démo" },
   et aucun autre champ.
7. localStorage inaccessible (lecture et écriture
   lèvent une erreur) : la page /login s'affiche, puis
   connexion avec demo@shop.test / demo1234 :
   URL = /shop et titre "Boutique" visible, aucun
   message d'erreur. Puis F5 : URL = /login (la session
   n'est pas gardée).
   Variante : après connexion, clic sur "Déconnexion" :
   URL = /login, aucun message d'erreur.

CONTRAINTES : session dans localStorage.
Ne jamais enregistrer le mot de passe.
Si localStorage est inaccessible, la connexion et la
déconnexion fonctionnent, sans garder la session.

HORS PÉRIMÈTRE : expiration de session, panier,
design, tests (pour l'agent dev uniquement : les
tests sont écrits par l'agent qa).
