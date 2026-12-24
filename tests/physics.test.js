import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation, setControls, stepSimulation } from '../src/physics.js';
import { prepareRoute, sampleRoute } from '../src/route.js';

function makeSimulation() {
  const route = prepareRoute({
    format: 'fan-sim-route',
    version: 1,
    name: 'Test',
    points: [[0, 0, 0], [0, 0, 1000]]
  });
  const locomotive = {
    name: 'Loco test',
    kind: 'locomotive',
    mass: 90000,
    length: 20,
    width: 3,
    height: 4,
    maxForce: 250000,
    maxContinuousForce: 180000,
    maxSpeed: 160 / 3.6,
    power: 1500000
  };
  const wagon = { ...locomotive, kind: 'wagon', name: 'Wagon test', mass: 24000, maxForce: null, power: null };
  return createSimulation(route, locomotive, [wagon]);
}

test('évalue la voie et interpole une position', () => {
  const simulation = makeSimulation();
  const sample = sampleRoute(simulation.route, 500);
  assert.equal(sample.point[2], 500);
  assert.deepEqual(sample.tangent, [0, 0, 1]);
});

test('accélère lorsque l’accélérateur est ouvert', () => {
  const simulation = makeSimulation();
  setControls(simulation, { throttle: 1, brake: 0 });
  for (let index = 0; index < 50; index += 1) {
    stepSimulation(simulation, 0.1);
  }
  assert.ok(simulation.speed > 0);
  assert.ok(simulation.distance > 0);
});

test('freine jusqu’à l’arrêt', () => {
  const simulation = makeSimulation();
  simulation.speed = 10;
  simulation.distance = 100;
  setControls(simulation, { throttle: 0, brake: 1 });
  stepSimulation(simulation, 1);
  assert.ok(simulation.speed < 10);
  for (let index = 0; index < 20; index += 1) {
    stepSimulation(simulation, 1);
  }
  assert.equal(simulation.speed, 0);
});

test('ne dépasse pas la fin de la voie', () => {
  const simulation = makeSimulation();
  simulation.distance = simulation.route.length - 1;
  simulation.speed = 10;
  setControls(simulation, { throttle: 0, brake: 0 });
  stepSimulation(simulation, 1);
  assert.equal(simulation.distance, simulation.route.length);
  assert.equal(simulation.speed, 0);
});
