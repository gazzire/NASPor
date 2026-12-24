// Offline test: replaces the Telegram library, sends commands as owner and as a stranger.
const Module = require('module');
const assert = require('assert');
const enviados = [];
let handler;
class Falso {
  on() {}
  onText(re, fn) { handler = (msg) => { const m = msg.text.match(re); if (m) fn(msg, m); }; }
  sendMessage(id, texto) { enviados.push({ id, texto }); }
  setMyCommands() { return Promise.resolve(); }
}
const load = Module._load;
Module._load = function (nome, ...resto) { return nome === 'node-telegram-bot-api' ? Falso : load.call(this, nome, ...resto); };
process.env.BOT_TOKEN = 'teste';
process.env.CHAT_ID = '111111';
require('./bot.js');
const msg = (id, text, type = 'private') => ({ chat: { id, type }, text });
handler(msg(222222, '/status'));
handler(msg(222222, '/links'));
handler(msg(111111, '/links', 'group'));
assert.strictEqual(enviados.length, 0, 'answered a stranger or a group');
for (const c of ['/links', '/status', '/ajuda']) handler(msg(111111, c));
assert.strictEqual(enviados.length, 3);
console.log(enviados.map((e) => e.texto).join('\n---\n'));
console.log('OK');
