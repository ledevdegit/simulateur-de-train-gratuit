const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const MAX_ENTRIES = 512;
const MAX_ENTRY_SIZE = 20 * 1024 * 1024;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;
const decoder = new TextDecoder();

function findEndRecord(view) {
  const minimum = Math.max(0, view.byteLength - 22 - 65535);
  for (let offset = view.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === END_SIGNATURE) return offset;
  }
  return -1;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('La décompression ZIP deflate n’est pas disponible dans ce navigateur');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function extractZip(buffer, { include = () => true } = {}) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 22) throw new Error('Archive ZIP trop courte');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEndRecord(view);
  if (end === -1) throw new Error('Fin d’archive ZIP introuvable');

  const count = view.getUint16(end + 10, true);
  const centralOffset = view.getUint32(end + 16, true);
  if (count === 0xffff || centralOffset === 0xffffffff) {
    throw new Error('Les archives ZIP64 ne sont pas prises en charge');
  }
  if (count > MAX_ENTRIES) throw new Error('Archive ZIP trop volumineuse');

  const entries = [];
  const skipped = [];
  let cursor = centralOffset;
  let totalSize = 0;

  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > bytes.byteLength || view.getUint32(cursor, true) !== CENTRAL_SIGNATURE) {
      throw new Error('Répertoire ZIP invalide');
    }

    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLength)).replaceAll('\\', '/');
    cursor = nameStart + nameLength + extraLength + commentLength;

    if (name.endsWith('/')) continue;
    if (!include(name)) {
      skipped.push(name);
      continue;
    }
    if (size === 0xffffffff || compressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new Error('Les entrées ZIP64 ne sont pas prises en charge');
    }
    if (
      (flags & 1) ||
      size > MAX_ENTRY_SIZE ||
      totalSize + size > MAX_TOTAL_SIZE ||
      (method !== 0 && method !== 8)
    ) {
      skipped.push(name);
      continue;
    }
    totalSize += size;

    if (localOffset + 30 > bytes.byteLength || view.getUint32(localOffset, true) !== LOCAL_SIGNATURE) {
      throw new Error(`En-tête ZIP local invalide : ${name}`);
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    let data;
    if (method === 0) {
      data = compressed;
    } else if (method === 8) {
      data = await inflateRaw(compressed);
    } else {
      throw new Error(`Méthode de compression ZIP non prise en charge : ${method}`);
    }
    if (data.byteLength !== size) throw new Error(`Taille ZIP incohérente : ${name}`);
    entries.push({ name, data });
  }

  return { entries, skipped };
}
