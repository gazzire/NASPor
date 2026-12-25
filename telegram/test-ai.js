// Offline test for ai.js: fake Telegram and fake Groq. With REAL=1 it calls Groq once for real.
const Module = require('module');
const assert = require('assert');
const { EventEmitter } = require('events');
const enviados = [];
let chamadas = 0;
let receber;
class Falso {
  on(evento, fn) { if (evento === 'message') receber = fn; }
  sendMessage(id, texto) { enviados.push(texto); return Promise.resolve(); }
  sendChatAction() { return Promise.resolve(); }
  setMyCommands() { return Promise.resolve(); }
}
const groqFalsa = {
  request(opcoes, cb) {
    chamadas++;
    const req = new EventEmitter();
    req.setTimeout = () => {};
    req.end = () => {
      const res = new EventEmitter();
      res.statusCode = 200;
      res.setEncoding = () => {};
      cb(res);
      res.emit('data', JSON.stringify({ choices: [{ message: { content: 'x'.repeat(5000) } }] }));
      res.emit('end');
    };
    return req;
  },
};
const real = process.env.REAL === '1';
const load = Module._load;
Module._load = function (nome, ...resto) {
  if (nome === 'node-telegram-bot-api') return Falso;
  if (nome === 'https' && !real) return groqFalsa;
  return load.call(this, nome, ...resto);
};
if (!real) {
  // Fake library in a temporary HOME.
  const fs = require('fs');
  const path = require('path');
  const home = fs.mkdtempSync(path.join(require('os').tmpdir(), 'naspro-'));
  for (const f of ['MUSICAS/Artista/Disco/a.flac', 'FIILMES/Um Filme/um.mp4', 'IMAGEM/foto.jpg']) {
    const destino = path.join(home, 'SERVIDOR', f);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, '');
  }
  Object.assign(process.env, { HOME: home, BOT_IA_TOKEN: 'teste', GROQ_API_KEY: 'teste', CHAT_ID: '111111' });
}
require('./ai.js');
const msg = (id, text, type = 'private') => ({ chat: { id, type }, text });
(async () => {
  const dono = Number(process.env.CHAT_ID);
  if (real) {
    await receber(msg(dono, 'Responda apenas: funcionando'));
    console.log('Groq respondeu:', enviados.join(' ').slice(0, 80));
    return;
  }
  await receber(msg(222222, 'oi'));
  await receber(msg(222222, '/ajuda'));
  await receber(msg(dono, 'oi', 'group'));
  assert.strictEqual(enviados.length + chamadas, 0, 'answered a stranger or a group');
  await receber(msg(dono, '/ajuda'));
  assert.strictEqual(chamadas, 0);
  await receber(msg(dono, 'pergunta'));
  assert.strictEqual(enviados.length, 3, 'long answer must be split');
  for (const c of ['/musicas', '/filmes', '/fotos']) await receber(msg(dono, c));
  assert.match(enviados[3], /Artista: 1/);
  assert.match(enviados[4], /Um Filme/);
  assert.match(enviados[5], /Fotos no celular: 1/);
  assert.strictEqual(chamadas, 1, 'commands must not call the AI');
  for (const c of ['toca Pink Floyd', 'pausa', '/proxima', 'mais alto', 'o que está tocando?']) await receber(msg(dono, c));
  assert.strictEqual(chamadas, 1, 'player commands must not call the AI');
  await receber(msg(dono, 'para que serve um NAS'));
  assert.strictEqual(chamadas, 2, 'an ordinary question starting with "para" goes to the AI');
  await receber(msg(dono, 'me manda o link'));
  assert.match(enviados[enviados.length - 1], /^NASPro:/);
  assert.strictEqual(chamadas, 2, 'a link request must not call the AI');
  console.log('OK');
})();
