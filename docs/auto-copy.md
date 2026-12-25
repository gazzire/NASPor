# Automatic copy and player · [Português](auto-copy.pt-BR.md)

- What you put in the Drive folder `SERVIDOR` reaches the phone within 5 minutes.
- What you remove from Drive is removed from the phone. If more than 50 files vanish at once, nothing is deleted.
- The copy pauses below 5 GB free or with the battery at 42 °C or more.
- Without internet, the phone keeps playing what it has.
- Player: `http://PHONE-IP:8080/musicas` from any device at home. Create its password before sharing the address.

Install: copy `copiador.sh` and `tocador.sh` to `~/naspro/`, then `pm2 start` both with `--interpreter bash` and run `pm2 save`.

The **Atualizar do Drive** button on the home screen copies at once.

## Movie covers

After each copy, `web/capas.js` fetches cover, background and synopsis for new movies from [TMDB](https://www.themoviedb.org). Add your own `TMDB_KEY=...` to `~/config.env`; without it nothing happens. A picture next to the movie in Drive wins.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## IMDb rating

When a new title arrives, the official [IMDb ratings file](https://developer.imdb.com/non-commercial-datasets/) (personal, non-commercial use) is downloaded and every rating is refreshed. Information courtesy of IMDb (https://www.imdb.com). Used with permission.

## Films in the Files app

To see the films outside Termux, move them to the shared storage and leave a link: `mv ~/SERVIDOR/FILMES /storage/emulated/0/NASPro/Filmes && ln -s /storage/emulated/0/NASPro/Filmes ~/SERVIDOR/FILMES` (needs `termux-setup-storage`). From then on the phone is in charge of that folder: what you delete or add on the phone stays that way, new files still arrive, and what you delete on Drive is deleted on the phone. Drive is never changed. The same works for the music and photo folders (`NASPro/Músicas`, `NASPro/Fotos`).
