# Telegram butler · [Português](telegram.pt-BR.md)

- `/links`: player addresses at home and away, read at the moment you ask.
- `/status`: battery, temperature, free space, running programs and last Drive copy.
- Answers only you, in a private chat.

Setup: create a bot with [BotFather](https://t.me/BotFather), put `BOT_TOKEN` and `CHAT_ID` in `~/config.env`, install `node-telegram-bot-api`, then `pm2 start telegram/bot.js --name bot-servidor` and `pm2 save`. Test offline with `node test.js` inside `telegram/`.

## AI chat

`telegram/ai.js` is a second bot that answers your questions through [Groq](https://console.groq.com). It also answers only you. Add `BOT_IA_TOKEN` and `GROQ_API_KEY` to `~/config.env`; `GROQ_MODEL` is optional. What you write to it is sent to Groq.

The AI bot menu also has `/links`, `/musicas`, `/filmes` and `/fotos`, answered from the files on the phone, without using the AI.

If the home address changes, the bot sends you the new one (checked every 5 minutes).

`/atualizar` (in both bots) copies from Drive at once and tells you when it is done.

`Controle RC` (menu) answers with tappable commands to pause, continue, skip, stop and ask what is playing.
