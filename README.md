# ReadReceipts

Private WhatsApp chat analytics with accounts, activation codes and a hidden admin panel.
Node + Express + MongoDB. Analysis runs in the user's browser; the engine code is stored encrypted and only sent to subscribers.

## Layout
- `server.js` entry, routes and security headers
- `src/lib.js` DB, sessions, crypto, TOTP. `src/routes/` auth, access (codes + engine), admin
- `public/` pages, CSS, JS. `private/admin.html|js` only served to a logged-in admin with 2FA on
- `engine.src.js` analysis code in plain text (NEVER commit). `private/engine.enc` encrypted copy (commit this)
- `scripts/` `setup-admin.js`, `encrypt-engine.js`

## 1. MongoDB Atlas
Create a free cluster, add a database user, allow network access (0.0.0.0/0 for Render's free tier), copy the connection string.

## 2. Local setup
```
npm install
cp .env.example .env      # fill MONGODB_URI, APP_SECRET, ENGINE_KEY, ADMIN_PATH
npm run build:engine      # creates private/engine.enc from engine.src.js
```
Make APP_SECRET and ENGINE_KEY long random strings (keep a backup of ENGINE_KEY).

## 3. Create the admin
Add `ADMIN_USER=dexter` and `ADMIN_PASS=<your password>` to `.env`, run `npm run setup`, then DELETE both lines.
Change the password after first login (it was shared in a chat).

## 4. Run locally
`npm run dev` then open http://localhost:3000
Log in as `dexter`, go to `/settings`, turn on 2FA, then open `/<ADMIN_PATH>`.
The admin page returns 404 until 2FA is on.

## 5. GitHub (private repo)
```
git init && git add . && git commit -m "ReadReceipts"
git branch -M main && git remote add origin <your-repo-url> && git push -u origin main
```
Check `git status` shows no `.env` and no `engine.src.js`.

## 6. Render
New > Blueprint (uses render.yaml) or New > Web Service: build `npm install`, start `node server.js`, health check `/health`.
Environment: `NODE_ENV=production`, `MONGODB_URI`, `ENGINE_KEY` (same as local), `ADMIN_PATH`, `APP_SECRET`.
Do not put ADMIN_PASS on Render. Free instances sleep when idle; use a paid plan for customers.

## Selling access
Admin > Codes: generate codes (shown once, stored hashed) and send them to buyers. Buyers redeem under Settings or on /app. Revoke any code or cancel a user's plan from the admin.

## Security notes
argon2id passwords, 7-day rotating-cookie sessions (httpOnly, secure, SameSite strict), custom-header CSRF check, rate limits, account lockout, CSP, audit log, admin 2FA. A paying user can still copy the decrypted engine from their own browser.

## Phone-friendly deploy (no terminal needed on your machine)
The server now builds `private/engine.enc` on first start (from `engine.src.js` + `ENGINE_KEY`) and creates the admin from `ADMIN_USER`/`ADMIN_PASS` if that user does not exist yet.
Keep the GitHub repo PRIVATE (it contains `engine.src.js`). Set ADMIN_PASS on Render for the first deploy only, then delete it.
