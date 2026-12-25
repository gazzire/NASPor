// NASPro home screen: one address for the whole house (port 8080).
// Shows the real state of the phone and puts the music player under /musicas.
// No dependencies. Messages are in Portuguese.
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const HOME = process.env.HOME;
const PORTA = Number(process.env.NASPRO_PORTA || 8080);
const TOCADOR = Number(process.env.NASPRO_TOCADOR || 4533);
const SERVIDOR = path.join(HOME, 'SERVIDOR');

const run = (cmd, args) => new Promise((ok) => {
  execFile(cmd, args, { encoding: 'utf8', timeout: 15000 }, (e, saida) => ok(e ? '' : saida));
});

const entradas = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  } catch (e) {
    return [];
  }
};
const arquivos = (dir) => entradas(dir).flatMap((e) => (e.isDirectory() ? arquivos(path.join(dir, e.name)) : [path.join(dir, e.name)]));
// Folder names are matched loosely: MUSICAS PLAYER, FIILMES, IMAGEM...
const pastas = (re) => entradas(SERVIDOR).filter((e) => e.isDirectory() && re.test(e.name)).map((e) => path.join(SERVIDOR, e.name));

const contarMusicas = () => pastas(/^m[uú]sic/i).flatMap(arquivos).filter((f) => /\.(flac|mp3|m4a|ogg|opus|wav|aac)$/i.test(f)).length;
const listarFilmes = () => pastas(/^(fi+lme|movie|v[ií]deo)/i).flatMap(arquivos).filter((f) => /\.(mp4|mkv|webm|avi|mov|m4v)$/i.test(f));
const listarFotos = () => pastas(/^(imag|foto|photo)/i).flatMap(arquivos).filter((f) => /\.(jpe?g|png|gif|webp)$/i.test(f)).sort();

async function estado() {
  const [bateria, df, pm2] = await Promise.all([
    run('termux-battery-status', []),
    run('df', ['-Pk', HOME]),
    run('pm2', ['jlist']),
  ]);
  const e = { avisos: [], linha: [], programas: {}, bateria: null, disco: null };
  try {
    const b = JSON.parse(bateria);
    const t = Math.round(b.temperature);
    e.bateria = b;
    e.linha.push(`Bateria ${b.percentage}%${b.plugged === 'UNPLUGGED' ? ' (fora da tomada)' : ''}`, `temperatura ${t} °C`);
    if (t >= 42) e.avisos.push('Celular quente');
    if (b.percentage <= 20 && b.plugged === 'UNPLUGGED') e.avisos.push('Coloque na tomada');
  } catch (err) {
    e.linha.push('bateria sem leitura');
  }
  const colunas = df.trim().split('\n').pop().split(/\s+/);
  const livre = colunas[3];
  if (livre) e.disco = { total: Number(colunas[1]), livre: Number(livre) };
  if (livre) e.linha.push(`${Math.round(livre / 1048576)} GB livres`);
  try {
    for (const p of JSON.parse(pm2)) e.programas[p.name] = p.pm2_env.status === 'online';
    const parados = Object.keys(e.programas).filter((n) => !e.programas[n] && !n.startsWith('pm2-'));
    if (parados.length) e.avisos.push(`Parado: ${parados.join(', ')}`);
  } catch (err) {
    e.avisos.push('Sem leitura dos programas');
  }
  return e;
}

function ultimaCopia() {
  try {
    const log = fs.readFileSync(path.join(HOME, '.pm2', 'logs', 'copiador-out.log'), 'utf8');
    const linha = log.trim().split('\n').reverse().find((l) => l.includes('Passada concluida'));
    return linha ? linha.slice(0, 11) : null;
  } catch (e) {
    return null;
  }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `:root{--parede:#e9edf4;--papel:#fff;--tinta:#1b2440;--suave:#5a6482;--linha:#d3d9e6;--musica:#2f50c8;--filme:#7b2d63;--foto:#f0b23a;--certo:#1d7a57;--alerta:#c0392b}
@media(prefers-color-scheme:dark){:root{--parede:#161c2e;--papel:#222a42;--tinta:#eef1fa;--suave:#aab3cf;--linha:#343e5c;--certo:#5fd3a4;--alerta:#ff8a7a}}
*{box-sizing:border-box;margin:0;padding:0}
body{font:18px/1.5 ui-rounded,"Nunito","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;background:var(--parede);color:var(--tinta)}
main{max-width:760px;margin:0 auto;padding:24px 18px 32px}
h1{font-size:clamp(30px,7vw,44px);line-height:1.12;letter-spacing:-.02em;font-weight:800}
h2{font-size:26px;line-height:1.2;font-weight:800}
a{color:inherit;text-decoration:none}
a:focus-visible{outline:3px solid var(--foto);outline-offset:3px}
.suave{color:var(--suave)}
.topo{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:22px}
.topo span.marca~span{display:flex;gap:6px}
.pilula{white-space:nowrap}
.marca{font-weight:800;font-size:20px}
.pilula{border:2px solid var(--linha);border-radius:99px;padding:8px 18px;font-weight:700;font-size:16px}
.estado{display:flex;gap:10px;align-items:center;margin-top:10px;color:var(--suave)}
.ponto{width:12px;height:12px;border-radius:50%;background:var(--certo);flex:none}
.alerta .ponto{background:var(--alerta)}
.portas{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:24px}
.porta{position:relative;overflow:hidden;color:#fff;min-height:170px;padding:22px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:22px}
.porta h2,.porta span{position:relative}
.porta svg{position:absolute}
.musica{grid-column:1/-1;background:var(--musica);min-height:220px}
.musica svg{width:270px;right:-60px;top:-25px}
.filme{background:var(--filme);border-radius:8px}
.filme svg{width:100%;left:0;top:14px}
.foto{background:var(--foto);color:#2b1c00;border:10px solid var(--papel);border-radius:4px;padding:12px}
.foto svg{width:100%;height:65%;left:0;top:0}
.porta:hover{filter:brightness(1.07)}
.principal{display:block;margin-top:16px;padding:19px;border-radius:99px;background:var(--tinta);color:var(--parede);font-weight:800;font-size:20px;text-align:center}
.faixa{background:var(--papel);border-radius:16px;padding:16px 18px;margin-top:12px}
.item{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--linha)}
.item b{text-align:right}
.faixa h2{margin-bottom:8px;font-size:20px}
.botoes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
button,input{font:inherit;color:inherit;border:0;border-radius:16px;background:var(--papel);padding:16px 12px;min-width:0}
button{font-weight:800;cursor:pointer}
button:active{filter:brightness(.9)}
button:focus-visible,input:focus-visible{outline:3px solid var(--foto);outline-offset:2px}
.forte{background:var(--musica);color:#fff}
.busca{display:flex;gap:10px;margin-top:14px}
.busca input{flex:1}
.artistas{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.artistas button{padding:10px 16px;border-radius:99px}
.titulo{font-size:20px;margin-top:22px}
.fileira{display:flex;gap:12px;overflow-x:auto;padding:10px 0;scroll-snap-type:x mandatory}
.capa{flex:0 0 140px;scroll-snap-align:start}
.capa span{display:block;aspect-ratio:2/3;border-radius:10px;overflow:hidden;background:var(--filme)}
.capa img{width:100%;height:100%;object-fit:cover}
.capa b{display:block;font-size:15px;line-height:1.3;margin-top:6px;overflow-wrap:anywhere}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:20px}
.grade img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}
@media(max-width:420px){.porta{padding:18px}h2{font-size:22px}}`;

const disco = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#111a3d"/><g fill="none" stroke="#fff" stroke-opacity=".14"><circle cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="56"/></g><circle cx="100" cy="100" r="36" fill="#f0b23a"/><circle cx="100" cy="100" r="6" fill="#111a3d"/></svg>';
const pelicula = `<svg viewBox="0 0 200 40" aria-hidden="true"><g fill="#fff" fill-opacity=".28">${[8, 40, 72, 104, 136, 168].map((x) => `<rect x="${x}" y="0" width="22" height="9" rx="2"/><rect x="${x}" y="31" width="22" height="9" rx="2"/>`).join('')}</g></svg>`;
const paisagem = '<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><circle cx="150" cy="32" r="15" fill="#fff" fill-opacity=".8"/><path d="M0 100V70L55 35l40 38 35-22 70 49Z" fill="#8a5a00" fill-opacity=".35"/></svg>';

const pagina = (corpo, voltar, segundos = voltar ? 0 : 60) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NASPro</title><link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/icone-192.png"><link rel="apple-touch-icon" href="/icone-192.png"><meta name="theme-color" content="#2f50c8">${segundos ? `<meta http-equiv="refresh" content="${segundos}">` : ''}<style>${CSS}</style></head><body><main><div class="topo">${voltar ? '<a class="pilula" href="/">Voltar</a>' : '<span class="marca">NASPro</span><span><a class="pilula" href="/dashboard">Dashboard</a> <a class="pilula" href="/conectores">Conectores</a></span>'}</div>${corpo}</main></body></html>`;

async function inicio() {
  const e = await estado();
  const musicas = contarMusicas();
  const filmes = listarFilmes().length;
  const fotos = listarFotos().length;
  const copia = ultimaCopia();
  return pagina(`<h1>${e.avisos.length ? 'Precisa de atenção.' : 'Tudo funcionando.'}</h1>
<p class="estado${e.avisos.length ? ' alerta' : ''}"><span class="ponto"></span>${esc([...e.avisos, ...e.linha].join(', '))}</p>
${copia ? `<p class="suave">Última cópia do Drive: ${esc(copia)}</p>` : ''}
<div class="portas">
<a class="porta musica" href="/musicas/app/">${disco}<h2>Músicas</h2><span>${musicas ? `${musicas} músicas` : 'Nenhuma ainda'}</span></a>
<a class="porta filme" href="/filmes">${pelicula}<h2>Filmes</h2><span>${filmes ? `${filmes} no celular` : 'Nenhum ainda'}</span></a>
<a class="porta foto" href="/fotos">${paisagem}<h2>Fotos</h2><span>${fotos ? `${fotos} no celular` : 'Nenhuma ainda'}</span></a>
</div>
<a class="principal" href="/controle">Controle remoto</a>
<a class="principal" href="https://drive.google.com/drive/search?q=SERVIDOR" target="_blank" rel="noopener">Adicionar arquivos no Drive</a>`);
}

const gb = (kb) => (kb / 1048576).toFixed(1).replace('.', ',');
const NOMES = { painel: 'Tela do NASPro', tocador: 'Tocador de músicas', copiador: 'Cópia do Drive', 'bot-servidor': 'NASPro SYS (Telegram)', 'telegram-ia-bridge': 'NASPro IA (Telegram)', 'pm2-logrotate': 'Limpeza dos registros' };

function memoria() {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8');
    const v = (nome) => Number(m.match(new RegExp(`^${nome}:\\s+(\\d+)`, 'm'))[1]);
    return `${gb(v('MemTotal') - v('MemAvailable'))} de ${gb(v('MemTotal'))} GB em uso`;
  } catch (e) {
    return 'sem leitura';
  }
}

function ligadoHa() {
  try {
    const min = Math.floor(os.uptime() / 60);
    return `${Math.floor(min / 1440)} dias, ${Math.floor(min / 60) % 24} h e ${min % 60} min`;
  } catch (e) {
    return 'sem leitura';
  }
}

async function dashboard() {
  const e = await estado();
  const b = e.bateria;
  const bloco = (titulo, linhas) => `<div class="faixa"><h2>${titulo}</h2>${linhas.map(([n, v]) => `<p class="item"><span class="suave">${n}</span><b>${esc(v)}</b></p>`).join('')}</div>`;
  const saude = { GOOD: 'boa', OVERHEAT: 'superaquecida', COLD: 'fria', DEAD: 'ruim', OVER_VOLTAGE: 'tensão alta' };
  return pagina(`<h1>Dashboard</h1>
<p class="estado${e.avisos.length ? ' alerta' : ''}"><span class="ponto"></span>${esc(e.avisos.length ? e.avisos.join(', ') : 'Tudo funcionando')}</p>
${bloco('Temperatura e bateria', b ? [
    ['Temperatura da bateria', `${Number(b.temperature).toFixed(1).replace('.', ',')} °C`],
    ['Carga', `${b.percentage}%`],
    ['Tomada', b.plugged === 'UNPLUGGED' ? 'fora da tomada' : 'ligado na tomada'],
    ['Saúde da bateria', saude[b.health] || 'não informada'],
  ] : [['Bateria', 'sem leitura']])}
${bloco('Aparelho', [
    ['Espaço livre', e.disco ? `${gb(e.disco.livre)} de ${gb(e.disco.total)} GB` : 'sem leitura'],
    ['Memória', memoria()],
    ['Ligado há', ligadoHa()],
  ])}
${bloco('Programas', Object.entries(e.programas).map(([n, ok]) => [NOMES[n] || n, ok ? 'ligado' : 'PARADO']))}
${bloco('Acervo', [
    ['Músicas', contarMusicas()],
    ['Filmes', listarFilmes().length],
    ['Fotos', listarFotos().length],
    ['Última cópia do Drive', ultimaCopia() || 'ainda não registrada'],
  ])}
<p class="suave">Atualiza sozinho a cada 30 segundos.</p>`, true, 30);
}

// A movie is known by its path inside SERVIDOR, never by a path sent by the browser.
const relativo = (f) => path.relative(SERVIDOR, f).split(path.sep).map(encodeURIComponent).join('/');
const acharFilme = (rel) => listarFilmes().find((f) => relativo(f) === rel);
const nomeFilme = (f) => path.basename(f, path.extname(f));

// On Android the link opens VLC; on a computer it downloads a small playlist that VLC opens.
function linkFilme(req, f) {
  if (!/Android/i.test(req.headers['user-agent'] || '')) return `/atalho/${relativo(f)}`;
  return `intent://${req.headers.host}/filme/${relativo(f)}#Intent;scheme=http;type=video/*;package=org.videolan.vlc;S.title=${encodeURIComponent(nomeFilme(f))};end`;
}

// Rows like a streaming service: one for each folder inside the movie folder.
function filmes(req) {
  if (!reservado(req)) return pagina('<h1>Filmes</h1><p class="suave">Para assistir, abra o NASPro pelo endereço do Tailscale.</p>', true);
  const fileiras = new Map();
  for (const f of listarFilmes().sort((a, b) => nomeFilme(a).localeCompare(nomeFilme(b), 'pt'))) {
    const partes = path.relative(SERVIDOR, f).split(path.sep);
    const titulo = partes.length > 2 ? partes[1] : 'Filmes';
    if (!fileiras.has(titulo)) fileiras.set(titulo, []);
    fileiras.get(titulo).push(f);
  }
  const capa = (f) => `<a class="capa" href="${esc(linkFilme(req, f))}"><span><img src="/capa/${relativo(f)}" alt="" loading="lazy" onerror="this.remove()"></span><b>${esc(nomeFilme(f))}</b></a>`;
  const corpo = [...fileiras].sort(([a], [b]) => a.localeCompare(b, 'pt'))
    .map(([titulo, lista]) => `<h2 class="titulo">${esc(titulo)}</h2><div class="fileira">${lista.map(capa).join('')}</div>`).join('');
  return pagina(corpo
    ? `<h1>Filmes</h1>${corpo}<p class="suave">Toque na capa para assistir no VLC.</p>`
    : '<h1>Filmes</h1><p class="suave">Ainda não há filmes. Coloque-os na pasta de filmes do Drive.</p>', true);
}

const TIPOS_VIDEO = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mkv': 'video/x-matroska', '.webm': 'video/webm', '.avi': 'video/x-msvideo', '.mov': 'video/quicktime' };

// Sends the file as it is, in pieces (Range), so VLC can jump to any point.
function enviarVideo(req, res, f) {
  const total = fs.statSync(f).size;
  const faixa = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let ini = 0;
  let fim = total - 1;
  if (faixa && (faixa[1] || faixa[2])) {
    if (faixa[1]) {
      ini = Number(faixa[1]);
      if (faixa[2]) fim = Math.min(fim, Number(faixa[2]));
    } else ini = Math.max(0, total - Number(faixa[2]));
    if (ini > fim) { res.writeHead(416, { 'Content-Range': `bytes */${total}` }); return res.end(); }
  }
  const cabecalhos = { 'Content-Type': TIPOS_VIDEO[path.extname(f).toLowerCase()], 'Accept-Ranges': 'bytes', 'Content-Length': fim - ini + 1 };
  if (faixa) cabecalhos['Content-Range'] = `bytes ${ini}-${fim}/${total}`;
  res.writeHead(faixa ? 206 : 200, cabecalhos);
  if (req.method === 'HEAD' || !total) return res.end();
  const fluxo = fs.createReadStream(f, { start: ini, end: fim }).on('error', () => res.destroy());
  res.on('close', () => fluxo.destroy());
  return fluxo.pipe(res);
}

// Cover: an image with the same name as the movie, or a scene taken from it (one at a time).
const CAPAS = path.join(__dirname, 'capas');
let fila = Promise.resolve();

async function capaDe(f) {
  const semExt = f.slice(0, -path.extname(f).length);
  const junto = ['.jpg', '.jpeg', '.png', '.webp'].map((e) => semExt + e).find((c) => fs.existsSync(c));
  if (junto) return junto;
  const pronta = path.join(CAPAS, `${crypto.createHash('md5').update(`${f}:${fs.statSync(f).size}`).digest('hex')}.jpg`);
  fila = fila.then(async () => {
    if (fs.existsSync(pronta)) return;
    fs.mkdirSync(CAPAS, { recursive: true });
    const tmp = `${pronta}.tmp.jpg`;
    for (const segundo of ['300', '3']) {
      await run('ffmpeg', ['-v', 'error', '-y', '-ss', segundo, '-i', f, '-frames:v', '1', '-vf', 'scale=360:540:force_original_aspect_ratio=increase,crop=360:540', tmp]);
      if (fs.existsSync(tmp)) return fs.renameSync(tmp, pronta);
    }
  }).catch((e) => console.error('[capa]', e.message));
  await fila;
  return fs.existsSync(pronta) ? pronta : null;
}

// Movies and covers, only through Tailscale. Returns true when the request was theirs.
async function cinema(req, res, url) {
  const m = url.match(/^\/(filme|capa|atalho)\/(.+)$/);
  if (!m) return false;
  const f = reservado(req) && acharFilme(m[2]);
  if (!f) { res.writeHead(404); res.end(); return true; }
  if (m[1] === 'filme') enviarVideo(req, res, f);
  else if (m[1] === 'atalho') {
    res.writeHead(200, { 'Content-Type': 'audio/x-mpegurl', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(nomeFilme(f))}.m3u` });
    res.end(`#EXTM3U\n#EXTINF:-1,${nomeFilme(f)}\nhttp://${req.headers.host}/filme/${m[2]}\n`);
  } else {
    const capa = await capaDe(f);
    if (!capa) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(capa).toLowerCase()], 'Cache-Control': 'max-age=86400' });
    fs.createReadStream(capa).on('error', () => res.destroy()).pipe(res);
  }
  return true;
}

// Artists are the folders right inside the music folder.
const listarArtistas = () => pastas(/^m[uú]sic/i).flatMap((d) => entradas(d).filter((e) => e.isDirectory()).map((e) => e.name)).sort((a, b) => a.localeCompare(b, 'pt'));

// Photos are shown only on the phone itself or through Tailscale, never to others on a shared Wi-Fi.
const reservado = (req) => {
  const ip = (req.socket.remoteAddress || '').replace('::ffff:', '');
  const [a, b] = ip.split('.').map(Number);
  return ip === '127.0.0.1' || ip === '::1' || (a === 100 && b >= 64 && b <= 127);
};

function fotos(req) {
  const lista = listarFotos();
  let corpo = '<p class="suave">Ainda não há fotos. Coloque-as na pasta de imagens do Drive.</p>';
  if (lista.length) {
    corpo = reservado(req)
      ? `<div class="grade">${lista.map((_, i) => `<img src="/foto/${i}" alt="Foto ${i + 1}" loading="lazy">`).join('')}</div>`
      : `<p class="suave">${lista.length} fotos no celular. Para vê-las, use o endereço do Tailscale.</p>`;
  }
  return pagina(`<h1>Fotos</h1>${corpo}`, true);
}

// The script of the remote-control page. It runs in the browser.
function botoesDoControle() {
  const aviso = document.querySelector('#aviso');
  const pedir = async (acao, alvo) => {
    aviso.textContent = 'Enviando…';
    try {
      const r = await fetch('/controle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, alvo }) });
      aviso.textContent = (await r.json()).texto;
    } catch (e) {
      aviso.textContent = 'Sem contato com o NASPro.';
    }
  };
  document.querySelectorAll('button[data-acao]').forEach((b) => b.addEventListener('click', () => pedir(b.dataset.acao, b.dataset.alvo)));
  document.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const alvo = ev.target.alvo.value.trim();
    if (alvo) pedir('tocar', alvo);
  });
  pedir('tocando');
}

function telaControle(req) {
  if (!reservado(req)) return pagina('<h1>Controle remoto</h1><p class="suave">Para usar o controle, abra o NASPro pelo endereço do Tailscale.</p>', true);
  const botao = (acao, nome, classe = '') => `<button type="button" data-acao="${acao}"${classe}>${nome}</button>`;
  return pagina(`<h1>Controle remoto</h1>
<p class="faixa" id="aviso" role="status">Procurando o tocador…</p>
<div class="botoes">${botao('anterior', 'Anterior')}${botao('continua', 'Tocar', ' class="forte"')}${botao('proxima', 'Próxima')}
${botao('baixo', 'Volume −')}${botao('pausa', 'Pausar')}${botao('alto', 'Volume +')}
${botao('tocando', 'O que toca?')}${botao('para', 'Parar')}${botao('tocar', 'Sortear disco')}</div>
<form class="busca"><input name="alvo" aria-label="Artista, disco ou música" placeholder="Artista, disco ou música" autocomplete="off"><button class="forte">Tocar</button></form>
<div class="artistas" translate="no">${listarArtistas().map((n) => `<button type="button" data-acao="tocar" data-alvo="${esc(n)}">${esc(n)}</button>`).join('')}</div>
<p class="suave" style="margin-top:18px">O som sai no aparelho onde o tocador está aberto.</p>
<script>(${botoesDoControle})()</script>`, true);
}

async function conectores(req) {
  const e = await estado();
  const copia = ultimaCopia();
  const linha = (nome, ok, texto) => `<p class="faixa"><b>${nome}</b>: ${ok ? texto : 'desligado'}</p>`;
  const tailscale = /inet (addr:)?100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(await run('ifconfig', []));
  return pagina(`<h1>Conectores</h1>
${linha('Google Drive', e.programas.copiador && copia, `copiando, última vez ${esc(copia)}`)}
${linha('NASPro SYS (Telegram)', e.programas['bot-servidor'], 'ligado')}
${linha('NASPro IA (Telegram)', e.programas['telegram-ia-bridge'], 'ligado')}
${linha('Tailscale', tailscale || reservado(req), 'ligado')}`, true);
}

// Remote control: the bot (on this phone) sends a command, the open player obeys.
const tocadores = new Map(); // id -> { res, uso }
const pendentes = new Map(); // n -> answer callback
let contador = 0;

const corpo = (req) => new Promise((ok) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 4000) req.destroy(); });
  req.on('end', () => { try { ok(JSON.parse(s)); } catch (e) { ok({}); } });
});

function ouvir(req, res) {
  const id = new URL(req.url, 'http://x').searchParams.get('id') || String(Date.now());
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  res.write(':ok\n\n');
  tocadores.set(id, { res, uso: tocadores.get(id)?.uso || Date.now() });
  const vivo = setInterval(() => res.write(':vivo\n\n'), 25000);
  res.on('close', () => { clearInterval(vivo); if (tocadores.get(id)?.res === res) tocadores.delete(id); });
}

// The bot calls from the phone itself. The control page calls through Tailscale, and only
// with JSON from this same address, so another site open in the browser cannot send commands.
const podeComandar = (req) => /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(req.socket.remoteAddress || '')
  || (reservado(req) && /^application\/json/.test(req.headers['content-type'] || '') && req.headers.origin === `http://${req.headers.host}`);

async function comandar(req, res) {
  if (!podeComandar(req)) { res.writeHead(403); return res.end(); }
  const { acao, alvo } = await corpo(req);
  const responder = (texto) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ texto })); };
  const escolhido = [...tocadores.values()].sort((a, b) => b.uso - a.uso)[0];
  if (!escolhido) return responder('Nenhum tocador aberto. Abra o NASPro, toque em Músicas e peça de novo.');
  const n = ++contador;
  const prazo = setTimeout(() => { pendentes.delete(n); responder('O tocador não respondeu. Atualize a página dele (F5).'); }, 20000);
  pendentes.set(n, (texto) => { clearTimeout(prazo); pendentes.delete(n); responder(texto); });
  return escolhido.res.write(`data: ${JSON.stringify({ n, acao, alvo })}\n\n`);
}

// Returns true when the request belongs to the remote control.
async function controle(req, res, url) {
  if (url === '/controle.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(fs.readFileSync(path.join(__dirname, 'controle.js')));
  } else if (url === '/controle/eventos') ouvir(req, res);
  else if (url === '/controle' && req.method === 'POST') await comandar(req, res);
  else if ((url === '/controle/resultado' || url === '/controle/ativo') && req.method === 'POST') {
    const d = await corpo(req);
    const t = tocadores.get(d.id);
    if (t) t.uso = Date.now();
    if (url.endsWith('resultado')) pendentes.get(d.n)?.(String(d.texto).slice(0, 500));
    res.writeHead(204);
    res.end();
  } else return false;
  return true;
}

// Everything under /musicas goes to the player (Navidrome with ND_BASEURL=/musicas).
function tocador(req, res) {
  // The player page gets the remote-control script, so it cannot come compressed or cached.
  const tela = req.method === 'GET' && /^\/musicas\/app\/(index\.html)?(\?.*)?$/.test(req.url);
  if (tela) {
    delete req.headers['accept-encoding'];
    delete req.headers['if-none-match'];
    delete req.headers['if-modified-since'];
  }
  const pedido = http.request({ host: '127.0.0.1', port: TOCADOR, path: req.url, method: req.method, headers: req.headers }, (r) => {
    if (!tela || r.statusCode !== 200) {
      res.writeHead(r.statusCode, r.headers);
      return r.pipe(res);
    }
    let html = '';
    r.setEncoding('utf8');
    r.on('data', (c) => { html += c; });
    r.on('end', () => {
      const novo = html.replace('</body>', '<script src="/controle.js" defer></script></body>');
      const cabecalhos = { ...r.headers, 'content-length': Buffer.byteLength(novo), 'cache-control': 'no-store' };
      delete cabecalhos.etag;
      delete cabecalhos['transfer-encoding'];
      res.writeHead(200, cabecalhos);
      res.end(novo);
    });
    return undefined;
  });
  pedido.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pagina('<h1>O tocador está desligado.</h1><p class="suave">Espere um minuto e tente de novo.</p>', true));
  });
  res.on('close', () => pedido.destroy());
  req.pipe(pedido);
}

const TIPOS = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

const MANIFESTO = JSON.stringify({
  name: 'NASPro',
  short_name: 'NASPro',
  start_url: '/',
  display: 'standalone',
  background_color: '#161c2e',
  theme_color: '#2f50c8',
  icons: [192, 512].map((n) => ({ src: `/icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
});

async function atender(req, res) {
  const url = req.url.split('?')[0];
  if (url === '/musicas' || url === '/musicas/') { res.writeHead(302, { Location: '/musicas/app/' }); return res.end(); }
  if (url.startsWith('/musicas/')) return tocador(req, res);
  if (await controle(req, res, url)) return undefined;
  if (await cinema(req, res, url)) return undefined;
  const icone = url.match(/^\/icone-(192|512)\.png$/);
  if (icone) {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    return fs.createReadStream(path.join(__dirname, `icone-${icone[1]}.png`)).on('error', () => res.destroy()).pipe(res);
  }
  if (url === '/app.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' });
    return res.end(MANIFESTO);
  }
  const foto = url.match(/^\/foto\/(\d+)$/);
  if (foto) {
    const arquivo = reservado(req) && listarFotos()[Number(foto[1])];
    if (!arquivo) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] });
    return fs.createReadStream(arquivo).on('error', () => res.destroy()).pipe(res);
  }
  const rotas = { '/': inicio, '/dashboard': dashboard, '/controle': telaControle, '/filmes': filmes, '/fotos': fotos, '/conectores': conectores };
  if (!Object.hasOwn(rotas, url)) { res.writeHead(302, { Location: '/' }); return res.end(); }
  const html = await rotas[url](req);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  return res.end(html);
}

http.createServer((req, res) => {
  atender(req, res).catch((err) => {
    console.error('[painel]', err.message);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(PORTA, '0.0.0.0', () => console.log(`NASPro em http://0.0.0.0:${PORTA}`));
