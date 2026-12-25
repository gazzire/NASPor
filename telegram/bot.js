// NASPro Telegram bot. Answers only the owner (CHAT_ID in ~/config.env).
// Needs BOT_TOKEN and CHAT_ID. Messages are in Portuguese.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const TelegramBot = require('node-telegram-bot-api');

const HOME = process.env.HOME;
const envPath = path.join(HOME, 'config.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.replace(/\r$/, '').replace(/^\s*export\s+/, '').match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { BOT_TOKEN, CHAT_ID } = process.env;
if (!BOT_TOKEN || !CHAT_ID) {
  console.error('ERRO: BOT_TOKEN e CHAT_ID precisam estar em ~/config.env');
  process.exit(1);
}

const bot = new TelegramBot(BOT_TOKEN, { polling: { interval: 1000, params: { timeout: 10 } } });
bot.on('polling_error', (err) => console.error('[polling_error]', err.code || 'erro'));

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    return '';
  }
};

// Private chat with the owner only; everyone else gets no answer.
const isOwner = (msg) => msg.chat.type === 'private' && String(msg.chat.id) === CHAT_ID;

function enderecos() {
  const net = run('ifconfig', []) || run('ip', ['-4', 'addr']);
  const ips = [...net.matchAll(/inet (?:addr:)?(\d+\.\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  return {
    casa: ips.find((ip) => /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)),
    fora: ips.find((ip) => { const [a, b] = ip.split('.').map(Number); return a === 100 && b >= 64 && b <= 127; }),
  };
}

function links() {
  const { casa, fora } = enderecos();
  return [
    'NASPro:',
    casa ? `Em casa (Wi-Fi): http://${casa}:8080` : 'Em casa: celular sem Wi-Fi agora.',
    fora ? `Fora de casa (Tailscale): http://${fora}:8080` : 'Fora de casa: Tailscale desligado.',
  ].join('\n');
}

// Tells the owner when the home address changes. The last one sent is kept on disk.
const ARQUIVO_IP = path.join(HOME, 'naspro', 'ip-casa');
async function vigiarEndereco() {
  const { casa } = enderecos();
  if (!casa) return;
  const anterior = fs.existsSync(ARQUIVO_IP) ? fs.readFileSync(ARQUIVO_IP, 'utf8').trim() : '';
  if (casa === anterior) return;
  try {
    if (anterior) await bot.sendMessage(CHAT_ID, `O endereço de casa mudou.\n${links()}`);
    fs.mkdirSync(path.dirname(ARQUIVO_IP), { recursive: true });
    fs.writeFileSync(ARQUIVO_IP, casa);
  } catch (e) {
    console.error('[endereco] aviso não enviado; tento de novo depois');
  }
}

function status() {
  const linhas = [];
  try {
    const b = JSON.parse(run('termux-battery-status', []));
    linhas.push(`Bateria: ${b.percentage}% a ${Math.round(b.temperature)} °C (${b.plugged === 'UNPLUGGED' ? 'fora da tomada' : 'na tomada'})`);
  } catch (e) {
    linhas.push('Bateria: sem leitura');
  }
  const df = run('df', ['-Pk', HOME]).trim().split('\n').pop().split(/\s+/);
  if (df[3]) linhas.push(`Espaço livre: ${Math.round(df[3] / 1048576)} GB`);
  try {
    const apps = JSON.parse(run('pm2', ['jlist'])).filter((p) => !p.name.startsWith('pm2-'));
    const parados = apps.filter((p) => p.pm2_env.status !== 'online').map((p) => p.name);
    linhas.push(parados.length ? `Parados: ${parados.join(', ')}` : `Programas: todos ligados (${apps.length})`);
  } catch (e) {
    linhas.push('Programas: sem leitura');
  }
  const log = path.join(HOME, '.pm2', 'logs', 'copiador-out.log');
  const ultima = fs.existsSync(log)
    ? fs.readFileSync(log, 'utf8').trim().split('\n').reverse().find((l) => l.includes('Passada concluida'))
    : null;
  linhas.push(ultima ? `Última cópia do Drive: ${ultima.slice(0, 11)}` : 'Última cópia do Drive: ainda não registrada');
  return linhas.join('\n');
}

const ajuda = () => 'Sou o seu mordomo.\n/links - 🔗 link do NASPro (ou peça "o link")\n/status - bateria, espaço e cópia do Drive';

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

const comandos = { links, status, start: ajuda, ajuda };
// A command, or any phrase that asks for the link or the address.
bot.onText(/^\/(links|status|start|ajuda)(?:@\w+)?$|^(?!\/).*\b(?:link[es]*|linques?|endere[cç]os?)(?![a-zà-ú])/i, (msg, m) => {
  if (isOwner(msg)) bot.sendMessage(msg.chat.id, comandos[(m[1] || 'links').toLowerCase()]());
});

bot.onText(/^\/atualizar(?:@\w+)?$|^atualiza(?:r)?(?: o)?(?: drive)?[.!]?$/i, (msg) => {
  if (!isOwner(msg)) return;
  bot.sendMessage(msg.chat.id, 'Atualizando do Drive. Aviso quando terminar.');
  pedirCopia((texto) => bot.sendMessage(msg.chat.id, texto));
});

bot.setMyCommands([
  { command: 'atualizar', description: '🔄 Atualizar do Drive' },
  { command: 'links', description: '🔗 Link do NASPro' },
  { command: 'status', description: 'Bateria, espaço e cópia do Drive' },
  { command: 'ajuda', description: 'O que eu sei fazer' },
]).catch(() => console.error('Menu nao registrado.'));

vigiarEndereco();
setInterval(vigiarEndereco, 5 * 60 * 1000);
