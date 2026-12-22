/* 공유 그림 og/main.png (1200×630): 실제 방을 열어 찍는다. 먼저 저장소 폴더에서 python3 -m http.server 8765 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(process.env.NODE_PATH + '/')('playwright'); }
const b = await (pw.chromium || pw.default.chromium).launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto('http://localhost:8765/'); await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length > 20, null, { timeout: 30000 });
await p.addStyleTag({ content: '#dock,#pins,#b-list,#toast{display:none!important}#sub{display:none}#head{top:180px!important;left:64px!important;width:430px!important}h1{font-size:112px!important}#say{font-size:25px!important;max-width:none!important}#say::after{display:none}' });
await p.evaluate(() => { document.querySelector('#say').textContent = '파리 꼬인 건 곧 바뀔 AI 추천이에요. 사기 전에 유통기한부터 확인하세요.'; }); await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelector('#say').textContent = '파리 꼬인 건 곧 바뀔 AI 추천이에요. 사기 전에 유통기한부터 확인하세요.'; });
fs.mkdirSync('og', { recursive: true }); await p.screenshot({ path: 'og/main.png' }); await b.close(); console.log('og/main.png');
