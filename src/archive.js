import { parseRouteGeometry, parseRouteMetadata, parseVehicle } from './content.js';
import { parseTrainSimulatorRoute, parseTrainSimulatorVehicle } from './train-simulator.js';
import { extractZip } from './zip.js';

const ARCHIVE_EXTENSIONS = new Set(['zip', 'rwp', 'ap']);
const TEXT_EXTENSIONS = new Set(['trk', 'eng', 'wag', 'json', 'xml', 'txt', 'md']);
const decoder = new TextDecoder();

function extension(name) {
  return name.split('.').pop().toLowerCase();
}

export function isArchiveName(name) {
  return ARCHIVE_EXTENSIONS.has(extension(name));
}

function bytesOf(data) {
  if (typeof data === 'string') return data;
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}

async function readArchive(data, archiveName, warnings, depth = 0) {
  if (depth > 3) throw new Error('Trop de niveaux d’archives imbriquées');
  const { entries, skipped } = await extractZip(bytesOf(data), {
    include: name => isArchiveName(name) || TEXT_EXTENSIONS.has(extension(name))
  });
  if (skipped.length) {
    warnings.push(`${archiveName}: ${skipped.length} entrée(s) ignorée(s) (binaire, volumineuse ou non prise en charge).`);
  }

  const texts = [];
  for (const entry of entries) {
    const entryName = `${archiveName}!${entry.name}`;
    if (isArchiveName(entry.name)) {
      try {
        texts.push(...await readArchive(entry.data, entryName, warnings, depth + 1));
      } catch (error) {
        warnings.push(`${entryName}: ${error.message}`);
      }
    } else {
      texts.push({ name: entryName, text: decoder.decode(entry.data) });
    }
  }
  return texts;
}

function setMetadata(content, metadata, name, warnings) {
  if (!content.metadata) {
    content.metadata = metadata;
  } else {
    warnings.push(`${name}: métadonnée de parcours supplémentaire ignorée.`);
  }
}

function setLocomotive(content, locomotive, name, warnings) {
  if (!content.locomotive) {
    content.locomotive = locomotive;
    if (locomotive.source === 'train-simulator') {
      warnings.push(`${name}: traction Train Simulator non convertie, valeurs génériques utilisées.`);
    }
  } else {
    warnings.push(`${name}: locomotive supplémentaire ignorée, la première est utilisée.`);
  }
}

function importText(content, file, warnings) {
  const name = file.name;
  const extensionName = extension(name);
  const text = file.text;

  if (extensionName === 'trk') {
    setMetadata(content, parseRouteMetadata(text), name, warnings);
  } else if (extensionName === 'eng') {
    setLocomotive(content, parseVehicle(text, 'locomotive'), name, warnings);
  } else if (extensionName === 'wag') {
    content.wagons.push(parseVehicle(text, 'wagon'));
  } else if (extensionName === 'json') {
    content.geometry = parseRouteGeometry(text);
  } else if (extensionName === 'xml') {
    if (name.toLowerCase().endsWith('routeproperties.xml') || text.includes('<cRouteProperties')) {
      setMetadata(content, parseTrainSimulatorRoute(text), name, warnings);
    } else {
      const kind = /(locomotive|engine|diesel|electric|steam)/i.test(name) ? 'locomotive' : 'wagon';
      const vehicle = parseTrainSimulatorVehicle(text, kind);
      if (kind === 'locomotive') {
        setLocomotive(content, vehicle, name, warnings);
      } else {
        content.wagons.push(vehicle);
      }
    }
  } else if (extensionName !== 'txt' && extensionName !== 'md') {
    warnings.push(`${name}: extension non prise en charge`);
  }
}

export async function importContent(files) {
  const content = { metadata: null, geometry: null, locomotive: null, wagons: [] };
  const warnings = [];

  for (const file of files) {
    try {
      if (isArchiveName(file.name)) {
        const entries = await readArchive(file.data, file.name, warnings);
        for (const entry of entries) importText(content, entry, warnings);
      } else {
        const data = bytesOf(file.data);
        importText(content, {
          name: file.name,
          text: typeof data === 'string' ? data : decoder.decode(data)
        }, warnings);
      }
    } catch (error) {
      warnings.push(`${file.name}: ${error.message}`);
    }
  }

  if (content.metadata?.source === 'train-simulator' && !content.geometry) {
    warnings.push('Géométrie Train Simulator non convertie : une voie droite temporaire sera utilisée.');
  }
  return { content, warnings };
}
