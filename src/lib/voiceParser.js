const numbers = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty',
];

const clean = (value) => value.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ');

function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return previous[b.length];
}

export function parseVoice(transcript, products) {
  const aliases = new Map();
  for (const product of products) {
    for (const alias of [product.name, ...(product.aliases || [])]) {
      const key = clean(alias);
      if (!aliases.has(key)) aliases.set(key, new Set());
      aliases.get(key).add(product.id);
    }
  }
  function match(text) {
    const exact = aliases.get(text);
    if (exact) return exact.size === 1 ? [...exact][0] : '';
    if (text.length < 3) return '';
    let best = new Set();
    let bestDistance = 2;
    for (const [alias, ids] of aliases) {
      if (Math.abs(text.length - alias.length) > bestDistance) continue;
      const score = distance(text, alias);
      if (score > bestDistance) continue;
      if (score < bestDistance) best = new Set();
      bestDistance = score;
      for (const id of ids) best.add(id);
    }
    return best.size === 1 ? [...best][0] : '';
  }
  return transcript.toLowerCase().split(/[,;]|\b(?:and|plus|then)\b/)
    .flatMap((part) => {
      const phrase = clean(part).replace(/\b(?:i|sold|sell|of|a)\b/g, ' ')
        .replace(new RegExp(`\\b(${numbers.join('|')})\\b`, 'g'), (word) => numbers.indexOf(word))
        .trim().replace(/\s+/g, ' ');
      return phrase ? phrase.split(/\s+(?=\d+\b)/) : [];
    })
    .map((phrase) => {
      const quantity = phrase.match(/^(\d+)(?:\s+|$)/);
      const text = quantity ? phrase.slice(quantity[0].length) : phrase;
      return { product_id: match(text), qty: quantity ? Number(quantity[1]) : 1, text };
    });
}
