# Taskora — Collaborative Project Management Platform

Taskora combines the tactile fluidity of Trello Kanban boards (swimlanes, WIP limits, cover colors, quick-add) with structured Asana-style views (List, Calendar, Timeline), real-time Firestore sync, AI-assisted Smart Add & weekly summaries, productivity timers/recurrence/dependencies, and installable PWA offline caching.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, `@dnd-kit`, `chart.js`, `canvas-confetti`, `lucide-react`, `vite-plugin-pwa`
- **Backend / Database**: Firebase Authentication (Google Sign-In + Email/Password), Cloud Firestore real-time listeners, and Express / Vercel serverless API (`/api/ai`) using `@google/genai`

---

## 1. Environment Variables
Copy `.env.example` to `.env` for local development, and configure the same keys on Vercel:
- **Server-side only**:
  - `GEMINI_API_KEY`: Gemini API key used exclusively inside `/api/ai.ts` (never exposed to browser code)
  - `APP_URL`: Hosted application URL
- **Client Web SDK (`VITE_*`)** (also falls back to `firebase-applet-config.json` when present):
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`
  - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`

---

## 2. Firebase Setup
1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. **Authentication**:
   - Go to **Authentication → Sign-in method** and enable **Google** and **Email/Password**.
   - Under **Authentication → Settings → Authorized domains**, add `localhost` and your production domain (e.g. `taskora-app.vercel.app`).
3. **Cloud Firestore**:
   - Ensure Firestore is created in your project and deploy security rules and composite indexes:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase use <your-project-id>
     firebase deploy --only firestore:rules,firestore:indexes
     ```

---

## 3. Local Development
```bash
npm install
cp .env.example .env
# Fill in GEMINI_API_KEY and VITE_FIREBASE_* variables in .env
npm run dev
```

---

## 4. Deploying to Vercel via GitHub
1. Push your repository to GitHub (`node_modules/`, `dist/`, and `.env*` are ignored via `.gitignore`).
2. Import the repository in [Vercel](https://vercel.com/new) — `vercel.json` routes `/api/*` to serverless functions (`api/ai.ts`) and all other paths to `index.html`.
3. Add `GEMINI_API_KEY` and all `VITE_FIREBASE_*` environment variables under **Project Settings → Environment Variables**.
4. Deploy, copy your `.vercel.app` domain, and add it to **Firebase Console → Authentication → Settings → Authorized domains**.

> **Note on static-only hosts (e.g. GitHub Pages):** Core Firebase client features, offline PWA caching, and CSV/PDF exports work on static hosts, but `/api/ai` (Smart Add & AI Weekly Summary) requires a Node/serverless runtime such as Vercel or `server.ts`.

---

## 5. Required Firestore Composite Indexes (`firestore.indexes.json`)
- `projects`: `memberIds` (`ARRAY_CONTAINS`) + `updatedAt` (`DESC`)
- `columns`: `projectId` (`ASC`) + `order` (`ASC`)
- `tasks`: `projectId` (`ASC`) + `columnId` (`ASC`) + `order` (`ASC`)
- `tasks`: `projectId` (`ASC`) + `dueDate` (`ASC`)
- `comments`: `projectId` (`ASC`) + `taskId` (`ASC`) + `createdAt` (`ASC`)
- `activity`: `projectId` (`ASC`) + `createdAt` (`DESC`)
- `notifications`: `recipientUid` (`ASC`) + `createdAt` (`DESC`)
- `invites`: `projectId` (`ASC`) + `status` (`ASC`) + `createdAt` (`DESC`)

---

## 6. Post-Deploy Verification Checklist
- [ ] Google Sign-In & Email registration/login work on the production domain.
- [ ] Light, Dark, and Auto themes switch immediately and persist across reloads with no flash.
- [ ] Sample Project ("Taskora Q2 Launch") loads cleanly without writing sample data to Firestore.
- [ ] Smart Add and AI Weekly Summary work cleanly via `/api/ai` when `GEMINI_API_KEY` is configured.
- [ ] Drag-and-drop, assignee swimlanes, WIP limits, recurring tasks, dependencies, and live time tracking persist cleanly.
- [ ] Invites with expiry links, role matrix, live presence avatars, and `?share=<token>` read-only boards work end to end.
- [ ] CSV export, print-to-PDF export, and PWA manifest/install prompt function smoothly across 320px–1440px.

