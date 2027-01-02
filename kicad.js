// KiCad's own files drawn as blueprints: a footprint and a symbol, each as SVG.

/** An S-expression as arrays of words. */
export function parsed(text) {
  const words = /"((?:[^"\\]|\\.)*)"|([()])|([^\s()"]+)/gu;
  const open = [[]];
  for (const [, said, bracket, word] of text.matchAll(words)) {
    if (bracket === '(') {
      open.push([]);
    } else if (bracket === ')') {
      const done = open.pop();
      open.at(-1).push(done);
    } else {
      open.at(-1).push(said === undefined ? word : said.replaceAll(/\\(.)/gu, '$1'));
    }
  }
  return open[0][0];
}

function all(node, name) {
  return node.filter((each) => Array.isArray(each) && each[0] === name);
}
function one(node, name) {
  return all(node, name)[0];
}
function numbers(node) {
  return (node ?? []).slice(1).map(Number);
}
function round(number) {
  return String(Math.round(number * 1000) / 1000);
}
function escaped(text) {
  return text.replaceAll(/[&<>"]/gu, (each) => `&#${String(each.codePointAt(0))};`);
}

/** The box round what was drawn. */
class Box {
  low = [Infinity, Infinity];
  high = [-Infinity, -Infinity];
  add(x, y, reach = 0) {
    this.low = [Math.min(this.low[0], x - reach), Math.min(this.low[1], y - reach)];
    this.high = [Math.max(this.high[0], x + reach), Math.max(this.high[1], y + reach)];
  }
  get size() {
    return [this.high[0] - this.low[0], this.high[1] - this.low[1]];
  }
  get empty() {
    return this.low[0] > this.high[0];
  }
}

function arc([x1, y1], [x2, y2], [x3, y3]) {
  const d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));
  if (Math.abs(d) < 1e-9) {
    return `M${round(x1)} ${round(y1)}L${round(x3)} ${round(y3)}`;
  }
  const [a, b, c] = [x1 ** 2 + y1 ** 2, x2 ** 2 + y2 ** 2, x3 ** 2 + y3 ** 2];
  const x = (a * (y2 - y3) + b * (y3 - y1) + c * (y1 - y2)) / d;
  const y = (a * (x3 - x2) + b * (x1 - x3) + c * (x2 - x1)) / d;
  const r = round(Math.hypot(x1 - x, y1 - y));
  function turn(to, from) {
    return (to - from + 4 * Math.PI) % (2 * Math.PI);
  }
  const [from, by, to] = [
    [x1, y1],
    [x2, y2],
    [x3, y3],
  ].map(([u, v]) => Math.atan2(v - y, u - x));
  const onward = turn(by, from) < turn(to, from);
  const sweep = onward ? turn(to, from) : 2 * Math.PI - turn(to, from);
  return `M${round(x1)} ${round(y1)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} ${onward ? 1 : 0} ${round(x3)} ${round(y3)}`;
}

function path(points, closed) {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}${closed ? 'Z' : ''}`;
}

/** A size with its lines out to what it measures, across or down. */
function measured(from, to, at, upright, unit, words) {
  const text = words ?? `${round(Math.round((to - from) * 100) / 100)} mm`;
  const [a, b, tick] = [round(from), round(to), unit * 0.35];
  const middle = round((from + to) / 2);
  const lines = upright
    ? `M${round(at - tick)} ${a}h${round(tick * 2)}M${round(at - tick)} ${b}h${round(tick * 2)}M${round(at)} ${a}V${b}`
    : `M${a} ${round(at - tick)}v${round(tick * 2)}M${b} ${round(at - tick)}v${round(tick * 2)}M${a} ${round(at)}H${b}`;
  const place = upright
    ? `x="${round(at + unit * 0.7)}" y="${middle}" dominant-baseline="central"`
    : `x="${middle}" y="${round(at + unit * 1.5)}" text-anchor="middle"`;
  return `<path class="bp-dim" d="${lines}"/><text class="bp-size" font-size="${round(unit)}" ${place}>${text}</text>`;
}

function sheet(box, margin, inside, label) {
  const [w, h] = box.size;
  const view = [
    box.low[0] - margin[3],
    box.low[1] - margin[0],
    w + margin[1] + margin[3],
    h + margin[0] + margin[2],
  ];
  return `<svg class="bp" viewBox="${view.map(round).join(' ')}" role="img" aria-label="${escaped(label)}">${inside}</svg>`;
}

const LAYERS = [
  ['F.CrtYd', 'bp-room'],
  ['F.Fab', 'bp-fab'],
  ['F.SilkS', 'bp-silk'],
];

/** A footprint as it is seen from above, with the size of its lands. */
export function footprint(text, label) {
  const root = parsed(text);
  const box = new Box();
  const lands = new Box();
  const drawn = new Map(LAYERS.map(([layer]) => [layer, []]));
  for (const node of root) {
    if (!Array.isArray(node) || !/^fp_(line|poly|circle|arc|rect)$/u.test(node[0])) {
      continue;
    }
    const into = drawn.get(one(node, 'layer')?.[1]);
    if (into === undefined) {
      continue;
    }
    const start = numbers(one(node, 'start'));
    const end = numbers(one(node, 'end'));
    if (node[0] === 'fp_poly') {
      const points = all(one(node, 'pts'), 'xy').map(numbers);
      for (const [x, y] of points) {
        box.add(x, y);
      }
      const full = /^(yes|solid)$/u.test(one(node, 'fill')?.[1] ?? '');
      into.push(`<path${full ? ' class="bp-full"' : ''} d="${path(points, true)}"/>`);
    } else if (node[0] === 'fp_circle') {
      const [x, y] = numbers(one(node, 'center'));
      const r = Math.hypot(end[0] - x, end[1] - y);
      box.add(x, y, r);
      into.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}"/>`);
    } else {
      box.add(...start);
      box.add(...end);
      let line = path([start, end]);
      if (node[0] === 'fp_arc') {
        line = arc(start, numbers(one(node, 'mid')), end);
      } else if (node[0] === 'fp_rect') {
        line = path([start, [end[0], start[1]], end, [start[0], end[1]]], true);
      }
      into.push(`<path d="${line}"/>`);
    }
  }
  const pads = [];
  const names = [];
  for (const pad of all(root, 'pad')) {
    const [, number, kind, shape] = pad;
    const [x, y, turn = 0] = numbers(one(pad, 'at'));
    const [w, h] = numbers(one(pad, 'size'));
    const layers = one(pad, 'layers') ?? [];
    const copper = layers.some((layer) => layer.endsWith('Cu'));
    const across = Math.abs(turn % 180) === 90;
    let [bw, bh] = across ? [h, w] : [w, h];
    if (turn % 90 !== 0) {
      bw = Math.hypot(w, h);
      bh = bw;
    }
    for (const each of copper ? [box, lands] : [box]) {
      each.add(x - bw / 2, y - bh / 2);
      each.add(x + bw / 2, y + bh / 2);
    }
    let r = Math.min(w, h) / 2;
    if (shape === 'roundrect') {
      r *= 2 * Number(one(pad, 'roundrect_rratio')?.[1] ?? 0.25);
    } else if (shape === 'rect' || shape === 'custom') {
      r = 0;
    }
    const plain = `<rect x="${round(-w / 2)}" y="${round(-h / 2)}" width="${round(w)}" height="${round(h)}" rx="${round(r)}"/>`;
    const shapes = (one(pad, 'primitives') ?? [])
      .filter((each) => Array.isArray(each) && each[0] === 'gr_poly')
      .map((each) => {
        const points = all(one(each, 'pts'), 'xy').map(numbers);
        const [sin, cos] = [Math.sin((-turn * Math.PI) / 180), Math.cos((-turn * Math.PI) / 180)];
        for (const [u, v] of points) {
          box.add(x + u * cos - v * sin, y + u * sin + v * cos);
          lands.add(x + u * cos - v * sin, y + u * sin + v * cos);
        }
        return `<path d="${path(points, true)}"/>`;
      });
    const drill = one(pad, 'drill');
    let hole = '';
    if (drill !== undefined) {
      const slot = drill[1] === 'oval';
      const [dw, dh = dw] = drill
        .slice(slot ? 2 : 1)
        .filter((each) => !Array.isArray(each))
        .map(Number);
      const [ox, oy] = numbers(one(drill, 'offset'));
      const [px, py] = [-(ox ?? 0), -(oy ?? 0)];
      hole = Number.isFinite(dw)
        ? `<rect class="bp-hole" x="${round(px - dw / 2)}" y="${round(py - dh / 2)}" width="${round(dw)}" height="${round(dh)}" rx="${round(Math.min(dw, dh) / 2)}"/>`
        : '';
    }
    let kindOf = copper ? 'bp-pad' : 'bp-paste';
    if (kind === 'np_thru_hole') {
      kindOf = 'bp-bare';
    }
    pads.push(
      `<g class="${kindOf}" transform="translate(${round(x)} ${round(y)})${turn === 0 ? '' : ` rotate(${round(-turn)})`}">${plain}${shapes.join('')}${hole}</g>`,
    );
    if (number !== '' && copper && drill === undefined) {
      const size = Math.min(bh * 0.62, (bw * 1.3) / Math.max(number.length, 1.6));
      names.push([x, y, size, number]);
    }
  }
  if (box.empty) {
    return null;
  }
  const unit = Math.max(...box.size) * 0.036;
  const largest = unit * 1.6;
  const sizes = lands.empty
    ? ''
    : measured(lands.low[0], lands.high[0], box.high[1] + unit * 1.3, false, unit) +
      measured(lands.low[1], lands.high[1], box.high[0] + unit * 1.3, true, unit);
  const layers = LAYERS.map(
    ([layer, name]) => `<g class="${name}">${drawn.get(layer).join('')}</g>`,
  ).join('');
  return sheet(
    box,
    [unit * 1.5, unit * 7, unit * 4, unit * 1.5],
    `${layers}${pads.join('')}<g class="bp-names">${names.map(([x, y, size, number]) => `<text x="${round(x)}" y="${round(y)}" font-size="${round(Math.min(size, largest))}">${escaped(number)}</text>`).join('')}</g>${sizes}`,
    label,
  );
}

/** What a library's text says of the symbols in it, by their names. */
export function symbolsOf(text) {
  return new Map(all(parsed(text), 'symbol').map((symbol) => [symbol[1], symbol]));
}

export function fieldOf(symbol, name) {
  return all(symbol, 'property').find(([, each]) => each === name)?.[2] ?? '';
}

function hidden(node) {
  return one(node, 'hide')?.[1] === 'yes' || node.includes('hide');
}

/** A symbol as a schematic shows it, its units beside each other. */
export function symbol(node, label) {
  const units = new Map();
  const shared = [];
  for (const each of all(node, 'symbol')) {
    const [, unit, style] = /_(\d+)_(\d+)$/u.exec(each[1]) ?? [];
    if (Number(style) > 1) {
      continue;
    }
    if (unit === '0') {
      shared.push(...each.slice(2));
    } else {
      units.set(unit, [...(units.get(unit) ?? []), ...each.slice(2)]);
    }
  }
  if (units.size === 0) {
    units.set('1', []);
  }
  const naming = one(node, 'pin_names') ?? [];
  const namesHidden = hidden(naming);
  const numbersHidden = hidden(one(node, 'pin_numbers') ?? []);
  const offset = Number(one(naming, 'offset')?.[1] ?? 0.508);
  const box = new Box();
  const laid = [...units.values()]
    .map((unit) => {
      const own = new Box();
      const parts = [...shared, ...unit].filter(Array.isArray).map((each) => piece(each, own));
      return { own, inside: parts.join('') };
    })
    .filter(({ own }) => !own.empty);
  // In rows, as near the sheet's own shape as they come.
  const gap = 5;
  const area = laid.reduce((sum, { own: { size } }) => sum + (size[0] + gap) * (size[1] + gap), 0);
  const widest = Math.max(Math.sqrt(area * 1.6), ...laid.map(({ own }) => own.size[0]));
  let [along, down, tallest] = [0, 0, 0];
  const drawn = laid.map(({ own, inside }) => {
    const [w, h] = own.size;
    if (along > 0 && along + w > widest) {
      [along, down, tallest] = [0, down + tallest + gap, 0];
    }
    const by = [along - own.low[0], down - own.low[1]];
    box.add(along, down);
    box.add(along + w, down + h);
    along += w + gap;
    tallest = Math.max(tallest, h);
    return `<g transform="translate(${by.map(round).join(' ')})">${inside}</g>`;
  });

  function piece(each, own) {
    const kind = each[0];
    function flip(point) {
      return [point[0], -point[1]];
    }
    const start = numbers(one(each, 'start'));
    const end = numbers(one(each, 'end'));
    const fill = one(one(each, 'fill') ?? [], 'type')?.[1];
    const look = { background: 'bp-body', outline: 'bp-full' }[fill] ?? 'bp-line';
    if (kind === 'rectangle') {
      const [a, b] = [flip(start), flip(end)];
      own.add(...a);
      own.add(...b);
      return `<path class="${look}" d="${path([a, [b[0], a[1]], b, [a[0], b[1]]], true)}"/>`;
    }
    if (kind === 'polyline') {
      const points = all(one(each, 'pts'), 'xy').map(numbers).map(flip);
      for (const point of points) {
        own.add(...point);
      }
      return `<path class="${look}" d="${path(points)}"/>`;
    }
    if (kind === 'circle') {
      const [x, y] = flip(numbers(one(each, 'center')));
      const [r] = numbers(one(each, 'radius'));
      own.add(x, y, r);
      return `<circle class="${look}" cx="${round(x)}" cy="${round(y)}" r="${round(r)}"/>`;
    }
    if (kind === 'arc') {
      const points = [start, numbers(one(each, 'mid')), end].map(flip);
      for (const point of points) {
        own.add(...point);
      }
      return `<path class="${look}" d="${arc(...points)}"/>`;
    }
    if (kind === 'text') {
      const [x, y] = flip(numbers(one(each, 'at')));
      return `<text class="bp-word" x="${round(x)}" y="${round(y)}" font-size="1.27" text-anchor="middle" dominant-baseline="central">${escaped(each[1])}</text>`;
    }
    return kind === 'pin' ? pin(each, own) : '';
  }

  function pin(each, own) {
    if (hidden(each)) {
      return '';
    }
    const [x, up, turn = 0] = numbers(one(each, 'at'));
    const [length] = numbers(one(each, 'length'));
    const y = -up;
    const [dx, dy] = { 0: [1, 0], 90: [0, -1], 180: [-1, 0], 270: [0, 1] }[turn] ?? [1, 0];
    const [ex, ey] = [x + dx * length, y + dy * length];
    own.add(x, y, 0.3);
    own.add(ex, ey);
    const inverted = (each[2] ?? '').startsWith('inverted');
    const line = `<path class="bp-pin" d="${path([
      [x, y],
      [ex - dx * (inverted ? 1 : 0), ey - dy * (inverted ? 1 : 0)],
    ])}"/>${
      inverted
        ? `<circle class="bp-pin" cx="${round(ex - dx * 0.5)}" cy="${round(ey - dy * 0.5)}" r="0.5"/>`
        : ''
    }${each[1] === 'no_connect' ? `<path class="bp-pin" d="M${round(x - 0.4)} ${round(y - 0.4)}l.8 .8m0 -.8l-.8 .8"/>` : ''}`;
    const upright = dx === 0;
    function words(text, px, py, anchor, look) {
      return `<text class="${look}" font-size="1.27" text-anchor="${anchor}" ${
        upright
          ? `transform="translate(${round(px)} ${round(py)}) rotate(-90)"`
          : `x="${round(px)}" y="${round(py)}"`
      } dominant-baseline="${look === 'bp-pinname' ? 'central' : 'auto'}">${escaped(text)}</text>`;
    }
    const name = one(each, 'name')?.[1] ?? '';
    const number = one(each, 'number')?.[1] ?? '';
    const middle = [x + (dx * length) / 2, y + (dy * length) / 2];
    const said =
      name === '~' || name === '' || namesHidden ? '' : name.replaceAll(/~\{([^}]*)\}/gu, '/$1');
    if (said !== '' && offset === 0) {
      return line;
    }
    return `${line}${
      numbersHidden || number === ''
        ? ''
        : words(
            number,
            middle[0] - (upright ? 0.3 : 0),
            middle[1] - (upright ? 0 : 0.3),
            'middle',
            'bp-number',
          )
    }${
      said === ''
        ? ''
        : words(
            said,
            ex + dx * offset,
            ey + dy * offset,
            (upright ? dy < 0 : dx > 0) ? 'start' : 'end',
            'bp-pinname',
          )
    }`;
  }

  if (box.empty) {
    return null;
  }
  const edge = Math.max(1.5, Math.max(...box.size) * 0.04);
  return sheet(box, [edge, edge, edge, edge], drawn.join(''), label);
}

/** A model's length, width and height, drawn on the picture of it (`drawing.rs` drew it so). */
export function sized({ low, high, frame: [scale, right, up] }) {
  const radians = Math.PI / 180;
  const [sin, cos] = [Math.sin(30 * radians), Math.cos(30 * radians)];
  const [rise, level] = [Math.sin(38 * radians), Math.cos(38 * radians)];
  function on([x, y, z]) {
    return [
      400 + (x * cos - y * sin - right) * scale,
      300 - ((x * sin + y * cos) * rise + z * level - up) * scale,
    ];
  }
  const size = high.map((each, at) => each - low[at]);
  function line(from, to, away, out) {
    const [a, b] = [on(from), on(to)];
    // As far out as is seen on the sheet, whichever way the edge goes.
    const step = on(from.map((each, at) => each + away[at]));
    const reach = Math.hypot(step[0] - a[0], step[1] - a[1]) || 1;
    const by = [((step[0] - a[0]) / reach) * out, ((step[1] - a[1]) / reach) * out];
    const [c, d] = [a, b].map(([x, y]) => [x + by[0], y + by[1]]);
    const past = [by[0] * 1.25, by[1] * 1.25];
    const text = round(
      Math.round(Math.hypot(...from.map((each, at) => to[at] - each)) * 100) / 100,
    );
    const middle = [(c[0] + d[0]) / 2 + by[0] * 0.62, (c[1] + d[1]) / 2 + by[1] * 0.62];
    return `<path class="bp-dim" d="M${a.map(round).join(' ')}l${past.map(round).join(' ')}M${b.map(round).join(' ')}l${past.map(round).join(' ')}M${c.map(round).join(' ')}L${d.map(round).join(' ')}"/><text class="bp-size" font-size="15" x="${round(middle[0])}" y="${round(middle[1])}" text-anchor="middle" dominant-baseline="central">${text}</text>`;
  }
  const [lx, ly, lz] = low;
  const [hx, hy, hz] = high;
  return `<svg class="bp bp--over" viewBox="0 0 800 600" role="img" aria-label="${size.map((each) => round(Math.round(each * 100) / 100)).join(' × ')} mm">${line([lx, ly, lz], [hx, ly, lz], [0, -1, 0], 34)}${line([lx, ly, lz], [lx, hy, lz], [-1, 0, 0], 34)}${line([hx, ly, lz], [hx, ly, hz], [1, 0, 0], 34)}</svg>`;
}
