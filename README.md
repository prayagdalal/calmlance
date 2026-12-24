# Calmlance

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
- `src/app/view` – what clients see
- `src/lib` – money maths, proposal drafts, scope guard, command bar (no screens, fully tested)
- `src/store.ts` – all data and every change to it, with undo
- `src/ui` – buttons, sheets, the waterline
- `src/theme.ts` – colours and type, light and dark

## Not connected yet

- **Accounts and sync.** Data is saved on the device only, so client pages can be previewed but not shared by link.
- **AI writing.** Proposals are drafted by rules on the device. Set `EXPO_PUBLIC_AI_URL` to a server that answers `POST /draft` and the app will use it. Never put an AI key in the app.
- **Voice notes, receipt scanning and file uploads.**

Icons: Phosphor (MIT). Font: Mona Sans (OFL).
