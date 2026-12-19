// Gera ícones do PWA/atalho (monograma "R" em círculo dourado, como no cartaz)
// e as ilustrações simples de aparelhos usadas SOMENTE nos dados de demonstração.
// Uso: npm run icons   (requer a dependência de desenvolvimento "sharp")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');
const demoDir = path.join(root, 'server', 'demo-assets');
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(demoDir, { recursive: true });

const INK = '#15130F';
const GOLD = '#C9A35A';
const PAPER = '#F3EEE5';

/** Monograma. `scale` < 1 deixa margem de segurança para ícones "maskable". */
function monogram(size, { scale = 0.78, bg = INK } = {}) {
  const c = size / 2;
  const r = (size / 2) * scale;
  const stroke = Math.max(2, size * 0.022);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="${bg}"/>
    <circle cx="${c}" cy="${c}" r="${r - stroke}" fill="none" stroke="${GOLD}" stroke-width="${stroke}"/>
    <text x="${c}" y="${c + r * 0.36}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif"
      font-size="${r * 1.12}" fill="${GOLD}">R</text>
  </svg>`;
}

async function png(svg, file, size) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(path.join(iconsDir, file));
}

/** ICO com imagens PNG embutidas (formato aceito pelo Windows Vista+). */
async function ico(file, sizes) {
  const images = await Promise.all(sizes.map((s) => sharp(Buffer.from(monogram(s, { scale: 0.92 }))).png().toBuffer()));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  images.forEach((img, i) => {
    const e = Buffer.alloc(16);
    const s = sizes[i] >= 256 ? 0 : sizes[i];
    e.writeUInt8(s, 0); e.writeUInt8(s, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(img.length, 8); e.writeUInt32LE(offset, 12);
    offset += img.length;
    entries.push(e);
  });
  fs.writeFileSync(file, Buffer.concat([header, ...entries, ...images]));
}

// ---- ilustrações de aparelhos (demonstração) ----
const W = 800;
const H = 600;
const line = `stroke="${INK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
const accent = `fill="${GOLD}"`;
const frame = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <line x1="80" y1="500" x2="720" y2="500" stroke="#D8CFBF" stroke-width="6"/>
  ${body}
  <text x="${W / 2}" y="566" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#7A7164" letter-spacing="2">IMAGEM ILUSTRATIVA · DEMONSTRAÇÃO</text>
</svg>`;

const ILLUSTRATIONS = {
  'banco.webp': `
    <rect x="170" y="300" width="460" height="56" rx="18" ${accent}/>
    <path d="M230 356 V500 M570 356 V500 M200 500 H260 M540 500 H600" ${line}/>`,
  'halteres.webp': `
    <g transform="translate(0,-10)">
      <rect x="150" y="300" width="40" height="150" rx="10" ${accent}/><rect x="330" y="300" width="40" height="150" rx="10" ${accent}/>
      <path d="M190 375 H330" ${line}/>
      <rect x="430" y="300" width="40" height="150" rx="10" ${accent}/><rect x="610" y="300" width="40" height="150" rx="10" ${accent}/>
      <path d="M470 375 H610" ${line}/>
    </g>`,
  'polia.webp': `
    <path d="M260 500 V110 H560 V500 M230 500 H590" ${line}/>
    <circle cx="410" cy="150" r="26" ${accent}/>
    <path d="M410 176 V360 M360 360 H460" ${line}/>
    <rect x="290" y="300" width="60" height="180" rx="8" fill="none" stroke="${INK}" stroke-width="8"/>
    <path d="M300 330 H340 M300 360 H340 M300 390 H340 M300 420 H340 M300 450 H340" stroke="${INK}" stroke-width="6"/>`,
  'leg-press.webp': `
    <path d="M180 470 L560 150 M240 500 L600 190" ${line}/>
    <rect x="470" y="150" width="90" height="120" rx="12" transform="rotate(-40 515 210)" ${accent}/>
    <path d="M150 500 H650 M220 470 L300 400 L380 440" ${line}/>
    <rect x="250" y="380" width="120" height="40" rx="14" transform="rotate(25 310 400)" ${accent}/>`,
  'extensora.webp': `
    <path d="M300 500 V330 H470 M300 330 V170 M260 500 H520" ${line}/>
    <rect x="290" y="300" width="200" height="44" rx="16" ${accent}/>
    <rect x="276" y="150" width="44" height="170" rx="16" ${accent}/>
    <path d="M490 330 L560 430" ${line}/>
    <circle cx="566" cy="440" r="22" ${accent}/>`,
  'rack.webp': `
    <path d="M230 500 V120 M570 500 V120 M200 500 H600 M230 120 H570" ${line}/>
    <path d="M140 250 H660" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>
    <rect x="160" y="200" width="40" height="100" rx="8" ${accent}/><rect x="600" y="200" width="40" height="100" rx="8" ${accent}/>
    <path d="M230 270 H260 M570 270 H540" ${line}/>`,
};

await png(monogram(512), 'icon-512.png', 512);
await png(monogram(192), 'icon-192.png', 192);
await png(monogram(512, { scale: 0.6 }), 'maskable-512.png', 512);
await png(monogram(180, { scale: 0.7 }), 'apple-touch-icon.png', 180);
await png(monogram(64, { scale: 0.95 }), 'favicon-64.png', 64);
await ico(path.join(iconsDir, 'app.ico'), [16, 32, 48, 256]);
fs.copyFileSync(path.join(iconsDir, 'app.ico'), path.join(root, 'public', 'favicon.ico'));

for (const [file, body] of Object.entries(ILLUSTRATIONS)) {
  await sharp(Buffer.from(frame(body))).webp({ quality: 82 }).toFile(path.join(demoDir, file));
}
console.log('Ícones e ilustrações gerados.');
