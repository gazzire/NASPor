#!/data/data/com.termux/files/usr/bin/bash
# Starts the music player (Navidrome) on the whole home network, port 4533.
export ND_ENABLEINSIGHTSCOLLECTOR=false
export ND_SCANSCHEDULE="@every 15m"
export ND_BASEURL=/musicas   # web/painel.js shows it under the same address
pasta=$(find "$HOME/SERVIDOR" -mindepth 1 -maxdepth 1 \( -type d -o -type l \) -iname 'music*' | head -1)
exec navidrome --musicfolder "${pasta:-$HOME/SERVIDOR/MUSIC}" --datafolder "$HOME/naspro/dados" --address 0.0.0.0 --port 4533
