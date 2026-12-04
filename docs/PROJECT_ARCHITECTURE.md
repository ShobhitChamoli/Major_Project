# System Architecture — The Self-Securing Codebase

## 1. Architectural Overview

**The Self-Securing Codebase** is a production-grade, hybrid AI-assisted security analysis and evaluation platform. It investigates whether conventional static application security testing (SAST) tools are sufficient for scanning AI-generated code, and whether adding an LLM-driven security reasoning layer improves vulnerability detection accuracy, reduces false positives, and provides context-aware remediations.

```mermaid
graph TD
    Client[Web Frontend / React + TS + Vite] -->|HTTPS / REST API| API[FastAPI API Gateway]
    
    subgraph Core Platform
        API --> Auth[Auth & RBAC Module]
        API --> ProjMgr[Project & Repository Service]
        API --> ScanOrch[Scan Orchestrator Service]
        API --> EvalEngine[Evaluation & Research Engine]
        API --> ReportGen[Report Generator Service]
    end

    ScanOrch -->|Publish Jobs| Celery[Celery Task Queue]
    Celery -->|Store State| Redis[(Redis Broker & Cache)]
    
    subgraph Worker & Analysis Layer
        Celery Worker Task --> Ingest[Ingestion & Sandbox Engine]
        Ingest --> SAST[SAST Analyzer Adapters]
        SAST -->|Bandit| Bandit[Bandit Runner (Docker/Process)]
        SAST -->|Semgrep| Semgrep[Semgrep Runner (Docker/Process)]
        SAST -->|CodeQL| CodeQL[CodeQL Runner (Docker/CLI)]
        
        SAST --> Norm[Finding Normalizer & Deduplicator]
        Norm --> Correlator[Finding Correlation Engine]
        Correlator --> LLMReason[LLM Security Reasoning Engine]
        LLMReason --> Provider[LLM Provider Abstraction (Gemini/OpenAI/Claude)]
    end

    Worker Task --> Database[(PostgreSQL Database)]
    API --> Database
```

---

## 2. Monorepo Organization

The system is structured as a clean monorepo to ensure modularity, separation of concerns, and ease of Docker containerization.

```text
major_project/
├── frontend/                     # Modern React + TypeScript + Vite SPA
│   ├── src/
│   │   ├── app/                  # Router & application setup
│   │   ├── components/           # Reusable UI elements (shadcn/ui layout, buttons, charts)
│   │   ├── features/             # Feature-based modular slices
│   │   │   ├── auth/             # Authentication & user profile
│   │   │   ├── dashboard/        # Main security dashboard & overview metrics
│   │   │   ├── projects/         # Project & repository workspace management
│   │   │   ├── scans/            # Scan execution, orchestration tracker & stage visualizer
│   │   │   ├── findings/         # Vulnerability detail view, code viewer, diff & patch UI
│   │   │   ├── datasets/         # Ground truth dataset management & sample catalog
│   │   │   ├── experiments/      # Research experiment setup, baseline vs hybrid runs
│   │   │   ├── evaluation/       # Precision, Recall, F1, FPR/FNR comparison graphs
│   │   │   └── reports/          # Report generation (HTML, PDF, JSON exports)
│   │   ├── hooks/                # React custom hooks (queries, state)
│   │   ├── lib/                  # Utilities, API client (Axios/Fetch), helpers
│   │   ├── services/             # API service interfaces
│   │   └── types/                # TypeScript interfaces & Zod schemas
│   └── package.json
│
├── backend/                      # FastAPI Python Application
│   ├── app/
│   │   ├── api/                  # REST API v1 endpoints
│   │   ├── core/                 # App configuration, security tokens, logging, exceptions
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── schemas/              # Pydantic v2 schemas for API requests & responses
│   │   ├── repositories/         # Database persistence repository layer
│   │   ├── services/             # Core business logic services
│   │   ├── analyzers/            # SAST Adapters (Bandit, Semgrep, CodeQL)
│   │   │   ├── base.py           # Abstract Base Analyzer Interface
│   │   │   ├── bandit.py         # Bandit SAST Adapter
│   │   │   ├── semgrep.py        # Semgrep SAST Adapter
│   │   │   └── codeql.py         # CodeQL SAST Adapter
│   │   ├── llm/                  # Structured LLM reasoning engine
│   │   │   ├── base.py           # Abstract Base LLM Provider Interface
│   │   │   ├── gemini.py         # Google Gemini Provider Adapter
│   │   │   ├── prompts.py        # Structured Security Review System Prompts
│   │   │   └── taxonomy.py       # AI-Specific Insecure Coding Pattern Taxonomy
│   │   ├── workers/              # Celery background tasks & scan workflows
│   │   ├── evaluation/           # Quantitative evaluation engine (Precision/Recall/F1)
│   │   ├── reports/              # HTML/PDF/JSON report generator
│   │   └── security/             # Ingestion sandbox, path sanitization, threat defenses
│   ├── alembic/                  # Database migration scripts
│   └── requirements.txt
│
├── analyzer-workers/             # Docker sandbox environment scripts & tools
├── datasets/                     # Raw & benchmark dataset samples for research
├── experiments/                  # Experiment configuration snapshots & raw results
├── reports/                      # Generated scan & evaluation reports
├── docs/                         # Architecture, Research & API documentation
├── docker-compose.yml            # Local orchestration for Frontend, Backend, DB, Redis, Worker
└── README.md
```

---

## 3. Core Subsystem Architecture

### 3.1 Ingestion & Sandboxing Subsystem
- **Input Types**: Single file (.py, .js, .ts), Multiple files, ZIP archives, Git repository URLs.
- **Sanitization & Security**:
  - Validates file paths, enforces file size limits (max 50MB per zip, max 5MB per source file).
  - Sanitizes relative paths to prevent Zip Slip and directory traversal attacks.
  - Ignores untrusted binary/executable files, `node_modules`, `.git`, `venv`, `__pycache__`.
  - Calculates SHA-256 hashes for files and commit snapshots.
  - Source files are kept strictly isolated in read-only workspace mounts during analysis.

### 3.2 Static Analyzer Layer (SAST Adapters)
- Implements `BaseAnalyzer` interface outputting a **Normalized Finding Schema**.
- **Bandit Adapter**: Executes Python AST vulnerability checks (e.g., B105, B108, B608).
- **Semgrep Adapter**: Executes semantic rulesets targeting Python, JavaScript, and TypeScript.
- **CodeQL Adapter**: Executes CodeQL CLI queries for deep dataflow and taint analysis.
- Stores both raw analyzer outputs (SARIF / JSON) and normalized internal findings.

### 3.3 Finding Intelligence & Correlation Engine
- **Deduplication**: Hashes normalized parameters (`file_path`, `start_line`, `rule_id`/`cwe`, `analyzer_name`) to eliminate identical duplicate findings across scans.
- **Correlation**: Groups overlapping findings from multiple analyzers (e.g., Bandit `hardcoded_password` + Semgrep `sql-injection`) into unified high-level Security Issues.
- **CWE & CVSS Engine**: Validates CWE IDs against a versioned internal mapping catalog and calculates CVSS v3.1 vector estimates.

### 3.4 LLM Security Reasoning Layer
- **Role**: Serves as a reasoning and correlation layer over source code context + static analysis findings.
- **Input Context**: Source code snippet + surrounding context lines + SAST findings + detected metadata.
- **Structured Pydantic Output**: Enforces strict JSON schema validation.
- **AI-Specific Pattern Taxonomy**: Classifies insecure AI coding practices (e.g., retained placeholder credentials, disabled TLS verification, unsafe query concatenation, missing error handling around crypto APIs).
- **Hallucination Control**: Requires exact line references and evidence citations; flags findings as `INSUFFICIENT_EVIDENCE` if context is lacking.
- **Prompt Injection Defense**: Strictly isolates untrusted source code data from system instructions using explicit boundary framing.

### 3.5 Evaluation & Research Engine
- Executes reproducible benchmarks on labeled dataset samples.
- Compares standalone baseline tools (Bandit, Semgrep, CodeQL) against the **Hybrid (SAST + LLM)** system.
- Computes metrics: Precision, Recall, F1 Score, False Positive Rate (FPR), False Negative Rate (FNR), and Wall-Clock Detection Time.
- Tracks experiment metadata (analyzer versions, LLM provider model, prompt template version, temperature, system configuration, timestamp, git SHA).

---

## 4. Entity-Relationship & Database Design

The PostgreSQL database relies on UUID primary keys, normalized schema design, Alembic migrations, and index optimizations on querying keys (`project_id`, `scan_id`, `severity`, `cwe_id`, `file_path`).

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ REPOSITORIES : connects
    PROJECTS ||--o{ SCANS : triggers
    SCANS ||--o{ SCAN_STAGES : tracks
    SCANS ||--o{ ANALYZER_RUNS : executes
    SCANS ||--o{ NORMALIZED_FINDINGS : generates
    NORMALIZED_FINDINGS ||--o{ LLM_REVIEWS : analyzes
    NORMALIZED_FINDINGS ||--o{ REVIEW_DECISIONS : receives
    DATASETS ||--o{ DATASET_SAMPLES : contains
    DATASET_SAMPLES ||--o{ GROUND_TRUTH_LABELS : tagged_with
    EXPERIMENTS ||--o{ EXPERIMENT_RUNS : conducts
    EXPERIMENT_RUNS ||--o{ EXPERIMENT_RESULTS : records
```

---

## 5. Technology Stack Summary

| Layer | Technologies |
|---|---|
| **Frontend Framework** | React 18+, TypeScript 5+, Vite |
| **Styling & UI** | Tailwind CSS v3, shadcn/ui, Lucide Icons |
| **State & Data Fetching** | TanStack Query v5, React Hook Form, Zod |
| **Data Visualization** | Recharts |
| **Backend API** | Python 3.11+, FastAPI, Pydantic v2 |
| **Database & ORM** | PostgreSQL 16, SQLAlchemy 2.0 (Async/Sync), Alembic |
| **Queue & Caching** | Redis 7, Celery 5.3 |
| **SAST Scanners** | Bandit, Semgrep, CodeQL CLI |
| **LLM Provider Integration** | Google Gemini API (with extensible adapter for OpenAI/Claude) |
| **Reporting Engine** | Jinja2 (HTML), WeasyPrint / ReportLab (PDF), Standard JSON |
| **Containerization** | Docker, Docker Compose |
