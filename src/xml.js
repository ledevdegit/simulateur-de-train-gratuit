function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower === 'amp') return '&';
    if (lower === 'lt') return '<';
    if (lower === 'gt') return '>';
    if (lower === 'quot') return '"';
    if (lower === 'apos') return "'";
    const radix = lower.startsWith('#x') ? 16 : 10;
    const value = Number.parseInt(lower.slice(radix === 16 ? 2 : 1), radix);
    return Number.isFinite(value) ? String.fromCodePoint(value) : match;
  });
}

export function localName(name) {
  return name.split(':').pop().toLowerCase();
}

export function parseXml(source) {
  const document = { name: '#document', attributes: {}, children: [], text: '' };
  const stack = [document];
  let index = 0;

  while (index < source.length) {
    const open = source.indexOf('<', index);
    if (open === -1) {
      stack[stack.length - 1].text += decodeEntities(source.slice(index));
      break;
    }
    if (open > index) {
      stack[stack.length - 1].text += decodeEntities(source.slice(index, open));
    }

    if (source.startsWith('<!--', open)) {
      const end = source.indexOf('-->', open + 4);
      if (end === -1) throw new Error('Commentaire XML non terminé');
      index = end + 3;
      continue;
    }

    if (source.startsWith('<![CDATA[', open)) {
      const end = source.indexOf(']]>', open + 9);
      if (end === -1) throw new Error('Section CDATA non terminée');
      stack[stack.length - 1].text += source.slice(open + 9, end);
      index = end + 3;
      continue;
    }

    if (source.startsWith('<?', open)) {
      const end = source.indexOf('?>', open + 2);
      if (end === -1) throw new Error('Instruction XML non terminée');
      index = end + 2;
      continue;
    }

    if (source.startsWith('<!', open)) {
      const end = source.indexOf('>', open + 2);
      if (end === -1) throw new Error('Déclaration XML non terminée');
      index = end + 1;
      continue;
    }

    if (source.startsWith('</', open)) {
      const end = source.indexOf('>', open + 2);
      if (end === -1 || stack.length === 1) throw new Error('Balise fermante XML invalide');
      stack.pop();
      index = end + 1;
      continue;
    }

    let end = open + 1;
    let quote = null;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (quote) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        break;
      }
    }
    if (end >= source.length) throw new Error('Balise XML non terminée');

    let tag = source.slice(open + 1, end).trim();
    const selfClosing = tag.endsWith('/');
    if (selfClosing) tag = tag.slice(0, -1).trim();
    const nameMatch = tag.match(/^([^\s/>]+)/);
    if (!nameMatch) throw new Error('Balise XML sans nom');

    const attributes = {};
    const attributeText = tag.slice(nameMatch[0].length);
    const attributePattern = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let attribute;
    while ((attribute = attributePattern.exec(attributeText))) {
      attributes[attribute[1]] = decodeEntities(attribute[2] ?? attribute[3] ?? '');
    }

    const node = { name: nameMatch[1], attributes, children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
    index = end + 1;
  }

  if (stack.length !== 1) throw new Error('Balise XML non fermée');
  return document;
}

export function findXmlElements(input, name) {
  const roots = Array.isArray(input) ? input : input ? [input] : [];
  const expected = name.toLowerCase();
  const matches = [];

  function visit(node) {
    if (localName(node.name) === expected) matches.push(node);
    for (const child of node.children ?? []) visit(child);
  }

  for (const root of roots) visit(root);
  return matches;
}

export function findXmlElement(input, name) {
  return findXmlElements(input, name)[0] ?? null;
}

export function xmlText(node) {
  if (!node) return '';
  return [node.text, ...(node.children ?? []).map(xmlText)]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findXmlText(input, name) {
  const element = findXmlElement(input, name);
  return element ? xmlText(element) : null;
}
