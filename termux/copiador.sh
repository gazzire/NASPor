#!/data/data/com.termux/files/usr/bin/bash
# Copies the Drive folder SERVIDOR to the phone every 5 minutes, or at once when asked (one way: Drive -> phone).
# Optional music filter (rclone --filter-from format): ~/naspro/musicas.filtro
# Usage: copiador.sh        loop forever
#        copiador.sh once   single pass
REMOTO="musica:SERVIDOR"
LOCAL="$HOME/SERVIDOR"
FILTRO="$HOME/naspro/musicas.filtro"
MAX_APAGAR=50          # more removals than this: copy only, delete nothing
MIN_LIVRE_KB=5242880   # keep 5 GB free
MAX_CALOR=42           # battery degrees Celsius
PEDIDO="$HOME/naspro/atualizar-agora"   # created by the "Atualizar do Drive" button
OCUPADO="$HOME/naspro/copiando"         # exists while a pass is running

log() { echo "$(date '+%d/%m %H:%M') $*"; }

calor() {
  timeout 15 termux-battery-status 2>/dev/null | grep -o '"temperature": *[0-9]*' | grep -o '[0-9]*$'
}

sincronizar() { # folder, extra rclone options
  local pasta=$1; shift
  local livre t apagar
  livre=$(df -Pk "$HOME" | awk 'NR==2{print $4}')
  [ "$livre" -gt "$MIN_LIVRE_KB" ] || { log "Pouco espaco livre: $pasta nao copiada."; return 1; }
  t=$(calor)
  [ -z "$t" ] || [ "$t" -lt "$MAX_CALOR" ] || { log "Bateria a $t C: copia pausada."; return 1; }
  apagar=$(rclone sync "$REMOTO/$pasta" "$LOCAL/$pasta" "$@" --dry-run 2>&1 | grep -c "Skipped delete")
  if [ "$apagar" -gt "$MAX_APAGAR" ]; then
    log "ATENCAO: $apagar arquivos sumiram de $pasta. Nada foi apagado no celular."
    rclone copy "$REMOTO/$pasta" "$LOCAL/$pasta" "$@" --log-level ERROR
  else
    rclone sync "$REMOTO/$pasta" "$LOCAL/$pasta" "$@" --log-level ERROR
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
