// Offline test for capas.js: temporary HOME and a fake TMDB.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const home = fs.mkdtempSync(path.join(require('os').tmpdir(), 'naspro-'));
const filme = path.join(home, 'SERVIDOR', 'FIILMES', 'Um Filme 1', 'Um Filme 1.mp4');
fs.mkdirSync(path.dirname(filme), { recursive: true });
fs.writeFileSync(filme, '');
fs.writeFileSync(path.join(home, 'config.env'), 'TMDB_KEY=teste\n');
process.env.HOME = home;
const pedidos = [];
global.fetch = async (url) => {
  const u = String(url);
  pedidos.push(u);
  if (u.includes('imdbws')) {
    const gz = require('zlib').gzipSync('tconst\taverageRating\tnumVotes\ntt1\t8.5\t100\n');
    return { ok: true, status: 200, arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.length) };
  }
  const corpo = u.includes('/search/') ? { results: [{ id: 7, poster_path: '/p.jpg', backdrop_path: '/f.jpg' }] } : { runtime: 130, genres: [{ name: 'Drama' }], overview: 'Sinopse.', imdb_id: 'tt1' };
  return { ok: true, status: 200, json: async () => corpo, arrayBuffer: async () => new ArrayBuffer(4) };
};
require('./capas.js');
setTimeout(() => {
  const info = path.join(home, 'naspro', 'info');
  for (const f of ['Um Filme 1.jpg', 'Um Filme 1-fundo.jpg', 'Um Filme 1.json']) assert(fs.existsSync(path.join(info, f)), f);
  assert(new URL(pedidos[0]).searchParams.get('query') === 'Um Filme');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(info, 'Um Filme 1.json'), 'utf8')).duracao, '2h 10min');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(info, 'Um Filme 1.json'), 'utf8')).nota, '8,5');
  console.log('OK');
}, 500);
