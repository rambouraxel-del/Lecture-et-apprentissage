# Lecture & apprentissage

Bibliothèque personnelle pour lire et annoter des documents, des pages Wikipédia et des articles de presse, puis retrouver ses fiches de révision.

- Importe un PDF, un fichier TXT ou Markdown, ajoute une page web ou crée une fiche indépendante.
- Le lecteur Wikipédia affiche les articles et suit leurs liens internes. Chaque adresse retrouve son carnet. Les pages web ordinaires s’ouvrent sur leur site d’origine ou dans le lecteur lorsque le site le permet. Il est possible de coller un extrait dans le lecteur.
- Crée des dossiers colorés, déplace tes ressources et indique où tu en es avec les statuts À lire, En cours, À réviser et Révisé.
- Les carnets acceptent la mise en forme et les liens. Un lien vers un autre carnet ouvre son onglet à droite et laisse la lecture en cours visible.
- Les données sont conservées avec IndexedDB, dans le navigateur et pour l’adresse du site utilisée. Les notes s’exportent au format Markdown. Cet export ne contient pas les documents importés.

## Lancer en local

Depuis la racine, démarre un serveur statique, par exemple avec `python -m http.server 8000`, puis ouvre `http://localhost:8000`. Aucun environnement de compilation ni extension de navigateur n’est requis.
