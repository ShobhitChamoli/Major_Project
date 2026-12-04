from typing import Dict, Any


class MetricsEngine:

    @staticmethod
    def calculate_metrics(tp: int, fp: int, fn: int, tn: int, detection_time_seconds: float) -> Dict[str, Any]:
        """
        Calculates academic evaluation metrics: Precision, Recall, F1, FPR, FNR, and Detection Time.
        """
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1_score = 2 * (precision * recall) / (precision + recall) if (precision + recall) > 0 else 0.0
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0

        return {
            "true_positives": tp,
            "false_positives": fp,
            "false_negatives": fn,
            "true_negatives": tn,
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1_score, 4),
            "fpr": round(fpr, 4),
            "fnr": round(fnr, 4),
            "detection_time_seconds": round(detection_time_seconds, 2)
        }
