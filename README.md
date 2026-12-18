# NextGents – AI Startup Intelligence Platform

NextGents is a full-stack multi-agent startup evaluation platform with cleanly separated **frontend** and **backend** workspaces, powered by five independent specialist AI agents and a central Coordinator Agent (`@google/genai` + NVIDIA NIM fallback), Express, Supabase PostgreSQL (`pg`), React, Vite, and Tailwind CSS.

## Repository Structure

```text
multi-agent-startup/
├── frontend/                   # Standalone React + Vite + Tailwind SPA
│   ├── index.html
│   ├── public/
│   ├── src/                    # UI screens, components, API client, types
│   ├── vite.config.ts          # Dev proxy (/api -> backend) & build config
│   ├── tsconfig.json
│   ├── .env.example            # VITE_API_BASE_URL, VITE_BACKEND_PROXY_TARGET
│   └── package.json
├── backend/                    # Standalone Express + PostgreSQL + AI API server
│   ├── src/
│   │   ├── index.ts            # Express server entry point, CORS, routes
│   │   ├── config.ts           # Environment configuration
│   │   ├── agents/             # 5 specialist AI agents
│   │   ├── coordinator/        # Orchestration, audit, refinement, synthesis
│   │   ├── database/           # Supabase PostgreSQL pool & queries
│   │   ├── schemas/            # Zod schemas
│   │   └── services/           # Analysis, LLM multi-key routing, markdown
│   ├── tsconfig.json
│   ├── .env.example            # DATABASE_URL, GEMINI_API_KEY*, NVIDIA_API_KEY, CORS_ORIGIN
│   └── package.json
├── package.json                # npm workspaces orchestrator
└── README.md
```

## Setup & Running Locally

1. **Install dependencies (links both workspaces):**
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Configure environment variables:**
   - Copy `backend/.env.example` → `backend/.env` and set `DATABASE_URL` and your AI keys (`GEMINI_API_KEY`, optional `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3`, `NVIDIA_API_KEY`).
   - Optionally copy `frontend/.env.example` → `frontend/.env` (leave `VITE_API_BASE_URL` blank for local dev).

3. **Run both frontend and backend in development:**
   ```bash
   npm run dev
   ```
   Or run them independently in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

4. **Type-check & build for production:**
   ```bash
   npm run lint
   npm run build
   ```

5. **Run production backend:**
   ```bash
   NODE_ENV=production npm start
   ```
   - **Separate hosting:** Deploy `frontend/dist` to any static host (Vercel, Netlify, Cloudflare Pages) with `VITE_API_BASE_URL` pointing to your deployed backend, and set `CORS_ORIGIN` on the backend.
   - **Single-host deployment:** With `NODE_ENV=production`, the backend automatically serves `frontend/dist` if present (or set `FRONTEND_DIST_DIR`).
