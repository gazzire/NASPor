# Tela inicial · [English](home.md)

Um endereço só para a casa: `http://IP-DO-CELULAR:8080` (use o IP do Tailscale para ter o mesmo endereço em qualquer lugar).

- Um aviso só aparece quando há algo errado; as leituras ficam no dashboard.
- As músicas abrem por dentro dela, em `/musicas`, com a senha do tocador.
- A tela de filmes é escura, com menu lateral, um destaque no topo (o filme mais novo, com sinopse de um `.txt` de mesmo nome) e fileiras de capas, uma para cada pasta; um toque abre o VLC no Android; no computador o filme passa na própria tela, com "Abrir no VLC" como segunda opção. No Wi-Fi de casa ou pelo Tailscale. A capa é uma imagem com o nome do filme, ou uma cena tirada com `ffmpeg`.
- A tela Conectores mostra os links de uso (o do Tailscale e o do Wi-Fi de casa), lidos a cada visita, com botão de copiar.
- As fotos só aparecem pelo Tailscale, não para outras pessoas num Wi-Fi compartilhado.

Instalar: copie `web/painel.js`, `web/controle.js`, `web/series.js`, `web/capas.js` e `web/icone-*.png` para `~/naspro/`, `pm2 start ~/naspro/painel.js --name painel`, `pm2 save`. O tocador precisa de `ND_BASEURL=/musicas` (já está no `tocador.sh`).

Dentro do tocador, o botão **Início** abre a tela inicial por cima, sem parar a música.

**Controle remoto** (`/controle`, botão na tela inicial): um botão redondo (volume, anterior, próxima, tocar/pausar), capa e nome da música e uma busca, para o tocador que estiver aberto. No Wi-Fi de casa ou pelo Tailscale.

**Instalar como app** (se quiser): no Chrome do celular, ⋮ → Adicionar à tela inicial; no computador, ⋮ → Transmitir, salvar e compartilhar → Instalar página como app.

**Dashboard** (botão no topo): temperatura da bateria, carga, tomada, saúde da bateria, espaço, memória, tempo ligado, programas e acervo, atualizado a cada 30 segundos.

**Capa e dados:** coloque `<nome do filme>.jpg` (capa), `-fundo.jpg` (fundo) e `.json` (`nota`, `classificacao`, `duracao`, `genero`, `sinopse`) ao lado do filme no Drive ou em `~/naspro/info/`.

## Filmes e séries

Toque na capa para ver a sinopse e depois assistir. Uma pasta com episódios (`S01E02`, `1x02`, `Temporada 1`, ou dentro de uma pasta `Séries`) abre a lista de episódios e continua de onde parou. Guarde as séries dentro da pasta de filmes. O VLC guarda a própria posição.
