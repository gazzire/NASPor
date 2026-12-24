// NASPro AI chat on Telegram (Groq). Answers only the owner (CHAT_ID in ~/config.env).
// Needs BOT_IA_TOKEN, GROQ_API_KEY and CHAT_ID. Messages are in Portuguese.
const fs = require('fs');
const path = require('path');
const https = require('https');
const TelegramBot = require('node-telegram-bot-api');

const envPath = path.join(process.env.HOME, 'config.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.replace(/\r$/, '').replace(/^\s*export\s+/, '').match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { BOT_IA_TOKEN, GROQ_API_KEY, CHAT_ID } = process.env;
if (!BOT_IA_TOKEN || !GROQ_API_KEY || !CHAT_ID) {
  console.error('ERRO: BOT_IA_TOKEN, GROQ_API_KEY e CHAT_ID precisam estar em ~/config.env');
  process.exit(1);
}

const MODELO = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const AJUDA = 'Sou a sua IA. Escreva a pergunta que eu respondo.\nEndereços e estado do celular ficam no robô Servidor.';

function perguntar(texto) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ model: MODELO, messages: [{ role: 'user', content: texto }] });
    const req = https.request({
      hostname: 'api.groq.com',
      path: '/openai/v1/chat/completions',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_API_KEY}`, 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      res.setEncoding('utf8');
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        try {
          const j = JSON.parse(raw);
          if (res.statusCode >= 400) return reject(new Error(`Groq ${res.statusCode}`));
          resolve((j.choices[0].message.content || '').trim() || 'Sem resposta.');
        } catch (e) {
          reject(new Error('resposta inesperada da Groq'));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(45000, () => req.destroy(new Error('a Groq demorou demais')));
    req.end(body);
  });
}

const bot = new TelegramBot(BOT_IA_TOKEN, { polling: true });
bot.on('polling_error', (err) => console.error('[polling_error]', err.code || 'erro'));

// Private chat with the owner only; everyone else gets no answer.
const isOwner = (msg) => msg.chat.type === 'private' && String(msg.chat.id) === CHAT_ID;

bot.on('message', async (msg) => {
  if (!msg.text || !isOwner(msg)) return;
  const id = msg.chat.id;
  try {
    if (msg.text.startsWith('/')) return await bot.sendMessage(id, AJUDA);
    bot.sendChatAction(id, 'typing').catch(() => {});
    const resposta = await perguntar(msg.text);
    // Telegram accepts at most 4096 characters per message.
    for (let i = 0; i < resposta.length; i += 4000) await bot.sendMessage(id, resposta.slice(i, i + 4000));
  } catch (err) {
    console.error('[ia]', err.message);
    await bot.sendMessage(id, `Não consegui responder: ${err.message}`).catch(() => {});
  }
});

bot.setMyCommands([{ command: 'ajuda', description: 'Como usar' }]).catch(() => console.error('Menu nao registrado.'));
