// Tells movies from TV series inside the movies folder.
// A folder is a series when its videos look like episodes (S01E02, 1x02, "Episódio 2", "02 - ...")
// or sit in season folders ("Temporada 1"). A folder called "Séries" may group several of them.
const path = require('path');

const FORTE = /s(\d{1,2})[ ._-]*e(\d{1,3})|\b(\d{1,2})x(\d{2,3})\b|\b(?:epis[oó]dio|episode|ep|cap[ií]tulo)[ ._-]*(\d{1,3})\b/i;
const NUMERADO = /^(\d{1,3})(?:\s*[-._]|$)/;
// The season may be anywhere in the folder name: "Show 2 Temporada - 720p", "Season 03".
const TEMPORADA = /\b(?:temporada|season|temp)[ ._-]*(\d{1,2})\b|(?<!\d)(\d{1,2})[ªaº]?[ ._-]*temporada\b/i;
const GRUPO = /^(s[eé]ries?|seriados?)$/i;

const nomeDe = (f) => path.basename(f, path.extname(f));

function numeros(partes, nome) {
  const pasta = partes.map((p) => p.match(TEMPORADA)).find(Boolean);
  const m = nome.match(FORTE);
  const n = nome.match(NUMERADO);
  return {
    temporada: Number((m && (m[1] || m[3])) || (pasta && (pasta[1] || pasta[2])) || 1),
    episodio: Number((m && (m[2] || m[4] || m[5])) || (n && n[1]) || 0),
  };
}

// lista: full paths of videos. servidor: the SERVIDOR folder.
function agrupar(lista, servidor) {
  const pastas = new Map();
  const filmes = [];
  for (const f of lista) {
    const partes = path.relative(servidor, f).split(path.sep);
    const fundo = GRUPO.test(partes[1] || '') ? 3 : 2;
    if (partes.length <= fundo) { filmes.push(f); continue; }
    const pasta = path.join(servidor, ...partes.slice(0, fundo));
    if (!pastas.has(pasta)) pastas.set(pasta, []);
    pastas.get(pasta).push(f);
  }
  const series = [];
  for (const [pasta, arquivos] of pastas) {
    const dentro = (f) => path.relative(pasta, f).split(path.sep).slice(0, -1);
    const marcado = (f) => FORTE.test(nomeDe(f)) || dentro(f).some((p) => TEMPORADA.test(p)) || (arquivos.length > 1 && NUMERADO.test(nomeDe(f)));
    const grupo = GRUPO.test(path.basename(path.dirname(pasta)));
    if (!grupo && arquivos.filter(marcado).length * 2 < arquivos.length) { filmes.push(...arquivos); continue; }
    const episodios = arquivos.map((f) => ({ f, ...numeros(dentro(f), nomeDe(f)) }))
      .sort((a, b) => a.temporada - b.temporada || a.episodio - b.episodio || nomeDe(a.f).localeCompare(nomeDe(b.f), 'pt', { numeric: true }));
    series.push({ nome: path.basename(pasta), pasta, episodios });
  }
  return { filmes, series };
}

module.exports = { agrupar };
