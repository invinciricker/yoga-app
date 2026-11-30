# Owner's setup: what to click, phase by phase

Written by Claude chat for Ricky, 16 Nov 2026. Only you can do these: they need your accounts. Each block takes 5 to 20 minutes. Button names on these websites change; if one does not match, send a screenshot to Claude and ask where it went.

Keep one private note (a password manager, or a note on your phone, **not** a file in this repository) with what you create here.

## Do today, whatever the phase

1. **Start the Google Play developer account**: `docs/PLAY-STORE.md`, steps 1 and 2. The identity check takes days, so it should be running while the app is built.
2. **Ask Maria** for: a portrait photo; two or three sentences about herself; her class days, times and place; how people should contact her (WhatsApp, Instagram…); and three to five lesson videos uploaded to **YouTube** as "Unlisted" or "Public", with the links.
3. **Ask around for testers**: 12 people at least, 15 to 20 is safer, with Android phones and a Gmail address, willing to keep the app installed for two weeks. Maria's students are perfect.

## Before Phase 0

1. **Switch on GitHub Pages.** On github.com open `yoga-app` → Settings → Pages → under "Build and deployment", set Source to **GitHub Actions**.
2. **Create an Expo account** at expo.dev (free; signing up with GitHub is fine). Note your **account name** (the username in the top corner).
3. **Create the Expo project.** On expo.dev: Projects → Create a project → name it `yoga-app`. On the project's page, find the **ID** (a long code with dashes; it also appears inside a suggested command `eas init --id …`). Copy it.
4. **Create a token for the robots.** expo.dev → your account settings → Access tokens → Create token → name it `github` → copy the token now (it is shown once).
5. **Give the token to GitHub.** github.com → `yoga-app` → Settings → Secrets and variables → Actions → New repository secret → Name: `EXPO_TOKEN` → paste → Add secret.
6. Start the Phase 0 session with the message in `docs/PLAN.md`, giving the account name and the project ID.

**Installing the preview app later** (the Phase 0 pull request repeats this): open the link on the Summary page of the Android build run. Open it on your Android phone → Install. Android will ask to allow your browser to install apps: allow it for this once. If "Play Protect" warns that it does not know the developer, choose "Install anyway": that developer is you.

## Before Phase 2

Nothing to set up. But Maria's page shows sample text until her real details are in: send them with the "adding content" message in `docs/PLAN.md`.

## Before Phase 9: Supabase

Rewritten by Claude chat on 30 Nov 2026 for the Supabase of that day, and done that morning with Claude in the owner's Chrome (project `yoga-app`, address `https://dcmtloxhhlfddjigaemt.supabase.co`). Kept here in case it must be done again. About 15 minutes, easier on a computer. Free plan: never enter a card.

1. **Account.** supabase.com → **Start your project** → **Continue with GitHub** (your `invinciricker` account) → accept.
2. **Project.** **New project**. If it asks for an organization first: name it `Yoga with Maria`, plan **Free**. Then:
   - Project name: `yoga-app`.
   - Database password: **Generate a password**, then copy it into your private note. The app never needs it, but you cannot see it again.
   - Region: the form shows the general region "Europe". Click **Need a specific region?** and choose **West EU (Paris)** (the general "Europe" may put the data in London or Zurich, outside the EU). If Paris is missing, choose **Central EU (Frankfurt)**.
   - Data access: keep **Enable Data API** ticked. Leave **Grant API access to new tables automatically** and **Enable RLS on new tables automatically** unticked: the database file gives every right itself and switches the row rules on itself.
   - **Create new project**. Wait about two minutes, until the project page is ready.
3. **Let the app give itself a random number.** **Authentication** → **Sign In / Providers** → switch on **Allow anonymous sign-ins** → **Save**. Leave **Allow new users to sign up** on: switching it off also blocks the anonymous sign-ins. It is harmless: an account that is not in the teachers list can do no more than an anonymous one.
4. **Keep internet addresses out of the database.** **Authentication** → **Audit Logs**: **Write audit logs to the database** must be **off**. It is off on a new project (30 Nov 2026); if it is on, switch it off → **Save changes**. (The privacy page promises that addresses are only kept in Supabase's short-lived logs.)
5. **Create the tables.** **SQL Editor** → **New query**. In another tab, open the file `supabase/migrations/20261116000000_init.sql` on GitHub, press **Raw**, select everything, copy. Paste it in the query → **Run**. Supabase warns "Potential issue detected: this query includes destructive operations", because the file takes default rights back before giving the right ones: click **Run query** (on a new project it only creates things). It should then say "Success. No rows returned". If it says something "already exists", stop and tell Claude.
6. **A teacher sign-in for you**, to test. **Authentication** → **Users** → **Add user** → **Create new user** → your email, a password (keep it in your note), leave **Auto confirm user?** ticked → **Create user**.
7. **Make it a teacher.** **SQL Editor** → **New query** → paste this line, with your email between the quotes → **Run**:
   ```sql
   insert into public.teachers (user_id) select id from auth.users where email = 'you@example.com';
   ```
   It should say that 1 row was affected. If it says 0, the email does not match the one in step 6 exactly.
8. **Copy two public values.** Press **Connect** at the top of the project page (or **Project Settings**): copy the **Project URL** (`https://….supabase.co`) and the **publishable** key (`sb_publishable_…`; under **Project Settings → API Keys**). These two are public by design and go into the app. Never paste a **secret** key (`sb_secret_…`) or the database password into a chat or the repository.
9. Start the Phase 9 session with both values, as `docs/PLAN.md` shows.

**For Maria**, whenever she is ready: steps 6 and 7 again, with her email and a password you give her privately. If she ever forgets it: **Authentication** → **Users** → her line → delete the user, then steps 6 and 7 again with a new password.

## Before Phase 10: the final name, then Firebase

1. **Decide the app's name and package name** (`docs/PLAN.md`, "Decisions waiting"). After this step they are fixed.
2. **Firebase.** console.firebase.google.com → use an existing project or Add project → name `yoga-app` → Google Analytics: **off**.
3. In the project: Add app → Android → package name: the final one (for example `com.yogawithmaria.app`) → Register. Skip the remaining wizard steps. Then Add app → Android again with the same name ending in `.preview`.
4. Project settings (the gear) → General → download **google-services.json** (one file covers both apps).
5. **Give the file to Expo.** expo.dev → project `yoga-app` → Environment variables → Add: name `GOOGLE_SERVICES_JSON`, type **File**, upload the file, visibility "Secret", environments: all. Do not put this file in the repository.
6. **The notification key.** Firebase → Project settings → Service accounts → Generate new private key → a `.json` file downloads. expo.dev → project → Credentials → Android → choose the application identifier → "FCM V1 service account key" → upload it. Do the same for the `.preview` identifier. Then delete the downloaded file from your device.
7. **Two values for GitHub.** `yoga-app` → Settings → Secrets and variables → Actions:
   - Secrets → New repository secret → `SUPABASE_SECRET_KEY` → the **secret** key from Supabase (Project Settings → API keys).
   - Variables tab → New repository variable → `NOTIFY_TIMEZONE` → for example `Europe/Paris` (the zone where most of the students live).
8. Start the Phase 10 session with the final name and package.

## Before Phase 11: Google Play

Everything is in `docs/PLAY-STORE.md`.

## If a key leaks

A key pasted in a chat, a screenshot or a commit is burnt. Replace it: Expo → Access tokens → revoke and create a new one, then update the GitHub secret. Supabase → Project Settings → API Keys → create a new secret key, put it in the GitHub secret, then delete the old one. The publishable key and the project address are public by design and need no care.
