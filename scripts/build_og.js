/* 공유 그림 og/main.png (1200×630): 실제 방을 열어 찍는다. 먼저 저장소 폴더에서 python3 -m http.server 8765 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(process.env.NODE_PATH + '/')('playwright'); }
const b = await (pw.chromium || pw.default.chromium).launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto('http://localhost:8765/'); await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length > 20, null, { timeout: 30000 });
await p.addStyleTag({ content: '#dock,#pins,#b-list,#toast{display:none!important}#head{top:150px!important;left:64px!important;width:430px!important}h1{font-size:86px!important}#say{font-size:25px!important;max-width:none!important}#say::after{display:none}' });
await p.evaluate(() => { document.querySelector('#say').textContent = '고양이도 자동차도 AI가 1위라는 것만 샀어요. 당신은 저랑 몇 % 같나요?'; }); await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelector('#say').textContent = '고양이도 자동차도 AI가 1위라는 것만 샀어요. 당신은 저랑 몇 % 같나요?'; });
fs.mkdirSync('og', { recursive: true }); await p.screenshot({ path: 'og/main.png' }); await b.close(); console.log('og/main.png');
