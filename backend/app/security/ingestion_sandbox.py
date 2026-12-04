import os
import shutil
import zipfile
import hashlib
import ipaddress
import urllib.parse
from typing import List, Dict, Any, Tuple
from fastapi import HTTPException, status, UploadFile
from app.core.config import settings

BLOCKED_EXECUTABLE_EXTENSIONS = {
    ".exe", ".dll", ".so", ".dylib", ".bin", ".elf", ".pyc", ".pyo",
    ".class", ".jar", ".bat", ".cmd", ".sh", ".ps1", ".vbs", ".wasm"
}

ALLOWED_CODE_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".json", ".yaml", ".yml",
    ".html", ".css", ".sql", ".md", ".txt", ".toml", ".ini", ".env.example"
}

PRIVATE_IP_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
]


class IngestionSandboxSecurity:

    @staticmethod
    def validate_git_url_ssrf(url: str) -> bool:
        """
        Validates Git repository URLs against SSRF vectors and private internal networks.
        """
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ["http", "https", "git", "ssh"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported URL scheme '{parsed.scheme}'. Only HTTP(S)/Git allowed."
            )

        hostname = parsed.hostname
        if not hostname:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Git URL: missing hostname."
            )

        if hostname.lower() in ["localhost", "127.0.0.1", "::1", "metadata.google.internal"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Security Error: Access to localhost or internal cloud metadata is forbidden."
            )

        try:
            ip = ipaddress.ip_address(hostname)
            for net in PRIVATE_IP_NETWORKS:
                if ip in net:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Security Error: Access to private internal IP addresses is forbidden."
                    )
        except ValueError:
            # Hostname is a domain name, allowed for external repository cloning
            pass

        return True

    @staticmethod
    def calculate_file_hash(file_path: str) -> str:
        """Calculates SHA-256 hash of a source file."""
        sha256 = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(8192):
                sha256.update(chunk)
        return sha256.hexdigest()

    @classmethod
    def sanitize_and_extract_zip(cls, zip_path: str, dest_dir: str) -> List[Dict[str, Any]]:
        """
        Safely extracts ZIP archive with strict Zip Slip defense & path sanitization.
        """
        dest_dir_abs = os.path.abspath(dest_dir)
        extracted_files = []

        with zipfile.ZipFile(zip_path, "r") as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue

                # Zip Slip Protection: Ensure target path resolves inside dest_dir
                target_path = os.path.abspath(os.path.join(dest_dir, member.filename))
                if not target_path.startswith(dest_dir_abs):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Zip Slip Attack Detected: Unsafe path '{member.filename}' in archive."
                    )

                ext = os.path.splitext(member.filename)[1].lower()

                # Ignore executable binaries
                if ext in BLOCKED_EXECUTABLE_EXTENSIONS:
                    continue

                # Create parent directory structure safely
                os.makedirs(os.path.dirname(target_path), exist_ok=True)

                with zf.open(member) as source, open(target_path, "wb") as target:
                    shutil.copyfileobj(source, target)

                rel_path = os.path.relpath(target_path, dest_dir_abs)
                file_hash = cls.calculate_file_hash(target_path)
                extracted_files.append({
                    "file_path": rel_path,
                    "absolute_path": target_path,
                    "sha256": file_hash,
                    "size_bytes": os.path.getsize(target_path)
                })

        return extracted_files

    @classmethod
    def save_uploaded_files(cls, files: List[UploadFile], dest_dir: str) -> List[Dict[str, Any]]:
        """
        Safely saves uploaded source code files to the workspace sandbox.
        """
        dest_dir_abs = os.path.abspath(dest_dir)
        saved_files = []

        for upload in files:
            file_name = os.path.basename(upload.filename)
            ext = os.path.splitext(file_name)[1].lower()

            if ext in BLOCKED_EXECUTABLE_EXTENSIONS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Security Error: Executable or binary extension '{ext}' is forbidden."
                )

            target_path = os.path.abspath(os.path.join(dest_dir_abs, file_name))
            if not target_path.startswith(dest_dir_abs):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Path traversal attempt detected in upload filename."
                )

            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            with open(target_path, "wb") as buffer:
                shutil.copyfileobj(upload.file, buffer)

            file_hash = cls.calculate_file_hash(target_path)
            saved_files.append({
                "file_path": file_name,
                "absolute_path": target_path,
                "sha256": file_hash,
                "size_bytes": os.path.getsize(target_path)
            })

        return saved_files
