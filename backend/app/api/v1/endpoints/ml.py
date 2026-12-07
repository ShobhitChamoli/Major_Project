from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.ml.vulnerability_classifier import DEFAULT_MODEL_PATH, VulnerabilityMLClassifier
from app.models.user import User
from app.services.experiment_service import ExperimentService

router = APIRouter()


class MLPredictRequest(BaseModel):
    code: str
    threshold: float = 0.5


def _get_or_train_model(db: Session) -> VulnerabilityMLClassifier:
    model = VulnerabilityMLClassifier.load(DEFAULT_MODEL_PATH)
    if model is not None and model.is_trained:
        return model

    exp_service = ExperimentService(db)
    samples = exp_service._load_samples()
    labeled = [
        (s.code_content or "", 1 if s.ground_truth.is_vulnerable else 0)
        for s in samples
        if s.ground_truth is not None
    ]
    model = VulnerabilityMLClassifier()
    model.fit(labeled)
    model.save(DEFAULT_MODEL_PATH)
    return model


@router.get("/ml/model-info")
def get_model_info(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    model = _get_or_train_model(db)
    return {
        "model_type": "TF-IDF + Logistic Regression (L2-regularized)",
        "is_trained": model.is_trained,
        "vocabulary_size": len(model.vocab),
        "training_samples_count": model.training_samples_count,
        "epochs": model.epochs,
        "learning_rate": model.learning_rate,
    }


@router.post("/ml/predict")
def predict_vulnerability(
    payload: MLPredictRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    model = _get_or_train_model(db)
    return model.predict(payload.code, threshold=payload.threshold)
