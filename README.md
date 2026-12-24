# Solobrook

Win the work. Do the work. Get paid. One app for freelancers, on the web, iPhone and Android.

## Run it

```
npm install
npx expo start
```

Press `w` for the web, `a` for an Android emulator, `i` for an iPhone simulator.

## Check it

```
npm run typecheck
npm test
npm run build:web
```

## Where things are

- `src/app` – one file for each screen
- `src/app/c` – the client's page behind a private link
- `src/app/view` – the same pages, as a preview for you
- `src/lib` – money maths, proposal drafts, scope guard, command bar (no screens, fully tested)
- `src/store.ts` – all data and every change to it, with undo
- `src/ui` – buttons, sheets, the waterline
- `src/theme.ts` – colours and type, light and dark

## Going live

Accounts, client links and AI writing need a Supabase project and a few settings. See [SETUP.md](SETUP.md). Without them the app still works fully on one device.

To try all of it on your own computer: `npm run try` in one window and `npm run try:web` in another. Any email works, and the code is always 123456.

- `supabase/migrations` – the database and its security rules
- `supabase/functions/ai` – the AI writing, with the monthly limit
- `web/worker.js` – hosting, and link previews for WhatsApp and email
- `src/lib/share.ts` – the only place that decides what a client can see

Icons: Phosphor (MIT). Font: Mona Sans (OFL).
