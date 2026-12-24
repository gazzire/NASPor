// NASPro home screen: one address for the whole house (port 8080).
// Shows the real state of the phone and puts the music player under /musicas.
// No dependencies. Messages are in Portuguese.
const fs = require('fs');
const http = require('http');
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
  const e = { avisos: [], linha: [], programas: {} };
  try {
    const b = JSON.parse(bateria);
    const t = Math.round(b.temperature);
    e.linha.push(`Bateria ${b.percentage}%${b.plugged === 'UNPLUGGED' ? ' (fora da tomada)' : ''}`, `temperatura ${t} °C`);
    if (t >= 42) e.avisos.push('Celular quente');
    if (b.percentage <= 20 && b.plugged === 'UNPLUGGED') e.avisos.push('Coloque na tomada');
  } catch (err) {
    e.linha.push('bateria sem leitura');
  }
  const livre = df.trim().split('\n').pop().split(/\s+/)[3];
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
.topo{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px}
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
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:20px}
.grade img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}
@media(max-width:420px){.porta{padding:18px}h2{font-size:22px}}`;

const disco = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#111a3d"/><g fill="none" stroke="#fff" stroke-opacity=".14"><circle cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="56"/></g><circle cx="100" cy="100" r="36" fill="#f0b23a"/><circle cx="100" cy="100" r="6" fill="#111a3d"/></svg>';
const pelicula = `<svg viewBox="0 0 200 40" aria-hidden="true"><g fill="#fff" fill-opacity=".28">${[8, 40, 72, 104, 136, 168].map((x) => `<rect x="${x}" y="0" width="22" height="9" rx="2"/><rect x="${x}" y="31" width="22" height="9" rx="2"/>`).join('')}</g></svg>`;
const paisagem = '<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><circle cx="150" cy="32" r="15" fill="#fff" fill-opacity=".8"/><path d="M0 100V70L55 35l40 38 35-22 70 49Z" fill="#8a5a00" fill-opacity=".35"/></svg>';

const pagina = (corpo, voltar) => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NASPro</title>${voltar ? '' : '<meta http-equiv="refresh" content="60">'}<style>${CSS}</style></head><body><main><div class="topo">${voltar ? '<a class="pilula" href="/">Voltar</a>' : '<span class="marca">NASPro</span><a class="pilula" href="/conectores">Conectores</a>'}</div>${corpo}</main></body></html>`;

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
<a class="principal" href="https://drive.google.com/drive/search?q=SERVIDOR" target="_blank" rel="noopener">Adicionar arquivos no Drive</a>`);
}

function filmes() {
  const lista = listarFilmes().map((f) => path.basename(f, path.extname(f))).sort((a, b) => a.localeCompare(b, 'pt'));
  return pagina(`<h1>Filmes</h1>${lista.length
    ? `${lista.map((n) => `<p class="faixa">${esc(n)}</p>`).join('')}<p class="faixa suave">Assistir por aqui ainda não está pronto.</p>`
    : '<p class="suave">Ainda não há filmes. Coloque-os na pasta de filmes do Drive.</p>'}`, true);
}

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

// Everything under /musicas goes to the player (Navidrome with ND_BASEURL=/musicas).
function tocador(req, res) {
  const pedido = http.request({ host: '127.0.0.1', port: TOCADOR, path: req.url, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  pedido.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pagina('<h1>O tocador está desligado.</h1><p class="suave">Espere um minuto e tente de novo.</p>', true));
  });
  res.on('close', () => pedido.destroy());
  req.pipe(pedido);
}

const TIPOS = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };

async function atender(req, res) {
  const url = req.url.split('?')[0];
  if (url === '/musicas' || url === '/musicas/') { res.writeHead(302, { Location: '/musicas/app/' }); return res.end(); }
  if (url.startsWith('/musicas/')) return tocador(req, res);
  const foto = url.match(/^\/foto\/(\d+)$/);
  if (foto) {
    const arquivo = reservado(req) && listarFotos()[Number(foto[1])];
    if (!arquivo) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] });
    return fs.createReadStream(arquivo).on('error', () => res.destroy()).pipe(res);
  }
  const rotas = { '/': inicio, '/filmes': filmes, '/fotos': fotos, '/conectores': conectores };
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
