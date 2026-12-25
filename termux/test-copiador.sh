#!/usr/bin/env bash
# Offline test of the linked-folder rules: a local folder plays the Drive, in a temporary HOME.
set -u
aqui=$(cd "$(dirname "$0")" && pwd)
t=$(mktemp -d); export HOME="$t/casa" NASPRO_REMOTO="$t/drive"
mkdir -p "$HOME/SERVIDOR" "$HOME/naspro" "$t/telefone" "$t/drive/FILMES/A" "$t/drive/FILMES/B x"
ln -s "$t/telefone" "$HOME/SERVIDOR/FILMES"
echo 1 > "$t/drive/FILMES/A/a.mp4"; echo 2 > "$t/drive/FILMES/B x/b.mp4"
passar() { bash "$aqui/copiador.sh" once >/dev/null; }
falhou() { echo "FALHOU: $1"; exit 1; }
passar; [ -f "$t/telefone/A/a.mp4" ] && [ "$(find "$t/telefone" -name b.mp4 | wc -l)" = 1 ] || falhou "nao chegou"
rm -r "$t/telefone/A"; mkdir -p "$t/telefone/Meu"; echo 3 > "$t/telefone/Meu/m.mp4"
passar; [ ! -e "$t/telefone/A/a.mp4" ] || falhou "apagado voltou"
[ -f "$t/telefone/Meu/m.mp4" ] || falhou "incluido sumiu"
rm -r "$t/drive/FILMES/A"; passar; mkdir -p "$t/drive/FILMES/A"; echo 1 > "$t/drive/FILMES/A/a.mp4"
passar; [ -f "$t/telefone/A/a.mp4" ] || falhou "reenviado nao chegou"
mkdir -p "$t/drive/FILMES/C"; echo 4 > "$t/drive/FILMES/C/c.mp4"; passar
rm -r "$t/drive/FILMES/C"; passar
[ ! -e "$t/telefone/C" ] || falhou "apagado no Drive ficou no celular"
[ -f "$t/telefone/Meu/m.mp4" ] && [ -f "$t/telefone/A/a.mp4" ] || falhou "apagou o que nao devia"
# Music filter also applies to a linked folder.
mkdir -p "$t/som" "$t/drive/MUSICAS/Sim" "$t/drive/MUSICAS/Nao"; ln -s "$t/som" "$HOME/SERVIDOR/MUSICAS"
echo 5 > "$t/drive/MUSICAS/Sim/s.mp3"; echo 6 > "$t/drive/MUSICAS/Nao/n.mp3"
printf '+ /Sim/**\n- *\n' > "$HOME/naspro/musicas.filtro"
passar; [ -f "$t/som/Sim/s.mp3" ] && [ ! -e "$t/som/Nao" ] || falhou "filtro de musicas"
rm -r "$t"; echo OK
