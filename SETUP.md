# Going live

The app already runs on one device without any of this. These steps turn on accounts, syncing, client links and AI writing.

## 1. Supabase: accounts, data and files

1. Create a project at supabase.com.
2. Install the tool and link the project:
   ```
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
   This creates the tables, the security rules and the private file store.
3. **Authentication > Emails > Magic Link**: the app asks for a code, so the email must contain one. Use this as the body:
   ```
   <p>Your Solobrook code is <strong>{{ .Token }}</strong></p>
   ```
   Do the same for **Confirm signup**, which new people get.
4. **Authentication > SMTP**: add your own email sender before you invite anyone. The built-in one is only for testing and sends very few emails.

## 2. The app

```
cp .env.example .env
```

Fill in the project URL and the **publishable** (or anon) key from **Project settings > API keys**. Never use the secret or service key in the app.

## 3. The website and client links, on Cloudflare

1. Put the same URL and key in `vars` in `wrangler.jsonc`.
2. Set `EXPO_PUBLIC_SITE_URL` in `.env` to your address, for example `https://solobrook.app`.
3. Publish:
   ```
   npm run build:web
   npx wrangler deploy
   ```

## 4. AI writing

```
npx supabase secrets set ANTHROPIC_API_KEY=your-key
npx supabase functions deploy ai
```

Each person gets 40 AI drafts a month. To change that, edit `ai_limit()` in a new migration. Set a spending limit in the Claude Console too.

## 5. The phone apps

Expo Go opens most of the app. Voice notes need a real build, which you can make on your own computer with Android Studio installed:

```
npx expo run:android
```

## Try everything on your own computer first

`npm run try` starts a stand-in server with the real database rules. Any email works, and the code is always 123456.
