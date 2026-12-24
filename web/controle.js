// NASPro remote control. painel.js adds this to the player page, so Telegram
// drives the player that is already open (no second page).
(() => {
  const id = Math.random().toString(36).slice(2);
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const audio = () => document.querySelector('audio');
  const limpo = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const enviar = (url, dados) => fetch(url, { method: 'POST', body: JSON.stringify({ id, ...dados }) }).catch(() => {});

  async function api(caminho) {
    const r = await fetch(`/musicas/api/${caminho}`, { headers: { 'x-nd-authorization': `Bearer ${localStorage.getItem('token')}` } });
    if (!r.ok) throw new Error('entre no tocador com a sua senha e peça de novo');
    return r.json();
  }

  async function botao(re) {
    for (let i = 0; i < 40; i++) {
      const b = [...document.querySelectorAll('button')].find((x) => re.test((x.getAttribute('aria-label') || x.title || x.innerText || '').trim()));
      if (b) return b;
      await espera(200);
    }
    throw new Error('não achei o botão no tocador');
  }

  const TOCAR = /^(play|tocar|reproduzir)$/i;
  const ALEATORIO = /^(shuffle|aleat[oó]rio|embaralhar|misturar)$/i;

  async function abrir(rota, re) {
    location.hash = rota;
    await espera(1200);
    (await botao(re)).click();
  }

  async function procurar(alvo) {
    const q = encodeURIComponent(alvo);
    const [artistas, discos, musicas] = await Promise.all([
      api(`artist?_start=0&_end=10&name=${q}`),
      api(`album?_start=0&_end=10&name=${q}`),
      api(`song?_start=0&_end=10&title=${q}`),
    ]);
    const exato = (lista, campo) => lista.find((x) => limpo(x[campo]) === limpo(alvo));
    const artista = exato(artistas, 'name');
    const disco = exato(discos, 'name');
    const musica = exato(musicas, 'title');
    if (artista) return { artista };
    if (disco) return { disco };
    if (musica) return { musica };
    return { artista: artistas[0], disco: discos[0], musica: musicas[0] };
  }

  async function tocar(alvo) {
    if (!alvo) {
      const [disco] = await api('album?_start=0&_end=1&_sort=random');
      await abrir(`#/album/${disco.id}/show`, TOCAR);
      return `Tocando o disco ${disco.name}, de ${disco.albumArtist}.`;
    }
    const { artista, disco, musica } = await procurar(alvo);
    if (artista) {
      await abrir(`#/artist/${artista.id}/show`, ALEATORIO);
      return `Tocando ${artista.name}.`;
    }
    if (disco) {
      await abrir(`#/album/${disco.id}/show`, TOCAR);
      return `Tocando o disco ${disco.name}, de ${disco.albumArtist}.`;
    }
    if (!musica) return `Não achei "${alvo}" no celular.`;
    location.hash = `#/album/${musica.albumId}/show`;
    for (let i = 0; i < 40; i++) {
      await espera(200);
      const linha = [...document.querySelectorAll('tbody tr')].find((tr) => limpo(tr.innerText).includes(limpo(musica.title)));
      if (linha) {
        linha.click();
        return `Tocando ${musica.title}, de ${musica.artist}.`;
      }
    }
    throw new Error('não consegui abrir a música');
  }

  const tocando = () => {
    const titulo = document.title.replace(/\s*[-|]\s*Navidrome\s*$/i, '');
    return audio() && audio().currentSrc && titulo !== 'Navidrome' ? titulo : '';
  };

  async function obedecer({ acao, alvo }) {
    const a = audio();
    if (acao === 'tocar') {
      if (!localStorage.getItem('token')) return 'Entre no tocador com a sua senha e peça de novo.';
      const texto = await tocar(alvo);
      await espera(2500);
      if (texto.startsWith('Tocando') && audio() && audio().paused) return 'Clique uma vez na tela do tocador e peça de novo (o navegador exige).';
      return texto;
    }
    if (!a || !a.currentSrc) return 'Não há nada tocando. Peça: toca Pink Floyd';
    if (acao === 'pausa') { a.pause(); return 'Pausado.'; }
    if (acao === 'continua') { await a.play(); return 'Continuando.'; }
    if (acao === 'para') { a.pause(); a.currentTime = 0; return 'Parei.'; }
    if (acao === 'proxima' || acao === 'anterior') {
      const b = document.querySelector(acao === 'proxima' ? '.next-audio' : '.prev-audio');
      if (!b) return 'Abra o tocador na tela grande para trocar de faixa.';
      b.click();
      await espera(2000);
      return `Agora: ${tocando()}`;
    }
    if (acao === 'alto' || acao === 'baixo') {
      a.volume = Math.min(1, Math.max(0, a.volume + (acao === 'alto' ? 0.2 : -0.2)));
      return `Volume em ${Math.round(a.volume * 100)}%.`;
    }
    if (acao === 'tocando') return a.paused ? `Pausado: ${tocando()}` : `Tocando: ${tocando()}`;
    return 'Não entendi o comando.';
  }

  const eventos = new EventSource(`/controle/eventos?id=${id}`);
  eventos.onmessage = async (ev) => {
    const pedido = JSON.parse(ev.data);
    let texto;
    try {
      texto = await obedecer(pedido);
    } catch (e) {
      texto = `Não deu: ${e.message}.`;
    }
    enviar('/controle/resultado', { n: pedido.n, texto });
  };

  // The last player that was used is the one that obeys.
  addEventListener('pointerdown', () => enviar('/controle/ativo'), true);
  document.addEventListener('play', () => enviar('/controle/ativo'), true);
})();
