import { chromium } from 'playwright';
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await p.goto('http://localhost:4173/?warp=1.2', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
await p.screenshot({ path: './shots/mobile.png' });
// tap Ritvik with hook coords
const rp = await p.evaluate(() => window.__scene.screenPositionOf('ritvik'));
console.log('ritvik pos mobile:', rp);
if (rp) { await p.tap({ x: rp.x, y: rp.y }).catch(async () => p.mouse.click(rp.x, rp.y)); }
await p.waitForTimeout(700);
console.log('grades opened on tap:', (await p.evaluate(() => document.body.innerText)).toLowerCase().includes('report card'));
await p.screenshot({ path: './shots/mobile_panel.png' });
console.log('CONSOLE ERRORS:', JSON.stringify(errors));
await browser.close();
