from fastapi import APIRouter
from app.api.v1.endpoints import health, auth, projects, ingestion, scans, reviews, reports, datasets, experiments, ml

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_router.include_router(ingestion.router, prefix="/projects", tags=["Ingestion"])
api_router.include_router(scans.router, tags=["Scans"])
api_router.include_router(reviews.router, tags=["Reviews"])
api_router.include_router(reports.router, tags=["Reports"])
api_router.include_router(datasets.router, tags=["Datasets"])
api_router.include_router(experiments.router, tags=["Experiments"])
api_router.include_router(ml.router, tags=["ML Model"])
