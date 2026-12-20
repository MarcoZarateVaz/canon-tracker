/**
 * Genera los PNG de la PWA a partir de public/icon.svg (usa Playwright/Chromium).
 *   node scripts/generate-icons.cjs
 * Los PNG resultantes se versionan: solo hace falta re-ejecutarlo si cambias el SVG.
 */
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const pub = join(__dirname, "..", "public");
const svg = readFileSync(join(pub, "icon.svg"), "utf8");
// maskable: el contenido debe caber en la zona segura (80 %) sobre fondo completo.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#020617"/><g transform="translate(51.2 51.2) scale(0.8)">${svg.replace(/<\/?svg[^>]*>/g, "").replace('rx="112"', "")}</g></svg>`;

const targets = [
  ["pwa-192x192.png", 192, svg],
  ["pwa-512x512.png", 512, svg],
  ["maskable-512x512.png", 512, maskable],
  ["apple-touch-icon.png", 180, maskable],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [file, size, markup] of targets) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${markup.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`,
    );
    await page.screenshot({ path: join(pub, file), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    console.log("✓", file);
  }
  await browser.close();
})();
