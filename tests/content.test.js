import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseRouteGeometry, parseRouteMetadata, parseVehicle } from '../src/content.js';

async function content(name) {
  return readFile(new URL(`../content/${name}`, import.meta.url), 'utf8');
}

test('lit les métadonnées d’un fichier .trk', async () => {
  const route = parseRouteMetadata(await content('vallee-fans.trk'));
  assert.equal(route.id, 'vallee-fans');
  assert.equal(route.name, 'Vallée des fans');
});

test('lit la locomotive et le wagon de démonstration', async () => {
  const locomotive = parseVehicle(await content('loco-fan.eng'), 'locomotive');
  const wagon = parseVehicle(await content('wagon-fan.wag'), 'wagon');

  assert.equal(locomotive.mass, 90000);
  assert.equal(locomotive.maxForce, 250000);
  assert.equal(locomotive.maxSpeed, 160 / 3.6);
  assert.equal(locomotive.power, 1500000);
  assert.equal(wagon.mass, 24000);
  assert.equal(wagon.length, 18);
});

test('valide la géométrie JSON du parcours', async () => {
  const geometry = parseRouteGeometry(await content('vallee-fans.json'));
  assert.equal(geometry.format, 'fan-sim-route');
  assert.ok(geometry.points.length >= 2);
  assert.throws(() => parseRouteGeometry({ format: 'autre', points: [] }), /Format/);
});
