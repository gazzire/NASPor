# Telegram butler · [Português](telegram.pt-BR.md)

- `/links`: player addresses at home and away, read at the moment you ask.
- `/status`: battery, temperature, free space, running programs and last Drive copy.
- Answers only you, in a private chat.

Setup: create a bot with [BotFather](https://t.me/BotFather), put `BOT_TOKEN` and `CHAT_ID` in `~/config.env`, install `node-telegram-bot-api`, then `pm2 start telegram/bot.js --name bot-servidor` and `pm2 save`. Test offline with `node test.js` inside `telegram/`.
