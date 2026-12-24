import test from 'node:test';
import assert from 'node:assert/strict';
import { findValueDeep, parseQuantity, parseSTF } from '../src/stf.js';

test('parse les blocs STF imbriqués, les commentaires et les chaînes', () => {
  const blocks = parseSTF(`
    SIMISA@@1000
    // commentaire
    Engine (
      AuthName ( "Loco de test" )
      Wagon (
        Mass ( 25000kg )
      )
    )
  `);

  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].name, 'Engine');
  assert.equal(findValueDeep(blocks, 'AuthName'), 'Loco de test');
  assert.equal(findValueDeep(blocks, 'Mass'), '25000kg');
});

test('convertit les unités Open Rails en unités SI', () => {
  assert.equal(parseQuantity('25t', 'mass'), 25000);
  assert.equal(parseQuantity('250kN', 'force'), 250000);
  assert.equal(parseQuantity('1500kW', 'power'), 1500000);
  assert.equal(parseQuantity('160km/h', 'speed'), 160 / 3.6);
  assert.equal(parseQuantity('20m', 'length'), 20);
  assert.equal(parseQuantity('invalide', 'mass'), null);
});
