from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.evaluation import Dataset, DatasetSample, GroundTruthLabel


class DatasetService:
    def __init__(self, db: Session):
        self.db = db

    def create_dataset(self, name: str, description: str, version: str = "v1.0") -> Dataset:
        dataset = Dataset(name=name, description=description, version=version)
        self.db.add(dataset)
        self.db.commit()
        self.db.refresh(dataset)
        return dataset

    def add_sample(
        self,
        dataset_id: str,
        source_origin: str,
        language: str,
        code_content: str,
        file_name: str,
        ai_model: Optional[str] = None,
        is_vulnerable: bool = True,
        cwe_id: Optional[str] = None,
        severity: Optional[str] = None,
        ai_pattern: Optional[str] = None
    ) -> DatasetSample:
        sample = DatasetSample(
            dataset_id=dataset_id,
            source_origin=source_origin,
            ai_model=ai_model,
            language=language,
            code_content=code_content,
            file_name=file_name
        )
        self.db.add(sample)
        self.db.commit()
        self.db.refresh(sample)

        # Ground truth label
        gt = GroundTruthLabel(
            sample_id=sample.id,
            is_vulnerable=is_vulnerable,
            cwe_id=cwe_id,
            severity=severity,
            ai_pattern=ai_pattern
        )
        self.db.add(gt)
        self.db.commit()

        # Update sample count
        ds = self.db.query(Dataset).filter(Dataset.id == dataset_id).first()
        if ds:
            ds.total_samples += 1
            self.db.commit()

        return sample

    def get_dataset_samples(self, dataset_id: str) -> List[DatasetSample]:
        return self.db.query(DatasetSample).filter(DatasetSample.dataset_id == dataset_id).all()
