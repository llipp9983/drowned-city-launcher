/* global WebSocket */
// 개발용 런처(--remote-debugging-port=9333)에서 코드를 돌리고 화면을 찍는다: node cdp.mjs <그림.png|-> "<코드>" [기다릴 ms]
import { writeFileSync } from 'node:fs'
const [out, code, wait] = process.argv.slice(2)
const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page' && x.url.includes('app.ejs'))
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r)
let n = 0; const call = (method, params = {}) => new Promise(r => { const id = ++n; const h = e => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', h); r(m.result ?? m.error) } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id, method, params })) })
if (code) { const r = await call('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, replMode: true }); console.log(JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description ?? null)) }
await new Promise(r => setTimeout(r, Number(wait ?? 0)))
if (out !== '-') writeFileSync(out, Buffer.from((await call('Page.captureScreenshot')).data, 'base64'))
ws.close()
