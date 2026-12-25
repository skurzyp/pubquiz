# Homemade Pub Quiz

Describe a group of friends, let Claude write a pub quiz for them, adjust it, then run it from one screen while teams answer on paper cards.

## Run it

You need Node 22 or newer and a Claude subscription.

```sh
claude          # once: log in with your subscription
npm install
npm run dev     # http://localhost:3000
```

Questions are written with your local Claude login. `ANTHROPIC_API_KEY` is ignored on purpose, so nothing is billed to the API.

## The evening

1. **New quiz**: who is playing, how hard, how many categories, how many of them music or film.
2. **Review**: edit anything directly, or collect requests (new subject, swap, feedback) and send them to the agent together. Repeat as often as you like. *Undo last pass* brings the earlier version back.
3. **Watch the film clips.** The app checks that a video exists, not what happens in it.
4. **Mark as ready**, print the answer cards, press Play.

Every three categories, teams swap cards and mark each other's while the answers appear one click at a time. Scores are read out loud; the app doesn't track them. A closest-number tiebreaker comes last.

Music and film clips are streamed, so the screen needs internet.

## Language

The PL/ENG switch in the corner changes the app around the quiz and is remembered in a cookie. The questions, slides and answer cards keep the language chosen when the quiz was set up. App texts live in `src/components/admin/strings.ts`, Polish versions of server messages in `messages.ts` next to it.

## Settings (optional, in `.env.local`)

| Variable | Default |
|---|---|
| `QUIZ_WRITER_MODEL` | `claude-opus-5-6` |
| `QUIZ_CHECKER_MODEL` | `claude-sonnet-5-6` |
| `QUIZ_DATA_DIR` | `./data/quizzes` |

## How it is put together

- `src/lib/types.ts`: the shape of a quiz, shared by everything.
- `src/lib/deck.ts`: the running order of the slides, as pure functions.
- `src/lib/store.ts`: quizzes as JSON files. The only module that knows where they live.
- `src/lib/engine/`: plan, write, fact-check with web search, find clips, revise.
- `src/components/admin`, `play`, `cards`: the three faces of the app.
- `src/components/motion`: all animation, with anime.js. It stays still for people who ask for reduced motion.
- `public/dither`: the dithered artwork, drawn by `node scripts/dither.mjs`.

Checks: `npm test`, `npm run typecheck`, `npm run build`.

## Before hosting it on Vercel

- Keep writing quizzes on your own computer and host only the playing. The engine starts a local Claude Code process and works for minutes in the background, which doesn't suit serverless functions, and a personal subscription may not power an app offered to other people.
- Reimplement `src/lib/store.ts` on hosted storage, such as Vercel Blob.
- Add a login: at the moment anyone who can open the app can see the answers and change quizzes.
