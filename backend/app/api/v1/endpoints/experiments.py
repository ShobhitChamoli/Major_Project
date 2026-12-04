from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.evaluation import Experiment, ExperimentRun
from app.services.experiment_service import ExperimentService

router = APIRouter()


@router.get("/experiments")
def list_experiments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    experiments = db.query(Experiment).order_by(Experiment.created_at.desc()).limit(20).all()
    out = []
    for exp in experiments:
        runs = db.query(ExperimentRun).filter(ExperimentRun.experiment_id == exp.id).all()
        out.append({
            "id": exp.id,
            "name": exp.name,
            "created_at": exp.created_at,
            "dataset_version": exp.dataset_version,
            "runs": [
                {
                    "system_type": r.system_type,
                    "precision": r.precision,
                    "recall": r.recall,
                    "f1_score": r.f1_score,
                    "fpr": r.fpr,
                    "fnr": r.fnr,
                    "detection_time_seconds": r.detection_time_seconds
                }
                for r in runs
            ]
        })
    return out


@router.post("/experiments/run", status_code=status.HTTP_201_CREATED)
def run_experiment(
    name: str = "Benchmark Run",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = ExperimentService(db)
    return service.run_experiment(name)
