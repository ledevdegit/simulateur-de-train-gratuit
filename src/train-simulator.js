import { parseQuantity } from './stf.js';
import {
  findXmlElement,
  findXmlElements,
  findXmlText,
  parseXml
} from './xml.js';

const IMPERIAL_TON = 1016.0469088;

function quantityWithDefault(value, type, defaultScale) {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();
  if (/[a-zA-Z/%]/.test(text)) return parseQuantity(text, type);
  const amount = Number(text);
  return Number.isFinite(amount) ? amount * defaultScale : null;
}

function explicitQuantity(value, type) {
  if (value === null || value === undefined || !/[a-zA-Z/%]/.test(String(value))) {
    return null;
  }
  return parseQuantity(value, type);
}

function displayName(root, fallback) {
  const display = findXmlElement(root, 'DisplayName');
  if (display) {
    return findXmlText(display, 'English') || findXmlText(display, 'French') || fallback;
  }
  return findXmlText(root, 'Name') || fallback;
}

export function parseTrainSimulatorRoute(source) {
  const document = parseXml(source);
  const route = findXmlElement(document, 'cRouteProperties');
  if (!route) throw new Error('RouteProperties.xml Train Simulator introuvable');

  const blueprint = findXmlElements(route, 'BlueprintID')
    .map(element => element.text.trim())
    .find(Boolean) ?? null;

  return {
    id: findXmlText(route, 'DevString') ?? 'train-simulator-route',
    name: displayName(route, 'Parcours Train Simulator'),
    description: 'Métadonnées Train Simulator importées. La géométrie du parcours doit être convertie.',
    source: 'train-simulator',
    blueprintId: blueprint
  };
}

export function parseTrainSimulatorVehicle(source, kind = 'wagon') {
  const document = parseXml(source);
  const root = document.children[0];
  if (!root || localNameIsRoute(root.name)) {
    throw new Error('XML de véhicule Train Simulator introuvable');
  }

  const mass = quantityWithDefault(findXmlText(root, 'Mass'), 'mass', IMPERIAL_TON);
  if (mass === null || mass <= 0) {
    throw new Error('Masse Train Simulator absente ou invalide');
  }

  return {
    kind,
    name: displayName(root, 'Véhicule Train Simulator'),
    source: 'train-simulator',
    mass,
    length: quantityWithDefault(
      findXmlText(root, 'CollisionLength') ?? findXmlText(root, 'Length'),
      'length',
      1
    ) ?? 15,
    width: quantityWithDefault(findXmlText(root, 'CollisionWidth'), 'length', 1) ?? 3,
    height: quantityWithDefault(findXmlText(root, 'CollisionHeight'), 'length', 1) ?? 4,
    maxForce: explicitQuantity(
      findXmlText(root, 'MaxTractiveEffort') ?? findXmlText(root, 'MaxForce'),
      'force'
    ),
    maxContinuousForce: null,
    maxSpeed: explicitQuantity(
      findXmlText(root, 'MaxSpeed') ?? findXmlText(root, 'MaximumSpeed'),
      'speed'
    ),
    power: explicitQuantity(
      findXmlText(root, 'MaxPower') ?? findXmlText(root, 'MaximalPower'),
      'power'
    )
  };
}

function localNameIsRoute(name) {
  return name.split(':').pop().toLowerCase() === 'crouteproperties';
}
