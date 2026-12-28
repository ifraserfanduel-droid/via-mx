# Checking the assistants

Ten everyday questions, sent the way the app sends them. Each answer is judged by what it did to the map: whether it added pins when it should not have, missed ones it should have added, made duplicates, or saved places without a note, source, icon, or tags.

The questions and what each one expects are in `scripts/ai-check/questions.mjs`. Results are saved in `.data/ai-check/`, which is not committed.

## Claude, automatically

Needs the `claude` command, signed in. It uses your Claude plan. It only runs against a local demo server, never your real maps.

```bash
npm run dev
npm run ai-check -- claude
```

`MODEL=…` picks a model, and `ONLY=open-today,duplicate` runs some of the questions. This mode also checks that the assistant called `start_request` first.

## ChatGPT, Gemini, Grok, or the Claude app

These can only reach the live server, so use a spare map with a few places on it, including at least one restaurant, cafe, or bar. Answers can change that map.

```bash
BASE_URL=https://via-mx.vercel.app VIA_MX_KEY=your-api-key MAP="Test map" npm run ai-check -- manual chatgpt
```

It shows each question for you to paste, waits, compares the map, and asks whether the written answer was right.

Tool calls cannot be seen in this mode. If an assistant does well on `find-explicit` but adds pins on `open-today`, it is probably not reading the rules: reconnect Via-MX in that app so it picks up the current tools, then try again.
