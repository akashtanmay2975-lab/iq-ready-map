# Q-READY MAP

**Quantum readiness network map for supply chains.** Q-READY MAP helps procurement, security and supplier teams find quantum-vulnerable data flows, rank migration priorities, collect readiness evidence, and simulate how PQC upgrades reduce downstream exposure.

Built for **35/35 specified technology-stack items**, with a FastAPI + NetworkX backend and a React + TypeScript + Vite + Tailwind + Cytoscape.js frontend. The synthetic demo network is labelled and works without an external database.

**Live demo:** https://q-ready-map.vercel.app

---

## Quick start

### 1. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API: `http://localhost:8000`
- Health: `http://localhost:8000/api/health`
- Swagger: `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to `http://localhost:8000`. If the backend is offline, the labelled 8-partner synthetic network is used automatically.

Choose a demo role on the login screen:

| Role | Demo profile | Access |
| --- | --- | --- |
| Procurement | Ava Chen | Dashboard, evidence, network, risk, standards, profile |
| Security | Marcus Silva | Dashboard, evidence, network, risk, alerts, standards, profile |
| Admin | Priya Raman | Full workspace including alerts |
| Partner | Daniel Okoro | Dashboard, network, standards, profile |

Authentication is demo-only and persisted in `localStorage`; replace `AuthContext` with SSO/OIDC for production.

---

## Live deployment

The public demo runs as one Vercel Services project with two independently built services:

- **App:** https://q-ready-map.vercel.app
- **API health:** https://q-ready-map.vercel.app/api/health
- **API docs:** https://q-ready-map.vercel.app/docs

`vercel.json` routes `/api/*` to the FastAPI service and every other path to the Vite single-page app. Redeploy production with:

```bash
npx vercel pull --yes --environment production
npx vercel deploy --prod --yes
```

The serverless backend keeps the labelled demo stores in memory. Seeded records are recreated on cold starts, but writes such as new evidence submissions are not durable across function instances or restarts. Email and Slack delivery remain simulated. The optional LLM explanation uses its deterministic fallback unless `OPENAI_API_KEY` is configured.

---

## What is implemented

- **Command dashboard** — live partner counts, exposure ratio, readiness, confidence, priority ranking and NIST snapshot.
- **Evidence intake** — 3-step controlled wizard, readiness/confidence/risk preview, file chips, API submission with a clearly labelled demo fallback.
- **Cytoscape network map** — risk-coloured nodes and supply edges, search, zoom, fit, four layouts, partner inspector, downstream exposure and what-if upgrades.
- **Risk register** — normalized 0–100 risk index, filters, search, sorting, simulations and direct assessment links.
- **Alerts** — email/Slack dispatch UI, threshold preview, role restriction and live FastAPI endpoint.
- **Standards library** — FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA), migration timeline and procurement checklist.
- **Role-based UI** — protected routes, navigation filtering and an access-restricted screen.
- **Optional LLM explanations** — GPT-4o-mini via `OPENAI_API_KEY`, with a deterministic fallback when unset.
- **Backend services** — FastAPI, Pydantic, NetworkX graph analysis, in-memory demo stores, email/Slack alert simulation, optional LLM route.
- **Delivery** — Dockerfiles, Compose, Kubernetes manifests and GitHub Actions CI.

### Readiness and risk model

Readiness starts from the algorithm family, then adjusts for key size, evidence type and freshness:

```
readiness = algorithm base + key adjustment + evidence bonus + freshness bonus
```

The normalized business risk index is:

```
risk = (100 - readiness) × (record lifetime / 30)
     × (flow criticality / 10) × (migration difficulty / 100)
```

Risk levels: **Critical** < 50% readiness, **High** 50–69%, **Medium** 70–84%, **Low** 85%+. Recommendations map to NIST FIPS 203/204/205. Every score is shown with its evidence confidence.

---

## Validation

```bash
cd backend
source venv/bin/activate
pytest tests -q

cd ../frontend
npm run typecheck
npm run build
```

The checked-in build passes TypeScript strict mode and the production Vite build. The backend suite covers health, partner upsert, evidence, assessments, ranking, graph propagation and alert dispatch (9 tests). An automated headless-browser walkthrough covered login, dashboard, network selection/simulation, risk simulation, evidence submission, profile tabs, standards, alerts, role guards and a 390 px mobile viewport.

The production Vercel deployment was verified with public API checks and a browser walkthrough covering the live-API badge, dashboard, network map, what-if simulation, a live evidence submission, SPA deep-link reloads and a 390 px mobile viewport, with no console or network errors.

---

## Project layout

```
q-ready-map/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, demo data, network graph
│   │   ├── api/v1/routes.py        # partners, evidence, assessments, NetworkX, alerts
│   │   ├── api/v1/llm/routes.py    # optional GPT-4o-mini explanations
│   │   ├── models/                 # Pydantic models
│   │   └── services/llm_service.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/                  # dashboard, evidence, network, risk, alerts, standards, profile
│   │   ├── components/             # auth, layout, shared UI, icons
│   │   ├── lib/                    # API client, risk model, graph helpers
│   │   ├── data/demo.ts            # labelled synthetic network
│   │   └── types/
│   ├── package.json
│   └── vite.config.ts
├── infra/
│   ├── docker/                     # backend + frontend images, nginx config
│   └── k8s/deployment.yaml
├── .github/workflows/ci-cd.yml
├── docker-compose.yml
├── vercel.json                     # Vercel Services: Vite frontend + FastAPI backend
├── .vercelignore
└── README.md
```

---

## Docker Compose

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- PostgreSQL and Redis are provisioned for parity with production. The demo
  backend currently uses in-memory stores and can be migrated to these services
  without changing the API contract.

## Optional environment

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | frontend | Override the `/api` API base (for example, a deployed API URL) |
| `OPENAI_API_KEY` | backend | Enable GPT-4o-mini explanations; otherwise fallback text is used |
| `DATABASE_URL` | backend | PostgreSQL connection string for a production persistence adapter |
| `REDIS_URL` | backend | Redis connection string for a production cache adapter |
| `S3_BUCKET` | backend | Evidence object storage bucket |

## Scope and honesty notes

- The public deployment uses Vercel serverless functions; the demo backend's in-memory stores are not durable across cold starts.
- The demo network is **synthetic**. Partner names and values are labelled as demo data in the UI.
- Email and Slack dispatch is simulated in the public demo. No outbound message is sent.
- The optional LLM route never blocks core scoring; it falls back to deterministic text.
- Prepared for the Q-READY MAP challenge brief and NIST FIPS 203/204/205 alignment.
