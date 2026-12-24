#!/data/data/com.termux/files/usr/bin/bash
# Cria SERVIDOR/{MUSIC,IMAGEM,FILMES} so o que faltar. Rodar varias vezes nao duplica.
# Uso: preparar-drive.sh [raiz]   (padrao: musica:)
RAIZ="${1:-musica:}"
[[ "$RAIZ" == *: || "$RAIZ" == */ ]] || RAIZ="$RAIZ/"

# Para tudo se nao conseguir listar, para nunca criar pasta repetida.
listar() { rclone lsf --dirs-only "$1" || { echo "Nao consegui ler o Drive. Nada foi criado." >&2; exit 1; }; }
criar() { rclone mkdir "$1" || { echo "Nao consegui criar $1" >&2; exit 1; }; echo "criada: $2"; }

topo=$(listar "$RAIZ") || exit 1
base=$(grep -i -m1 -x 'servidor/' <<<"$topo"); base=${base%/}
[ -n "$base" ] || { base=SERVIDOR; criar "$RAIZ$base" "$base"; }

dentro=$(listar "$RAIZ$base") || exit 1
garantir() { # nome-padrao  nomes-aceitos
  local achada; achada=$(grep -i -m1 -E "^($2)[^/]*/$" <<<"$dentro")
  if [ -n "$achada" ]; then echo "ja existe: ${achada%/}"; else criar "$RAIZ$base/$1" "$base/$1"; fi
}
garantir MUSIC  'music|músic'
garantir IMAGEM 'imag|foto|photo'
garantir FILMES 'fi+lme|movie|video|vídeo'
