# Research Methodology — The Self-Securing Codebase

## 1. Research Objectives & Hypotheses

### Primary Research Question
> *To what extent do conventional Static Application Security Testing (SAST) tools miss context-dependent security flaws in AI-generated code, and can a hybrid approach combining SAST with LLM-driven security reasoning improve vulnerability detection precision, recall, and remediation accuracy?*

### Formulated Hypotheses
- **H1 (Detection Gap)**: Standard SAST tools (Bandit, Semgrep, CodeQL) miss a significant fraction of AI-specific insecure coding patterns due to syntactic limitations and lack of semantic context awareness.
- **H2 (Hybrid Superiority)**: A combined system incorporating SAST normalized findings with LLM-based reasoning achieves higher **F1-Score** and lower **False Positive / False Negative Rates** compared to individual SAST tools alone on AI-generated code benchmarks.
- **H3 (AI Coding Pattern Taxonomy)**: Insecure AI-generated code exhibits identifiable recurring vulnerability taxonomy patterns (e.g., retained placeholder credentials, disabled TLS verification in boilerplates, overly permissive CORS, insecure string query formatting).

---

## 2. Evaluation Metrics Framework

The quantitative research engine measures performance across 6 key metrics against ground-truth security labels:

$$\text{Precision} = \frac{TP}{TP + FP}$$

$$\text{Recall} = \frac{TP}{TP + FN}$$

$$F_1 = 2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}$$

$$\text{FPR (False Positive Rate)} = \frac{FP}{FP + TN}$$

$$\text{FNR (False Negative Rate)} = \frac{FN}{FN + TP}$$

$$\text{Detection Time} = \text{Wall-clock scan duration (seconds)}$$

Where:
- **True Positive (TP)**: Vulnerability correctly identified by the scanner/hybrid layer and confirmed by ground truth.
- **False Positive (FP)**: Scanner reports a vulnerability where the ground truth indicates safe code.
- **False Negative (FN)**: Scanner fails to report an actual vulnerability present in the ground truth.
- **True Negative (TN)**: Scanner correctly produces no findings on safe code.

---

## 3. Experimental Controls & Reproducibility Protocol

To ensure rigorous academic standards and experimental reproducibility:

1. **Dataset Integrity**: Benchmark datasets are kept strictly isolated from LLM prompts and fine-tuning contexts to prevent evaluation data leakage.
2. **Fixed Configurations**: Every experiment run records an immutable snapshot of:
   - Tool versions (Bandit v1.7+, Semgrep v1.x, CodeQL CLI v2.x).
   - Ruleset versions and rule configurations.
   - LLM model identifier, temperature setting, top-p, and prompt template version.
   - System execution environment & timestamp.
3. **Multi-Trial Execution**: LLMs exhibit non-deterministic outputs. Experiments are executed across multiple repeated trials to calculate mean metrics and standard deviation.
4. **Independent Baselines**: Baseline scanner results are preserved independently to allow transparent side-by-side scientific comparison.

---

## 4. Ground-Truth Dataset Schema

Ground-truth samples in the dataset contain:
- Source code snippet & language (.py, .js, .ts).
- Provenance (AI-generated model vs human-written benchmark).
- Binary security label (`Vulnerable` / `Not Vulnerable`).
- CWE classification ID (e.g., CWE-798, CWE-89).
- Vulnerability location (exact start/end lines).
- Human expert notes & verification status.
