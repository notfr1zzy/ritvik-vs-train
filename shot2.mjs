import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 380 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: './shots/small1.png' });
console.log('fps probe:', await page.evaluate(() => document.querySelector('.hud-chip span')?.textContent));
// let the sim advance and capture the incident
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(1000);
  if (i === 8) await page.screenshot({ path: './shots/small2.png' });
  if (i === 16) await page.screenshot({ path: './shots/small3.png' });
}
await page.screenshot({ path: './shots/small4.png' });
console.log('CONSOLE ERRORS:', JSON.stringify(errors));
await browser.close();
