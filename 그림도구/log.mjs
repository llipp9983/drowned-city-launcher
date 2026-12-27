/* global WebSocket */
/* eslint-disable no-control-regex */
// 런처 안의 기록을 보면서 코드를 돌린다: node log.mjs "<코드>" <최대 초> "<끝낼 글(정규식)>"
const [code, sec, until] = process.argv.slice(2)
const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page' && x.url.includes('app.ejs'))
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r)
const end = () => { ws.close(); process.exit(0) }; const re = until && new RegExp(until); const t0 = Date.now(); let live = false
ws.onmessage = e => {
    const m = JSON.parse(e.data); let s
    if (m.id === 1) { live = true; ws.send(JSON.stringify({ id: 2, method: 'Runtime.evaluate', params: { expression: code, replMode: true, awaitPromise: false } })); return }
    if (!live) return
    if (m.method === 'Runtime.consoleAPICalled') s = m.params.args.map(a => a.value ?? a.description ?? JSON.stringify(a.preview?.properties?.map(p => p.value))).join(' ')
    if (m.method === 'Runtime.exceptionThrown') s = '예외 ' + m.params.exceptionDetails.exception?.description
    if (m.id === 2 && m.result?.exceptionDetails) s = '예외 ' + m.result.exceptionDetails.exception?.description
    if (s) { console.log(((Date.now() - t0) / 1000).toFixed(1), s.replace(/\x1b\[\d+m/g, '').replace(/\[2026[^\]]*\] /, '').slice(0, 260)); if (re?.test(s)) setTimeout(end, 500) }
}
ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' })); setTimeout(end, Number(sec) * 1000)
