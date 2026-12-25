// NASPro home screen: one address for the whole house (port 8080).
// Shows the real state of the phone and puts the music player under /musicas.
// No dependencies. Messages are in Portuguese.
const { agrupar } = require('./series.js');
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
const pastas = (re) => entradas(SERVIDOR).filter((e) => re.test(e.name) && fs.existsSync(path.join(SERVIDOR, e.name, '.'))).map((e) => path.join(SERVIDOR, e.name));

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
.botao{width:100%;border:0;font:800 20px/1.5 inherit;font-family:inherit;cursor:pointer}
.botao:disabled{opacity:.6;cursor:default}
.centro{text-align:center;margin-top:8px;font-size:15px}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:20px}
.grade img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}
@media(max-width:420px){.porta{padding:18px}h2{font-size:22px}}`;

const disco = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#111a3d"/><g fill="none" stroke="#fff" stroke-opacity=".14"><circle cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="56"/></g><circle cx="100" cy="100" r="36" fill="#f0b23a"/><circle cx="100" cy="100" r="6" fill="#111a3d"/></svg>';
const pelicula = `<svg viewBox="0 0 200 40" aria-hidden="true"><g fill="#fff" fill-opacity=".28">${[8, 40, 72, 104, 136, 168].map((x) => `<rect x="${x}" y="0" width="22" height="9" rx="2"/><rect x="${x}" y="31" width="22" height="9" rx="2"/>`).join('')}</g></svg>`;
const paisagem = '<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><circle cx="150" cy="32" r="15" fill="#fff" fill-opacity=".8"/><path d="M0 100V70L55 35l40 38 35-22 70 49Z" fill="#8a5a00" fill-opacity=".35"/></svg>';

const pagina = (corpo, voltar, segundos = voltar ? 0 : 60) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NASPro</title><link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/icone-192.png"><link rel="apple-touch-icon" href="/icone-192.png"><meta name="theme-color" content="#2f50c8">${segundos ? `<meta http-equiv="refresh" content="${segundos}">` : ''}<style>${CSS}</style></head><body><main><div class="topo">${voltar ? '<a class="pilula" href="/">Voltar</a>' : '<span class="marca">NASPro</span><span><a class="pilula" href="/dashboard">Dashboard</a> <a class="pilula" href="/conectores">Conectores</a></span>'}</div>${corpo}</main></body></html>`;

// The "Atualizar do Drive" button leaves a note that termux/copiador.sh picks up.
const PEDIDO = path.join(__dirname, 'atualizar-agora');
const OCUPADO = path.join(__dirname, 'copiando');
const atualizando = () => fs.existsSync(PEDIDO) || fs.existsSync(OCUPADO);

function botaoAtualizar() {
  const ultima = ultimaCopia();
  return `<form method="post" action="/atualizar"><button class="principal botao" ${atualizando() ? 'disabled' : ''}>${atualizando() ? 'Atualizando do Drive…' : 'Atualizar do Drive'}</button></form>
${ultima ? `<p class="suave centro">Última atualização: ${esc(ultima)}</p>` : ''}`;
}

async function inicio() {
  const e = await estado();
  const musicas = contarMusicas();
  const { filmes: soltos, series } = acervo();
  const filmes = soltos.length + series.length;
  const fotos = listarFotos().length;
  // The screen stays clean: only a problem is announced. The readings are in the dashboard.
  return pagina(`${e.avisos.length ? `<h1>Precisa de atenção.</h1>
<p class="estado alerta"><span class="ponto"></span>${esc(e.avisos.join(', '))}</p>` : ''}
<div class="portas">
<a class="porta musica" href="/musicas/app/">${disco}<h2>Músicas</h2><span>${musicas ? `${musicas} músicas` : 'Nenhuma ainda'}</span></a>
<a class="porta filme" href="/filmes">${pelicula}<h2>Filmes</h2><span>${filmes ? `${filmes} no celular` : 'Nenhum ainda'}</span></a>
<a class="porta foto" href="/fotos">${paisagem}<h2>Fotos</h2><span>${fotos ? `${fotos} no celular` : 'Nenhuma ainda'}</span></a>
</div>
${botaoAtualizar()}
<a class="principal" href="/controle">Controle remoto</a>
<a class="principal" href="https://drive.google.com/drive/search?q=SERVIDOR" target="_blank" rel="noopener">Adicionar arquivos no Drive</a>`, false, atualizando() ? 8 : 60);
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

// On Android the link opens VLC; on a computer the movie plays in the page itself.
// The cover plays in the browser on every device; VLC is the second choice on the movie screen.
const linkFilme = (req, f) => `/assistir/${relativo(f)}`;

// Android opens VLC straight away; computers get a small playlist file that VLC opens.
function linkVlc(req, f) {
  if (!/Android/i.test(req.headers['user-agent'] || '')) return `/atalho/${relativo(f)}`;
  return `intent://${req.headers.host}/filme/${relativo(f)}#Intent;scheme=http;type=video/*;package=org.videolan.vlc;S.title=${encodeURIComponent(nomeFilme(f))};end`;
}

// Kept for a few seconds: one screen asks for it many times.
let guardado = { em: 0 };
function acervo() {
  if (Date.now() - guardado.em > 5000) guardado = { em: Date.now(), ...agrupar(listarFilmes(), SERVIDOR) };
  return guardado;
}
const serieDe = (f) => acervo().series.find((x) => x.episodios.some((e) => e.f === f));
const linkFicha = (f) => `/ficha/${relativo(f)}`;
const linkSerie = (serie) => `/serie/${relativo(serie.pasta)}`;

// Where each movie or episode stopped, shared by every device in the house.
const POSICOES = path.join(__dirname, 'posicoes.json');
function posicoes() {
  try { return JSON.parse(fs.readFileSync(POSICOES, 'utf8')); } catch (e) { return {}; }
}
const visto = (p) => p && p.d > 0 && p.t > p.d * 0.92;
const começado = (p) => p && p.t > 30 && !visto(p);
const relogio = (t) => `${t >= 3600 ? `${Math.floor(t / 3600)}:` : ''}${String(Math.floor(t / 60) % 60).padStart(t >= 3600 ? 2 : 1, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function guardarPosicao(req, res) {
  let corpo = '';
  req.on('data', (d) => { corpo += d; if (corpo.length > 2000) req.destroy(); });
  req.on('end', () => {
    try {
      const { f, t, d } = JSON.parse(corpo);
      if (acharFilme(f) && Number.isFinite(t) && Number.isFinite(d)) {
        const todas = posicoes();
        todas[f] = { t: Math.round(t), d: Math.round(d), quando: Date.now() };
        fs.writeFileSync(POSICOES, JSON.stringify(todas));
      }
    } catch (e) { console.error('[posicao]', e.message); }
    res.writeHead(204);
    res.end();
  });
}

// The episode to offer: the last one watched, or the next if it was finished.
function proximoDe(serie, todas) {
  const eps = serie.episodios;
  let ultimo = -1;
  eps.forEach((e, i) => {
    const p = todas[relativo(e.f)];
    if (p && (ultimo < 0 || p.quando > todas[relativo(eps[ultimo].f)].quando)) ultimo = i;
  });
  if (ultimo < 0) return eps[0];
  return visto(todas[relativo(eps[ultimo].f)]) ? eps[ultimo + 1] || eps[0] : eps[ultimo];
}
const rotulo = (e) => `T${e.temporada} E${e.episodio || '?'}`;

// The movie screen: a large highlight on top and rows of covers, always dark.
const CSS_CINEMA = `*{box-sizing:border-box;margin:0;padding:0}
body{background:#111114;color:#fff;font:16px/1.45 "Segoe UI",Roboto,system-ui,sans-serif;padding:0 0 30px 76px;overflow-x:hidden}
a{color:inherit;text-decoration:none}
a:focus-visible{outline:3px solid #f0b23a;outline-offset:3px}
nav{position:fixed;z-index:3;left:0;top:0;bottom:0;width:76px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:26px;background:#0b0b0e}
nav a{display:grid;place-items:center;width:46px;height:46px;border-radius:12px;color:#b9b9c4}
nav a:hover,nav a[aria-current]{background:#23232b;color:#f0b23a}
nav svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.destaque{position:relative;min-height:max(340px,calc(100vh - 21vw - 80px));display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:40px 4vw 16px}
.cena{position:absolute;top:0;right:0;bottom:0;width:72%;background:var(--fundo) center/cover no-repeat}
.cena::before{content:"";position:absolute;inset:0;background:linear-gradient(to right,#111114,rgba(17,17,20,.35) 45%,transparent 75%),linear-gradient(to top,#111114,transparent 30%)}
.destaque>:not(.cena){position:relative}
h1{font-size:clamp(30px,4.6vw,56px);line-height:1.05;font-weight:800;max-width:12em;text-shadow:0 2px 12px rgba(0,0,0,.7)}
.dados{margin:10px 0 12px;color:#d6d6da;font-weight:600}
.sinopse{max-width:28em;margin-bottom:18px;font-size:18px;color:#eee}
.botoes-filme{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start}
.assistir{background:#fff;color:#111;font-weight:800;font-size:19px;padding:13px 34px;border-radius:6px}
details{max-width:28em}
summary{list-style:none;cursor:pointer;background:rgba(120,120,128,.65);font-weight:800;font-size:19px;padding:13px 26px;border-radius:6px;width:max-content}
summary::-webkit-details-marker{display:none}
summary:focus-visible{outline:3px solid #f0b23a;outline-offset:3px}
details p{margin-top:10px;background:rgba(0,0,0,.75);border-radius:6px;padding:10px 14px;color:#d6d6da;overflow-wrap:anywhere}
h2{font-size:19px;padding:12px 4vw 0}
@media(max-width:600px){body{padding:0 0 84px}nav{top:auto;right:0;width:auto;height:64px;flex-direction:row;justify-content:space-around}.destaque{justify-content:flex-end;min-height:66vh}.cena{width:100%}.cena::before{background:linear-gradient(to top,#111114 6%,transparent 70%)}}
.fileira{display:flex;gap:10px;overflow-x:auto;padding:14px 4vw;scroll-snap-type:x mandatory;scroll-padding:0 4vw;scrollbar-width:thin;scrollbar-color:#3a3a44 transparent}
.capa{position:relative;flex:0 0 clamp(130px,13vw,230px);aspect-ratio:2/3;border-radius:6px;overflow:hidden;background:#2a2a30;scroll-snap-align:start;transition:transform .18s}
.capa img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.capa b{position:absolute;left:0;right:0;bottom:0;padding:34px 10px 10px;font-size:14px;line-height:1.25;background:linear-gradient(transparent,rgba(0,0,0,.92));overflow-wrap:anywhere}
.capa:hover,.capa:focus-visible{transform:scale(1.07)}
.vazio{padding:110px 4vw;color:#b9b9c0}
@media(prefers-reduced-motion:reduce){.capa{transition:none}}
.outro{background:rgba(120,120,128,.65);font-weight:800;font-size:17px;padding:14px 22px;border-radius:6px}
.ficha{min-height:max(420px,80vh)}
.temporadas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:10px 4vw;max-width:34em}
.temporadas a{text-align:center;white-space:nowrap;padding:12px 4px;border-radius:99px;background:#1c1c22;font-weight:800}
.temporadas a[aria-current]{background:#f0b23a;color:#111}
.episodios{display:flex;flex-direction:column;gap:8px;padding:10px 4vw 30px;max-width:60em}
.episodio{position:relative;display:flex;gap:14px;align-items:center;background:#1c1c22;border-radius:8px;padding:14px 16px;overflow:hidden}
.episodio span{flex:1;overflow-wrap:anywhere;color:#d6d6da}
.episodio i{font-style:normal;color:#9a9aa4}
.episodio u{position:absolute;left:0;bottom:0;height:3px;background:#f0b23a}
.episodio.atual{outline:2px solid #f0b23a}
@media(max-width:600px){.destaque{min-height:0;justify-content:flex-start;padding-top:0}.cena{position:relative;top:auto;right:auto;bottom:auto;align-self:stretch;width:auto;height:50vh;margin:0 -4vw 6px;background:var(--capa) top center/contain no-repeat}.cena::before{background:linear-gradient(to top,#111114,transparent 18%)}.sinopse{order:1;margin:14px 0 0}}`;

const icone = (href, nome, desenho, atual) => `<a href="${href}" title="${nome}" aria-label="${nome}"${atual ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24">${desenho}</svg></a>`;
const MENU = `<nav>${icone('/', 'Início', '<path d="M3 11 12 3l9 8M5 10v10h14V10"/>')}${icone('/filmes', 'Filmes', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>', true)}${icone('/musicas/app/', 'Músicas', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>')}${icone('/controle', 'Controle remoto', '<rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="8" r="2"/><path d="M10 14h4M10 18h4"/>')}</nav>`;

const cinemaPagina = (corpo) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NASPro · Filmes</title><link rel="icon" href="/icone-192.png"><meta name="theme-color" content="#111114"><style>${CSS_CINEMA}</style></head><body>${MENU}${corpo}</body></html>`;

// "Name (1985) [1080p]" becomes the title and, apart, the year and the quality.
function fichaFilme(f) {
  const nome = nomeFilme(f);
  const ano = /\((19|20)\d\d\)/.exec(nome);
  const qualidade = /\b(2160p|1080p|720p|480p|4k)\b/i.exec(nome);
  // Whatever comes after the year or a [tag] is about the file, not part of the title.
  const inicio = nome.split(/\((?:19|20)\d\d\)|\[/)[0];
  const titulo = (inicio.includes(' ') ? inicio : inicio.replace(/[._]+/g, ' ')).trim() || nome;
  return { titulo, dados: [ano && ano[0].slice(1, -1), qualidade && qualidade[0]].filter(Boolean).join(' · ') };
}

// The computer player. VLC stays as a second choice, for a format the browser cannot play.
function assistir(req, f) {
  const serie = serieDe(f);
  const i = serie ? serie.episodios.findIndex((e) => e.f === f) : -1;
  const proximo = serie && serie.episodios[i + 1];
  const p = posicoes()[relativo(f)];
  const inicio = começado(p) && !/[?&]inicio=0/.test(req.url) ? p.t : 0;
  const titulo = serie ? `${serie.nome} · ${rotulo(serie.episodios[i])}` : fichaFilme(f).titulo;
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title><style>*{margin:0;padding:0}body{background:#000;color:#fff;font:600 15px "Segoe UI",system-ui,sans-serif;height:100vh;display:flex;flex-direction:column}nav{display:flex;justify-content:space-between;gap:12px;padding:12px 16px}a{color:#fff}video{flex:1;min-height:0;width:100%;background:#000}p{padding:0 16px 12px;color:#ffb4a8}</style></head><body><nav><a href="${esc(serie ? linkSerie(serie) : linkFicha(f))}">← Voltar</a>${proximo ? `<a href="/assistir/${relativo(proximo.f)}">Próximo episódio</a>` : ''}<a href="${esc(linkVlc(req, f))}" target="_blank">Abrir no VLC</a></nav>
<video src="/filme/${relativo(f)}" controls autoplay playsinline></video><p id="erro" hidden>O navegador não toca este formato. Use "Abrir no VLC".</p>
<script>const v = document.querySelector('video');
const guardar = () => { if (v.currentTime > 5 && v.duration) navigator.sendBeacon('/posicao', JSON.stringify({ f: ${JSON.stringify(relativo(f)).replace(/</g, '\\u003c')}, t: v.currentTime, d: v.duration })); };
v.addEventListener('loadedmetadata', () => { v.currentTime = ${inicio}; });
let antes = 0;
v.addEventListener('timeupdate', () => { if (Math.abs(v.currentTime - antes) >= 10) { antes = v.currentTime; guardar(); } });
v.addEventListener('pause', guardar);
addEventListener('pagehide', guardar);
v.addEventListener('ended', () => { guardar(); ${proximo ? `location.replace('/assistir/${relativo(proximo.f).replace(/'/g, '%27')}');` : ''} });
v.addEventListener('error', () => { document.querySelector('#erro').hidden = false; });</script></body></html>`;
}

// Wide picture for large screens, the whole poster for a phone held upright.
const cena = (f) => {
  const rel = relativo(f).replace(/'/g, '%27');
  return `<div class="cena" style="--fundo:url('/fundo/${rel}');--capa:url('/capa/${rel}')"></div>`;
};

// One page before playing: cover picture, synopsis and, for a series, the episodes.
function ficha(req, f, serie) {
  const todas = posicoes();
  const alvo = serie ? proximoDe(serie, todas) : { f };
  const temporadas = serie ? [...new Set(serie.episodios.map((e) => e.temporada))] : [];
  const pedida = Number(new URL(req.url, 'http://x').searchParams.get('t'));
  const aberta = temporadas.includes(pedida) ? pedida : alvo.temporada;
  const quantas = temporadas.length > 1 ? `${temporadas.length} temporadas · ` : '';
  const { titulo, dados } = serie ? { titulo: serie.nome, dados: `${quantas}${serie.episodios.length} episódios` } : fichaFilme(f);
  const mais = extras(alvo.f);
  const linha = [mais.nota && `★ ${mais.nota} IMDb`, dados, mais.classificacao, serie ? '' : mais.duracao, mais.genero].filter(Boolean).join(' · ');
  const p = todas[relativo(alvo.f)];
  const nome = serie ? ` ${rotulo(alvo)}` : '';
  const botao = começado(p) ? `▶ Continuar${nome} (${relogio(p.t)})` : `▶ Assistir${nome}`;
  const item = (e) => {
    const q = todas[relativo(e.f)];
    return `<a class="episodio${e.f === alvo.f ? ' atual' : ''}" href="/assistir/${relativo(e.f)}"><b>Episódio ${e.episodio || '?'}</b><span>${esc(nomeFilme(e.f).replace(/^\d{1,3}\s*[-._]\s*/, ''))}</span><i>${visto(q) ? '✓ visto' : começado(q) ? relogio(q.t) : ''}</i>${q && q.d ? `<u style="width:${Math.min(100, Math.round((q.t / q.d) * 100))}%"></u>` : ''}</a>`;
  };
  return cinemaPagina(`<header class="destaque ficha">${cena(alvo.f)}
<h1>${esc(titulo)}</h1><p class="dados">${esc(linha)}</p>${mais.sinopse ? `<p class="sinopse">${esc(mais.sinopse)}</p>` : ''}
<div class="botoes-filme"><a class="assistir" href="/assistir/${relativo(alvo.f)}">${botao}</a>
${começado(p) ? `<a class="outro" href="/assistir/${relativo(alvo.f)}?inicio=0">Do começo</a>` : ''}
<a class="outro" href="${esc(linkVlc(req, alvo.f))}" target="_blank">Abrir no VLC</a><a class="outro" href="/filmes">← Filmes</a></div></header>
${temporadas.length > 1 ? `<div class="temporadas" id="temporadas">${temporadas.map((n) => `<a href="?t=${n}#temporadas"${n === aberta ? ' aria-current="true"' : ''}>Temporada ${n}</a>`).join('')}</div>` : ''}
${serie ? `<div class="episodios">${serie.episodios.filter((e) => e.temporada === aberta).map(item).join('')}</div>` : ''}`);
}

// Cover and data chosen by the owner: next to the movie (Drive) or in ~/naspro/info, which the Drive copy never touches.
const INFO = path.join(__dirname, 'info');
const bases = (f) => {
  const lista = [f.slice(0, -path.extname(f).length), path.join(INFO, nomeFilme(f))];
  const serie = serieDe(f);
  if (serie) lista.push(path.join(serie.pasta, serie.nome), path.join(INFO, serie.nome));
  return lista;
};
const imagemDe = (f, sufixo) => bases(f).flatMap((b) => ['.jpg', '.jpeg', '.png', '.webp'].map((e) => b + sufixo + e)).find((c) => fs.existsSync(c));

// Optional <name>.json: { nota, classificacao, duracao, genero, sinopse }. A <name>.txt is only the synopsis.
function extras(f) {
  const ler = (ext) => {
    for (const b of bases(f)) {
      try { return fs.readFileSync(b + ext, 'utf8'); } catch (e) { /* not there */ }
    }
    return '';
  };
  let dados = {};
  try { dados = JSON.parse(ler('.json') || '{}'); } catch (e) { console.error('[info]', e.message); }
  return { ...dados, sinopse: String(dados.sinopse || ler('.txt')).trim().slice(0, 400) };
}

function filmes(req) {
  if (!emCasa(req)) return cinemaPagina('<p class="vazio">Para assistir, use o Wi-Fi de casa ou o Tailscale.</p>');
  const { filmes: soltos, series } = acervo();
  const todas = posicoes();
  const quando = (f) => fs.statSync(f).mtimeMs;
  const titulos = [
    ...soltos.map((f) => ({ f, titulo: fichaFilme(f).titulo, href: linkFicha(f), mtime: quando(f), arquivos: [f] })),
    ...series.map((x) => ({ f: x.episodios[0].f, titulo: x.nome, href: linkSerie(x), mtime: Math.max(...x.episodios.map((e) => quando(e.f))), arquivos: x.episodios.map((e) => e.f), serie: x })),
  ];
  if (!titulos.length) return cinemaPagina('<p class="vazio">Ainda não há filmes. Coloque-os na pasta de filmes do Drive.</p>');
  const recentes = [...titulos].sort((a, b) => b.mtime - a.mtime);
  const fileiras = new Map();
  for (const t of [...titulos].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt'))) {
    const partes = path.relative(SERVIDOR, t.f).split(path.sep);
    // A folder made just for one movie is not a category.
    const categoria = t.serie ? 'Séries' : partes.length > 2 && partes[1] !== nomeFilme(t.f) ? partes[1] : 'Todos os filmes';
    if (!fileiras.has(categoria)) fileiras.set(categoria, []);
    fileiras.get(categoria).push(t);
  }
  // A real cover already has the name on it; a scene from the movie needs the title.
  const capa = (t) => {
    const imagem = imagemDe(t.f, '');
    return `<a class="capa" href="${esc(t.href)}" title="${esc(t.titulo)}"><img src="/capa/${relativo(t.f)}?v=${imagem ? Math.round(quando(imagem)) : 0}" alt="${esc(t.titulo)}" loading="lazy" onerror="this.remove()">${imagem ? '' : `<b>${esc(t.titulo)}</b>`}</a>`;
  };
  const fileira = (nome, itens) => itens.length ? `<h2>${esc(nome)}</h2><div class="fileira">${itens.map(capa).join('')}</div>` : '';
  const ultima = (t) => Math.max(0, ...t.arquivos.map((f) => todas[relativo(f)]?.quando || 0));
  const continuar = titulos.filter((t) => ultima(t) && (t.serie || começado(todas[relativo(t.f)]))).sort((a, b) => ultima(b) - ultima(a));
  // A title that has just arrived has no artwork yet: it waits before taking the big picture.
  const estrela = recentes.find((t) => imagemDe(t.f, '-fundo')) || recentes[0];
  const { titulo, dados } = estrela.serie ? { titulo: estrela.titulo, dados: `${estrela.arquivos.length} episódios` } : fichaFilme(estrela.f);
  const mais = extras(estrela.f);
  const linha = [dados, mais.classificacao, estrela.serie ? '' : mais.duracao, mais.genero, mais.nota && `★ ${mais.nota} IMDb`].filter(Boolean).join(' · ');
  return cinemaPagina(`<header class="destaque">${cena(estrela.f)}
<h1>${esc(titulo)}</h1><p class="dados">${esc(linha)}</p>${mais.sinopse ? `<p class="sinopse">${esc(mais.sinopse)}</p>` : ''}
<div class="botoes-filme"><a class="assistir" href="${esc(estrela.serie ? estrela.href : linkFilme(req, estrela.f))}">▶ Assistir</a>
<a class="outro" href="${esc(estrela.href)}">Mais informações</a></div></header>
${fileira('Continuar assistindo', continuar)}
${fileira('Chegaram agora', recentes.slice(0, 12))}
${titulos.length > 1 ? [...fileiras].sort(([a], [b]) => a.localeCompare(b, 'pt')).map(([n, itens]) => fileira(n, itens)).join('') : ''}`);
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

// Pictures of a movie: an image next to it (same name, "-fundo" for the background),
// or a scene taken from it, one at a time.
const CAPAS = path.join(__dirname, 'capas');
const QUADROS = {
  capa: { junto: '', filtro: 'scale=360:540:force_original_aspect_ratio=increase,crop=360:540' },
  fundo: { junto: '-fundo', filtro: 'scale=1280:-2' },
};
let fila = Promise.resolve();

async function quadroDe(f, tipo) {
  const { junto, filtro } = QUADROS[tipo];
  const imagem = imagemDe(f, junto);
  if (imagem) return imagem;
  const pronta = path.join(CAPAS, `${crypto.createHash('md5').update(`${f}:${fs.statSync(f).size}:${filtro}`).digest('hex')}.jpg`);
  fila = fila.then(async () => {
    if (fs.existsSync(pronta)) return;
    fs.mkdirSync(CAPAS, { recursive: true });
    const tmp = `${pronta}.tmp.jpg`;
    for (const segundo of ['900', '300', '3']) {
      await run('ffmpeg', ['-v', 'error', '-y', '-ss', segundo, '-i', f, '-frames:v', '1', '-vf', filtro, tmp]);
      if (fs.existsSync(tmp)) return fs.renameSync(tmp, pronta);
    }
  }).catch((e) => console.error('[capa]', e.message));
  await fila;
  return fs.existsSync(pronta) ? pronta : null;
}

// Movies and covers, on the home Wi-Fi or through Tailscale. Returns true when the request was theirs.
async function cinema(req, res, url) {
  if (url === '/posicao' && req.method === 'POST' && emCasa(req)) { guardarPosicao(req, res); return true; }
  const s = emCasa(req) && url.startsWith('/serie/') && acervo().series.find((x) => linkSerie(x) === url);
  if (s) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(ficha(req, null, s));
    return true;
  }
  const m = url.match(/^\/(filme|capa|fundo|atalho|assistir|ficha)\/(.+)$/);
  if (!m) return false;
  const f = emCasa(req) && acharFilme(m[2]);
  if (!f) { res.writeHead(404); res.end(); return true; }
  if (m[1] === 'filme') enviarVideo(req, res, f);
  else if (m[1] === 'assistir') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(assistir(req, f));
  }
  else if (m[1] === 'ficha') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(ficha(req, f));
  }
  else if (m[1] === 'atalho') {
    res.writeHead(200, { 'Content-Type': 'audio/x-mpegurl', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(nomeFilme(f))}.m3u` });
    res.end(`#EXTM3U\n#EXTINF:-1,${nomeFilme(f)}\nhttp://${req.headers.host}/filme/${m[2]}\n`);
  } else {
    const capa = await quadroDe(f, m[1]);
    if (!capa) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(capa).toLowerCase()], 'Cache-Control': 'max-age=86400' });
    fs.createReadStream(capa).on('error', () => res.destroy()).pipe(res);
  }
  return true;
}

// Photos are shown only on the phone itself or through Tailscale, never to others on a shared Wi-Fi.
const reservado = (req) => {
  const ip = (req.socket.remoteAddress || '').replace('::ffff:', '');
  const [a, b] = ip.split('.').map(Number);
  return ip === '127.0.0.1' || ip === '::1' || (a === 100 && b >= 64 && b <= 127);
};

// Movies and the remote control are also open to whoever is on the home network (private addresses).
const emCasa = (req) => reservado(req)
  || /^(::ffff:)?(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(req.socket.remoteAddress || '');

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
  const $ = (s) => document.querySelector(s);
  const aviso = $('#aviso');
  const capa = $('#capa');
  const meio = $('#meio');
  let chave = '';
  let pausado = true;
  let esperando = false;
  const enviar = async (acao, alvo) => {
    const r = await fetch('/controle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao, alvo }) });
    return r.json();
  };
  const limpar = (nome) => {
    chave = '';
    pausado = true;
    capa.src = '/icone-512.png';
    $('#musica').textContent = nome;
    meio.classList.remove('tocando');
  };
  // Asks the open player what it is playing.
  const olhar = async () => {
    if (esperando || document.hidden) return;
    esperando = true;
    try {
      const { texto, estado } = await enviar('estado', chave);
      if (!estado) {
        limpar('Nada tocando');
        if (texto) aviso.textContent = texto === 'Não entendi o comando.' ? 'Atualize a página do tocador (F5).' : texto;
      } else {
        if (estado.chave !== chave) capa.src = String(estado.capa || '').startsWith('data:image/') ? estado.capa : '/icone-512.png';
        chave = estado.chave;
        pausado = estado.pausado;
        $('#musica').textContent = estado.musica;
        meio.classList.toggle('tocando', !pausado);
        meio.setAttribute('aria-label', pausado ? 'Tocar' : 'Pausar');
      }
    } catch (e) {
      limpar('Sem contato com o NASPro');
    }
    esperando = false;
  };
  const pedir = async (acao, alvo) => {
    aviso.textContent = 'Enviando…';
    try {
      aviso.textContent = (await enviar(acao, alvo)).texto;
    } catch (e) {
      aviso.textContent = 'Sem contato com o NASPro.';
    }
    olhar();
  };
  document.querySelectorAll('button[data-acao]').forEach((b) => b.addEventListener('click', () => pedir(b.dataset.acao, b.dataset.alvo)));
  meio.addEventListener('click', () => pedir(pausado ? 'continua' : 'pausa'));
  $('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const alvo = ev.target.alvo.value.trim();
    if (alvo) pedir('tocar', alvo);
  });
  olhar();
  setInterval(olhar, 3000);
  document.addEventListener('visibilitychange', olhar);
}

const CSS_CONTROLE = `<style>
.disco{display:block;width:min(440px,100%);aspect-ratio:1;object-fit:cover;margin:14px auto 12px;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.topo{flex-wrap:nowrap;justify-content:flex-start;margin-bottom:0;width:100vw;margin-left:calc(50% - 50vw);padding:0 14px}body{overflow-x:hidden}
#musica{min-width:0;font-size:21px;line-height:1.25}
.roda{position:relative;width:min(280px,76vw);aspect-ratio:1;margin:18px auto 6px;border-radius:50%;background:#0d0f14;border:4px solid #8d8f96;box-shadow:inset 0 0 0 20px #15181f,0 12px 28px rgba(0,0,0,.4)}
.roda button{position:absolute;display:grid;place-items:center;width:30%;height:30%;padding:0;border-radius:50%;background:none;color:#fff;font-size:38px;line-height:1;cursor:pointer;touch-action:manipulation}
.roda button:active{background:#2b303c}
.roda svg{width:46%;height:46%;fill:currentColor}
.roda .cima{left:35%;top:4%}.roda .baixo{left:35%;bottom:4%}.roda .esquerda{left:4%;top:35%}.roda .direita{right:4%;top:35%}
.roda #meio{left:31%;top:31%;width:38%;height:38%;background:#262b36}
#meio .pausar,#meio.tocando .tocar{display:none}
#meio.tocando .pausar{display:block}
#aviso{text-align:center;min-height:1.6em;margin:6px 0}
.dois{display:grid;grid-template-columns:1fr 1fr;gap:10px}
</style>`;

function telaControle(req) {
  if (!emCasa(req)) return pagina('<h1>Controle remoto</h1><p class="suave">Para usar o controle, use o Wi-Fi de casa ou o Tailscale.</p>', true);
  const svg = (d, classe = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${classe}><path d="${d}"/></svg>`;
  const tecla = (acao, classe, nome, dentro) => `<button type="button" class="${classe}" data-acao="${acao}" aria-label="${nome}">${dentro}</button>`;
  const tela = pagina(`${CSS_CONTROLE}
<img class="disco" id="capa" src="/icone-512.png" alt="Capa do disco">
<div class="roda">
${tecla('alto', 'cima', 'Volume +', '+')}
${tecla('anterior', 'esquerda', 'Anterior', svg('M6 5h2v14H6zM20 5v14L9 12z'))}
<button type="button" id="meio" aria-label="Tocar">${svg('M7 4v16l13-8z', ' class="tocar"')}${svg('M6 5h4v14H6zM14 5h4v14h-4z', ' class="pausar"')}</button>
${tecla('proxima', 'direita', 'Próxima', svg('M16 5h2v14h-2zM4 5l11 7-11 7z'))}
${tecla('baixo', 'baixo', 'Volume −', '−')}
</div>
<p class="suave" id="aviso" role="status"></p>
<div class="dois"><button type="button" data-acao="para">Parar</button><button type="button" data-acao="tocar">Sortear disco</button></div>
<form class="busca"><input name="alvo" aria-label="Artista, disco ou música" placeholder="Artista, disco ou música" autocomplete="off"><button class="forte">Tocar</button></form>
<script>(${botoesDoControle})()</script>`, true);
  return tela.replace('>Voltar</a>', '>Voltar</a><b id="musica" translate="no">Procurando o tocador…</b>');
}

const CSS_CONECTORES = `<style>
.rotulo{font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--suave);margin:26px 0 8px}
.cartao{background:var(--papel);border-radius:22px;padding:18px;margin-top:10px;border-left:6px solid var(--musica)}
.cartao.casa{border-left-color:var(--foto)}
.cartao h2{font-size:20px}
.cartao .url{display:block;margin:6px 0;font-size:clamp(17px,5vw,22px);font-weight:800;word-break:break-all}
.acoes{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.acoes a,.acoes button{display:block;padding:13px;border-radius:99px;border:2px solid var(--linha);background:none;font-weight:800;font-size:16px;text-align:center;cursor:pointer}
.acoes a{background:var(--tinta);border-color:var(--tinta);color:var(--parede)}
.lista{background:var(--papel);border-radius:22px;padding:4px 18px;list-style:none}
.lista li{display:flex;align-items:center;gap:14px;padding:14px 0}
.lista li+li{border-top:1px solid var(--linha)}
.lista i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--certo);box-shadow:0 0 0 5px color-mix(in srgb,var(--certo) 22%,transparent)}
.lista .fora i{background:var(--alerta);box-shadow:0 0 0 5px color-mix(in srgb,var(--alerta) 22%,transparent)}
.lista b{display:block;line-height:1.3}
.lista span{display:block;font-size:15px;color:var(--suave)}
</style>`;

async function conectores(req) {
  const e = await estado();
  const copia = ultimaCopia();
  const linha = (nome, ok, texto) => `<li${ok ? '' : ' class="fora"'}><i></i><div><b>${nome}</b><span>${ok ? texto : 'Desligado'}</span></div></li>`;
  // Read on every visit, so a new address shows up by itself.
  const ips = [...(await run('ifconfig', [])).matchAll(/inet (?:addr:)?(\d+\.\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  const casa = ips.find((ip) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
  const tailscale = ips.find((ip) => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip));
  const link = (nome, classe, ip, onde) => {
    if (!ip) return '';
    const url = `http://${ip}:${req.socket.localPort}`;
    return `<div class="cartao${classe}"><h2>${nome}</h2><a class="url" href="${url}" translate="no">${url}</a><p class="suave">${onde}</p><div class="acoes"><a href="${url}">Abrir</a><button type="button" data-link="${url}">Copiar</button></div></div>`;
  };
  return pagina(`${CSS_CONECTORES}<h1>Conectores</h1>
<p class="rotulo">Links de uso</p>
${link('Fixo', '', tailscale, 'Em qualquer lugar, com o Tailscale ligado. Abre tudo.')}
${link('Casa', ' casa', casa, 'Só no Wi-Fi de casa. Abre música, filmes e controle remoto.')}
<p class="rotulo">Ligações</p>
<ul class="lista">
${linha('Google Drive', e.programas.copiador && copia, `Copiando, última vez ${esc(copia)}`)}
${linha('NASPro SYS (Telegram)', e.programas['bot-servidor'], 'Ligado')}
${linha('NASPro IA (Telegram)', e.programas['telegram-ia-bridge'], 'Ligado')}
${linha('Tailscale', tailscale || reservado(req), 'Ligado')}
</ul>
<script>
// The clipboard API needs https, so copy the old way.
for (const b of document.querySelectorAll('[data-link]')) b.onclick = () => {
  const t = document.body.appendChild(document.createElement('textarea'));
  t.value = b.dataset.link;
  t.select();
  b.textContent = document.execCommand('copy') ? 'Copiado' : 'Segure o link';
  t.remove();
};
</script>`, true);
}

// Remote control: the bot (on this phone) sends a command, the open player obeys.
const tocadores = new Map(); // id -> { res, uso }
const pendentes = new Map(); // n -> answer callback
let contador = 0;

const corpo = (req, limite = 4000) => new Promise((ok) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > limite) req.destroy(); });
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

// The bot calls from the phone itself. The control page calls from the home network or Tailscale, and only
// with JSON from this same address, so another site open in the browser cannot send commands.
const podeComandar = (req) => /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(req.socket.remoteAddress || '')
  || (emCasa(req) && /^application\/json/.test(req.headers['content-type'] || '') && req.headers.origin === `http://${req.headers.host}`);

async function comandar(req, res) {
  if (!podeComandar(req)) { res.writeHead(403); return res.end(); }
  const { acao, alvo } = await corpo(req);
  const responder = (texto, estado) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ texto, estado })); };
  const escolhido = [...tocadores.values()].sort((a, b) => b.uso - a.uso)[0];
  if (!escolhido) return responder('Nenhum tocador aberto. Abra o NASPro, toque em Músicas e peça de novo.');
  const n = ++contador;
  const prazo = setTimeout(() => { pendentes.delete(n); responder('O tocador não respondeu. Atualize a página dele (F5).'); }, 20000);
  pendentes.set(n, (texto, estado) => { clearTimeout(prazo); pendentes.delete(n); responder(texto, estado); });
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
    const d = await corpo(req, 200000); // room for the cover picture
    const t = tocadores.get(d.id);
    if (t) t.uso = Date.now();
    if (url.endsWith('resultado')) pendentes.get(d.n)?.(String(d.texto).slice(0, 500), d.estado);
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
  if (url === '/atualizar' && req.method === 'POST') {
    if (emCasa(req)) fs.writeFileSync(PEDIDO, '');
    res.writeHead(303, { Location: '/' });
    return res.end();
  }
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
