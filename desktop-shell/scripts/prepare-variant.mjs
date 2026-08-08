import fs from 'fs';
import path from 'path';

const variant = process.argv[2];

if (!variant) {
  console.error('Usage: node scripts/prepare-variant.mjs <client|seller|courier>');
  process.exit(1);
}

const rootDir = path.resolve(process.cwd(), '..');
const shellDir = path.resolve(process.cwd());
const buildDir = path.join(shellDir, '.build');

const variants = {
  client: {
    sourceDir: path.join(rootDir, 'mobile', 'dist'),
    productName: 'Machona Client',
    desktopUrl: 'http://127.0.0.1:3011',
  },
  seller: {
    sourceDir: path.join(rootDir, 'seller-mobile', 'dist'),
    productName: 'Machona Seller',
    desktopUrl: 'http://127.0.0.1:3012',
  },
  courier: {
    sourceDir: path.join(rootDir, 'courier-mobile', 'dist'),
    productName: 'Machona Courier',
    desktopUrl: 'http://127.0.0.1:3013',
  },
};

const config = variants[variant];

if (!config) {
  console.error(`Unsupported variant: ${variant}`);
  process.exit(1);
}

if (!fs.existsSync(config.sourceDir)) {
  console.error(`Web bundle not found: ${config.sourceDir}`);
  process.exit(1);
}

fs.rmSync(buildDir, { recursive: true, force: true });
fs.mkdirSync(buildDir, { recursive: true });
fs.cpSync(config.sourceDir, path.join(buildDir, 'web'), { recursive: true });

// Expo web export uses absolute asset URLs by default. Rebase them so
// Electron can load the bundle correctly from a local file path.
const indexHtmlPath = path.join(buildDir, 'web', 'index.html');
const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
const rebasedHtml = indexHtml
  .replace(/href="\/([^"]+)"/g, 'href="./$1"')
  .replace(/src="\/([^"]+)"/g, 'src="./$1"');
fs.writeFileSync(indexHtmlPath, rebasedHtml);

fs.writeFileSync(
  path.join(buildDir, 'variant.json'),
  JSON.stringify(
    {
      variant,
      productName: config.productName,
      desktopUrl: config.desktopUrl,
    },
    null,
    2,
  ),
);

console.log(`Prepared desktop variant: ${variant}`);
