# Mordomo no Telegram · [English](telegram.md)

- `/links`: endereços do tocador, em casa e fora, lidos na hora do pedido.
- `/status`: bateria, temperatura, espaço livre, programas ligados e última cópia do Drive.
- Responde somente a você, em conversa privada.

Instalar: crie o robô no [BotFather](https://t.me/BotFather), ponha `BOT_TOKEN` e `CHAT_ID` em `~/config.env`, instale `node-telegram-bot-api`, rode `pm2 start telegram/bot.js --name bot-servidor` e `pm2 save`. Teste sem internet com `node test.js` dentro de `telegram/`.
