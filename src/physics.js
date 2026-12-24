import { sampleRoute } from './route.js';

const GRAVITY = 9.81;
const ROLLING_RESISTANCE = 0.0015;
const AIR_DENSITY = 1.225;
const DRAG_AREA = 8;

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function createSimulation(route, locomotive, wagons = []) {
  if (!locomotive) {
    throw new Error('Une locomotive est nécessaire');
  }

  const vehicles = [locomotive, ...wagons];
  return {
    route,
    vehicles,
    totalMass: vehicles.reduce((total, vehicle) => total + vehicle.mass, 0),
    maxForce: locomotive.maxForce ?? locomotive.maxContinuousForce ?? 100000,
    maxSpeed: locomotive.maxSpeed ?? 30,
    power: locomotive.power ?? null,
    distance: 0,
    speed: 0,
    throttle: 0,
    brake: 1,
    running: false
  };
}

export function setControls(simulation, controls) {
  if (controls.throttle !== undefined) {
    simulation.throttle = clamp(Number(controls.throttle), 0, 1);
  }
  if (controls.brake !== undefined) {
    simulation.brake = clamp(Number(controls.brake), 0, 1);
  }
}

export function stepSimulation(simulation, deltaTime) {
  if (deltaTime <= 0) {
    return simulation;
  }

  const sample = sampleRoute(simulation.route, simulation.distance);
  const speed = simulation.speed;
  let traction = simulation.throttle * simulation.maxForce;

  if (simulation.power > 0 && speed > 0.5) {
    traction = Math.min(traction, simulation.power / speed);
  }
  if (speed >= simulation.maxSpeed) {
    traction = 0;
  }

  const rollingResistance =
    speed < 0.01 && traction === 0
      ? 0
      : ROLLING_RESISTANCE * simulation.totalMass * GRAVITY;
  const aerodynamicResistance = 0.5 * AIR_DENSITY * DRAG_AREA * speed * speed;
  const gravityForce = simulation.totalMass * GRAVITY * sample.tangent[1];
  const brakeForce = simulation.brake * simulation.totalMass * 1.2;
  const netForce = traction - rollingResistance - aerodynamicResistance - gravityForce - brakeForce;
  const nextSpeed = clamp(speed + (netForce / simulation.totalMass) * deltaTime, 0, simulation.maxSpeed);

  simulation.speed = nextSpeed;
  simulation.distance = Math.min(
    simulation.route.length,
    simulation.distance + nextSpeed * deltaTime
  );
  if (simulation.distance >= simulation.route.length) {
    simulation.speed = 0;
  }

  return simulation;
}
