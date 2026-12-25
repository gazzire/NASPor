# Home screen · [Português](home.pt-BR.md)

One address for the whole house: `http://PHONE-IP:8080` (use the Tailscale IP to have the same address anywhere).

- A warning appears only when something is wrong; the readings are in the dashboard.
- Music opens inside it, under `/musicas`, with the player password.
- The movie screen is dark, with a side menu, a highlight on top (the newest movie, with synopsis from a `.txt` of the same name) and rows of covers, one for each folder; a tap opens VLC on Android; on a computer the movie plays in the page, with "Abrir no VLC" as a second choice. On the home Wi-Fi or through Tailscale. The cover is an image with the movie's name, or a scene taken with `ffmpeg`.
- The Connectors screen shows the links to use (the Tailscale one and the home Wi-Fi one), read at each visit, with a copy button.
- Photos are shown only through Tailscale, not to others on a shared Wi-Fi.

Install: copy `web/painel.js`, `web/controle.js`, `web/series.js`, `web/capas.js` and `web/icone-*.png` to `~/naspro/`, `pm2 start ~/naspro/painel.js --name painel`, `pm2 save`. The player needs `ND_BASEURL=/musicas` (already in `tocador.sh`).

Inside the player, the **Início** button opens the home screen on top, without stopping the music.

**Remote control** (`/controle`, button on the home screen): a round button (volume, previous, next, play/pause), cover and song name and a search box, for the player that is open. On the home Wi-Fi or through Tailscale.

**Install as an app** (optional): in Chrome on the phone, ⋮ → Add to Home screen; on a computer, ⋮ → Cast, save and share → Install page as app.

**Dashboard** (button at the top): battery temperature, charge, charger, battery health, space, memory, uptime, running programs and library, refreshed every 30 seconds.

**Cover and data:** put `<movie name>.jpg` (cover), `-fundo.jpg` (background) and `.json` (`nota`, `classificacao`, `duracao`, `genero`, `sinopse`) next to the movie on the Drive or in `~/naspro/info/`.

## Movies and series

Tap a cover to see the synopsis, then play. A folder with episodes (`S01E02`, `1x02`, `Temporada 1`, or inside a `Séries` folder) opens the episode list and resumes where you stopped. Keep series inside the movies folder. VLC keeps its own position.
