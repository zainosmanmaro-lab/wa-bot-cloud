const fs = require('fs');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const config = require('./config');
const { handleCommand } = require('./commands');
require('./commands');

let sock = null;
let latestCode = null;
let connectionStatus = 'DISCONNECTED';

async function startBot() {
  fs.mkdirSync(config.authDir, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(config.authDir);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Railway Bot', 'Chrome', '1.0.0']
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      connectionStatus = 'BOT CONNECTED';
      latestCode = null;
      console.log('BOT CONNECTED');
    } else if (connection === 'close') {
      connectionStatus = 'DISCONNECTED';
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(() => startBot().catch(console.error), 3000);
      }
    } else if (connection === 'connecting') {
      connectionStatus = 'CONNECTING';
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages?.[0];
    global.botCommands?.cacheMessage?.(msg);
if (!msg?.message || msg.key.fromMe) return;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      '';
    if (!text) return;
   if (await global.botCommands?.handleCommands?.(sock, msg, { text })) return;
 const reply = await handleCommand({ sock, msg, text });
    if (reply) {
      await sock.sendMessage(msg.key.remoteJid, { text: reply });
    }
  });
}

async function requestPairing(phoneNumber) {
  const clean = String(phoneNumber || '').replace(/[^0-9]/g, '');
  if (!clean) throw new Error('رقم الهاتف غير صحيح');
  if (!sock) await startBot();
  const code = await sock.requestPairingCode(clean);
  latestCode = code;
  return code;
}

function getBotState() {
  return { status: connectionStatus, code: latestCode };
}

module.exports = { startBot, requestPairing, getBotState };
