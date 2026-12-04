import os
from typing import Dict, Any, List

LANGUAGE_EXTENSIONS = {
    ".py": "Python",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".html": "HTML",
    ".css": "CSS",
    ".sql": "SQL",
    ".sh": "Shell",
    ".md": "Markdown"
}

FRAMEWORK_SIGNATURES = {
    "Python": {
        "fastapi": "FastAPI",
        "django": "Django",
        "flask": "Flask",
        "torch": "PyTorch",
        "tensorflow": "TensorFlow"
    },
    "JavaScript": {
        "express": "Express.js",
        "react": "React",
        "vue": "Vue.js",
        "next": "Next.js"
    },
    "TypeScript": {
        "express": "Express.js",
        "react": "React",
        "next": "Next.js",
        "@nestjs/core": "NestJS"
    }
}

IGNORE_DIRS = {
    "node_modules", ".git", "venv", "__pycache__", ".pytest_cache",
    "dist", "build", ".venv", "env", "coverage", ".next"
}


class LanguageDetectionService:

    @staticmethod
    def analyze_workspace(workspace_dir: str) -> Dict[str, Any]:
        """
        Analyzes a workspace directory for language distribution, lines of code,
        file counts, and detected frameworks.
        """
        language_counts: Dict[str, int] = {}
        language_loc: Dict[str, int] = {}
        detected_frameworks: set = set()
        total_files = 0
        total_loc = 0
        file_tree: List[Dict[str, Any]] = []

        for root, dirs, files in os.walk(workspace_dir):
            # Exclude unneeded directories in place
            dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]

            for file_name in files:
                ext = os.path.splitext(file_name)[1].lower()
                if ext in LANGUAGE_EXTENSIONS:
                    full_path = os.path.join(root, file_name)
                    rel_path = os.path.relpath(full_path, workspace_dir)
                    lang = LANGUAGE_EXTENSIONS[ext]

                    loc = 0
                    content_preview = ""
                    try:
                        with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                            lines = f.readlines()
                            loc = len(lines)
                            content_preview = "".join(lines[:100])
                    except Exception:
                        pass

                    language_counts[lang] = language_counts.get(lang, 0) + 1
                    language_loc[lang] = language_loc.get(lang, 0) + loc
                    total_files += 1
                    total_loc += loc

                    file_tree.append({
                        "file_path": rel_path,
                        "file_name": file_name,
                        "extension": ext,
                        "language": lang,
                        "lines_of_code": loc,
                        "size_bytes": os.path.getsize(full_path)
                    })

                    # Check framework signatures in content or package files
                    if lang in FRAMEWORK_SIGNATURES:
                        for sig, fw in FRAMEWORK_SIGNATURES[lang].items():
                            if sig in content_preview:
                                detected_frameworks.add(fw)

        primary_language = max(language_counts, key=language_counts.get) if language_counts else "Unknown"

        return {
            "primary_language": primary_language,
            "total_files": total_files,
            "total_lines_of_code": total_loc,
            "language_distribution": language_counts,
            "lines_of_code_per_language": language_loc,
            "detected_frameworks": list(detected_frameworks),
            "files": file_tree
        }
