# Controle remoto pelo Telegram · [English](remote.md)

Deixe o tocador aberto (computador ou celular) e escreva no robô de IA: `toca Pink Floyd`, `toca The Wall`, `toca qualquer coisa`, `pausa`, `continua`, `para`, `próxima`, `anterior`, `mais alto`, `mais baixo`, `o que está tocando?`.

- Sem segunda página: o `web/painel.js` coloca o `web/controle.js` dentro do tocador que você já usa.
- Com mais de um tocador aberto, obedece o último em que você mexeu.
- Atualize a página do tocador uma vez depois de instalar. O navegador pode exigir um clique na página antes de soltar o som.
- Os comandos vêm do robô no celular ou da tela de controle remoto (`/controle`), no Wi-Fi de casa ou pelo Tailscale.
