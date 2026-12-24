export function tokenizeSTF(source) {
  const tokens = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (char === '/' && source[index + 1] === '/') {
      while (index < source.length && source[index] !== '\n') {
        index += 1;
      }
      continue;
    }

    if (char === '(' || char === ')') {
      tokens.push({ type: char === '(' ? 'open' : 'close', value: char });
      index += 1;
      continue;
    }

    if (char === '"') {
      index += 1;
      let value = '';
      let closed = false;

      while (index < source.length) {
        const current = source[index++];
        if (current === '"') {
          closed = true;
          break;
        }
        if (current === '\\' && index < source.length) {
          const escaped = source[index++];
          value += escaped === 'n' ? '\n' : escaped === 't' ? '\t' : escaped;
        } else {
          value += current;
        }
      }

      if (!closed) {
        throw new Error('Chaîne de caractères non terminée');
      }
      tokens.push({ type: 'string', value });
      continue;
    }

    let value = '';
    while (
      index < source.length &&
      !/[\s()]/.test(source[index]) &&
      source[index] !== '"'
    ) {
      if (source[index] === '/' && source[index + 1] === '/') {
        break;
      }
      value += source[index++];
    }

    if (value) {
      tokens.push({ type: 'atom', value });
    }
  }

  return tokens;
}

export function parseSTF(source) {
  const tokens = tokenizeSTF(source);
  let cursor = 0;

  function parseBlock() {
    const name = tokens[cursor++];
    if (!name || (name.type !== 'atom' && name.type !== 'string')) {
      throw new Error('Nom de bloc STF invalide');
    }
    if (tokens[cursor]?.type !== 'open') {
      throw new Error(`Bloc ${name.value} sans parenthèse ouvrante`);
    }
    cursor += 1;

    const block = { name: name.value, values: [], children: [] };

    while (cursor < tokens.length && tokens[cursor].type !== 'close') {
      const token = tokens[cursor];
      if (token.type === 'open') {
        throw new Error(`Parenthèse inattendue dans ${name.value}`);
      }

      if (
        (token.type === 'atom' || token.type === 'string') &&
        tokens[cursor + 1]?.type === 'open'
      ) {
        block.children.push(parseBlock());
      } else {
        block.values.push(token.value);
        cursor += 1;
      }
    }

    if (tokens[cursor]?.type !== 'close') {
      throw new Error(`Bloc ${name.value} non terminé`);
    }
    cursor += 1;
    return block;
  }

  const blocks = [];
  while (cursor < tokens.length) {
    const token = tokens[cursor];
    if (token.type === 'open' || token.type === 'close') {
      throw new Error('Parenthèse orpheline en tête de fichier');
    }
    if (tokens[cursor + 1]?.type === 'open') {
      blocks.push(parseBlock());
    } else {
      cursor += 1;
    }
  }

  return blocks;
}

export function findBlockDeep(input, name) {
  const blocks = Array.isArray(input) ? input : input ? [input] : [];
  const expected = name.toLowerCase();

  for (const block of blocks) {
    if (block.name.toLowerCase() === expected) {
      return block;
    }
    const child = findBlockDeep(block.children || [], name);
    if (child) {
      return child;
    }
  }
  return null;
}

export function findValueDeep(input, name) {
  const block = findBlockDeep(input, name);
  return block?.values[0] ?? null;
}

const UNIT_SCALES = {
  mass: { kg: 1, g: 0.001, t: 1000, tonne: 1000 },
  force: { n: 1, kn: 1000, lbf: 4.448221615 },
  power: { w: 1, kw: 1000, mw: 1000000, hp: 745.69987158227 },
  speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704 },
  length: { m: 1, cm: 0.01, mm: 0.001, ft: 0.3048 }
};

export function parseQuantity(value, type) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const match = String(value)
    .trim()
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*([a-zA-Z/%]+)?$/i);
  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const scales = UNIT_SCALES[type];
  const scale = unit ? scales?.[unit] : 1;

  if (!Number.isFinite(amount) || scale === undefined) {
    return null;
  }
  return amount * scale;
}
