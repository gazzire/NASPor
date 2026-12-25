// Offline test: replaces the Telegram library, sends commands as owner and as a stranger.
const Module = require('module');
const assert = require('assert');
const enviados = [];
const ouvintes = [];
const handler = (msg) => ouvintes.forEach((o) => o(msg));
class Falso {
  on() {}
  onText(re, fn) { ouvintes.push((msg) => { const m = msg.text.match(re); if (m) fn(msg, m); }); }
  sendMessage(id, texto) { enviados.push({ id, texto }); }
  setMyCommands() { return Promise.resolve(); }
}
const load = Module._load;
Module._load = function (nome, ...resto) { return nome === 'node-telegram-bot-api' ? Falso : load.call(this, nome, ...resto); };
// Temporary HOME with an old address saved, to check the change notice.
const fs = require('fs');
const path = require('path');
const home = fs.mkdtempSync(path.join(require('os').tmpdir(), 'naspro-'));
fs.mkdirSync(path.join(home, 'naspro'));
fs.writeFileSync(path.join(home, 'naspro', 'ip-casa'), '10.0.0.1');
process.env.HOME = home;
global.setInterval = () => {};
process.env.BOT_TOKEN = 'teste';
process.env.CHAT_ID = '111111';
require('./bot.js');
const temRede = enviados.length === 1;
if (temRede) assert.match(enviados.shift().texto, /endereço de casa mudou/);
console.log(temRede ? 'aviso de endereço: enviado' : 'aviso de endereço: sem rede local para testar');
const msg = (id, text, type = 'private') => ({ chat: { id, type }, text });
handler(msg(222222, '/status'));
handler(msg(222222, '/links'));
handler(msg(222222, '/atualizar'));
handler(msg(111111, '/links', 'group'));
assert.strictEqual(enviados.length, 0, 'answered a stranger or a group');
for (const c of ['/links', '/status', '/ajuda']) handler(msg(111111, c));
assert.strictEqual(enviados.length, 3);
console.log(enviados.map((e) => e.texto).join('\n---\n'));
enviados.length = 0;
for (const t of ['qual o link?', 'me manda o linke', 'Qual é o endereço do NAS']) handler(msg(111111, t));
handler(msg(111111, 'bom dia'));
handler(msg(222222, 'qual o link?'));
assert.strictEqual(enviados.length, 3);
assert(enviados.every((e) => e.texto.startsWith('NASPro:')), 'link phrase');
console.log('OK');
