const SVG_NS = 'http://www.w3.org/2000/svg';

const LEVELS = Array.from({ length: 33 }, (_, i) => 1 / (1 + Math.exp(-10.8 * (i / 32 - 0.5))));

let maskCount = 0;

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);

const smoothstep = (from, to, value) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function createMistMask(target, opacity) {
  const box = target.getBoundingClientRect();
  const frequency = Math.min(Math.max(4 / Math.sqrt(Math.max(box.width * box.height, 1)), 0.004), 0.02);
  const floor = clamp01(opacity);
  const edge = 0.35;
  const node = (name, attrs, parent) => {
    const child = document.createElementNS(SVG_NS, name);
    Object.entries(attrs).forEach(([key, value]) => child.setAttribute(key, String(value)));
    parent.appendChild(child);
    return child;
  };
  const svg = node('svg', { width: 0, height: 0, 'aria-hidden': 'true' }, document.body);
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const id = `fade-content-mask-${(maskCount += 1)}`;
  const filter = node(
    'filter',
    { id, x: '-10%', y: '-10%', width: '120%', height: '120%', 'color-interpolation-filters': 'sRGB' },
    svg,
  );
  node(
    'feTurbulence',
    {
      type: 'fractalNoise',
      baseFrequency: frequency,
      numOctaves: 3,
      seed: Math.floor(Math.random() * 1000),
      result: 'noise',
    },
    filter,
  );
  node(
    'feColorMatrix',
    { in: 'noise', type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.43 0 0 0 -0.21' },
    filter,
  );
  const curve = node('feFuncA', { type: 'table' }, node('feComponentTransfer', { result: 'mask' }, filter));
  node('feComposite', { in: 'SourceGraphic', in2: 'mask', operator: 'in' }, filter);

  const url = `url(#${id})`;
  const state = { progress: 0 };
  let drawn = -1;

  const render = () => {
    const progress = state.progress;
    if (progress === drawn) return;
    drawn = progress;
    if (progress >= 1) {
      target.style.filter = '';
      target.style.visibility = 'inherit';
      return;
    }
    const front = progress * (1 + 2 * edge) - edge;
    curve.setAttribute(
      'tableValues',
      LEVELS.map((level) =>
        (floor + (1 - floor) * (1 - smoothstep(front - edge, front + edge, level))).toFixed(3),
      ).join(' '),
    );
    target.style.filter = `${url} blur(${(10 * (1 - progress)).toFixed(2)}px)`;
    target.style.visibility = progress <= 0 && floor <= 0 ? 'hidden' : 'inherit';
  };

  render();

  return {
    state,
    render,
    remove: () => {
      svg.remove();
      target.style.filter = '';
    },
  };
}
