# Home screen · [Português](home.pt-BR.md)

One address for the whole house: `http://PHONE-IP:8080` (use the Tailscale IP to have the same address anywhere).

- Real state of the phone, last Drive copy and connectors.
- Music opens inside it, under `/musicas`, with the player password.
- Movies are listed; watching them here is not ready yet.
- Photos are shown only through Tailscale, not to others on a shared Wi-Fi.

Install: copy `web/painel.js` to `~/naspro/`, `pm2 start ~/naspro/painel.js --name painel`, `pm2 save`. The player needs `ND_BASEURL=/musicas` (already in `tocador.sh`).

Inside the player, the **Início** button opens the home screen on top, without stopping the music.

**Dashboard** (button at the top): battery temperature, charge, charger, battery health, space, memory, uptime, running programs and library, refreshed every 30 seconds.
