// Кадры из настоящего Chrome без окна: node tests/shot.mjs outDir сценарий.json
// сценарий: [{url, name, steps:[{wait:с}|{js:'...'}|{shot:'имя'}|{key:'ArrowUp',down:true}]}] — страницы идут параллельно.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import WebSocket from 'ws';
const mem = {}; const [out, sc] = process.argv.slice(2), S = JSON.parse(fs.readFileSync(sc)), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)); fs.mkdirSync(out, { recursive: true });
const chs = []; const open = (port) => { const c = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--user-data-dir=${path.resolve(out, 'prof' + port)}`, `--remote-debugging-port=${port}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' }); chs.push(c); };
try {
  await Promise.all(S.map(async (p, pi) => {
    const port = 9400 + (Math.random() * 90 | 0) * 4 + pi; open(port);
    for (let i = 0; i < 60; i++) { try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await wait(0.25); } }
    if (p.delay) await wait(p.delay); const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1e9 }); await new Promise((r) => ws.on('open', r)); let id = 0; const w = {}; const tag = p.name || 'p' + pi;
    ws.on('message', (b) => { const m = JSON.parse(b); if (m.id) w[m.id]?.(m.result || m.error); if (m.method === 'Runtime.exceptionThrown') console.log(tag, 'EXC', m.params.exceptionDetails.exception?.description?.slice(0, 400)); if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) console.log(tag, m.params.type, m.params.args.map((a) => a.value || a.description).join(' ').slice(0, 500)); });
    const cmd = (method, params = {}) => new Promise((r) => { w[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: p.w || 1280, height: p.h || 720, deviceScaleFactor: 1, mobile: false }); await cmd('Page.navigate', { url: p.url });
    for (const s of p.steps) { if (s.wait) await wait(s.wait); if (s.need) { while (!mem[s.need]) await wait(0.1); await cmd('Page.navigate', { url: s.goto + mem[s.need] }); } if (s.js) { const r = await cmd('Runtime.evaluate', { expression: s.js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) console.log(tag, 'JSERR', r.exceptionDetails.exception?.description); else if (s.save) mem[s.save] = r.result.value; else if (r.result.value !== undefined) console.log(tag, s.js.length > 40 ? '' : s.js, r.result.value); } if (s.key) await cmd('Input.dispatchKeyEvent', { type: s.down ? 'keyDown' : 'keyUp', code: s.key, key: s.key }); if (s.shot) { const r = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(path.join(out, s.shot + '.jpg'), Buffer.from(r.data, 'base64')); } }
  }));
} finally { for (const c of chs) c.kill(); }
process.exit(0);
