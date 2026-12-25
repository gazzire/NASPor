// Fetches movie covers and data from TMDB after each Drive copy.
// Needs TMDB_KEY in ~/config.env (API key or read access token); without it, does nothing.
// A picture placed next to the movie in Drive always wins over the downloaded one.
// This product uses the TMDB API but is not endorsed or certified by TMDB.
const fs = require('fs');
const path = require('path');
const { agrupar } = require('./series.js');
const { execFileSync } = require('child_process');

const HOME = process.env.HOME;
const SERVIDOR = path.join(HOME, 'SERVIDOR');
const INFO = path.join(HOME, 'naspro', 'info');
const VIDEO = /\.(mp4|mkv|webm|avi|mov|m4v)$/i;
const IMAGEM = ['.jpg', '.jpeg', '.png', '.webp'];

function chave() {
  try {
    const m = fs.readFileSync(path.join(HOME, 'config.env'), 'utf8').match(/^\s*(?:export\s+)?TMDB_KEY\s*=\s*["']?([^"'\s]+)/m);
    return m ? m[1] : process.env.TMDB_KEY;
  } catch (e) {
    return process.env.TMDB_KEY;
  }
}

const entradas = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  } catch (e) {
    return [];
  }
};
const videos = (dir) => entradas(dir).flatMap((e) => (e.isDirectory() ? videos(path.join(dir, e.name)) : VIDEO.test(e.name) ? [path.join(dir, e.name)] : []));
const filmes = () => entradas(SERVIDOR).filter((e) => e.isDirectory() && /^(fi+lme|movie|v[ií]deo)/i.test(e.name)).flatMap((e) => videos(path.join(SERVIDOR, e.name)));

// "Name (1985) [1080p]" -> title "Name", year "1985". A trailing sequel number "1" is dropped.
function procura(nome) {
  const ano = nome.match(/\((19|20)\d\d\)/);
  const titulo = nome.split(/\((?:19|20)\d\d\)|\[/)[0].replace(/[._]+/g, ' ').trim().replace(/\s+1$/, '');
  return { titulo, ano: ano && ano[0].slice(1, -1) };
}

async function tmdb(rota, parametros, k) {
  const url = new URL(`https://api.themoviedb.org/3/${rota}`);
  for (const [n, v] of Object.entries({ language: 'pt-BR', ...parametros })) if (v) url.searchParams.set(n, v);
  const headers = k.length > 40 ? { Authorization: `Bearer ${k}` } : {};
  if (k.length <= 40) url.searchParams.set('api_key', k);
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (r.status === 401) throw new Error('chave do TMDB recusada');
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

async function baixar(caminho, destino) {
  if (!caminho) return;
  const r = await fetch(`https://image.tmdb.org/t/p/${caminho}`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) return;
  fs.writeFileSync(`${destino}.tmp`, Buffer.from(await r.arrayBuffer()));
  fs.renameSync(`${destino}.tmp`, destino);
}

// Length of the file in minutes, or null when it cannot be read.
function minutos(arquivo) {
  try {
    const saida = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arquivo], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
    return Math.round(parseFloat(saida) / 60) || null;
  } catch (e) {
    return null;
  }
}

// Many movies share a name: among the first results, take the one whose length is closest to the file.
async function buscar(arquivo, k) {
  const nome = path.basename(arquivo, path.extname(arquivo));
  const { titulo, ano } = procura(nome);
  const { results } = await tmdb('search/movie', { query: titulo, year: ano }, k);
  const real = minutos(arquivo);
  let achado;
  let d;
  for (const x of results.filter((r) => r.poster_path).slice(0, real ? 8 : 1)) {
    const det = await tmdb(`movie/${x.id}`, { append_to_response: 'release_dates' }, k);
    const erro = (m) => (m.runtime ? Math.abs(m.runtime - real) : 999);
    if (!d || erro(det) < erro(d)) [achado, d] = [x, det];
  }
  if (!achado) return false;
  fs.mkdirSync(INFO, { recursive: true });
  const base = path.join(INFO, nome);
  if (!fs.existsSync(`${base}.json`)) {
    const br = d.release_dates?.results?.find((x) => x.iso_3166_1 === 'BR');
    const classificacao = br?.release_dates.map((x) => x.certification).find(Boolean);
    fs.writeFileSync(`${base}.json`, JSON.stringify({
      classificacao,
      duracao: d.runtime ? `${Math.floor(d.runtime / 60)}h ${d.runtime % 60}min` : undefined,
      genero: d.genres?.map((g) => g.name).slice(0, 2).join(', '),
      sinopse: d.overview,
    }, null, 1));
  }
  if (achado.backdrop_path) await baixar(`w1280${achado.backdrop_path}`, `${base}-fundo.jpg`);
  await baixar(`w500${achado.poster_path}`, `${base}.jpg`);
  return true;
}

async function buscarSerie(nome, k) {
  const { titulo, ano } = procura(nome);
  const { results } = await tmdb('search/tv', { query: titulo, first_air_date_year: ano }, k);
  const achado = results.find((x) => x.poster_path);
  if (!achado) return false;
  const d = await tmdb(`tv/${achado.id}`, {}, k);
  fs.mkdirSync(INFO, { recursive: true });
  const base = path.join(INFO, nome);
  if (!fs.existsSync(`${base}.json`)) fs.writeFileSync(`${base}.json`, JSON.stringify({ genero: d.genres?.map((g) => g.name).slice(0, 2).join(', '), sinopse: d.overview }, null, 1));
  if (achado.backdrop_path) await baixar(`w1280${achado.backdrop_path}`, `${base}-fundo.jpg`);
  await baixar(`w500${achado.poster_path}`, `${base}.jpg`);
  return true;
}

const temImagem = (...bases) => bases.some((b) => IMAGEM.some((e) => fs.existsSync(b + e)));

async function main() {
  const k = chave();
  if (!k) return;
  const acervo = agrupar(filmes(), SERVIDOR);
  const faltam = [
    ...acervo.filmes.filter((f) => !temImagem(f.slice(0, -path.extname(f).length), path.join(INFO, path.basename(f, path.extname(f))))).map((f) => [path.basename(f), () => buscar(f, k)]),
    ...acervo.series.filter((s) => !temImagem(path.join(s.pasta, s.nome), path.join(INFO, s.nome))).map((s) => [s.nome, () => buscarSerie(s.nome, k)]),
  ];
  for (const [nome, baixarCapa] of faltam) {
    try {
      if (!(await baixarCapa())) console.log(`capa: não achei "${nome}" no TMDB`);
    } catch (e) {
      console.log(`capa: ${e.message}`);
      if (/recusada/.test(e.message)) return;
    }
  }
  if (faltam.length) console.log(`capas: ${faltam.length} título(s) verificado(s)`);
}

main();
