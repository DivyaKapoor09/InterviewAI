# MockMate

Interview practice with 12 roles, 360 questions, instant scoring, a face-to-face interview room, progress report, leaderboard and admin panel.
React + Vite, Node + Express, MongoDB.

## Run it (VS Code terminal)

1. Install Node.js 20.11 or newer.
2. Get MongoDB, either one:
   - **Local:** install MongoDB Community Server and keep it running.
   - **Cloud (free):** create a cluster on MongoDB Atlas and copy its connection string.
3. Copy `server/.env.example` to `server/.env`. Set `MONGO_URI`, a long random `JWT_SECRET`, and your own `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
4. In the project folder:

       npm run setup
       npm start

5. Open http://localhost:5000 in Chrome or Edge.

Sign in with the admin email and password to see the Admin page. Questions load into the database on first start.

### While editing code
Run `npm run dev` inside `server`, and `npm run dev` inside `client` (opens on http://localhost:5173). After changing the client, run `npm run setup` again for the single-server version.

## How scoring works
Rule based, offline, no API key: key points covered (70), detail (20), clarity and examples (10).
It matches words, not meaning. A correct answer in very different words can score low, and a wrong answer using the right words can score high.
Edit keywords from Admin > Questions. `/` separates alternatives, for example `colour/color`.

## Face-to-face room
- The interviewer is an animated illustration with the browser's built-in voice. The voice depends on your computer.
- Speech-to-text needs Chrome or Edge and an internet connection; the browser may send audio to its speech service. Typing always works.
- Camera video is only shown to you. It is not recorded or uploaded, and body language is not scored.
- Camera and microphone work on `localhost` or HTTPS only.

## Folders
    server/data/      question bank, one file per role: level|question|model answer|keywords
    server/scoring.js scoring rules
    server/index.js   API
    client/src/pages  screens
    client/src/components/Interviewer.jsx  the animated interviewer

Note: the question files seed the database once. Later edits are made in the Admin page.
