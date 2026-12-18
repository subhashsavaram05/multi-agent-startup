# NextGents – AI Startup Intelligence Platform

NextGents is a full-stack multi-agent startup evaluation platform powered by five independent specialist AI agents and a central Coordinator Agent using the official `@google/genai` SDK (`ai.interactions.create`), Express, SQLite (`node:sqlite`), React, and Tailwind CSS.

## Architecture

- **Backend (`server.ts`, `server/`)**:
  - `server/config.ts`: Environment configuration (`GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_PATH`, `PORT`).
  - `server/database/db.ts`: SQLite persistence (`startups`, `agent_runs`, `final_reports`).
  - `server/schemas/startup.ts`: Zod runtime validation schemas for request payloads, all 5 agent JSON outputs, and the 21-section Coordinator report.
  - `server/services/geminiService.ts`: Server-side `@google/genai` Interactions API wrapper with exponential backoff retries, timeouts, and schema correction.
  - `server/agents/`: Five specialist agents (`marketResearch.ts`, `customerResearch.ts`, `productOperations.ts`, `salesMarketing.ts`, `financialRisk.ts`).
  - `server/coordinator/coordinator.ts`: Orchestrates idea structuring, concurrent 5-agent execution, cross-agent contradiction auditing, targeted refinement passes, and 21-section report synthesis.
- **Frontend (`src/`)**:
  - Landing page with interactive 5-agent + Coordinator architecture diagram and validated startup idea intake.
  - Live orchestration progress view polling `/api/startup/:startupId`.
  - SaaS Intelligence Dashboard with Executive Overview, 21-section expandable report, 11 interactive SVG/CSS visualizations, 5 individual agent tabs, clickable MVP Prototype Preview, and PDF/CSV/JSON exports.

## Setup & Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (copy `.env.example` to `.env` or set in AI Studio Secrets):
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   GEMINI_MODEL="gemini-4-hydrogen"
   DATABASE_PATH="./nextgents.db"
   ```

3. Start the full-stack development server (port 3000):
   ```bash
   npm run dev
   ```

4. Build for production and start:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Testing Instructions

### Type-Checking & Production Build
```bash
npm run lint
npm run build
```

### Backend API Verification
1. Check server health and Gemini configuration:
   ```bash
   curl http://localhost:3000/api/health
   ```
2. Submit a startup analysis:
   ```bash
   curl -X POST http://localhost:3000/api/startup/analyze \
     -H "Content-Type: application/json" \
     -d '{"idea":"Automated compliance logging and predictive compressor alerts for independent pharmacies.","industry":"HealthTech","targetLocation":"United States","budget":"$25,000"}'
   ```
3. Poll status, specialist agents, and consolidated report using the returned `startupId`:
   ```bash
   curl http://localhost:3000/api/startup/<startupId>
   curl http://localhost:3000/api/startup/<startupId>/agents
   curl http://localhost:3000/api/startup/<startupId>/report
   ```
