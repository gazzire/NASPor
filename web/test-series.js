const assert = require('assert');
const path = require('path');
const { agrupar } = require('./series.js');
const s = path.resolve('S');
const f = (...p) => path.join(s, 'FIILMES', ...p);
const r = agrupar([
  f('2067 (2020)', '2067 (2020).mp4'),
  f('12 Horas (2022)', '12 Horas (2022).mp4'),
  f('Friends', 'Friends S01E02.mp4'),
  f('Friends', 'Friends S01E01.mp4'),
  f('Dark', 'Temporada 2', '01.mp4'),
  f('Dark', 'Temporada 1', '02.mp4'),
  f('Séries', 'Chaves', 'A volta.mp4'),
  f('Ação', 'Um.mp4'),
  f('Ação', 'Dois.mp4'),
], s);
assert.strictEqual(r.filmes.length, 4);
assert.deepStrictEqual(r.series.map((x) => x.nome).sort(), ['Chaves', 'Dark', 'Friends']);
const de = (n) => r.series.find((x) => x.nome === n).episodios.map((e) => `${e.temporada}x${e.episodio}`);
assert.deepStrictEqual(de('Friends'), ['1x1', '1x2']);
assert.deepStrictEqual(de('Dark'), ['1x2', '2x1']);
console.log('OK');
// Downloaded season folders carry more than the season in their names.
const bb = agrupar([
  f('BB', 'BB 2 Temporada - Site', '1 - b.mp4'),
  f('BB', 'BB 1 Temporada - Site', '1 - a.mp4'),
  f('BB', 'BB 5 Temporada [ Parte 1 ] - Site', '8 - c.mp4'),
  f('BB', 'BB 5 Temporada Parte 2 - Site', '9 - d.mp4'),
], s).series[0].episodios.map((e) => `${e.temporada}x${e.episodio}`);
assert.deepStrictEqual(bb, ['1x1', '2x1', '5x8', '5x9']);
console.log('pastas de temporada OK');
