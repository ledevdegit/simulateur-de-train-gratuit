export const ROUTE_FORMAT = 'fan-sim-route';

export function createStraightRoute(name = 'Parcours importé', length = 1000) {
  return {
    format: ROUTE_FORMAT,
    version: 1,
    name,
    points: [[0, 0, 0], [0, 0, length]]
  };
}

export function prepareRoute(geometry) {
  const points = geometry.points.map(point => [...point]);
  const segments = [];
  let totalLength = 0;

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const delta = end.map((value, axis) => value - start[axis]);
    const length = Math.hypot(...delta);
    if (length === 0) {
      continue;
    }
    segments.push({
      start,
      end,
      startDistance: totalLength,
      endDistance: totalLength + length,
      length,
      tangent: delta.map(value => value / length)
    });
    totalLength += length;
  }

  if (segments.length === 0) {
    throw new Error('La voie doit contenir au moins deux points distincts');
  }

  return { ...geometry, points, segments, length: totalLength };
}

export function sampleRoute(route, distance) {
  const target = Math.max(0, Math.min(distance, route.length));
  const segment =
    route.segments.find(item => target <= item.endDistance) ??
    route.segments[route.segments.length - 1];
  const localDistance = Math.max(0, Math.min(segment.length, target - segment.startDistance));
  const ratio = segment.length === 0 ? 0 : localDistance / segment.length;
  const point = segment.start.map((value, axis) => value + (segment.end[axis] - value) * ratio);

  return { point, tangent: [...segment.tangent], distance: target };
}
