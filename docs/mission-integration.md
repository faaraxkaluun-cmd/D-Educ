# Intégration des jeux Vercel

Le catalogue et le lecteur ne modifient pas le diplôme du jeu externe.

1. Copier `public/djibeduc-mission-bridge.js` dans le projet du jeu Vercel.
2. Charger ce fichier par `<script src="/djibeduc-mission-bridge.js"></script>` avant la fin du document.
3. À la fin réelle de `finishGame()`, ajouter `window.djibeducResult?.({score, attempts: 1, status: 'completed'});` (adapter le nombre de tentatives au jeu).
4. Publier le jeu Vercel. Autoriser les origines DjibEduc dans les règles `frame-ancestors` si elles sont présentes ; ne pas retirer les autres protections du site.

Le jeu Évolution fourni ne transmet actuellement aucun postMessage. Son diplôme affiche « Jeune biologiste », permet l'impression et son partage WhatsApp inclut le prénom. Adapter ce partage pour omettre le nom, ajouter le logo DjibEduc et la date, et aligner le titre sur « Jeune spécialiste de l’évolution » après validation du propriétaire du jeu. Sans cette adaptation, le diplôme natif reste intact, mais n’est pas présenté comme conforme à toutes les exigences.

Les scores reçus sont déclarés et non certifiés. Ils n'accordent ni XP ni pièces. Pour certifier les résultats, prévoir une validation serveur du jeu (réponses ou preuve signée) ; aucun secret ne doit être transmis au navigateur.
