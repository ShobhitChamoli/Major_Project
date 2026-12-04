# The Self-Securing Codebase — AI Code Vulnerability Reviewer

> **A 12-Month Academic Major Research & Engineering Platform**
> Investigating whether conventional Static Application Security Testing (SAST) tools are sufficient for AI-generated code, and evaluating an LLM-driven security reasoning layer for vulnerability detection, false positive reduction, and secure code remediations.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Recharts, Lucide Icons
- **Backend API**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PostgreSQL 16
- **Asynchronous Worker Queue**: Redis 7, Celery 5.3
- **SAST Analyzers**: Bandit, Semgrep, CodeQL CLI
- **LLM Reasoning**: Google Gemini API (with extensible adapter pattern)
- **Containerization & Orchestration**: Docker, Docker Compose

---

## 📚 Project Documentation

The complete architectural specifications, threat models, research methodologies, and roadmap plans are maintained under `docs/`:

- [System Architecture](file:///Users/shobhitchamoli/Desktop/major_project/docs/PROJECT_ARCHITECTURE.md)
- [Implementation Plan (12 Phases)](file:///Users/shobhitchamoli/Desktop/major_project/docs/IMPLEMENTATION_PLAN.md)
- [Threat Model & Security Defenses](file:///Users/shobhitchamoli/Desktop/major_project/docs/THREAT_MODEL.md)
- [Research Methodology & Metrics](file:///Users/shobhitchamoli/Desktop/major_project/docs/RESEARCH_METHODOLOGY.md)
- [Project Status & Risk Register](file:///Users/shobhitchamoli/Desktop/major_project/docs/project-status.md)

---

## 🚀 Quick Start (Development Setup)

### 1. Configure Environment Variables
```bash
cp .env.example .env
```

### 2. Launch with Docker Compose
```bash
docker compose up --build
```

- **Frontend Dashboard**: `http://localhost:5173`
- **FastAPI Backend Documentation**: `http://localhost:8000/docs`
- **PostgreSQL Database**: `localhost:5432`
- **Redis Queue**: `localhost:6379`
