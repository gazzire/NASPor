# Home screen · [Português](home.pt-BR.md)

One address for the whole house: `http://PHONE-IP:8080` (use the Tailscale IP to have the same address anywhere).

- A warning appears only when something is wrong; the readings are in the dashboard.
- Music opens inside it, under `/musicas`, with the player password.
- Movies show as covers, in one row for each folder; a tap opens VLC (on a computer it downloads a `.m3u` for VLC). Only through Tailscale. The cover is an image with the movie's name, or a scene taken with `ffmpeg`.
- Photos are shown only through Tailscale, not to others on a shared Wi-Fi.

Install: copy `web/painel.js`, `web/controle.js` and `web/icone-*.png` to `~/naspro/`, `pm2 start ~/naspro/painel.js --name painel`, `pm2 save`. The player needs `ND_BASEURL=/musicas` (already in `tocador.sh`).

Inside the player, the **Início** button opens the home screen on top, without stopping the music.

**Remote control** (`/controle`, button on the home screen): play, pause, next, volume and artists for the player that is open. Only through Tailscale.

**Install as an app** (optional): in Chrome on the phone, ⋮ → Add to Home screen; on a computer, ⋮ → Cast, save and share → Install page as app.

**Dashboard** (button at the top): battery temperature, charge, charger, battery health, space, memory, uptime, running programs and library, refreshed every 30 seconds.
