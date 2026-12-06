// Draws the Exam Noble monogram (a serif N inside a laurel) and writes the
// app icon, Android adaptive icon, splash mark and website icons.
// Run: node infrastructure/scripts/brand-assets.mjs
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// sharp ships with Next.js; borrow it rather than adding a dependency.
const require = createRequire(
  realpathSync(resolve(root, 'apps/admin/node_modules/next/package.json')),
);
const sharp = require('sharp');

export const brand = {
  green: '#22794F',
  gold: '#F5C65D',
  cream: '#F9FAED',
};

/**
 * One branch of the laurel: a stem along an arc from the bottom of the mark
 * up one side, with pairs of leaves pointing the way the branch grows.
 */
function laurel(cx, cy, radius, leaf, side) {
  const from = side === 'left' ? 258 : 282;
  const to = side === 'left' ? 150 : 390;
  const count = 7;
  const point = (degrees, r = radius) => {
    const angle = (degrees * Math.PI) / 180;
    return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)];
  };
  const parts = [];
  const [sx, sy] = point(from);
  const [ex, ey] = point(to + (side === 'left' ? 6 : -6));
  parts.push(
    `<path fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${radius} ${radius} 0 0 ${side === 'left' ? 1 : 0} ${ex.toFixed(1)} ${ey.toFixed(1)}"/>`,
  );
  for (let index = 0; index < count; index += 1) {
    const degrees = from + ((to - from) * (index + 0.5)) / count;
    const ahead = point(degrees + (to > from ? 2 : -2));
    const size = leaf * (1 - index * 0.06);
    for (const [offset, r] of [
      [38, radius + size * 0.55],
      [-38, radius - size * 0.55],
    ]) {
      const [x, y] = point(degrees, r);
      const [hx, hy] = point(degrees, radius);
      const heading =
        (Math.atan2(ahead[1] - hy, ahead[0] - hx) * 180) / Math.PI;
      // Outer leaves tilt outward, inner leaves inward.
      const outward = side === 'left' ? -offset : offset;
      parts.push(
        `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${size.toFixed(1)}" ry="${(size * 0.4).toFixed(1)}" transform="rotate(${(heading + outward).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`,
      );
    }
  }
  return parts.join('');
}

/** The mark on a 1024 grid, scaled to fit inside `box` and centred. */
function mark({ letter = brand.cream, wreath = brand.gold, scale = 1 }) {
  const n = [
    // Thin stems, thick diagonal and bracket serifs, like an old-style serif N.
    'M372 344h40v350h-40z',
    'M612 330h40v364h-40z',
    'M372 330h96l184 364h-96z',
    'M336 330h132v18H336z',
    'M580 330h108v18H580z',
    'M336 676h112v18H336z',
  ].join('');
  return `<g transform="translate(${512 - 512 * scale} ${512 - 512 * scale}) scale(${scale})">
    <path fill="${letter}" d="${n}"/>
    <g fill="${wreath}" color="${wreath}">${laurel(512, 512, 320, 44, 'left')}${laurel(512, 512, 320, 44, 'right')}</g>
  </g>`;
}

const svg = (body, background) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${
    background ? `<rect width="1024" height="1024" fill="${background}"/>` : ''
  }${body}</svg>`;

const outputs = {
  // iOS and the stores: square, full bleed; the platforms round the corners.
  'apps/mobile/assets/icon.png': svg(mark({ scale: 0.92 }), brand.green),
  // Android adaptive icon: the system crops to a circle or squircle, so the
  // mark sits inside the middle two thirds.
  'apps/mobile/assets/adaptive-icon.png': svg(mark({ scale: 0.62 })),
  // Splash: the mark alone on the green splash background.
  'apps/mobile/assets/splash-icon.png': svg(mark({ scale: 1 })),
  'apps/admin/src/app/apple-icon.png': svg(mark({ scale: 0.92 }), brand.green),
};

for (const [path, source] of Object.entries(outputs)) {
  const target = resolve(root, path);
  mkdirSync(dirname(target), { recursive: true });
  const size = path.includes('apple-icon') ? 180 : 1024;
  await sharp(Buffer.from(source)).resize(size, size).png().toFile(target);
  console.log('wrote', path);
}

// The website favicon stays a vector so it is sharp at every size.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="230" fill="${brand.green}"/>${mark({ scale: 0.95 })}</svg>`;
writeFileSync(resolve(root, 'apps/admin/src/app/icon.svg'), rounded);
console.log('wrote apps/admin/src/app/icon.svg');
writeFileSync(
  resolve(root, 'apps/admin/public/brand-mark.svg'),
  svg(mark({ scale: 0.95 })),
);
console.log('wrote apps/admin/public/brand-mark.svg');
