#!/data/data/com.termux/files/usr/bin/bash
# Copies the Drive folder SERVIDOR to the phone every 5 minutes, or at once when asked (one way: Drive -> phone).
# A folder that is a link (kept in the shared storage) is different: what you delete or add on the
# phone stays that way. New files still arrive, and what you delete on Drive is deleted on the phone.
# Optional music filter (rclone --filter-from format): ~/naspro/musicas.filtro
# Usage: copiador.sh        loop forever
#        copiador.sh once   single pass
REMOTO="${NASPRO_REMOTO:-musica:SERVIDOR}"
LOCAL="$HOME/SERVIDOR"
FILTRO="$HOME/naspro/musicas.filtro"
# Android shared storage refuses : ? * | < > " in names; rclone swaps them for look-alikes.
NOMES="Slash,InvalidUtf8,Dot,Colon,Question,Asterisk,Pipe,LtGt,DoubleQuote,BackSlash"
MAX_APAGAR=50          # more removals than this: copy only, delete nothing
MIN_LIVRE_KB=5242880   # keep 5 GB free
MAX_CALOR=42           # battery degrees Celsius
PEDIDO="$HOME/naspro/atualizar-agora"   # created by the "Atualizar do Drive" button
OCUPADO="$HOME/naspro/copiando"         # exists while a pass is running

log() { echo "$(date '+%d/%m %H:%M') $*"; }

calor() {
  timeout 15 termux-battery-status 2>/dev/null | grep -o '"temperature": *[0-9]*' | grep -o '[0-9]*$'
}

# Only what the phone has not received yet, so a file deleted there does not come back.
receber() { # folder, destination, filter options
  local lista="$HOME/naspro/ja-baixados-$1.txt" remoto
  remoto=$(rclone lsf -R --files-only "$REMOTO/$1" "${@:3}") || return 1
  touch "$lista"
  grep -vxF -f "$lista" <<<"$remoto" > "$lista.novos"
  if grep -q . "$lista.novos"; then
    rclone copy "$REMOTO/$1" "$2" --files-from-raw "$lista.novos" --local-encoding "$NOMES" --log-level ERROR
  fi
  # What left the Drive leaves the phone too. Files you put on the phone are not in the list.
  # An empty answer or too many removals at once: delete nothing.
  grep -vxF -f <(echo "$remoto") "$lista" > "$lista.sumiram"
  if [ -n "$remoto" ] && [ -s "$lista.sumiram" ] && [ "$(wc -l < "$lista.sumiram")" -le "$MAX_APAGAR" ]; then
    rclone delete "$2" --files-from-raw "$lista.sumiram" --local-encoding "$NOMES" --log-level ERROR
    rclone rmdirs "$2" --leave-root --log-level ERROR
  elif [ -s "$lista.sumiram" ]; then
    log "ATENCAO: muitos arquivos sumiram de $1. Nada foi apagado no celular."
  fi
  rm -f "$lista.sumiram"
  # Remember what arrived; forget what left the Drive, so it can be sent again.
  {
    grep -xF -f "$lista" <<<"$remoto"
    rclone lsf -R --files-only "$2" --local-encoding "$NOMES" | grep -xF -f "$lista.novos"
  } | sort -u > "$lista.tmp"
  mv "$lista.tmp" "$lista"
  rm -f "$lista.novos"
}

sincronizar() { # folder, extra rclone options
  local pasta=$1; shift
  local livre t apagar destino="$LOCAL/$pasta"
  livre=$(df -Pk "$HOME" | awk 'NR==2{print $4}')
  [ "$livre" -gt "$MIN_LIVRE_KB" ] || { log "Pouco espaco livre: $pasta nao copiada."; return 1; }
  t=$(calor)
  [ -z "$t" ] || [ "$t" -lt "$MAX_CALOR" ] || { log "Bateria a $t C: copia pausada."; return 1; }
  # A link means the folder lives in the shared storage, where the Files app can see it.
  if [ -L "$destino" ]; then
    destino=$(readlink -f "$destino")
    [ -n "$destino" ] && [ -d "$destino" ] || { log "Pasta de $pasta fora do ar."; return 1; }
    receber "$pasta" "$destino" "$@"
    return
  fi
  apagar=$(rclone sync "$REMOTO/$pasta" "$destino" "$@" --dry-run 2>&1 | grep -c "Skipped delete")
  if [ "$apagar" -gt "$MAX_APAGAR" ]; then
    log "ATENCAO: $apagar arquivos sumiram de $pasta. Nada foi apagado no celular."
    rclone copy "$REMOTO/$pasta" "$destino" "$@" --log-level ERROR
  else
    rclone sync "$REMOTO/$pasta" "$destino" "$@" --log-level ERROR
  fi
}

passada() {
  local pastas pasta
  pastas=$(rclone lsf --dirs-only "$REMOTO") || { log "Drive inacessivel. Nada mudou no celular."; return 1; }
  while IFS= read -r pasta; do
    pasta=${pasta%/}
    case "${pasta,,}" in
      music*|músic*) if [ -f "$FILTRO" ]; then sincronizar "$pasta" --filter-from "$FILTRO"; else sincronizar "$pasta"; fi ;;
      imag*|foto*|photo*|fi*lme*|movie*|video*) sincronizar "$pasta" ;;
    esac </dev/null
  done <<<"$pastas"
  # Covers for new movies (needs TMDB_KEY in ~/config.env).
  [ -f "$HOME/naspro/capas.js" ] && node "$HOME/naspro/capas.js" </dev/null
  log "Passada concluida."
}

if [ "$1" = once ]; then passada; exit; fi
termux-wake-lock
while :; do
  rm -f "$PEDIDO"
  touch "$OCUPADO"
  passada
  rm -f "$OCUPADO"
  for _ in $(seq 30); do [ -f "$PEDIDO" ] && break; sleep 10; done
done
