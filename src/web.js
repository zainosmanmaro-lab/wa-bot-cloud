const http = require('http');
const config = require('./config');
const { requestPairing, getBotState } = require('./bot');

function startWeb() {
  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      const state = getBotState();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html>
<html dir="rtl" lang="ar">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ربط البوت</title></head>
<body style="font-family:sans-serif;max-width:420px;margin:40px auto;padding:16px">
  <h2>لوحة ربط واتساب</h2>
  <p>الحالة: <b id="st">${state.status}</b></p>
  <input id="pin" type="password" placeholder="PIN (الافتراضي 1234)" style="width:100%;padding:10px;margin:6px 0">
  <input id="phone" placeholder="الرقم بكود الدولة بدون +" style="width:100%;padding:10px;margin:6px 0">
  <button onclick="pair()" style="width:100%;padding:12px">اطلب كود الربط</button>
  <pre id="out" style="background:#f4f4f4;padding:12px;margin-top:12px">${state.code || ''}</pre>
  <script>
    async function pair() {
      const r = await fetch('/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: document.getElementById('pin').value,
          phone: document.getElementById('phone').value
        })
      });
      const data = await r.json();
      document.getElementById('out').textContent = JSON.stringify(data, null, 2);
    }
  </script>
</body></html>`);
      return;
    }

    if (req.method === 'POST' && req.url === '/pair') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', async () => {
        try {
          const { pin, phone } = JSON.parse(body || '{}');
          if (String(pin) !== String(config.panelPin)) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ ok: false, error: 'PIN غلط' }));
          }
          const code = await requestPairing(phone);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, code }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(config.port, () => {
    console.log('WEB PANEL ON PORT', config.port);
  });
}

module.exports = { startWeb };
