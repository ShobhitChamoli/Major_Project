# Implementation Plan — The Self-Securing Codebase

## Master Development Roadmap (12-Phase Roadmap)

This implementation plan outlines the 12-phase engineering roadmap for building **The Self-Securing Codebase — AI Code Vulnerability Reviewer**.

---

### Phase 1: Monorepo Foundation & Core Infrastructure
- **Objective**: Establish monorepo structure, FastAPI backend, React + TS + Vite frontend, PostgreSQL database schema with Alembic, Redis/Celery worker integration, JWT authentication, and Docker Compose orchestration.
- **Deliverables**:
  - FastAPI app initialization with CORS, router structure, global error handlers.
  - SQLAlchemy 2.0 ORM models for `users`, `projects`, `scans`, `findings`, `reports`.
  - Alembic initial migrations setup.
  - JWT auth API (`/auth/register`, `/auth/login`, `/auth/me`).
  - React + Vite SPA scaffold with Tailwind CSS, shadcn/ui theme configuration, and routing layout.
  - Docker Compose setup (`docker-compose.yml`) linking frontend, backend, postgres, redis, and celery worker.

### Phase 2: Project Workspace & Repository Management
- **Objective**: Implement project creation, management, Git repository linkage, snapshot indexing, and scan configuration.
- **Deliverables**:
  - Project CRUD API endpoints & frontend project management views.
  - Repository metadata indexing & branch tracking.
  - File tree browser & project settings configuration (excluded paths, active rulesets).

### Phase 3: Code Ingestion & Isolated Sandboxing Architecture
- **Objective**: Build safe ingestion handlers for single files, multi-file uploads, ZIP archives, and Git clone repository URLs with Docker sandbox isolation.
- **Deliverables**:
  - Ingestion service validating file sizes, path traversal protection, binary exclusion.
  - Temporary workspace sandbox generator (isolated read-only mount).
  - SHA-256 code hashing and project snapshot generation.

### Phase 4: Static Analysis Layer (SAST Adapters & Normalization)
- **Objective**: Implement unified `BaseAnalyzer` interface and integration adapters for Bandit, Semgrep, and CodeQL.
- **Deliverables**:
  - `BanditAnalyzer`, `SemgrepAnalyzer`, `CodeQLAnalyzer` adapters.
  - **Normalized Finding Format** converter preserving raw scanner SARIF/JSON.
  - Stage orchestration in Celery worker executing analyzers concurrently.

### Phase 5: Finding Intelligence Engine (Deduplication, Correlation, CWE & CVSS)
- **Objective**: Process raw normalized findings through deduplication, cross-analyzer correlation, CWE validation, and CVSS v3.1 calculation.
- **Deliverables**:
  - Deterministic deduplication engine.
  - Multi-analyzer correlation module.
  - CWE mapping catalog & CVSS v3.1 calculator service.

### Phase 6: LLM Security Reasoning Layer & AI Taxonomy
- **Objective**: Build LLM provider abstraction (Gemini primary API), structured Pydantic JSON review schema, evidence verification, and AI-specific insecure pattern classification.
- **Deliverables**:
  - `GeminiProvider` implementation with Pydantic output parser.
  - Prompt templates isolating source code data from system instructions.
  - AI-Specific Insecure Pattern Taxonomy catalog (20+ patterns).
  - Remediation & secure rewrite diff generator.

### Phase 7: Security Review & Audit Trail Workflow
- **Objective**: Develop human reviewer triage workflow for findings (Confirm, False Positive, Mark Fixed, Needs Review) with immutable audit logging.
- **Deliverables**:
  - Reviewer workflow API & vulnerability triage UI.
  - Interactive vulnerable code viewer with syntax highlighting and diff views.
  - Audit logging system tracking all human overrides and state changes.

### Phase 8: Multi-Format Report Generation Engine
- **Objective**: Implement automated report generation in HTML, PDF, and machine-readable JSON formats.
- **Deliverables**:
  - Jinja2 template-driven HTML report renderer.
  - PDF generation engine with executive summaries and detailed finding appendix.
  - Full scan result export in JSON format.

### Phase 9: Benchmark Dataset & Ground-Truth Management
- **Objective**: Create dedicated dataset curation subsystem for managing AI-generated and human-written code samples with ground-truth vulnerability labels.
- **Deliverables**:
  - Dataset sample management API & sample browser UI.
  - Ground-truth labeling tool for human security research tagging.
  - Dataset export/import format support.

### Phase 10: Quantitative Research Engine & Evaluation Dashboard
- **Objective**: Develop the core academic evaluation framework to run automated comparative benchmarks across tools and calculate statistical metrics.
- **Deliverables**:
  - Experiment execution runner (Bandit vs Semgrep vs CodeQL vs Hybrid System).
  - Metric computation engine calculating Precision, Recall, F1 Score, False Positive Rate (FPR), False Negative Rate (FNR), and Wall-Clock Detection Time.
  - Research evaluation dashboard with comparative charts (Recharts).

### Phase 11: Security Hardening, Defense & Observability
- **Objective**: Execute security audits, path traversal tests, prompt injection resistance testing, rate limiting, and structured logging.
- **Deliverables**:
  - Defense against prompt injection in scanned user repositories.
  - Rate limiting & request sanitization.
  - Structured JSON logging and background task monitoring.

### Phase 12: Research Reproducibility, Documentation & Final Integration
- **Objective**: Complete end-to-end integration, verify full acceptance workflow, document research methodology, and finalize demo state.
- **Deliverables**:
  - Complete end-to-end verification.
  - Reproducibility snapshot tooling for experiment configurations.
  - Updated system documentation, architecture diagrams, and research user guide.
