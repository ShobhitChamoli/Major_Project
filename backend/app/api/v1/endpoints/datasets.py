from typing import List, Optional
from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.core.db import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.evaluation import Dataset
from app.services.dataset_service import DatasetService

router = APIRouter()


class DatasetCreateSchema(BaseModel):
    name: str
    description: Optional[str] = None
    version: Optional[str] = "v1.0"


class SampleCreateSchema(BaseModel):
    source_origin: str = "AI Generated (GPT-4)"
    language: str = "Python"
    code_content: str = "# Sample code"
    file_name: str = "main.py"
    ai_model: Optional[str] = None
    is_vulnerable: bool = True
    cwe_id: Optional[str] = None
    severity: Optional[str] = "HIGH"
    ai_pattern: Optional[str] = None


@router.get("/datasets")
def list_datasets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    datasets = db.query(Dataset).all()
    if not datasets:
        from app.core.seeder import seed_initial_data
        try:
            seed_initial_data(db)
            datasets = db.query(Dataset).all()
        except Exception:
            pass

    return [
        {
            "id": d.id,
            "name": d.name,
            "description": d.description,
            "version": d.version,
            "total_samples": d.total_samples,
            "created_at": d.created_at
        }
        for d in datasets
    ]


@router.post("/datasets", status_code=status.HTTP_201_CREATED)
def create_dataset(
    dataset_in: DatasetCreateSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = DatasetService(db)
    dataset = service.create_dataset(dataset_in.name, dataset_in.description or "", dataset_in.version or "v1.0")
    return {
        "id": dataset.id,
        "name": dataset.name,
        "description": dataset.description,
        "version": dataset.version,
        "total_samples": dataset.total_samples
    }


@router.get("/datasets/{dataset_id}/samples")
def list_samples(
    dataset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    service = DatasetService(db)
    samples = service.get_dataset_samples(dataset_id)
    out = []
    for s in samples:
        gt = s.ground_truth
        out.append({
            "id": s.id,
            "origin": s.source_origin,
            "lang": s.language,
            "file": s.file_name,
            "code_content": s.code_content,
            "status": "Vulnerable" if (gt and gt.is_vulnerable) else "Clean",
            "cwe": gt.cwe_id if gt else "Clean",
            "pattern": gt.ai_pattern if gt else "None",
            "severity": gt.severity if gt else "NONE",
            "ai_model": s.ai_model
        })
    return out


@router.post("/datasets/{dataset_id}/samples", status_code=status.HTTP_201_CREATED)
def add_sample(
    dataset_id: str,
    sample_in: SampleCreateSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    service = DatasetService(db)
    sample = service.add_sample(
        dataset_id=dataset_id,
        source_origin=sample_in.source_origin,
        language=sample_in.language,
        code_content=sample_in.code_content,
        file_name=sample_in.file_name,
        ai_model=sample_in.ai_model,
        is_vulnerable=sample_in.is_vulnerable,
        cwe_id=sample_in.cwe_id,
        severity=sample_in.severity,
        ai_pattern=sample_in.ai_pattern
    )

    # Retrain ML classifier immediately so new real code samples take effect
    try:
        import os
        from app.ml.vulnerability_classifier import DEFAULT_MODEL_PATH
        from app.api.v1.endpoints.ml import _get_or_train_model
        if os.path.exists(DEFAULT_MODEL_PATH):
            os.remove(DEFAULT_MODEL_PATH)
        _get_or_train_model(db)
    except Exception:
        pass

    return {
        "id": sample.id,
        "file_name": sample.file_name,
        "language": sample.language,
        "source_origin": sample.source_origin,
        "code_content": sample.code_content
    }
