// NASPro AI chat on Telegram (Groq). Answers only the owner (CHAT_ID in ~/config.env).
// Needs BOT_IA_TOKEN, GROQ_API_KEY and CHAT_ID. Messages are in Portuguese.
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { execFileSync } = require('child_process');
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
const AJUDA = [
  'Cuido das suas músicas, filmes e fotos.',
  '/links - 🔗 link do NASPro',
  '/musicas - artistas no celular',
  '/filmes - filmes no celular',
  '/fotos - quantas fotos há',
  'Controle do tocador que está aberto: toca Pink Floyd, toca The Wall, toca qualquer coisa, pausa, continua, para, próxima, anterior, mais alto, mais baixo, o que está tocando.',
  'Escreva qualquer pergunta e a IA responde.',
].join('\n');

const SERVIDOR = path.join(process.env.HOME, 'SERVIDOR');
const entradas = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  } catch (e) {
    return [];
  }
};
const arquivos = (dir) => entradas(dir).flatMap((e) => (e.isDirectory() ? arquivos(path.join(dir, e.name)) : [e.name]));
// Folder names are matched loosely: MUSICAS PLAYER, FIILMES, IMAGEM...
const pastas = (re) => entradas(SERVIDOR).filter((e) => re.test(e.name) && fs.existsSync(path.join(SERVIDOR, e.name, '.'))).map((e) => path.join(SERVIDOR, e.name));

const AUDIO = /\.(flac|mp3|m4a|ogg|opus|wav|aac)$/i;
const VIDEO = /\.(mp4|mkv|webm|avi|mov|m4v)$/i;
const FOTO = /\.(jpe?g|png|gif|webp|heic|bmp)$/i;

function musicas() {
  const linhas = pastas(/^m[uú]sic/i)
    .flatMap((raiz) => entradas(raiz).filter((e) => e.isDirectory()).map((e) => [e.name, arquivos(path.join(raiz, e.name)).filter((f) => AUDIO.test(f)).length]))
    .filter(([, n]) => n)
    .sort((a, b) => a[0].localeCompare(b[0], 'pt'))
    .map(([nome, n]) => `${nome}: ${n}`);
  return linhas.length ? `Artistas no celular (músicas):\n${linhas.join('\n')}` : 'Ainda não há músicas no celular.';
}

function filmes() {
  const nomes = pastas(/^(fi+lme|movie|v[ií]deo)/i)
    .flatMap((raiz) => entradas(raiz).map((e) => {
      if (e.isDirectory()) return arquivos(path.join(raiz, e.name)).some((f) => VIDEO.test(f)) ? e.name : null;
      return VIDEO.test(e.name) ? e.name.replace(VIDEO, '') : null;
    }))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt'));
  return nomes.length ? `Filmes no celular:\n${nomes.join('\n')}` : 'Ainda não há filmes. Coloque-os na pasta de filmes do Drive.';
}

function fotos() {
  const n = pastas(/^(imag|foto|photo)/i).flatMap(arquivos).filter((f) => FOTO.test(f)).length;
  return n ? `Fotos no celular: ${n}` : 'Ainda não há fotos. Coloque-as na pasta de imagens do Drive.';
}

function links() {
  const run = (cmd, args) => {
    try {
      return execFileSync(cmd, args, { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (e) {
      return '';
    }
  };
  const net = run('ifconfig', []) || run('ip', ['-4', 'addr']);
  const ips = [...net.matchAll(/inet (?:addr:)?(\d+\.\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  const casa = ips.find((ip) => /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
  const fora = ips.find((ip) => { const [a, b] = ip.split('.').map(Number); return a === 100 && b >= 64 && b <= 127; });
  return [
    'NASPro:',
    casa ? `Em casa (Wi-Fi): http://${casa}:8080` : 'Em casa: celular sem Wi-Fi agora.',
    fora ? `Fora de casa (Tailscale): http://${fora}:8080` : 'Fora de casa: Tailscale desligado.',
  ].join('\n');
}

const COMANDOS = { links, musicas, filmes, fotos };

// A short phrase about the link or the address gets the real one, not the AI.
const pedeLink = (texto) => texto.trim().split(/\s+/).length <= 8 && /\b(link[es]*|linques?|endere[cç]os?)(?![a-zà-ú])/i.test(texto);

// Turns a phrase into a remote-control command; null means it is a question for the AI.
function pedidoDeControle(texto) {
  const t = texto.trim().replace(/^\//, '').replace(/[.!?]+$/, '').trim();
  const fixos = [
    [/^(pausa|pausar|pause)( a m[uú]sica)?$/i, 'pausa'],
    [/^(continua|continuar|volta a tocar|play)$/i, 'continua'],
    [/^(para|parar|pare|stop)( a m[uú]sica| de tocar)?$/i, 'para'],
    [/^(pr[oó]xima|pula)( m[uú]sica| faixa| essa)?$/i, 'proxima'],
    [/^(m[uú]sica |faixa )?anterior$/i, 'anterior'],
    [/^(mais alto|aumenta( o (som|volume))?)$/i, 'alto'],
    [/^(mais baixo|(abaixa|diminui)( o (som|volume))?)$/i, 'baixo'],
    [/^(tocando|o que (est[aá]|t[aá]) tocando)$/i, 'tocando'],
  ];
  const fixo = fixos.find(([re]) => re.test(t));
  if (fixo) return { acao: fixo[1] };
  const m = t.match(/^(toca|tocar|toque|coloca|bota)(?:\s+(.*))?$/i);
  if (!m) return null;
  const alvo = (m[2] || '')
    .replace(/^(a m[uú]sica|o disco|o [aá]lbum|a banda|m[uú]sicas? d[aeo]s?)\s+/i, '')
    .replace(/^(qualquer (coisa|m[uú]sica)|algo|alguma coisa|m[uú]sica)$/i, '');
  return { acao: 'tocar', alvo };
}

function controlar(pedido) {
  return new Promise((ok) => {
    const req = http.request({ host: '127.0.0.1', port: 8080, path: '/controle', method: 'POST' }, (res) => {
      res.setEncoding('utf8');
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => { try { ok(JSON.parse(raw).texto); } catch (e) { ok('A tela do NASPro não respondeu.'); } });
    });
    req.on('error', () => ok('A tela do NASPro está desligada no celular.'));
    req.setTimeout(25000, () => req.destroy(new Error('demorou')));
    req.end(JSON.stringify(pedido));
  });
}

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

// Asks the phone to copy from Drive now and tells the owner when it is done.
function pedirCopia(avisar) {
  const sinais = ['atualizar-agora', 'copiando'].map((n) => path.join(process.env.HOME, 'naspro', n));
  const req = require('http').request({ host: '127.0.0.1', port: 8080, path: '/atualizar', method: 'POST' }, (res) => {
    res.resume();
    let voltas = 0;
    const relogio = setInterval(() => {
      voltas += 1;
      if (sinais.some((f) => fs.existsSync(f))) {
        if (voltas < 360) return;
        clearInterval(relogio);
        return avisar('A cópia continua. Arquivos grandes demoram; veja depois em /status.');
      }
      clearInterval(relogio);
      return avisar('Pronto: o celular está igual ao Drive.');
    }, 10000);
  });
  req.on('error', () => avisar('A tela do NASPro está desligada no celular.'));
  req.end();
}

// Telegram accepts at most 4096 characters per message.
async function enviar(id, texto) {
  for (let i = 0; i < texto.length; i += 4000) await bot.sendMessage(id, texto.slice(i, i + 4000));
}

bot.on('message', async (msg) => {
  if (!msg.text || !isOwner(msg)) return;
  const id = msg.chat.id;
  try {
    if (/^\/atualizar(@\w+)?$|^atualiza(r)?( o)?( drive)?[.!]?$/i.test(msg.text.trim())) {
      await enviar(id, 'Atualizando do Drive. Aviso quando terminar.');
      return pedirCopia((texto) => enviar(id, texto).catch(() => {}));
    }
    // "Controle RC": Telegram shows each /command in blue, and a tap sends it.
    if (/^\/controle(@\w+)?$|^controle( rc| remoto)?[.!]?$/i.test(msg.text.trim())) {
      return await bot.sendMessage(id, ['Controle RC', '', '⏸ /pausa', '▶️ /continua', '⏭ /proxima', '⏹ /para', '🎵 /tocando'].join('\n\n').replace('\n\n\n\n', '\n\n'), { reply_markup: { remove_keyboard: true } });
    }
    const pedido = pedidoDeControle(msg.text);
    if (pedido) return await enviar(id, await controlar(pedido));
    if (msg.text.startsWith('/')) {
      const nome = msg.text.slice(1).split(/[\s@]/)[0];
      return await enviar(id, Object.hasOwn(COMANDOS, nome) ? COMANDOS[nome]() : AJUDA);
    }
    if (pedeLink(msg.text)) return await enviar(id, links());
    bot.sendChatAction(id, 'typing').catch(() => {});
    await enviar(id, await perguntar(msg.text));
  } catch (err) {
    console.error('[ia]', err.message);
    await bot.sendMessage(id, `Não consegui responder: ${err.message}`).catch(() => {});
  }
});

bot.setMyCommands([
  { command: 'atualizar', description: '🔄 Atualizar do Drive' },
  { command: 'controle', description: '🎛️ Controle RC' },
  { command: 'links', description: '🔗 Link do NASPro' },
  { command: 'musicas', description: 'Artistas no celular' },
  { command: 'filmes', description: 'Filmes no celular' },
  { command: 'fotos', description: 'Fotos no celular' },
  { command: 'ajuda', description: 'Como usar' },
]).catch(() => console.error('Menu nao registrado.'));
