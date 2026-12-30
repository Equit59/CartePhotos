# Carte de mes photos

Toutes mes photos et vidéos sur une vraie carte, façon iPhone. L'appli tourne entièrement dans le navigateur : les photos sont lues sur place, **rien n'est envoyé sur Internet ni dans ce dépôt**.

## Mettre en ligne

1. Crée un dépôt public nommé `CartePhotos`.
2. Glisse-dépose le **contenu** de ce dossier dans « uploading an existing file », puis **Commit changes**.
3. **Settings → Pages** : Source « Deploy from a branch », branche `main`, dossier `/ (root)`, **Save**.
4. Une à deux minutes plus tard, l'appli est sur `https://<compte>.github.io/CartePhotos/`.

## Utiliser

**Sur le PC (Chrome ou Edge).** « Choisir mon dossier de photos » : le dossier est analysé sans être copié. Seule une vignette d'environ 15 Ko par photo est gardée dans le navigateur. À chaque ouverture, l'appli cherche les nouveautés. Choisis « Autoriser à chaque visite » si Chrome le propose.

**Sur l'iPhone.** Ouvre la page dans Safari, Partager → « Sur l'écran d'accueil », puis lance « Ma carte » depuis son icône (l'icône et Safari ont des données séparées). Ensuite :
- sur le PC : ••• → « Envoyer vers l'iPhone », et mets le fichier `.carte` dans iCloud Drive ;
- sur l'iPhone : « Recevoir le catalogue du PC ».

Le catalogue contient vignettes, dates, lieux, légendes et favoris, pas les originaux. Dans l'autre sens, un catalogue créé sur l'iPhone rapporte tes légendes et favoris au PC.

## À savoir

- **iCloud pour Windows** : lire un fichier « en ligne uniquement » le télécharge. Vérifie l'espace disque, ou analyse une copie sur un autre disque.
- **Transfert par câble** : sur l'iPhone, Réglages → Apps → Photos → « Conserver les originaux » garde les HEIC et leur position.
- **Vidéos HEVC** : Chrome a besoin d'une carte graphique compatible. Sinon la vidéo est placée sur la carte, mais pas lue.
- Une Live Photo (`IMG_1234.HEIC` + `.MOV`) et une retouche (`IMG_E1234`) comptent pour une seule photo.
- Les données sont liées au navigateur : effacer les données du site efface la carte, jamais les photos.

## Le code

| Fichier | Rôle |
|---|---|
| `js/appli.js` | onglets, pages, recherche, réglages |
| `js/analyse.js` | dossiers liés, import, catalogue |
| `js/travailleur.js`, `js/meta.js` | lecture EXIF / HEIC / MOV et vignettes, en arrière-plan |
| `js/carte.js`, `js/style-carte.js` | carte, regroupements, couleurs du plan |
| `js/grille.js`, `js/visionneuse.js` | grille fluide, plein écran et gestes |
| `js/base.js`, `js/etat.js` | base locale IndexedDB, fiches, recherche |
| `js/lieux.js`, `donnees/` | noms de lieux sans connexion |
| `sw.js` | mode hors connexion (change `V` pour forcer une mise à jour) |

Aucune étape de compilation. Pour essayer en local : `python -m http.server` puis `http://localhost:8000`.

## Sources et licences

Carte : [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, © contributeurs OpenStreetMap (ODbL). Satellite : IGN (Licence Ouverte) en France, [Sentinel-2 cloudless](https://s2maps.eu) par EOX ailleurs (CC BY-NC-SA 4.0, usage non commercial). Lieux : GeoNames (CC BY 4.0), communes IGN / INSEE (Licence Ouverte), Natural Earth (domaine public).
Bibliothèques : MapLibre GL JS (BSD-3), Supercluster et topojson-client (ISC), exifr (MIT), libheif-js (LGPL-3).
