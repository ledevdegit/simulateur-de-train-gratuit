import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';
import { importContent } from '../src/archive.js';
import { extractZip } from '../src/zip.js';

function uint16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value);
  return buffer;
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value);
  return buffer;
}

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name);
    const data = Buffer.from(entry.data);
    const method = entry.method ?? 0;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const local = Buffer.concat([
      uint32(0x04034b50), uint16(20), uint16(0), uint16(method), uint16(0), uint16(0),
      uint32(0), uint32(compressed.length), uint32(data.length), uint16(name.length), uint16(0),
      name, compressed
    ]);
    const central = Buffer.concat([
      uint32(0x02014b50), uint16(20), uint16(20), uint16(0), uint16(method), uint16(0), uint16(0),
      uint32(0), uint32(compressed.length), uint32(data.length), uint16(name.length), uint16(0),
      uint16(0), uint16(0), uint16(0), uint32(0), uint32(offset), name
    ]);
    localParts.push(local);
    centralParts.push(central);
    offset += local.length;
  }

  const central = Buffer.concat(centralParts);
  const end = Buffer.concat([
    uint32(0x06054b50), uint16(0), uint16(0), uint16(entries.length), uint16(entries.length),
    uint32(central.length), uint32(offset), uint16(0)
  ]);
  return Buffer.concat([...localParts, central, end]);
}

async function content(name) {
  return readFile(new URL(`../content/${name}`, import.meta.url));
}

test('extrait les entrées ZIP stockées et deflate en ignorant les binaires', async () => {
  const archive = makeZip([
    { name: 'trains/loco.eng', data: 'Engine ( Wagon ( Mass ( 90000kg ) ) )', method: 8 },
    { name: 'textures/loco.png', data: Buffer.from([1, 2, 3]) }
  ]);
  const result = await extractZip(archive, { include: name => name.endsWith('.eng') });

  assert.equal(result.entries.length, 1);
  assert.equal(new TextDecoder().decode(result.entries[0].data), 'Engine ( Wagon ( Mass ( 90000kg ) ) )');
  assert.deepEqual(result.skipped, ['textures/loco.png']);
});

test('importe les contenus Open Rails depuis un ZIP de fan', async () => {
  const archive = makeZip([
    { name: 'route.trk', data: await content('vallee-fans.trk') },
    { name: 'route.json', data: await content('vallee-fans.json') },
    { name: 'loco.eng', data: await content('loco-fan.eng') },
    { name: 'wagon.wag', data: await content('wagon-fan.wag') }
  ]);
  const result = await importContent([{ name: 'fan.zip', data: archive }]);

  assert.equal(result.content.metadata.name, 'Vallée des fans');
  assert.equal(result.content.locomotive.name, 'Loco Fan Diesel');
  assert.equal(result.content.wagons.length, 1);
  assert.equal(result.content.geometry.points.length, 8);
});

test('lit un RWP avec une archive AP imbriquée et des XML Train Simulator', async () => {
  const nested = makeZip([
    { name: 'Content/Routes/fan/RouteProperties.xml', data: await content('route-properties.xml') },
    { name: 'Assets/Fan/RailVehicles/Diesel/loco.xml', data: await content('loco-fan.xml') },
    { name: 'Assets/Fan/RailVehicles/Freight/wagon.xml', data: await content('wagon-fan.xml') },
    { name: 'Assets/Fan/model.bin', data: Buffer.from([1, 2, 3]) }
  ]);
  const outer = makeZip([{ name: 'assets.ap', data: nested }]);
  const result = await importContent([{ name: 'fan.rwp', data: outer }]);

  assert.equal(result.content.metadata.name, 'Parcours Fan TS');
  assert.equal(result.content.locomotive.name, 'TS Fan Diesel');
  assert.equal(result.content.wagons.length, 1);
  assert.ok(result.warnings.some(warning => warning.includes('voie droite temporaire')));
  assert.ok(result.warnings.some(warning => warning.includes('binaire')));
});
