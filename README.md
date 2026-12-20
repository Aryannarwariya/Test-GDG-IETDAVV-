# GDG IET-DAVV Shortlisting Test

A lightweight Node.js + Express quiz app with a working 5-question dummy quiz, duplicate-email prevention, tab-switch tracking, and automatic **Demo Mode** (in-memory storage) when Google Sheets is not configured.

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser.

- **Demo Submissions & Cheat Logs:** `http://localhost:3000/submissions` (available in Demo Mode only)
- **Health Check:** `http://localhost:3000/health`

## Customize the Quiz

- Edit the `DUMMY_QUESTIONS` array in `public/script.js` to change questions, options, and answers.
- Set `RESTRICT_TO_IETDAVV = true` in `public/script.js` to restrict attempts to `@ietdavv.edu.in` student emails.

## Connect Google Sheets (Optional)

Set the `GOOGLE_SCRIPT_URL` environment variable to your Google Apps Script Web App `/exec` URL (deployed with access set to **Anyone**):

```bash
GOOGLE_SCRIPT_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec" npm start
```

If `GOOGLE_SCRIPT_URL` is unset or unreachable, the server automatically falls back to in-memory Demo Mode.

## Deploy for a Live Link (Render)

1. Push this repository to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) linked to the repo.
3. Set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Optionally add `GOOGLE_SCRIPT_URL` in Render's Environment Variables.
