// Every texture is painted on a canvas at start-up: weathered, scuffed, and asset-free.
import * as THREE from 'three';

let seed = 99;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function speckle(g, w, h, n, colors, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    const s = 0.5 + rnd() * size;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

function blotches(g, w, h, n, color, r) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, rad = r * (0.3 + rnd());
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function cracks(g, w, h, n, color) {
  g.strokeStyle = color;
  g.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    let x = rnd() * w, y = rnd() * h;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 7; j++) g.lineTo((x += (rnd() - 0.5) * 28), (y += (rnd() - 0.3) * 22));
    g.stroke();
  }
}

const surface = (base, marks, extra) => canvas(256, 256, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  blotches(g, w, h, 14, 'rgba(0,0,0,0.13)', 50);
  blotches(g, w, h, 8, 'rgba(255,255,255,0.07)', 40);
  speckle(g, w, h, 1800, marks);
  extra?.(g, w, h);
});

const grid = (g, w, h, nx, ny, color, width = 3, stagger = false) => {
  g.fillStyle = color;
  for (let j = 0; j <= ny; j++) g.fillRect(0, (j * h) / ny - width / 2, w, width);
  for (let j = 0; j < ny; j++) {
    const off = stagger && j % 2 ? w / nx / 2 : 0;
    for (let i = 0; i <= nx; i++) g.fillRect((i * w) / nx + off - width / 2, (j * h) / ny, width, h / ny);
  }
};

const bricks = (base) => surface(base, ['#7c3b2c', '#c07a63', '#5f2c22'], (g, w, h) => grid(g, w, h, 4, 8, '#bfae9c', 4, true));

/** scale = world metres covered by one repeat of the texture. */
export function makeTextures() {
  seed = 99;
  const T = (map, scale, props = {}) => ({ map, scale, props });
  return {
    asphalt: T(surface('#74747c', ['#5c5c63', '#8a8a93', '#9a9aa2'], (g, w, h) => cracks(g, w, h, 4, '#26262a')), 4, { roughness: 0.95 }),
    road: T(surface('#62646e', ['#50515a', '#787883', '#8a8a94'], (g, w, h) => {
      cracks(g, w, h, 5, '#1c1c20');
      g.fillStyle = 'rgba(232,214,140,0.75)';
      g.fillRect(w / 2 - 4, 20, 8, h / 2);
    }), 5, { roughness: 0.9 }),
    grass: T(surface('#55803f', ['#3f6a2e', '#79a552', '#96b866', '#5d7a37']), 3, { roughness: 1 }),
    paving: T(surface('#9d978c', ['#7d776d', '#c1bbae'], (g, w, h) => grid(g, w, h, 3, 3, '#6d675f')), 2.4, { roughness: 0.9 }),
    tiles: T(surface('#cdbfa8', ['#b5a68f', '#e4d8c3'], (g, w, h) => grid(g, w, h, 4, 4, '#93836c', 2)), 3, { roughness: 0.55 }),
    polished: T(surface('#b9c9cf', ['#a9bbc2', '#dbe8ec'], (g, w, h) => {
      grid(g, w, h, 4, 4, '#8da0a8', 2);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.beginPath();
      g.moveTo(0, h * 0.7); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.9, 0); g.lineTo(0, h * 0.9);
      g.fill();
    }), 3, { roughness: 0.08, metalness: 0.35 }),
    cardboard: T(surface('#b08752', ['#8f6b3e', '#caa06a'], (g, w, h) => {
      grid(g, w, h, 3, 2, '#6f5231', 4, true);
      g.fillStyle = '#c9b489';
      for (let i = 0; i < 3; i++) g.fillRect((i * w) / 3 + 30, 0, 22, h);
    }), 1.9, { roughness: 1 }),
    garage: T(surface('#b9b4aa', ['#98938a', '#d5d0c6'], (g, w, h) => grid(g, w, h, 1, 8, '#6f6b63', 4)), 2.4, { roughness: 0.6, metalness: 0.3 }),
    brick: T(bricks('#a5533f'), 2, { roughness: 0.95 }),
    building: T(bricks('#7f4a45'), 2.6, { roughness: 0.95 }),
    shed: T(surface('#6f8794', ['#56707c', '#8ea5b1'], (g, w, h) => grid(g, w, h, 8, 1, '#40545e', 3)), 2, { roughness: 0.8 }),
    wood: T(surface('#8a6140', ['#6c4a30', '#a97d55'], (g, w, h) => grid(g, w, h, 6, 1, '#4a3220', 4)), 2, { roughness: 0.85 }),
    planter: T(surface('#8d6a55', ['#6f503f', '#ab856c'], (g, w, h) => grid(g, w, h, 5, 1, '#5b4234')), 1.6),
    counter: T(surface('#6a4a3a', ['#4e352a', '#8a6550'], (g, w, h) => grid(g, w, h, 6, 1, '#3c281f')), 2),
    table: T(surface('#d8c9a8', ['#bfae8c', '#efe2c4']), 1.5, { roughness: 0.4 }),
    bench: T(surface('#7a5638', ['#5f422b', '#97704c'], (g, w, h) => grid(g, w, h, 1, 5, '#3f2c1c', 6)), 1.5),
    escalator: T(surface('#55585f', ['#3d4046', '#72767e'], (g, w, h) => {
      grid(g, w, h, 1, 8, '#1f2126', 6);
      g.fillStyle = '#e8b53c';
      for (let j = 0; j < 8; j++) g.fillRect(0, (j * h) / 8 + 5, w, 3);
    }), 1.6, { roughness: 0.45, metalness: 0.5 }),
    shopfront: T(surface('#5c5470', ['#484159', '#766d8c'], (g, w, h) => grid(g, w, h, 2, 2, '#35304a', 8)), 3),
    fountain: T(surface('#5c8f96', ['#46747a', '#7fb2b8'], (g, w, h) => grid(g, w, h, 8, 8, '#3b6167', 2)), 3, { roughness: 0.3 }),
    mud: T(surface('#2d2a24', ['#1e1c18', '#433d33']), 4, { roughness: 1 }),
    scaffold: T(surface('#b88a4a', ['#946c37', '#d6a862'], (g, w, h) => grid(g, w, h, 1, 4, '#5d5f66', 10)), 1.6, { roughness: 0.75 }),
    shelter: T(surface('#4b6b73', ['#3a565d', '#66888f']), 2, { roughness: 0.4, metalness: 0.5 }),
    bin: T(surface('#3f6b4a', ['#2f5238', '#588a64'], (g, w, h) => grid(g, w, h, 6, 1, '#27452f', 5)), 1.2, { roughness: 0.6 }),
    vent: T(surface('#6d7078', ['#52555c', '#8a8e97'], (g, w, h) => grid(g, w, h, 1, 10, '#24262b', 11)), 2, { metalness: 0.6, roughness: 0.5 }),
    plate: T(surface('#6b6561', ['#8f5a38', '#4c4846', '#a06a40'], (g, w, h) => grid(g, w, h, 3, 3, '#46423f', 4)), 2, { metalness: 0.55, roughness: 0.55 }),
    barrier: T(surface('#b7b4ad', ['#96938c', '#d3d0c8'], (g, w, h) => cracks(g, w, h, 5, '#716e68')), 2),
  };
}

/** The hero's skin: sun-faded orange PVC with two worn reflective bands. */
export function coneSkin({ body, stripe }) {
  const paint = (stripesOnly) => canvas(512, 256, (g, w, h) => {
    g.fillStyle = stripesOnly ? '#000' : body;
    g.fillRect(0, 0, w, h);
    seed = 4242;
    if (!stripesOnly) {
      blotches(g, w, h, 30, 'rgba(120,40,0,0.22)', 40);
      blotches(g, w, h, 14, 'rgba(255,190,120,0.25)', 30);
    }
    for (const [y, t] of [[62, 38], [132, 46]]) {
      g.fillStyle = stripesOnly ? '#bdbdbd' : stripe;
      g.fillRect(0, y, w, t);
      g.fillStyle = stripesOnly ? '#000' : '#a9a296';
      for (let i = 0; i < 260; i++) g.fillRect(rnd() * w, y + rnd() * t, 1 + rnd() * 5, 1 + rnd() * 2);
    }
    if (!stripesOnly) {
      speckle(g, w, h, 900, ['rgba(60,30,10,0.5)', 'rgba(255,220,190,0.4)'], 2);
      cracks(g, w, h, 12, 'rgba(70,30,5,0.35)');
      const grime = g.createLinearGradient(0, h * 0.75, 0, h);
      grime.addColorStop(0, 'rgba(40,30,20,0)');
      grime.addColorStop(1, 'rgba(40,30,20,0.45)');
      g.fillStyle = grime;
      g.fillRect(0, h * 0.75, w, h / 4);
    }
  });
  return { map: paint(false), glow: paint(true) };
}

export function sign(text, bg, fg = '#fff8ec') {
  return canvas(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = 56;
    do g.font = `bold ${px--}px system-ui, sans-serif`;
    while (g.measureText(text).width > w - 50 && px > 16);
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

export function windows(base, lit) {
  return canvas(128, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = rnd() < lit ? ['#ffd98a', '#ffe9bd', '#bfe4ff'][(rnd() * 3) | 0] : '#1a2030';
        g.fillRect(8 + i * 24, 8 + j * 20, 15, 12);
      }
    }
  });
}
