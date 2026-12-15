import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const size = 5;
const palettes = [
  ['#4f8cff', '#a855f7', '#ff6b9a'],
  ['#7c3aed', '#ec4899', '#fdba74'],
  ['#fbbf24', '#f472b6', '#8b5cf6'],
  ['#fb923c', '#f43f5e', '#8b5cf6'],
  ['#f472b6', '#fb923c', '#facc15'],
  ['#34d399', '#38bdf8', '#8b5cf6'],
];
const explicitSeed = process.argv[2];

let seed;
let digest;
let grid;
let palette;
let shouldRegenerate;

do {
  seed = explicitSeed ?? randomBytes(8).toString('hex');
  digest = createHash('sha256').update(seed).digest();

  const bits = [...digest].flatMap((byte) =>
    Array.from({ length: 8 }, (_, index) => (byte >> (7 - index)) & 1),
  );
  const half = Math.ceil(size / 2);
  let bitIndex = 0;

  grid = Array.from({ length: size }, () => {
    const row = Array.from({ length: half }, () => bits[bitIndex++]);
    const mirror = size % 2 === 0 ? row : row.slice(0, -1);
    return [...row, ...mirror.reverse()];
  });
  palette = palettes[digest[31] % palettes.length];

  const filled = grid.flat().reduce((total, cell) => total + cell, 0);
  const hasEmptyRow = grid.some((row) => !row.some(Boolean));
  const hasEmptyColumn = Array.from({ length: size }, (_, column) => column).some(
    (column) => grid.every((row) => !row[column]),
  );

  shouldRegenerate =
    !explicitSeed && (filled < 10 || filled > 17 || hasEmptyRow || hasEmptyColumn);
} while (shouldRegenerate);

const margin = 8;
const gap = 2;
const cell = (64 - margin * 2 - gap * (size - 1)) / size;
const cells = [];

for (let row = 0; row < size; row++) {
  for (let column = 0; column < size; column++) {
    if (!grid[row][column]) continue;
    const x = margin + column * (cell + gap);
    const y = margin + row * (cell + gap);
    cells.push(
      `  <rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" rx="1.5" fill="#ffffff"/>`,
    );
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <!-- seed: ${seed} -->
  <defs>
    <linearGradient id="icon-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette[0]}"/>
      <stop offset="0.5" stop-color="${palette[1]}"/>
      <stop offset="1" stop-color="${palette[2]}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="url(#icon-bg)"/>
${cells.join('\n')}
</svg>
`;

writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
console.log(`favicon generated from seed "${seed}"`);
