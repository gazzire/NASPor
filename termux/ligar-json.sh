#!/data/data/com.termux/files/usr/bin/bash
# Liga o Drive (le tudo e cria as pastas) usando o JSON do cliente; apaga a copia no celular ao sair.
termux-wake-lock
F="$HOME/drive-cliente.json"
trap 'rm -f "$F"' EXIT
campo() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["installed"][sys.argv[2]])' "$F" "$1"; }
ID=$(campo client_id) && SEGREDO=$(campo client_secret) || { echo "Arquivo invalido."; exit 1; }
rclone config create musica drive scope=drive.readonly,drive.file client_id="$ID" client_secret="$SEGREDO" >/dev/null || exit 1
echo "Drive ligado. Preparando as pastas..."
bash "$HOME/preparar-drive.sh" && echo "PRONTO."
