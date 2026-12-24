import { sampleRoute } from './route.js';

const UP = [0, 1, 0];

function add(a, b) {
  return a.map((value, index) => value + b[index]);
}

function scale(vector, amount) {
  return vector.map(value => value * amount);
}

function dot(a, b) {
  return a.reduce((total, value, index) => total + value * b[index], 0);
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function normalize(vector) {
  const length = Math.hypot(...vector);
  return length === 0 ? [1, 0, 0] : vector.map(value => value / length);
}

function rightFor(tangent) {
  return normalize(cross(UP, tangent));
}

function makeCamera(position, target) {
  const forward = normalize(target.map((value, index) => value - position[index]));
  const right = normalize(cross(UP, forward));
  const up = normalize(cross(forward, right));
  return { position, forward, right, up };
}

function project(point, camera, width, height) {
  const relative = point.map((value, index) => value - camera.position[index]);
  const depth = dot(relative, camera.forward);
  if (depth <= 0.2) {
    return null;
  }
  const focal = Math.min(width, height) * 0.9;
  return {
    x: width / 2 + (dot(relative, camera.right) / depth) * focal,
    y: height / 2 - (dot(relative, camera.up) / depth) * focal,
    depth
  };
}

function drawLine(context, start, end, color, lineWidth = 1) {
  if (!start || !end) {
    return;
  }
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.stroke();
}

function shadeColor(hex, factor) {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = Math.min(255, Math.round(((value >> 16) & 255) * factor));
  const green = Math.min(255, Math.round(((value >> 8) & 255) * factor));
  const blue = Math.min(255, Math.round((value & 255) * factor));
  return `rgb(${red}, ${green}, ${blue})`;
}

function drawTrack(context, route, distance, camera, width, height) {
  const start = Math.max(0, distance - 60);
  const end = Math.min(route.length, distance + 500);
  const samples = [];
  for (let current = start; current < end; current += 5) {
    samples.push(sampleRoute(route, current));
  }
  samples.push(sampleRoute(route, end));

  for (const sample of samples) {
    const right = rightFor(sample.tangent);
    const center = add(sample.point, scale(UP, 0.08));
    drawLine(
      context,
      project(add(center, scale(right, -1.6)), camera, width, height),
      project(add(center, scale(right, 1.6)), camera, width, height),
      '#6f513b',
      3
    );
  }

  for (const offset of [-0.7175, 0.7175]) {
    for (let index = 0; index < samples.length - 1; index += 1) {
      const current = samples[index];
      const next = samples[index + 1];
      const currentPoint = add(
        current.point,
        add(scale(rightFor(current.tangent), offset), scale(UP, 0.25))
      );
      const nextPoint = add(
        next.point,
        add(scale(rightFor(next.tangent), offset), scale(UP, 0.25))
      );
      drawLine(
        context,
        project(currentPoint, camera, width, height),
        project(nextPoint, camera, width, height),
        '#d7dce2',
        2
      );
    }
  }
}

function drawVehicle(context, vehicle, sample, color, camera, width, height) {
  const forward = sample.tangent;
  const right = rightFor(forward);
  const center = add(sample.point, scale(UP, vehicle.height / 2 + 0.3));
  const forwardHalf = scale(forward, vehicle.length / 2);
  const rightHalf = scale(right, vehicle.width / 2);
  const upHalf = scale(UP, vehicle.height / 2);
  const vertex = (forwardSide, rightSide, upSide) =>
    add(center, add(scale(forwardHalf, forwardSide), add(scale(rightHalf, rightSide), scale(upHalf, upSide))));

  const vertices = [
    vertex(-1, -1, -1),
    vertex(-1, -1, 1),
    vertex(-1, 1, -1),
    vertex(-1, 1, 1),
    vertex(1, -1, -1),
    vertex(1, -1, 1),
    vertex(1, 1, -1),
    vertex(1, 1, 1)
  ].map(point => project(point, camera, width, height));
  const faces = [
    [0, 1, 3, 2],
    [4, 6, 7, 5],
    [0, 2, 6, 4],
    [1, 5, 7, 3],
    [0, 4, 5, 1],
    [2, 3, 7, 6]
  ];
  const renderFaces = faces
    .map((indices, index) => ({
      indices,
      index,
      points: indices.map(vertexIndex => vertices[vertexIndex]),
      depth: indices.reduce((total, vertexIndex) => total + (vertices[vertexIndex]?.depth ?? 0), 0) / 4
    }))
    .filter(face => face.points.every(Boolean))
    .sort((a, b) => b.depth - a.depth);

  const factors = [0.62, 0.9, 0.55, 1.05, 0.75, 0.82];
  for (const face of renderFaces) {
    context.beginPath();
    context.moveTo(face.points[0].x, face.points[0].y);
    for (const point of face.points.slice(1)) {
      context.lineTo(point.x, point.y);
    }
    context.closePath();
    context.fillStyle = shadeColor(color, factors[face.index]);
    context.fill();
    context.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    context.lineWidth = 1;
    context.stroke();
  }
}

export function renderScene(canvas, simulation) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#87b9e8');
  sky.addColorStop(1, '#d9e8f5');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  const ground = context.createLinearGradient(0, height * 0.4, 0, height);
  ground.addColorStop(0, '#7c9b65');
  ground.addColorStop(1, '#415f3c');
  context.fillStyle = ground;
  context.fillRect(0, height * 0.42, width, height * 0.58);

  if (!simulation) {
    context.fillStyle = '#17202a';
    context.font = '18px sans-serif';
    context.fillText('Chargez une démo ou importez des fichiers pour commencer.', 24, 40);
    return;
  }

  const sample = sampleRoute(simulation.route, simulation.distance);
  const cameraPosition = add(
    sample.point,
    add(scale(sample.tangent, -24), scale(UP, 9))
  );
  const target = add(sample.point, add(scale(sample.tangent, 35), scale(UP, 2)));
  const camera = makeCamera(cameraPosition, target);
  drawTrack(context, simulation.route, simulation.distance, camera, width, height);

  const [locomotive, ...wagons] = simulation.vehicles;
  drawVehicle(context, locomotive, sample, '#c43d3d', camera, width, height);
  let rear = simulation.distance - locomotive.length / 2;

  for (const wagon of wagons) {
    rear -= 1 + wagon.length / 2;
    if (rear >= 0) {
      drawVehicle(
        context,
        wagon,
        sampleRoute(simulation.route, rear),
        '#416b9b',
        camera,
        width,
        height
      );
    }
    rear -= wagon.length / 2;
  }
}
