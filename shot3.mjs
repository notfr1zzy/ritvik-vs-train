import { chromium } from 'playwright';
const browser = await chromium.launch();
// --- moment right after impact (explosion cloud) ---
const p1 = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errs = [];
p1.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
p1.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await p1.goto('http://localhost:4173/?warp=4.55', { waitUntil: 'networkidle' });
await p1.waitForTimeout(1200);
await p1.screenshot({ path: './shots/warp_impact.png' });
await p1.close();
// --- derail settled ---
const p2 = await browser.newPage({ viewport: { width: 1440, height: 810 } });
p2.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
p2.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await p2.goto('http://localhost:4173/?warp=9', { waitUntil: 'networkidle' });
await p2.waitForTimeout(1200);
await p2.screenshot({ path: './shots/warp_settled.png' });
// click on the derailed train (it slewed toward +z / camera-right)
await p2.mouse.click(880, 500);
await p2.waitForTimeout(700);
await p2.screenshot({ path: './shots/warp_click_train.png' });
const trainText = await p2.evaluate(() => document.body.innerText.includes('WHAT THE TRAIN'));
console.log('train panel opened:', trainText);
await p2.keyboard.press('Escape');
// click the severed flying head area? instead click REPLAY then the boy at start
await p2.close();
// --- click test on Ritvik before impact ---
const p3 = await browser.newPage({ viewport: { width: 1440, height: 810 } });
p3.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
p3.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await p3.goto('http://localhost:4173/?warp=0.8', { waitUntil: 'networkidle' });
await p3.waitForTimeout(1000);
// find Ritvik by projecting roughly: start -27; sweep clicks along the left-center track area
let opened = false;
for (const [x, y] of [[250,360],[300,355],[350,350],[400,345],[225,355],[275,352]]) {
  await p3.mouse.click(x, y);
  await p3.waitForTimeout(350);
  opened = await p3.evaluate(() => document.body.innerText.includes('REPORT CARD'));
  if (opened) { console.log('ritvik panel opened at', x, y); break; }
}
console.log('ritvik panel opened:', opened);
await p3.screenshot({ path: './shots/warp_click_ritvik.png' });
console.log('CONSOLE ERRORS:', JSON.stringify(errs));
await browser.close();
