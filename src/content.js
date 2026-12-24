import {
  findBlockDeep,
  findValueDeep,
  parseQuantity,
  parseSTF
} from './stf.js';
import { ROUTE_FORMAT } from './route.js';

function findInRoots(roots, name) {
  for (const root of roots) {
    const block = findBlockDeep(root, name);
    if (block) {
      return block;
    }
  }
  return null;
}

export function parseRouteMetadata(source) {
  const roots = parseSTF(source);
  const route = roots.find(block => block.name.toLowerCase() === 'tr_routefile') ?? roots[0];
  if (!route) {
    throw new Error('Fichier de parcours .trk vide');
  }

  return {
    id: findValueDeep(route, 'RouteID') ?? 'route-importee',
    name: findValueDeep(route, 'Name') ?? findValueDeep(route, 'RouteID') ?? 'Parcours importé',
    description: findValueDeep(route, 'Description') ?? ''
  };
}

export function parseVehicle(source, kind = 'wagon') {
  const roots = parseSTF(source);
  const wagon = findInRoots(roots, 'Wagon');
  if (!wagon) {
    throw new Error('Bloc Wagon introuvable dans le fichier');
  }

  const engine = kind === 'locomotive' ? findInRoots(roots, 'Engine') : null;
  const mass = parseQuantity(findValueDeep(wagon, 'Mass'), 'mass');
  if (mass === null || mass <= 0) {
    throw new Error('Masse absente ou invalide dans le bloc Wagon');
  }

  const length =
    parseQuantity(
      findValueDeep(wagon, 'ORTSLengthCarBody') ?? findValueDeep(wagon, 'Length'),
      'length'
    ) ?? 15;
  const width = parseQuantity(findValueDeep(wagon, 'Width'), 'length') ?? 3;
  const height = parseQuantity(findValueDeep(wagon, 'Height'), 'length') ?? 4;
  const name =
    findValueDeep(roots, 'AuthName') ?? findValueDeep(roots, 'UiD') ?? 'Véhicule importé';

  return {
    kind,
    name,
    mass,
    length,
    width,
    height,
    maxForce: engine
      ? parseQuantity(
          findValueDeep(engine, 'MaxForce') ?? findValueDeep(engine, 'MaxContinuousForce'),
          'force'
        )
      : null,
    maxContinuousForce: engine
      ? parseQuantity(findValueDeep(engine, 'MaxContinuousForce'), 'force')
      : null,
    maxSpeed: engine
      ? parseQuantity(
          findValueDeep(engine, 'MaxVelocity') ??
            findValueDeep(engine, 'SpeedMax') ??
            findValueDeep(engine, 'ORTSMaxVelocity'),
          'speed'
        )
      : null,
    power: engine
      ? parseQuantity(
          findValueDeep(engine, 'MaximalPower') ??
            findValueDeep(engine, 'MaxPower') ??
            findValueDeep(engine, 'Power'),
          'power'
        )
      : null
  };
}

export function parseRouteGeometry(input) {
  const data = typeof input === 'string' ? JSON.parse(input) : input;
  if (data?.format !== ROUTE_FORMAT) {
    throw new Error(`Format de géométrie attendu : ${ROUTE_FORMAT}`);
  }
  if (!Array.isArray(data.points) || data.points.length < 2) {
    throw new Error('La géométrie doit contenir au moins deux points');
  }

  const points = data.points.map(point => {
    const values = Array.isArray(point) ? point : [point?.x, point?.y, point?.z];
    if (values.length < 3 || values.slice(0, 3).some(value => !Number.isFinite(value))) {
      throw new Error('Chaque point de voie doit contenir trois coordonnées numériques');
    }
    return values.slice(0, 3).map(Number);
  });

  return {
    format: ROUTE_FORMAT,
    version: 1,
    name: data.name ?? 'Parcours importé',
    points
  };
}
