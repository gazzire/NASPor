# Ligar o Google Drive (opcional) · [English](drive.md)

Use a sua própria chave do Google: nada passa por outra pessoa.

1. No [Google Cloud](https://console.cloud.google.com/projectcreate), crie um projeto.
2. Ative a [API do Drive](https://console.cloud.google.com/apis/library/drive.googleapis.com).
3. Preencha a [identificação](https://console.cloud.google.com/auth/overview) e publique o app, para a ligação não vencer a cada 7 dias.
4. Crie um [cliente para computador](https://console.cloud.google.com/auth/clients) e baixe o arquivo JSON. Não mostre a ninguém.
5. Salve no celular como `~/drive-cliente.json` e rode `bash ~/ligar-json.sh` (os dois arquivos de `termux/` na pasta inicial).

A cópia do JSON no celular é apagada quando o script termina.
