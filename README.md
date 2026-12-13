# QuizForge — AI-Powered Study & Assessment Platform

> Turn lecture PDFs, Word documents, Markdown, or raw study notes into structured, anti-cheat practice tests, confidence-weighted diagnostics, and spaced-repetition flashcards.

- **Live Demo (Vercel):** [Live Demo (Vercel)](https://your-quizforge-app.vercel.app)
- **Backend Health Endpoint (Render):** [Backend Health Endpoint (Render)](https://your-quizforge-api.onrender.com/api/health)

---

## Key Features

### Multi-Source AI Generation
- **3 Flexible Input Modes:** Generate quizzes from a **Topic** prompt, pasted **Lecture Notes**, or uploaded **Documents** (`.pdf`, `.docx`, `.txt`, `.md` up to `5 MB`) parsed strictly in volatile RAM via `multer.memoryStorage()` and truncated safely to `25,000` characters.
- **4 Question Formats:** Supports **MCQ Only**, **True / False**, **Fill in the Blanks**, and **Mixed** mode (`~60%` MCQ, `~20%` True/False, `~20%` Fill-in-the-Blank).
- **1 to 120 Questions with Batch Chunking:** Requests above `20` questions are automatically chunked into sequential batches with global deduplication so large mock exams remain accurate and non-repetitive.
- **Timed Exam Mode:** Optional `5`, `10`, or `15` minute countdown timers with low-time warnings and automatic submission at `00:00`.

### Security & Anti-Cheat Architecture
- **JWT Auth & Password Hashing:** Email/password registration and login using `bcryptjs` (`10` salt rounds) and `7`-day JWT tokens (`protect` middleware), plus a 1-click **Demo Student** sandbox (`demo@quizforge.app`).
- **Zero Answer Leakage (`sanitizeQuizForClient`):** `POST /api/quizzes/generate`, `GET /api/quizzes/:id/retake`, and `GET /api/quizzes/public/:slug` strip `correctIndex`, `acceptedAnswers`, and `explanation` before returning quiz payloads to the browser.
- **Server-Side Grading & Shuffling:** Answers are graded strictly server-side; MCQ options are Fisher-Yates shuffled server-side with `correctIndex` remapped to eliminate answer-position bias.
- **Rate Limiting & Proxy Hardening:** `express-rate-limit` protects AI quiz generation (`10` req / 15 min), AI Tutor (`40` req / 15 min), support tickets (`5` req / 15 min), and the support assistant (`30` req / 15 min) behind Render's reverse proxy (`trust proxy = 1`).

### Metacognition & Spaced Repetition
- **Confidence-Weighted Scoring:** Tag every answer as **Low (Guessing)**, **Medium (Fairly Sure)**, or **High (Certain)** to separate lucky guesses from true mastery.
- **Misconception Bank & Remediation Drills:** Tracks questions missed with **High** confidence across quizzes and generates targeted drills from those blind spots.
- **Daily Due Review Queue:** Spaced-repetition queue surfacing missed and overdue questions (`> 3` days) for instant active-recall grading.
- **Topic Analytics & 3D Flashcards:** Tag-level accuracy breakdown sorted weakest-first, plus a keyboard-navigable (`Space`, `←`, `→`) 3D-flip Flashcard Vault.

### Collaboration, Support & UX Polish
- **Shareable Public Quizzes & Guest Leaderboards:** Generate public `/play/:slug` (or `/share/:slug`) links so classmates can compete on a leaderboard without signing up.
- **Contextual Ask AI Tutor:** Interactive follow-up study coaching right inside Answer Review for any missed or confusing question.
- **Customer Support & Data Portability:** MongoDB-backed Help Center (`/support`), floating AI Help Assistant + Quick Ticket widget, About Us (`/about`), Terms & Data Safeguard Policy (`/terms`), and 1-click JSON user data export (`GET /api/auth/export-data`).
- **Flagship Study UX:** KaTeX math (`$...$`) & fenced code rendering, browser speech read-aloud, crash-safe `localStorage` quiz auto-save + `F` to flag questions, printable review export, `Ctrl + K` command palette, custom SVG cartoon or uploaded photo avatars, Light / Dark mode, `framer-motion` transitions, and toggleable Web Audio UI sound effects.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 6, React Router, Tailwind CSS v4, Axios, Framer Motion, KaTeX (`react-katex`), Lucide React, Canvas Confetti |
| **Backend** | Node.js (ES Modules), Express 4, Multer (`memoryStorage`), `pdf-parse`, Mammoth, `bcryptjs`, `jsonwebtoken`, `express-rate-limit` |
| **Database** | MongoDB & Mongoose 8 (`User`, `Quiz`, `SupportTicket` schemas) |
| **AI Engine** | Google Gen AI SDK (`@google/genai`) with structured JSON `responseSchema` (`gemini-3.5-flash-lite` / `gemini-2.5-flash`) |
| **Testing** | Node.js built-in Test Runner (`node:test`, `node:assert/strict`) & native `fetch` |

---

## System Architecture

```text
+---------------------------+        HTTPS / JSON + JWT        +-------------------------------+
|   React Client (Vercel)   | <------------------------------> |  Express REST API (Render)    |
|  - Vite + Tailwind CSS v4 |   VITE_API_URL -> /api/*         |  - trust proxy = 1            |
|  - Framer Motion + KaTeX  |                                  |  - Multi-origin CORS          |
|  - Crash-Safe Auto-Save   |                                  |  - Rate Limiters & JWT Auth   |
+---------------------------+                                  +---------------+---------------+
                                                                               |
                                             +---------------------------------+---------------------------------+
                                             |                                                                   |
                                             v                                                                   v
                        +-----------------------------------------+                         +---------------------------------+
                        |  In-Memory Parser & Gemini Batch Engine |                         |     MongoDB Atlas (Mongoose)    |
                        |  - Multer RAM buffer (.pdf/.docx/.md)   |                         |  - Users & Study Streaks        |
                        |  - 20-Q batch chunking & deduplication  |                         |  - Quizzes, Attempts & Tags     |
                        |  - Fisher-Yates shuffle & sanitization  |                         |  - Public Leaderboards          |
                        +-----------------------------------------+                         |  - Support Tickets & Replies    |
                                                                                            +---------------------------------+
```

---

## Local Setup & Environment Variables

### Prerequisites
- **Node.js** `>= 20.x` (required for built-in `fetch` and `node --test`)
- **MongoDB** (local `mongodb://localhost:27017/quizforge` or MongoDB Atlas connection string)
- **Google Gemini API Key** from Google AI Studio

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/quizforge.git
cd quizforge
```

### 2. Configure & Run Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
```

Edit `server/.env` with your local/Atlas values:
```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/quizforge
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
JWT_SECRET=your_super_secret_jwt_key_change_in_production
CLIENT_URL=http://localhost:5173
```

Start the backend dev server and run the automated test suite:
```bash
npm run dev      # http://localhost:5000
npm test         # Runs node --test tests/*.test.js
```

### 3. Configure & Run Frontend (`client/`)
Open a second terminal:
```bash
cd client
cp .env.example .env
npm install
npm run dev      # http://localhost:5173
```

---

## Deployment Guide (GitHub → Render → Vercel)

### 1. Backend on Render (`server/`)
1. Create a **New Web Service** on Render connected to your GitHub repository.
2. Set **Root Directory** to `server`.
3. **Build Command:** `npm install`
4. **Start Command:** `npm start` (`node src/index.js`)
5. **Health Check Path:** `/api/health`
6. Add environment variables in Render:
   - `MONGODB_URI` (your MongoDB Atlas URI)
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (`gemini-3.5-flash-lite` or `gemini-2.5-flash`)
   - `JWT_SECRET` (strong random secret)
   - `CLIENT_URL` (`https://your-quizforge-app.vercel.app,http://localhost:5173`)

### 2. Frontend on Vercel (`client/`)
1. Import the same GitHub repository in Vercel.
2. Set **Root Directory** to `client` (uses Vite preset automatically + [`client/vercel.json`](client/vercel.json) SPA catch-all rewrite).
3. Add environment variable in Vercel:
   - `VITE_API_URL` = `https://your-quizforge-api.onrender.com/api`
4. Deploy and copy the live `.vercel.app` URL back into Render's `CLIENT_URL` environment variable.
