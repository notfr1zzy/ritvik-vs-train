import { chromium } from 'playwright';
const browser = await chromium.launch();
const errors = [];
// ---- test 1: click Ritvik pre-impact -> REPORT CARD ----
const p1 = await browser.newPage({ viewport: { width: 1440, height: 810 } });
p1.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
p1.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await p1.goto('http://localhost:4173/?warp=0.6', { waitUntil: 'networkidle' });
await p1.waitForTimeout(900);
const rp = await p1.evaluate(() => window.__scene.screenPositionOf('ritvik'));
console.log('ritvik screen pos:', rp);
await p1.mouse.click(rp.x, rp.y);
await p1.waitForTimeout(700);
console.log('grades panel opened:', await p1.evaluate(() => document.body.innerText.includes('REPORT CARD')));
await p1.screenshot({ path: './shots/panel_grades.png' });
await p1.keyboard.press('Escape');
await p1.waitForTimeout(300);
await p1.mouse.click(rp.x, rp.y); // open again, check close via X
await p1.waitForTimeout(400);
console.log('grades reopened:', await p1.evaluate(() => document.body.innerText.includes('REPORT CARD')));
await p1.close();
// ---- test 2: settled scene, click train -> COSMIC CENSUS ----
const p2 = await browser.newPage({ viewport: { width: 1440, height: 810 } });
p2.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
p2.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await p2.goto('http://localhost:4173/?warp=8.5', { waitUntil: 'networkidle' });
await p2.waitForTimeout(900);
const tp = await p2.evaluate(() => window.__scene.screenPositionOf('train'));
console.log('train screen pos:', tp);
await p2.mouse.click(tp.x, tp.y);
await p2.waitForTimeout(700);
console.log('train panel opened:', await p2.evaluate(() => document.body.innerText.includes('WHAT THE TRAIN')));
await p2.screenshot({ path: './shots/panel_train.png' });
// ---- test 3: click a penguin ----
const pp = await p2.evaluate(() => window.__scene.screenPositionOf('penguin'));
console.log('penguin screen pos:', pp);
await p2.keyboard.press('Escape');
await p2.waitForTimeout(300);
await p2.mouse.click(pp.x, pp.y);
await p2.waitForTimeout(500);
console.log('penguin panel opened:', await p2.evaluate(() => document.body.innerText.includes('PENGUINS')));
await p2.close();
console.log('CONSOLE ERRORS:', JSON.stringify(errors));
await browser.close();
