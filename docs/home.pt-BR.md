# Tela inicial · [English](home.md)

Um endereço só para a casa: `http://IP-DO-CELULAR:8080` (use o IP do Tailscale para ter o mesmo endereço em qualquer lugar).

- Estado real do celular, última cópia do Drive e conectores.
- As músicas abrem por dentro dela, em `/musicas`, com a senha do tocador.
- Os filmes aparecem em lista; assistir por ela ainda não está pronto.
- As fotos só aparecem pelo Tailscale, não para outras pessoas num Wi-Fi compartilhado.

Instalar: copie `web/painel.js` para `~/naspro/`, `pm2 start ~/naspro/painel.js --name painel`, `pm2 save`. O tocador precisa de `ND_BASEURL=/musicas` (já está no `tocador.sh`).

Dentro do tocador, o botão **Início** abre a tela inicial por cima, sem parar a música.
