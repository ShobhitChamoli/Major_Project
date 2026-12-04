import os
import subprocess
from typing import Dict, Any
from fastapi import HTTPException, status
from app.security.ingestion_sandbox import IngestionSandboxSecurity


class GitService:

    @staticmethod
    def clone_repository(repo_url: str, dest_dir: str, branch: str = "main") -> Dict[str, Any]:
        """
        Clones a remote Git repository securely into an isolated sandbox workspace.
        """
        # Validate SSRF
        IngestionSandboxSecurity.validate_git_url_ssrf(repo_url)

        os.makedirs(dest_dir, exist_ok=True)

        try:
            # Execute shallow clone with depth=1
            cmd = ["git", "clone", "--depth", "1", "--branch", branch, repo_url, dest_dir]
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=120,
                check=False
            )

            if result.returncode != 0:
                # Retry with default branch if specified branch fails
                cmd_default = ["git", "clone", "--depth", "1", repo_url, dest_dir]
                result_default = subprocess.run(
                    cmd_default,
                    capture_output=True,
                    text=True,
                    timeout=120,
                    check=False
                )
                if result_default.returncode != 0:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Failed to clone Git repository: {result_default.stderr}"
                    )

            # Get latest commit SHA
            sha_cmd = ["git", "-C", dest_dir, "rev-parse", "HEAD"]
            sha_res = subprocess.run(sha_cmd, capture_output=True, text=True, check=False)
            commit_sha = sha_res.stdout.strip() if sha_res.returncode == 0 else "HEAD"

            return {
                "repo_url": repo_url,
                "branch": branch,
                "commit_sha": commit_sha,
                "status": "cloned"
            }

        except subprocess.TimeoutExpired:
            raise HTTPException(
                status_code=status.HTTP_408_REQUEST_TIMEOUT,
                detail="Git clone operation timed out after 120 seconds."
            )
        except Exception as e:
            if isinstance(e, HTTPException):
                raise e
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"An error occurred while cloning repository: {str(e)}"
            )
