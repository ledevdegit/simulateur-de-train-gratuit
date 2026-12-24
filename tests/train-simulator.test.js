import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseTrainSimulatorRoute, parseTrainSimulatorVehicle } from '../src/train-simulator.js';

async function content(name) {
  return readFile(new URL(`../content/${name}`, import.meta.url), 'utf8');
}

test('lit les métadonnées Train Simulator RouteProperties.xml', async () => {
  const route = parseTrainSimulatorRoute(await content('route-properties.xml'));
  assert.equal(route.id, 'fan-ts-route');
  assert.equal(route.name, 'Parcours Fan TS');
  assert.equal(route.source, 'train-simulator');
  assert.equal(route.blueprintId, 'TemplateRoutes/FanRoute.xml');
});

test('lit la masse impériale et les paramètres XML d’un véhicule', async () => {
  const locomotive = parseTrainSimulatorVehicle(await content('loco-fan.xml'), 'locomotive');
  const wagon = parseTrainSimulatorVehicle(await content('wagon-fan.xml'), 'wagon');

  assert.equal(locomotive.name, 'TS Fan Diesel');
  assert.ok(Math.abs(locomotive.mass - 90 * 1016.0469088) < 0.001);
  assert.equal(locomotive.length, 20);
  assert.equal(locomotive.maxForce, 250000);
  assert.equal(locomotive.maxSpeed, 160 / 3.6);
  assert.equal(wagon.mass, 24 * 1016.0469088);
});
