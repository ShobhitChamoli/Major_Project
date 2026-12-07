from app.ml.vulnerability_classifier import (
    VulnerabilityMLClassifier,
    stratified_k_fold_evaluate,
)
from app.services.experiment_service import ExperimentService


def test_ml_classifier_train_predict_and_save(tmp_path):
    samples = [
        ('DB_PASS = "Secret123!"\n', 1),
        ('exec("ping " + host)\n', 1),
        ('cursor.execute("SELECT * FROM users WHERE id=" + uid)\n', 1),
        ('DB_PASS = os.getenv("DB_PASS", "")\n', 0),
        ('execFile("ping", [host])\n', 0),
        ('cursor.execute("SELECT * FROM users WHERE id=?", (uid,))\n', 0),
    ]

    model = VulnerabilityMLClassifier()
    model.fit(samples)
    assert model.is_trained is True
    assert len(model.vocab) > 0

    vuln_res = model.predict('exec("ls " + dir)')
    clean_res = model.predict('execFile("ls", [dir])')
    assert vuln_res["probability"] > clean_res["probability"]
    assert len(vuln_res["top_features"]) > 0

    weights_file = tmp_path / "weights.json"
    model.save(str(weights_file))
    loaded = VulnerabilityMLClassifier.load(str(weights_file))
    assert loaded is not None
    assert loaded.predict_proba('exec("ls " + dir)') == vuln_res["probability"]


def test_experiment_service_uses_real_ml_cross_validation(db_session):
    service = ExperimentService(db_session)
    result = service.run_experiment("ML CV Benchmark Test")
    assert result["samples_evaluated"] == 34
    systems = {r["system_type"]: r for r in result["results"]}
    assert "hybrid_system" in systems
    assert "bandit_baseline" in systems
    assert systems["hybrid_system"]["precision"] > 0.5
    assert systems["hybrid_system"]["recall"] > 0.5
