# Mordomo no Telegram · [English](telegram.md)

- `/links`: endereços do tocador, em casa e fora, lidos na hora do pedido.
- `/status`: bateria, temperatura, espaço livre, programas ligados e última cópia do Drive.
- Responde somente a você, em conversa privada.

Instalar: crie o robô no [BotFather](https://t.me/BotFather), ponha `BOT_TOKEN` e `CHAT_ID` em `~/config.env`, instale `node-telegram-bot-api`, rode `pm2 start telegram/bot.js --name bot-servidor` e `pm2 save`. Teste sem internet com `node test.js` dentro de `telegram/`.

## Conversa com IA

`telegram/ai.js` é um segundo robô que responde perguntas pela [Groq](https://console.groq.com). Também responde somente a você. Acrescente `BOT_IA_TOKEN` e `GROQ_API_KEY` em `~/config.env`; `GROQ_MODEL` é opcional. O que você escreve para ele é enviado à Groq.

O menu do robô de IA também tem `/links`, `/musicas`, `/filmes` e `/fotos`, respondidos pelos arquivos do celular, sem usar a IA.

Se o endereço de casa mudar, o robô manda o novo para você (confere a cada 5 minutos).

`/atualizar` (nos dois robôs) copia do Drive na hora e avisa quando terminar.

`Controle RC` (no menu) responde com comandos clicáveis para pausar, continuar, avançar, parar e ver o que está tocando.
