# Cópia automática e tocador · [English](auto-copy.md)

- O que você põe na pasta `SERVIDOR` do Drive chega ao celular em até 5 minutos.
- O que você tira do Drive sai do celular. Se mais de 50 arquivos sumirem de uma vez, nada é apagado.
- A cópia pausa com menos de 5 GB livres ou com a bateria a 42 °C ou mais.
- Sem internet, o celular continua tocando o que já tem.
- Tocador: `http://IP-DO-CELULAR:8080/musicas` em qualquer aparelho da casa. Crie a senha antes de passar o endereço.

Instalar: copie `copiador.sh` e `tocador.sh` para `~/naspro/`, rode `pm2 start` nos dois com `--interpreter bash` e depois `pm2 save`.

O botão **Atualizar do Drive**, na tela inicial, copia na hora.

## Capas dos filmes

Depois de cada cópia, `web/capas.js` busca capa, fundo e sinopse dos filmes novos no [TMDB](https://www.themoviedb.org). Coloque a sua `TMDB_KEY=...` em `~/config.env`; sem ela nada acontece. Uma imagem junto do filme no Drive tem preferência.

Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.

## Nota do IMDb

Quando chega um título novo, o [arquivo oficial de notas do IMDb](https://developer.imdb.com/non-commercial-datasets/) (uso pessoal, não comercial) é baixado e todas as notas são atualizadas. Information courtesy of IMDb (https://www.imdb.com). Used with permission.

## Filmes no app Arquivos

Para ver os filmes fora do Termux, mude-os para a memória comum e deixe um atalho: `mv ~/SERVIDOR/FILMES /storage/emulated/0/NASPro/Filmes && ln -s /storage/emulated/0/NASPro/Filmes ~/SERVIDOR/FILMES` (precisa de `termux-setup-storage`). A partir daí o celular manda nessa pasta: o que você apagar ou incluir no celular fica assim, os arquivos novos continuam chegando e o que você apagar no Drive é apagado no celular. O Drive nunca é alterado. O mesmo vale para as pastas de músicas e de fotos (`NASPro/Músicas`, `NASPro/Fotos`).
