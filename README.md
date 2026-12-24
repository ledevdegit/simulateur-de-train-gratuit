# Simulateur de train gratuit

Prototype de simulateur de train open source, pensé pour charger des contenus ferroviaires compatibles avec Open Rails et, lorsque les formats le permettent, des contenus Train Simulator.

## Démarrage

Aucune dépendance externe n’est nécessaire. Avec Node.js 22 ou supérieur :

```bash
npm start
```

Ouvrez ensuite `http://127.0.0.1:8080`. Le serveur écoute uniquement sur la boucle locale.

## Prototype

- Page HTML/CSS/JavaScript avec une vue 3D légère en canvas.
- Import de métadonnées Open Rails/MSTS `.trk`.
- Import de locomotives `.eng` et de wagons `.wag` texte.
- Import d’archives `.zip`, `.rwp` et `.ap`, y compris les archives imbriquées.
- Lecture best effort des métadonnées et de la masse des XML Train Simulator.
- Géométrie de voie dans un JSON ouvert au format `fan-sim-route`.
- Physique simplifiée : masse, effort de traction, puissance, résistance et pente.
- Contenus de démonstration originaux dans `content/`.

Lancez les tests avec :

```bash
npm test
```

## Compatibilité et limites

Le prototype lit les paramètres texte courants des fichiers Open Rails/MSTS et les archives ZIP/RWP/AP. Pour Train Simulator, il lit les métadonnées `RouteProperties.xml` et les paramètres XML disponibles des véhicules ; la masse numérique est interprétée en tonnes impériales. Il ne lit pas encore la géométrie complète `.tdb/.dat`, les modèles 3D binaires `.s`, les textures `.ace`, les blueprints `.bin` ou les formats propriétaires de Train Simulator. Sans géométrie convertie, une voie droite temporaire est utilisée et les paramètres de traction génériques sont signalés.

La géométrie JSON utilise des points `[x, y, z]` en mètres :

```json
{
  "format": "fan-sim-route",
  "version": 1,
  "name": "Mon parcours",
  "points": [[0, 0, 0], [0, 0, 500], [20, 2, 1000]]
}
```

## Objectifs

- Offrir une base de simulation simple et extensible.
- Charger des voies, des trains et leurs paramètres depuis des fichiers de configuration.
- Fournir une visualisation 3D et des commandes de conduite de base.
- Documenter les formats pris en charge et leurs limites.
