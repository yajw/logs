import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const seed = process.argv[2] ?? 'yajw';
const size = 5;

const digest = createHash('sha256').update(seed).digest();
const bits = [...digest].flatMap((byte) =>
  Array.from({ length: 8 }, (_, index) => (byte >> (7 - index)) & 1),
);

const half = Math.ceil(size / 2);
let bitIndex = 0;
const grid = Array.from({ length: size }, () => {
  const row = Array.from({ length: half }, () => bits[bitIndex++]);
  const mirror = size % 2 === 0 ? row : row.slice(0, -1);
  return [...row, ...mirror.reverse()];
});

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
  <defs>
    <linearGradient id="icon-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="0.5" stop-color="#d946ef"/>
      <stop offset="1" stop-color="#fb923c"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="url(#icon-bg)"/>
${cells.join('\n')}
</svg>
`;

writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg);
console.log(`favicon generated from "${seed}"`);
