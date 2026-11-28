
const UNICODE_FRACTIONS = {
  '¼': 0.25, '½': 0.5, '¾': 0.75, '⅐': 1 / 7, '⅑': 1 / 9, '⅒': 0.1, '⅓': 1 / 3, '⅔': 2 / 3,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};
const FRACTION_CHARS = Object.keys(UNICODE_FRACTIONS).join('');

const UNITS = {};
const addUnit = (names, canon, family, base = 1) => names.forEach((n) => { UNITS[n] = { canon, family, base }; });
addUnit(['teaspoon', 'teaspoons', 'tsp', 'tsp.'], 'teaspoon', 'volume', 1);
addUnit(['tablespoon', 'tablespoons', 'tbsp', 'tbsp.', 'tbs', 'tbs.'], 'tablespoon', 'volume', 3);
addUnit(['cup', 'cups'], 'cup', 'volume', 48);
addUnit(['pint', 'pints'], 'pint', 'volume', 96);
addUnit(['quart', 'quarts'], 'quart', 'volume', 192);
addUnit(['gallon', 'gallons'], 'gallon', 'volume', 768);
addUnit(['ounce', 'ounces', 'oz', 'oz.'], 'ounce', 'weight', 1);
addUnit(['pound', 'pounds', 'lb', 'lbs', 'lb.', 'lbs.'], 'pound', 'weight', 16);
const OTHER_UNITS = {
  pinch: 'pinch', pinches: 'pinch', dash: 'dash', dashes: 'dash', clove: 'clove', cloves: 'clove',
  slice: 'slice', slices: 'slice', can: 'can', cans: 'can', package: 'package', packages: 'package',
  stalk: 'stalk', stalks: 'stalk', sprig: 'sprig', sprigs: 'sprig', head: 'head', heads: 'head',
  bunch: 'bunch', bunches: 'bunch', stick: 'stick', sticks: 'stick', piece: 'piece', pieces: 'piece',
  fillet: 'fillet', fillets: 'fillet', jar: 'jar', jars: 'jar', bottle: 'bottle', bottles: 'bottle',
  bag: 'bag', bags: 'bag', container: 'container', containers: 'container', envelope: 'envelope',
  envelopes: 'envelope', drop: 'drop', drops: 'drop', strip: 'strip', strips: 'strip', cube: 'cube', cubes: 'cube',
  leaf: 'leaf', leaves: 'leaf', box: 'box', boxes: 'box',
};
Object.entries(OTHER_UNITS).forEach(([n, canon]) => { UNITS[n] = { canon, family: `count:${canon}`, base: 1 }; });

const NOISE_WORDS = new Set([
  'large', 'small', 'medium', 'fresh', 'freshly', 'chopped', 'diced', 'minced', 'sliced', 'melted', 'softened',
  'beaten', 'shredded', 'grated', 'peeled', 'cubed', 'crushed', 'drained', 'rinsed', 'packed', 'sifted', 'thawed',
  'cooked', 'uncooked', 'divided', 'optional', 'whole', 'ripe', 'finely', 'coarsely', 'thinly', 'lightly', 'extra',
]);

const toNumberToken = (tok) => {
  if (/^\d+$/.test(tok)) return Number(tok);
  if (/^\d*\.\d+$/.test(tok)) return Number(tok);
  if (/^\d+\/\d+$/.test(tok)) {
    const [a, b] = tok.split('/').map(Number);
    return b ? a / b : null;
  }
  if (tok.length === 1 && UNICODE_FRACTIONS[tok] !== undefined) return UNICODE_FRACTIONS[tok];
  const mixed = tok.match(new RegExp(`^(\\d+)([${FRACTION_CHARS}])$`)); // "1½"
  if (mixed) return Number(mixed[1]) + UNICODE_FRACTIONS[mixed[2]];
  return null;
};

export function parseIngredientLine(line) {
  const raw = String(line ?? '').trim();
  const tokens = raw.split(/\s+/).filter(Boolean);
  let i = 0;
  let qty = 0;
  let gotQty = false;
  while (i < tokens.length) {
    const n = toNumberToken(tokens[i]);
    if (n === null) break;
    qty += n; gotQty = true; i += 1;
  }
  if (!gotQty) return { raw, qty: null, name: raw };

  if (/^(-|to|or)$/i.test(tokens[i] || '')) return { raw, qty: null, name: raw };

  let pack = '';
  if (tokens[i] && tokens[i].startsWith('(')) {
    let j = i; let buf = tokens[j];
    while (!buf.includes(')') && j + 1 < tokens.length) { j += 1; buf += ` ${tokens[j]}`; }
    if (buf.includes(')')) { pack = buf.toLowerCase(); i = j + 1; }
  }

  let unitInfo = null;
  if (tokens[i]) {
    const t = tokens[i].toLowerCase().replace(/,$/, '');
    if (t === 'fluid' && /^ounces?$/i.test(tokens[i + 1] || '')) {
      unitInfo = { canon: 'fluid ounce', family: 'volume', base: 6 }; i += 2;
    } else if (UNITS[t]) { unitInfo = UNITS[t]; i += 1; }
  }
  const name = tokens.slice(i).join(' ').trim();
  if (!name) return { raw, qty: null, name: raw };
  return { raw, qty, pack, unit: unitInfo?.canon ?? null, family: unitInfo?.family ?? 'each', base: unitInfo?.base ?? 1, name };
}

const singular = (w) => {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(oes|ches|shes|xes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
};

export function nameKey(name) {
  const base = String(name).toLowerCase().split(',')[0].replace(/\([^)]*\)/g, ' ');
  const words = base.split(/[^a-zà-ỹ'-]+/i).filter((w) => w && !NOISE_WORDS.has(w));
  if (words.length === 0) return base.trim();
  words[words.length - 1] = singular(words[words.length - 1]);
  return words.join(' ');
}

const FRACTION_DISPLAY = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞']];

export function formatQuantity(q) {
  let whole = Math.floor(q + 1e-9);
  const frac = q - whole;
  let best = null; let bestDiff = frac; // so sánh với 0
  for (const f of FRACTION_DISPLAY) {
    const d = Math.abs(f[0] - frac);
    if (d < bestDiff) { best = f; bestDiff = d; }
  }
  if (1 - frac < bestDiff) { whole += 1; best = null; }
  if (!best) return String(whole);
  return whole > 0 ? `${whole} ${best[1]}` : best[1];
}

const plural = (unit, qty) => (qty > 1.0001 ? (unit === 'leaf' ? 'leaves' : unit.endsWith('ch') ? `${unit}es` : `${unit}s`) : unit);

function displayAmount(total, family) {
  if (family === 'volume') {
    if (total >= 48) return { qty: total / 48, unit: 'cup' };
    if (total >= 3) return { qty: total / 3, unit: 'tablespoon' };
    return { qty: total, unit: 'teaspoon' };
  }
  if (family === 'weight') {
    if (total >= 16) return { qty: total / 16, unit: 'pound' };
    return { qty: total, unit: 'ounce' };
  }
  return null;
}

export function consolidateIngredients(lines) {
  const groups = new Map();
  const order = [];
  for (const line of lines) {
    const p = parseIngredientLine(line);
    if (!p.raw) continue;
    const key = p.qty === null
      ? `raw|${p.raw.toLowerCase()}`
      : `${p.family}|${nameKey(p.name)}|${p.pack || ''}`;
    if (!groups.has(key)) { groups.set(key, []); order.push(key); }
    groups.get(key).push(p);
  }

  return order.map((key) => {
    const items = groups.get(key);
    const first = items[0];
    if (items.length === 1 || first.qty === null) {
      return { name: first.raw, item_key: key, merged: false };
    }
    const total = items.reduce((s, it) => s + it.qty * it.base, 0);
    let qtyText; let unitText;
    const volWeight = displayAmount(total, first.family);
    if (volWeight) {
      qtyText = formatQuantity(volWeight.qty);
      unitText = plural(volWeight.unit, volWeight.qty);
    } else {
      const q = items.reduce((s, it) => s + it.qty, 0);
      qtyText = formatQuantity(q);
      unitText = first.unit ? plural(first.unit, q) : '';
    }
    const packText = first.pack ? `${first.pack} ` : '';
    const nameSource = items.reduce((a, b) => (b.qty > a.qty ? b : a), first);
    const name = [qtyText, packText.trim(), unitText, nameSource.name].filter(Boolean).join(' ').replace(/\s+/g, ' ');
    return { name, item_key: key, merged: true };
  });
}