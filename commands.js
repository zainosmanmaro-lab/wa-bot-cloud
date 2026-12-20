const OWNER_PHONE = '01282655010';
const RASHQ_LIMIT = 10;

const state = {
  sleeping: false,
  publicMode: true,
  bannedUsers: new Set(),
  mutedUsers: new Map(), // userJid -> groupJid
  warnings: new Map(), // `${groupJid}:${userJid}` -> count
  bannedWords: new Map(), // groupJid -> Set<string>
  messageCache: new Map(), // msgId -> { sender, text, ts }
  activityCount: new Map(), // `${groupJid}:${userJid}` -> count
  games: new Map(), // groupJid -> Array(9)
};

const JOKES = [
  'مرة واحد كسلان راح يشتري ساعة لقها واقفة، قال أحسن عشان متتعبش.',
  'مرة مدرس سأل طالب: إيه المستحيل؟ قاله: نملة لابسة كوتشي.',
  'مرة بطيخة دخلت قسم الشرطة، الظابط سألها: اسمك إيه؟ قالتله: مناخيري.',
];

const QUOTES = [
  'من جدّ وجد، ومن سار على الدرب وصل.',
  'الخطوة الصغيرة المستمرة أقوى من قفزة لا تتكرر.',
  'العلم في الصغر كالنقش على الحجر.',
];

const LOVE_MESSAGES = [
  'وجودك في يومي بيخلي كل حاجة أهدى وأجمل، حتى التفاصيل الصغيرة.',
  'في ناس بتمر عادي، وفي ناس بتسيب أثر ميتنسيش أبدًا.',
  'أحلى حاجة في الدنيا إنك تلاقي حد يفهمك من غير كلام.',
];

const TRUTHS = [
  'إيه أكتر حاجة بتخبيها عن أقرب صحابك؟',
  'إيه آخر كذبة قولتها النهاردة؟',
  'مين أكتر شخص وحشك الفترة دي؟',
];

const WOULD_YOU_RATHER = [
  'لو خيروك: نت سريع طول العمر ولا بطارية مش بتخلص؟',
  'لو خيروك: تسافر ببلاش ولا تاكل ببلاش؟',
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function getTargetJid(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  return null;
}

function getText(msg) {
  return (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption ||
    msg.message?.videoMessage?.caption ||
    ''
  ).trim();
}

export function cacheMessage(msg) {
  const id = msg.key?.id;
  const text = getText(msg);
  if (!id || !text) return;
  state.messageCache.set(id, {
    sender: msg.key.participant || msg.key.remoteJid,
    text,
    ts: Date.now(),
  });
  if (state.messageCache.size > 2000) {
    const firstKey = state.messageCache.keys().next().value;
    state.messageCache.delete(firstKey);
  }
}

export async function handleCommands(sock, msg, { isOwner = false, isAdmin = false } = {}) {
  if (!msg.message || msg.key.fromMe) return;

  const chatId = msg.key.remoteJid;
  const isGroup = chatId.endsWith('@g.us');
  const sender = msg.key.participant || chatId;
  const rawText = getText(msg);

  if (isGroup) {
    const key = `${chatId}:${sender}`;
    state.activityCount.set(key, (state.activityCount.get(key) || 0) + 1);
  }

  cacheMessage(msg);

  if (state.bannedUsers.has(sender) && !isOwner) return;

  if (isGroup && !isAdmin && rawText) {
    const words = state.bannedWords.get(chatId);
    if (words && [...words].some((w) => rawText.toLowerCase().includes(w))) {
      await sock.sendMessage(chatId, { delete: msg.key }).catch(() => {});
      return;
    }
  }

  if (isGroup && !isAdmin && state.mutedUsers.get(sender) === chatId) {
    await sock.sendMessage(chatId, { delete: msg.key }).catch(() => {});
    return;
  }

  if (!rawText.startsWith('.')) return;

  const [cmdRaw, ...rest] = rawText.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const argText = rest.join(' ').trim();

  if (cmd === '.بوت_اصحي' && isOwner) {
    state.sleeping = false;
    return sock.sendMessage(chatId, { text: 'صحيت ورجعت شغال ✅' }, { quoted: msg });
  }
  if (state.sleeping && !isOwner) return;

  if (cmd === '.بوت_نام' && isOwner) {
    state.sleeping = true;
    return sock.sendMessage(chatId, { text: 'تمام، هنام ومش هرد لحد .بوت_اصحي 😴' }, { quoted: msg });
  }
  if (cmd === '.بوت_عام' && isOwner) {
    state.publicMode = true;
    return sock.sendMessage(chatId, { text: 'تم تفعيل الوضع العام 🌐' }, { quoted: msg });
  }
  if (cmd === '.بوت_خاص' && isOwner) {
    state.publicMode = false;
    return sock.sendMessage(chatId, { text: 'تم قصر البوت على المالك 🔒' }, { quoted: msg });
  }
  if (!state.publicMode && !isOwner) return;

  if (cmd === '.مالك_البوت') {
    return sock.sendMessage(
      chatId,
      { text: `معكم زين مالك البوت لو عايز تستفسر ابعت علي الرقم دا ${OWNER_PHONE}` },
      { quoted: msg }
    );
  }

  if (cmd === '.اوامر' || cmd === '.help') {
    return sock.sendMessage(
      chatId,
      {
        text: [
          '📋 قائمة الأوامر (60 أمر):',
          '• أساسيات: .اوامر | .help | .بينج | .معلومات | .وقت | .حاله | .تحديث | .اصدار | .تواصل | .مالك_البوت',
          '• ترفيه: .نكته | .حكمه | .معلومه | .سؤال | .صراحه | .لو_خيروك | .حظك | .حب | .رساله_حب | .اختار | .زوجني | .طلاق | .اكس_او | .توب_تفاعل',
          '• نصوص: .عكس | .احسب | .اختصار | .كبير | .صغير',
          '• جروبات: .منشن | .معلومات_جروب | .ترحيب | .وداع | .رول | .طرد | .طرد الكل | .قفل_جروب | .فتح_جروب | .كتم_شخص | .الغاء_كتم | .منع_كلمه | .تحذير',
          '• إدارة البوت: .حظر شخص | .بوت_نام | .بوت_اصحي | .بوت_عام | .بوت_خاص',
          '• وسائط وسجل: .عرض | .سحب_صوره | .سحب رقم | .رسائل_سجل | .نسخ_رسائل | .تحميل_رابط | .ستيكر | .فيد_ستيكر | .ستيكر_صوتي',
          `• رشق (حد أقصى ${RASHQ_LIMIT}): .رشق_تصويت | .رشقق | .رشقق_اقصي | .رشقق_مشكل`,
        ].join('\n'),
      },
      { quoted: msg }
    );
  }

  if (cmd === '.بينج') return sock.sendMessage(chatId, { text: 'Pong 🏓' }, { quoted: msg });
  if (cmd === '.وقت') return sock.sendMessage(chatId, { text: new Date().toLocaleString('ar-EG') }, { quoted: msg });
  if (cmd === '.حاله') return sock.sendMessage(chatId, { text: `الحالة: ${state.sleeping ? 'نائم' : 'نشط'} | الوضع: ${state.publicMode ? 'عام' : 'خاص'}` }, { quoted: msg });
  if (cmd === '.اصدار') return sock.sendMessage(chatId, { text: 'wa-bot-cloud v1.0 (Baileys)' }, { quoted: msg });
  if (cmd === '.تحديث') return sock.sendMessage(chatId, { text: 'آخر تحديث مربوط بـ GitHub/Railway.' }, { quoted: msg });
  if (cmd === '.تواصل') return sock.sendMessage(chatId, { text: `تواصل مع المالك: ${OWNER_PHONE}` }, { quoted: msg });
  if (cmd === '.معلومات') return sock.sendMessage(chatId, { text: `مستخدم: ${sender.split('@')[0]}\nمجموعة: ${isGroup ? 'نعم' : 'لا'}` }, { quoted: msg });

  if (cmd === '.نكته') return sock.sendMessage(chatId, { text: pick(JOKES) }, { quoted: msg });
  if (cmd === '.حكمه') return sock.sendMessage(chatId, { text: pick(QUOTES) }, { quoted: msg });
  if (cmd === '.رساله_حب') return sock.sendMessage(chatId, { text: `${pick(LOVE_MESSAGES)} ❤️` }, { quoted: msg });
  if (cmd === '.معلومه') return sock.sendMessage(chatId, { text: 'معلومة عشوائية للمزاح: مفيش معلومة حقيقية بتتسحب عن الأعضاء تلقائيًا.' }, { quoted: msg });
  if (cmd === '.سؤال' || cmd === '.صراحه') return sock.sendMessage(chatId, { text: pick(TRUTHS) }, { quoted: msg });
  if (cmd === '.لو_خيروك') return sock.sendMessage(chatId, { text: pick(WOULD_YOU_RATHER) }, { quoted: msg });
  if (cmd === '.حظك') return sock.sendMessage(chatId, { text: `نسبة حظك: ${Math.floor(Math.random() * 101)}% 🍀` }, { quoted: msg });
  if (cmd === '.حب') return sock.sendMessage(chatId, { text: `نسبة الحب: ${Math.floor(Math.random() * 101)}% ❤️` }, { quoted: msg });

  if (cmd === '.عكس') return sock.sendMessage(chatId, { text: [...argText].reverse().join('') || 'اكتب نص بعد .عكس' }, { quoted: msg });
  if (cmd === '.كبير') return sock.sendMessage(chatId, { text: argText.toUpperCase() || 'اكتب نص' }, { quoted: msg });
  if (cmd === '.صغير') return sock.sendMessage(chatId, { text: argText.toLowerCase() || 'اكتب نص' }, { quoted: msg });
  if (cmd === '.اختصار') return sock.sendMessage(chatId, { text: argText.slice(0, 25) || 'اكتب نص' }, { quoted: msg });

  if (cmd === '.احسب') {
    if (!/^[0-9+\-*/().\s]+$/.test(argText)) {
      return sock.sendMessage(chatId, { text: 'اكتب عملية حسابية صحيحة فقط.' }, { quoted: msg });
    }
    const result = Function(`"use strict"; return (${argText})`)();
    return sock.sendMessage(chatId, { text: `النتيجة: ${result}` }, { quoted: msg });
  }

  if (cmd === '.اختار') {
    const opts = argText.split(/[|،/]/).map((s) => s.trim()).filter(Boolean);
    if (opts.length) {
      return sock.sendMessage(chatId, { text: `أختار: ${pick(opts)}` }, { quoted: msg });
    }
    if (isGroup) {
      const meta = await sock.groupMetadata(chatId);
      const p = pick(meta.participants).id;
      return sock.sendMessage(chatId, { text: `الاختيار: @${p.split('@')[0]}`, mentions: [p] }, { quoted: msg });
    }
    return sock.sendMessage(chatId, { text: 'مثال: .اختار شاي | قهوة' }, { quoted: msg });
  }

  if (cmd === '.سحب_صوره') {
    const target = getTargetJid(msg) || sender;
    const url = await sock.profilePictureUrl(target, 'image').catch(() => null);
    if (!url) return sock.sendMessage(chatId, { text: 'مش قادر أجيب صورة البروفايل (ممكن مخفية).' }, { quoted: msg });
    return sock.sendMessage(chatId, { image: { url }, caption: `صورة: @${target.split('@')[0]}`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.سحب' && rest[0] === 'رقم') {
    const target = getTargetJid(msg) || sender;
    return sock.sendMessage(chatId, { text: `الرقم: ${target.split('@')[0]}` }, { quoted: msg });
  }

  if (cmd === '.رسائل_سجل') {
    const quotedId = msg.message?.extendedTextMessage?.contextInfo?.stanzaId;
    const cached = quotedId ? state.messageCache.get(quotedId) : null;
    return sock.sendMessage(chatId, { text: cached ? `الرسالة المسجلة:\n${cached.text}` : 'مفيش رسالة محفوظة للمعرف ده.' }, { quoted: msg });
  }

  if (cmd === '.حظر' && rest[0] === 'شخص' && isOwner) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل منشن أو ريبلاي.' }, { quoted: msg });
    state.bannedUsers.add(target);
    return sock.sendMessage(chatId, { text: `تم حظر @${target.split('@')[0]} من البوت.`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.تحذير' && isGroup && isAdmin) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل منشن أو ريبلاي.' }, { quoted: msg });
    const key = `${chatId}:${target}`;
    const count = (state.warnings.get(key) || 0) + 1;
    state.warnings.set(key, count);
    if (count >= 10) {
      state.warnings.set(key, 0);
      await sock.groupParticipantsUpdate(chatId, [target], 'remove').catch(() => {});
      return sock.sendMessage(chatId, { text: 'وصل 10/10 وتم الطرد.' }, { quoted: msg });
    }
    return sock.sendMessage(chatId, { text: `تحذير ${count}/10 لـ @${target.split('@')[0]}`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.رول' && isGroup && isAdmin) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل ريبلاي على رسالة الشخص.' }, { quoted: msg });
    await sock.groupParticipantsUpdate(chatId, [target], 'promote');
    return sock.sendMessage(chatId, { text: `تم رفع @${target.split('@')[0]} أدمن.`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.طرد' && rest[0] === 'الكل' && isGroup && isAdmin) {
    const meta = await sock.groupMetadata(chatId);
    const targets = meta.participants.filter((p) => !p.admin).map((p) => p.id);
    await sock.groupParticipantsUpdate(chatId, targets, 'remove');
    return sock.sendMessage(chatId, { text: 'تمت محاولة طرد غير الأدمن.' }, { quoted: msg });
  }

  if (cmd === '.طرد' && isGroup && isAdmin) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل منشن أو ريبلاي.' }, { quoted: msg });
    await sock.groupParticipantsUpdate(chatId, [target], 'remove');
    return sock.sendMessage(chatId, { text: `تم طرد @${target.split('@')[0]}.`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.قفل_جروب' && isGroup && isAdmin) {
    await sock.groupSettingUpdate(chatId, 'announcement');
    return sock.sendMessage(chatId, { text: 'تم قفل الجروب 🔒' }, { quoted: msg });
  }

  if (cmd === '.فتح_جروب' && isGroup && isAdmin) {
    await sock.groupSettingUpdate(chatId, 'not_announcement');
    return sock.sendMessage(chatId, { text: 'تم فتح الجروب 🔓' }, { quoted: msg });
  }

  if (cmd === '.كتم_شخص' && isGroup && isAdmin) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل منشن أو ريبلاي.' }, { quoted: msg });
    state.mutedUsers.set(target, chatId);
    return sock.sendMessage(chatId, { text: `تم كتم @${target.split('@')[0]}.`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.الغاء_كتم' && isGroup && isAdmin) {
    const target = getTargetJid(msg);
    if (!target) return sock.sendMessage(chatId, { text: 'اعمل منشن أو ريبلاي.' }, { quoted: msg });
    state.mutedUsers.delete(target);
    return sock.sendMessage(chatId, { text: `تم فك الكتم عن @${target.split('@')[0]}.`, mentions: [target] }, { quoted: msg });
  }

  if (cmd === '.منع_كلمه' && isGroup && isAdmin && argText) {
    const set = state.bannedWords.get(chatId) || new Set();
    set.add(argText.toLowerCase());
    state.bannedWords.set(chatId, set);
    return sock.sendMessage(chatId, { text: `تم منع الكلمة: ${argText}` }, { quoted: msg });
  }

  if (cmd === '.توب_تفاعل' && isGroup) {
    const entries = [...state.activityCount.entries()]
      .filter(([k]) => k.startsWith(`${chatId}:`))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const lines = entries.map(([k, v], i) => `${i + 1}. @${k.split(':')[1].split('@')[0]} (${v})`);
    const mentions = entries.map(([k]) => k.split(':')[1]);
    return sock.sendMessage(chatId, { text: lines.length ? `🏆 توب التفاعل:\n${lines.join('\n')}` : 'لسه مفيش تفاعل مسجل.', mentions }, { quoted: msg });
  }

  if (cmd === '.منشن' && isGroup) {
    const meta = await sock.groupMetadata(chatId);
    const mentions = meta.participants.map((p) => p.id);
    return sock.sendMessage(chatId, { text: mentions.map((id) => `@${id.split('@')[0]}`).join(' '), mentions }, { quoted: msg });
  }

  if (cmd === '.معلومات_جروب' && isGroup) {
    const meta = await sock.groupMetadata(chatId);
    return sock.sendMessage(chatId, { text: `الاسم: ${meta.subject}\nالأعضاء: ${meta.participants.length}` }, { quoted: msg });
  }

  if (cmd === '.ترحيب') return sock.sendMessage(chatId, { text: `أهلاً بك ${argText || ''} 👋` }, { quoted: msg });
  if (cmd === '.وداع') return sock.sendMessage(chatId, { text: `مع السلامة ${argText || ''} 👋` }, { quoted: msg });

  if (cmd === '.زوجني' || cmd === '.طلاق') {
    if (!isGroup) return sock.sendMessage(chatId, { text: 'الأمر ده للجروبات فقط.' }, { quoted: msg });
    const meta = await sock.groupMetadata(chatId);
    const ids = meta.participants.map((p) => p.id);
    const a = pick(ids);
    const b = pick(ids);
    const verb = cmd === '.زوجني' ? '💍 تم عقد قران' : '💔 تم طلاق';
    return sock.sendMessage(chatId, { text: `${verb} @${a.split('@')[0]} و @${b.split('@')[0]}`, mentions: [a, b] }, { quoted: msg });
  }

  if (cmd === '.اكس_او') {
    state.games.set(chatId, Array(9).fill(' '));
    return sock.sendMessage(chatId, { text: 'بدأت لعبة XO! (محتاج معالج حركات لإتمام الأدوار).' }, { quoted: msg });
  }

  if (cmd === '.تحميل_رابط') {
    return sock.sendMessage(chatId, { text: argText ? 'أضف API/yt-dlp في السيرفر لتفعيل التحميل.' : 'اكتب الرابط بعد .تحميل_رابط' }, { quoted: msg });
  }

  if (cmd === '.عرض' || cmd === '.ستيكر' || cmd === '.فيد_ستيكر' || cmd === '.ستيكر_صوتي') {
    return sock.sendMessage(chatId, { text: `أمر ${cmd} يحتاج فك/تحويل وسائط (downloadContentFromMessage + ffmpeg/sharp) في index.js.` }, { quoted: msg });
  }

  if (cmd === '.نسخ_رسائل') {
    return sock.sendMessage(chatId, { text: 'نسخ سجل كامل غير متاح مباشرة بدون قاعدة بيانات خارجية.' }, { quoted: msg });
  }

  if (cmd.startsWith('.رشق')) {
    const targetId = msg.message?.extendedTextMessage?.contextInfo?.stanzaId;
    if (!targetId) return sock.sendMessage(chatId, { text: 'اعمل ريبلاي على الرسالة.' }, { quoted: msg });
    const isMixed = cmd.includes('مشكل');
    const pool = isMixed ? ['❤️', '🔥', '😂', '😮', '👏', '😍'] : ['❤️'];
    const emoji = pick(pool);
    await sock.sendMessage(chatId, { react: { text: emoji, key: { remoteJid: chatId, id: targetId } } });
    return sock.sendMessage(
      chatId,
      { text: `تم ضبط حد الرشق على ${RASHQ_LIMIT} كحد أقصى؛ واتساب يثبّت ريأكت واحد فقط من الجلسة الحالية.` },
      { quoted: msg }
    );
  }
}
module.exports = { handleCommand };

