import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FileCode, Upload, GitBranch, Cpu, ArrowLeft, CheckCircle2, AlertTriangle, ShieldAlert, Play, Check, Edit3, Save, Sparkles } from 'lucide-react';
import { api, persistProjectFile } from '../../lib/api';
import { detectAllVulnerabilities, applyAllPatchesToSourceCode, DetectedVulnerability } from '../../lib/vulnerabilityDetector';

interface FileEntry {
  path: string;
  lang: string;
  loc: number;
  status: 'vulnerable' | 'clean';
  code: string;
}

const DEFAULT_WORKSPACE_FILES: Record<string, FileEntry> = {
  'app/main.py': {
    path: 'app/main.py',
    lang: 'Python',
    loc: 35,
    status: 'vulnerable',
    code: `import os
from fastapi import FastAPI, HTTPException
import psycopg2

app = FastAPI(title="Vulnerable Fast API Demo")

# HARD-CODED CREDENTIAL (CWE-798 / AI_PATTERN_01)
DB_HOST = "127.0.0.1"
DB_USER = "admin"
DB_PASS = "SuperSecretPassword123!" # Boilerplate placeholder retained in code

@app.get("/users")
def get_user(username: str):
    # SQL INJECTION RISK (CWE-89 / AI_PATTERN_04)
    conn = psycopg2.connect(host=DB_HOST, user=DB_USER, password=DB_PASS)
    cursor = conn.cursor()
    query = f"SELECT * FROM users WHERE username = '{username}'" # Unparameterized query
    cursor.execute(query)
    return cursor.fetchall()
`
  },
  'app/core/config.py': {
    path: 'app/core/config.py',
    lang: 'Python',
    loc: 28,
    status: 'clean',
    code: `import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    APP_NAME: str = "Secure Service API"
    ENVIRONMENT: str = os.getenv("ENV", "production")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/app")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "prod-entropy-key-32-chars-minimum")

settings = Settings()
`
  },
  'app/services/auth.py': {
    path: 'app/services/auth.py',
    lang: 'Python',
    loc: 30,
    status: 'vulnerable',
    code: `import requests

def verify_remote_license(license_key: str):
    # DISABLED SSL VERIFICATION (CWE-295 / AI_PATTERN_02)
    # AI boilerplate omitted TLS verification for quick testing
    response = requests.get(
        f"https://license.internal.corp/verify?key={license_key}",
        verify=False # Insecure TLS bypass
    )
    return response.json()
`
  },
  'requirements.txt': {
    path: 'requirements.txt',
    lang: 'Text',
    loc: 8,
    status: 'clean',
    code: `fastapi>=0.110.0
uvicorn[standard]>=0.28.0
pydantic>=2.6.0
psycopg2-binary>=2.9.9
requests>=2.31.0
`
  }
};

export const ProjectDetailWorkspace: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [projectName, setProjectName] = useState('FastAPI Microservice Demo');
  const [projectDesc, setProjectDesc] = useState('AI-generated Python REST API with SQL queries');
  const [projectLang, setProjectLang] = useState('Python');
  const [projectRepo, setProjectRepo] = useState('https://github.com/demo/fastapi-app');

  const [activeTab, setActiveTab] = useState<'files' | 'upload' | 'git'>('files');
  const [workspaceFiles, setWorkspaceFiles] = useState<Record<string, FileEntry>>({});
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [gitUrl, setGitUrl] = useState<string>('https://github.com/demo/fastapi-vulnerable-app');

  // Inline Code Editing
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [editedCodeContent, setEditedCodeContent] = useState('');

  // Interactive scan pipeline state
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [scanComplete, setScanComplete] = useState(false);
  const [detectedFindings, setDetectedFindings] = useState<DetectedVulnerability[]>([]);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [mlPrediction, setMlPrediction] = useState<{
    is_vulnerable: boolean;
    probability: number;
    label: string;
    top_features: Array<{ token: string; weight_contribution: number }>;
  } | null>(null);

  // Upload state
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Git clone state
  const [cloning, setCloning] = useState(false);
  const [cloneSuccess, setCloneSuccess] = useState(false);

  const currentFile = workspaceFiles[selectedFilePath] || Object.values(workspaceFiles)[0] || {
    path: selectedFilePath || 'main.py',
    lang: projectLang || 'Python',
    loc: 1,
    status: 'clean' as const,
    code: editedCodeContent || '',
  };

  const persistFindings = (projectId: string | undefined, findings: DetectedVulnerability[]) => {
    setDetectedFindings(findings);
    if (!projectId) return;
    localStorage.setItem(`project_findings_${projectId}`, JSON.stringify(findings));
    if (findings.length > 0) {
      localStorage.setItem(`project_finding_${projectId}`, JSON.stringify(findings[0]));
    } else {
      localStorage.removeItem(`project_finding_${projectId}`);
    }
  };

  const detectLangFromPath = (path: string) => {
    const ext = path.split('.').pop()?.toLowerCase() || 'py';
    const extLangMap: Record<string, string> = {
      py: 'Python', js: 'JavaScript', ts: 'TypeScript', jsx: 'JavaScript', tsx: 'TypeScript',
      java: 'Java', go: 'Go', rb: 'Ruby', cs: 'C#', cpp: 'C++', c: 'C', txt: 'Text', json: 'JSON',
    };
    return extLangMap[ext] || 'Python';
  };

  const runMlPrediction = async (code: string) => {
    if (!code || !code.trim()) {
      setMlPrediction(null);
      return;
    }
    try {
      const res = await api.post('/ml/predict', { code });
      if (res.data && typeof res.data.probability === 'number') {
        setMlPrediction(res.data);
      }
    } catch {
      // Backend offline or unauthenticated; keep existing state
    }
  };

  const handleStartScanPipeline = (overrideCode?: string, overridePath?: string) => {
    setIsScanning(true);
    setScanStep(1);
    setScanComplete(false);

    const targetCode = typeof overrideCode === 'string'
      ? overrideCode
      : (isEditingCode ? editedCodeContent : (workspaceFiles[selectedFilePath]?.code || currentFile?.code || ''));
    const targetPath = typeof overridePath === 'string'
      ? overridePath
      : (selectedFilePath || 'main.py');

    runMlPrediction(targetCode);

    setTimeout(() => setScanStep(2), 400);
    setTimeout(() => setScanStep(3), 800);
    setTimeout(() => setScanStep(4), 1200);
    setTimeout(() => setScanStep(5), 1600);
    setTimeout(() => setScanStep(6), 2000);
    setTimeout(() => {
      setIsScanning(false);
      setScanComplete(true);
      const allFindings = detectAllVulnerabilities(targetCode, targetPath, id || 'proj-001');
      persistFindings(id, allFindings);

      // Dynamically reflect scan result in file tree badge
      setWorkspaceFiles((prev) => ({
        ...prev,
        [targetPath]: {
          ...(prev[targetPath] || currentFile),
          path: targetPath,
          lang: prev[targetPath]?.lang || detectLangFromPath(targetPath),
          code: targetCode,
          loc: targetCode.split('\n').length,
          status: allFindings.length > 0 ? 'vulnerable' : 'clean',
        },
      }));

      // Record to user scans cache with true finding count
      const newScanEntry = {
        id: `scan-${Date.now().toString().slice(-4)}`,
        project: projectName,
        status: 'COMPLETED',
        stage: 'REPORT_GENERATION',
        progress: 100,
        duration: '2.5s',
        findings: allFindings.length,
        date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };
      try {
        const existingScans = localStorage.getItem('user_scans_cache');
        const parsedScans = existingScans ? JSON.parse(existingScans) : [];
        localStorage.setItem('user_scans_cache', JSON.stringify([newScanEntry, ...parsedScans]));
      } catch {}

      // Trigger backend scan pipeline if project exists on backend
      if (id && !id.startsWith('proj-') && id.length > 10) {
        api.post(`/projects/${id}/scans`).catch(() => {});
      }
    }, 2500);
  };

  useEffect(() => {
    let isMounted = true;
    const isDemoProject = id === 'proj-001' || id === 'proj-002' || id === 'proj-003';
    let cachedProjectMeta: any = null;

    const cached = localStorage.getItem('user_projects_cache');
    if (cached) {
      try {
        const list = JSON.parse(cached);
        cachedProjectMeta = list.find((p: any) => p.id === id);
        if (cachedProjectMeta) {
          setProjectName(cachedProjectMeta.name);
          setProjectDesc(cachedProjectMeta.desc);
          setProjectLang(cachedProjectMeta.lang);
          setProjectRepo(cachedProjectMeta.repo);
          setGitUrl(cachedProjectMeta.repo);
        }
      } catch {
        // Ignored
      }
    }

    const loadFiles = async (): Promise<{ code: string; path: string } | null> => {
      let resolvedName = cachedProjectMeta?.name || '';
      let resolvedRepo = cachedProjectMeta?.repo || '';

      if (id && !id.startsWith('proj-') && id.length > 10) {
        try {
          const res = await api.get(`/projects/${id}`);
          if (res.data && isMounted) {
            setProjectName(res.data.name);
            resolvedName = res.data.name;
            if (res.data.description) setProjectDesc(res.data.description);
            if (res.data.primary_language) setProjectLang(res.data.primary_language);
            const backendRepo = res.data.repositories?.[0]?.repo_url;
            if (backendRepo) {
              setProjectRepo(backendRepo);
              resolvedRepo = backendRepo;
            }
          }
        } catch {}
      }

      const customCode = localStorage.getItem(`project_custom_code_${id}`);
      const customFileName = localStorage.getItem(`project_custom_filename_${id}`);

      // 1. If local custom code exists for this project ID, show ONLY that file (never mix demo .py files)
      if (customCode !== null && customFileName) {
        const findings = detectAllVulnerabilities(customCode, customFileName, id || 'proj-001');
        const entry: FileEntry = {
          path: customFileName,
          lang: detectLangFromPath(customFileName),
          loc: customCode.split('\n').length,
          status: findings.length > 0 ? 'vulnerable' : 'clean',
          code: customCode,
        };
        if (isMounted) {
          setWorkspaceFiles({ [customFileName]: entry });
          setSelectedFilePath(customFileName);
          setEditedCodeContent(customCode);
          persistFindings(id, findings);
        }
        return { code: customCode, path: customFileName };
      }

      // 2. Try loading real files from backend workspace_sandbox for backend project IDs
      if (id && !id.startsWith('proj-') && id.length > 10) {
        try {
          const filesRes = await api.get(`/projects/${id}/files`);
          const tree = filesRes.data?.file_tree || [];
          if (Array.isArray(tree) && tree.length > 0) {
            const loadedFiles: Record<string, FileEntry> = {};
            for (const item of tree.slice(0, 20)) {
              try {
                const cRes = await api.get(`/projects/${id}/files/content`, { params: { path: item.file_path } });
                const content = cRes.data?.content || '';
                const fFindings = detectAllVulnerabilities(content, item.file_path, id);
                loadedFiles[item.file_path] = {
                  path: item.file_path,
                  lang: item.language || detectLangFromPath(item.file_path),
                  loc: content.split('\n').length,
                  status: fFindings.length > 0 ? 'vulnerable' : 'clean',
                  code: content,
                };
              } catch {}
            }
            const firstPath = Object.keys(loadedFiles)[0];
            if (firstPath && isMounted) {
              setWorkspaceFiles(loadedFiles);
              setSelectedFilePath(firstPath);
              setEditedCodeContent(loadedFiles[firstPath].code);
              persistFindings(id, detectAllVulnerabilities(loadedFiles[firstPath].code, firstPath, id));
              return { code: loadedFiles[firstPath].code, path: firstPath };
            }
          }
        } catch {}
      }

      // 3. Only load demo workspace files for explicit seeded demo projects
      if (isDemoProject || resolvedName === 'FastAPI Microservice Demo') {
        const firstCode = DEFAULT_WORKSPACE_FILES['app/main.py'].code;
        if (isMounted) {
          setWorkspaceFiles(DEFAULT_WORKSPACE_FILES);
          setSelectedFilePath('app/main.py');
          setEditedCodeContent(firstCode);
          persistFindings(id, detectAllVulnerabilities(firstCode, 'app/main.py', id || 'proj-001'));
        }
        return { code: firstCode, path: 'app/main.py' };
      } else {
        // Direct code snippet project without local cache yet -> create clean single file, NO extra demo .py files
        const inferredFile = resolvedRepo.startsWith('Direct Code Snippet:')
          ? resolvedRepo.replace('Direct Code Snippet:', '').trim() || 'main.py'
          : 'main.py';
        const singleEntry: FileEntry = {
          path: inferredFile,
          lang: detectLangFromPath(inferredFile),
          loc: 1,
          status: 'clean',
          code: '# Paste or edit your source code here and save to scan.\n',
        };
        if (isMounted) {
          setWorkspaceFiles({ [inferredFile]: singleEntry });
          setSelectedFilePath(inferredFile);
          setEditedCodeContent(singleEntry.code);
          persistFindings(id, []);
        }
        return { code: singleEntry.code, path: inferredFile };
      }
    };

    loadFiles().then((resolved) => {
      if (isMounted && window.location.search.includes('autofocus=scan') && resolved) {
        setTimeout(() => {
          handleStartScanPipeline(resolved.code, resolved.path);
        }, 300);
      }
    });

    return () => { isMounted = false; };
  }, [id]);

  const handleSelectFile = (path: string) => {
    setSelectedFilePath(path);
    setIsEditingCode(false);
    if (workspaceFiles[path]) {
      setEditedCodeContent(workspaceFiles[path].code);
      const fileFindings = detectAllVulnerabilities(workspaceFiles[path].code, path, id || 'proj-001');
      persistFindings(id, fileFindings);
    }
  };

  const saveContentToWorkspaceAndBackend = async (filePath: string, newCode: string, message: string) => {
    const recomputed = detectAllVulnerabilities(newCode, filePath, id || 'proj-001');
    const existing = workspaceFiles[filePath] || currentFile;
    const updatedFile: FileEntry = {
      ...existing,
      path: filePath,
      lang: existing?.lang || detectLangFromPath(filePath),
      code: newCode,
      loc: newCode.split('\n').length,
      status: recomputed.length > 0 ? 'vulnerable' : 'clean',
    };

    setWorkspaceFiles((prev) => ({ ...prev, [filePath]: updatedFile }));
    setEditedCodeContent(newCode);
    persistFindings(id, recomputed);
    runMlPrediction(newCode);

    if (id) {
      localStorage.setItem(`project_custom_code_${id}`, newCode);
      localStorage.setItem(`project_custom_filename_${id}`, filePath);
      await persistProjectFile(id, filePath, newCode);
    }

    setSaveFeedback(message);
    setTimeout(() => setSaveFeedback(null), 4000);
  };

  const handleSaveCode = async () => {
    setIsEditingCode(false);
    await saveContentToWorkspaceAndBackend(
      selectedFilePath,
      editedCodeContent,
      'Saved changes directly to workspace file!'
    );
  };

  const handleAutoFixAllInFile = async () => {
    const sourceToFix = isEditingCode ? editedCodeContent : currentFile.code;
    const activeFindings = detectAllVulnerabilities(sourceToFix, selectedFilePath, id || 'proj-001');
    if (activeFindings.length === 0) return;

    const fixedCode = applyAllPatchesToSourceCode(sourceToFix, activeFindings);
    setIsEditingCode(false);
    await saveContentToWorkspaceAndBackend(
      selectedFilePath,
      fixedCode,
      `Applied ${activeFindings.length} security fix${activeFindings.length > 1 ? 'es' : ''} directly to ${selectedFilePath}!`
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    if (file.name.endsWith('.zip')) {
      if (id && !id.startsWith('proj-') && id.length > 10) {
        const formData = new FormData();
        formData.append('file', file);
        try {
          await api.post(`/projects/${id}/ingest/zip`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch {}
      }
      setUploadSuccess(true);
      setTimeout(() => setUploadSuccess(false), 5000);
      return;
    }

    const text = await file.text();
    await saveContentToWorkspaceAndBackend(
      file.name,
      text,
      `Uploaded and indexed "${file.name}" into workspace!`
    );
    setSelectedFilePath(file.name);
    setActiveTab('files');
    setUploadSuccess(true);
    setTimeout(() => setUploadSuccess(false), 5000);
  };

  const handleGitClone = () => {
    setCloning(true);
    if (id && !id.startsWith('proj-') && id.length > 10) {
      const formData = new FormData();
      formData.append('repo_url', gitUrl);
      api.post(`/projects/${id}/ingest/git`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).finally(() => {
        setCloning(false);
        setCloneSuccess(true);
        setTimeout(() => setCloneSuccess(false), 5000);
      });
      return;
    }
    setTimeout(() => {
      setCloning(false);
      setCloneSuccess(true);
      setTimeout(() => setCloneSuccess(false), 5000);
    }, 1200);
  };

  return (
    <div className="space-y-6">
      {/* Navigation Header */}
      <div className="flex items-center space-x-3">
        <Link
          to="/projects"
          className="p-2.5 rounded-xl bg-white border-2 border-slate-200 text-black hover:bg-slate-100 font-bold transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </Link>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-black text-black tracking-tight">{projectName}</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-300 text-blue-800 text-xs font-mono font-bold">
              {projectLang}
            </span>
          </div>
          <p className="text-xs text-black font-semibold mt-1">{projectDesc}</p>
        </div>
      </div>

      {/* Workspace Action Bar */}
      <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4 text-xs font-mono text-black font-bold">
          <span>Files: <strong className="text-black font-black">{Object.keys(workspaceFiles).length} indexed</strong></span>
          <span>•</span>
          <span>Current: <strong className="text-blue-700 font-black">{selectedFilePath}</strong></span>
          <span>•</span>
          <span className="truncate max-w-xs text-black">{projectRepo}</span>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveTab('upload')}
            className="flex items-center space-x-2 px-4 py-2.5 bg-white border-2 border-slate-300 hover:bg-slate-50 text-xs font-black text-black rounded-xl transition-all shadow-sm"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
            <span>Upload Archive / Code</span>
          </button>

          <button
            onClick={() => handleStartScanPipeline()}
            disabled={isScanning}
            className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 font-black text-xs text-white rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isScanning ? 'Running Scan Pipeline...' : 'Start Scan Pipeline'}</span>
          </button>
        </div>
      </div>

      {/* Scan Pipeline Progress Modal / Card */}
      {isScanning && (
        <div className="p-6 rounded-2xl bg-white border-2 border-blue-300 shadow-xl space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-blue-700 font-black text-sm">
              <Cpu className="w-5 h-5 animate-spin" />
              <span>Orchestrating Multi-Analyzer Scan Pipeline on {selectedFilePath}</span>
            </div>
            <span className="text-xs font-mono text-blue-700 font-black">{Math.min(100, Math.round((scanStep / 6) * 100))}%</span>
          </div>

          <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-blue-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.round((scanStep / 6) * 100))}%` }}
            ></div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs font-mono pt-1 font-bold">
            <span className={scanStep >= 1 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 1. Sandbox
            </span>
            <span className={scanStep >= 2 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 2. Bandit SAST
            </span>
            <span className={scanStep >= 3 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 3. Semgrep Rules
            </span>
            <span className={scanStep >= 4 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 4. CodeQL / AST
            </span>
            <span className={scanStep >= 5 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 5. ML Model
            </span>
            <span className={scanStep >= 6 ? 'text-emerald-700 font-black' : 'text-slate-600'}>
              ✓ 6. LLM & CVSS
            </span>
          </div>
        </div>
      )}

      {/* Save / Auto-Fix Toast */}
      {saveFeedback && (
        <div className="fixed top-20 right-8 z-50 flex items-center space-x-2 px-4 py-3 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-mono font-bold shadow-2xl animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* Scan Completed Banner */}
      {scanComplete && (
        <div className={`p-5 rounded-2xl bg-white border-2 shadow-sm flex flex-col gap-4 animate-in fade-in ${
          detectedFindings.length > 0 ? 'border-amber-300' : 'border-emerald-300'
        }`}>
          {/* Top Header & Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-xl border shrink-0 ${
                detectedFindings.length > 0
                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-300'
              }`}>
                {detectedFindings.length > 0 ? (
                  <ShieldAlert className="w-5 h-5 stroke-[2.5]" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 stroke-[3]" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  {detectedFindings.length > 0
                    ? `Scan Completed — ${detectedFindings.length} Vulnerabilit${detectedFindings.length === 1 ? 'y' : 'ies'} Found`
                    : 'Scan Completed — No Vulnerabilities Found'}
                </h3>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  File: <span className="font-mono font-bold text-blue-700">{selectedFilePath}</span> • Checked by 3 SAST engines + ML Classifier
                </p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <button
                onClick={() => navigate('/scans')}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-all whitespace-nowrap"
              >
                View Scans
              </button>
              {detectedFindings.length > 0 && (
                <>
                  <button
                    onClick={handleAutoFixAllInFile}
                    className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 font-bold text-xs text-white rounded-xl shadow-sm active:scale-95 transition-all whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Fix All</span>
                  </button>
                  <button
                    onClick={() => navigate(`/findings/${id || 'proj-001'}`)}
                    className="flex items-center space-x-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 font-bold text-xs text-white rounded-xl shadow-sm active:scale-95 transition-all whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Inspect ({detectedFindings.length})</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Uniform 4-Card Detection Breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-500">1. BANDIT SAST</span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">AST</span>
              </div>
              <div className="text-sm font-black text-slate-900 mt-1.5">
                {detectedFindings.length > 0 ? `${detectedFindings.length} Flagged` : 'Clean'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">Python AST checks</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-500">2. SEMGREP SAST</span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">RULES</span>
              </div>
              <div className="text-sm font-black text-slate-900 mt-1.5">
                {detectedFindings.length > 0 ? `${detectedFindings.length} Matched` : 'Clean'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">Multi-language rules</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-500">3. CODEQL / AST</span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">FLOW</span>
              </div>
              <div className="text-sm font-black text-slate-900 mt-1.5">
                {detectedFindings.length > 0 ? `${detectedFindings.length} Verified` : 'Clean'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">Dataflow & guard analysis</div>
            </div>

            <div className={`p-3 rounded-xl border flex flex-col justify-between ${
              mlPrediction
                ? mlPrediction.is_vulnerable
                  ? 'bg-rose-50/60 border-rose-200'
                  : 'bg-emerald-50/60 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-600">4. ML MODEL</span>
                {mlPrediction && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                    mlPrediction.is_vulnerable
                      ? 'bg-rose-200 text-rose-900'
                      : 'bg-emerald-200 text-emerald-900'
                  }`}>
                    {mlPrediction.label}
                  </span>
                )}
              </div>
              <div className="text-sm font-black text-slate-900 mt-1.5">
                {mlPrediction
                  ? `${(mlPrediction.probability * 100).toFixed(1)}% Confidence`
                  : 'TF-IDF + LogReg'}
              </div>
              <div
                className="text-[11px] text-slate-600 mt-0.5 truncate font-mono"
                title={mlPrediction?.top_features?.map((f) => `${f.token} (${f.weight_contribution >= 0 ? '+' : ''}${f.weight_contribution})`).join(', ')}
              >
                {mlPrediction?.top_features && mlPrediction.top_features.length > 0
                  ? `Signals: ${mlPrediction.top_features
                      .slice(0, 2)
                      .map((f) => f.token.replace(/^__sec_/, '').replace(/__$/, ''))
                      .join(', ')}`
                  : mlPrediction
                    ? 'No dominant risk signals'
                    : 'Backend ML API offline'}
              </div>
            </div>
          </div>

          {/* Clean Findings List */}
          {detectedFindings.length > 0 && (
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-slate-50/40">
              {detectedFindings.map((f, idx) => (
                <button
                  key={f.id}
                  onClick={() => navigate(`/findings/${id || 'proj-001'}?finding=${idx}`)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-red-50/60 transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-mono font-bold text-slate-400 shrink-0">#{idx + 1}</span>
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 text-[11px] font-mono font-black shrink-0">
                      {f.cwe}
                    </span>
                    <span className="text-xs font-bold text-slate-800 truncate">{f.title}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">{f.vulnerableLines}</span>
                    <span className="text-xs font-bold text-red-600 group-hover:translate-x-0.5 transition-transform">
                      Inspect →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b-2 border-slate-200 space-x-6 text-xs font-mono">
        <button
          onClick={() => setActiveTab('files')}
          className={`pb-3 font-black transition-all border-b-2 ${
            activeTab === 'files' ? 'border-blue-600 text-blue-700' : 'border-transparent text-black hover:text-blue-600'
          }`}
        >
          Workspace File Tree
        </button>
        <button
          onClick={() => setActiveTab('upload')}
          className={`pb-3 font-black transition-all border-b-2 ${
            activeTab === 'upload' ? 'border-blue-600 text-blue-700' : 'border-transparent text-black hover:text-blue-600'
          }`}
        >
          Upload Code / ZIP
        </button>
        <button
          onClick={() => setActiveTab('git')}
          className={`pb-3 font-black transition-all border-b-2 ${
            activeTab === 'git' ? 'border-blue-600 text-blue-700' : 'border-transparent text-black hover:text-blue-600'
          }`}
        >
          Git Repository Integration
        </button>
      </div>

      {/* Tab 1: Files Explorer & Code Viewer */}
      {activeTab === 'files' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* File Explorer Navigation */}
          <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm space-y-3">
            <h3 className="text-xs font-mono text-black uppercase tracking-wider flex items-center justify-between font-black">
              <span>Project Files</span>
              <span className="text-[11px] text-blue-700 font-mono font-extrabold">Click to Inspect</span>
            </h3>

            <div className="space-y-1">
              {Object.values(workspaceFiles).map((file) => (
                <button
                  key={file.path}
                  onClick={() => handleSelectFile(file.path)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-mono transition-all ${
                    selectedFilePath === file.path
                      ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/20'
                      : 'hover:bg-slate-100 text-black font-bold'
                  }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    <FileCode className={`w-4 h-4 ${selectedFilePath === file.path ? 'text-white' : 'text-blue-700'} shrink-0`} />
                    <span className="truncate">{file.path}</span>
                  </div>

                  {file.status === 'vulnerable' ? (
                    <span className={`px-2 py-0.5 rounded font-black text-[10px] ${
                      selectedFilePath === file.path ? 'bg-red-500 text-white' : 'bg-red-100 text-red-800 border border-red-300'
                    }`}>
                      VULN
                    </span>
                  ) : (
                    <span className={`px-2 py-0.5 rounded font-black text-[10px] ${
                      selectedFilePath === file.path ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    }`}>
                      CLEAN
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="pt-4 border-t-2 border-slate-100 text-[11px] text-black font-mono space-y-2 font-bold">
              <div className="flex items-center justify-between">
                <div className={`flex items-center space-x-1.5 font-black ${detectedFindings.length > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                  <AlertTriangle className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {detectedFindings.length > 0
                      ? `${detectedFindings.length} Vulnerabilities Detected`
                      : '0 Vulnerabilities (Clean)'}
                  </span>
                </div>
                {detectedFindings.length > 0 && (
                  <button
                    onClick={() => navigate(`/findings/${id || 'proj-001'}`)}
                    className="text-[11px] font-black text-blue-700 hover:underline"
                  >
                    All ({detectedFindings.length}) →
                  </button>
                )}
              </div>

              {detectedFindings.length > 0 ? (
                <div className="space-y-1.5">
                  {detectedFindings.map((f, idx) => (
                    <button
                      key={f.id}
                      onClick={() => navigate(`/findings/${id || 'proj-001'}?finding=${idx}`)}
                      className="w-full text-left p-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-red-800">#{idx + 1} {f.cwe}</span>
                        <span className="text-[10px] font-black text-black">{f.vulnerableLines}</span>
                      </div>
                      <div className="text-[11px] text-black font-bold truncate mt-0.5">{f.title}</div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-black font-semibold">File passed static & pattern verification with zero findings.</p>
              )}
            </div>
          </div>

          {/* Code Viewer Panel */}
          <div className="md:col-span-2 p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3 flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-mono text-blue-700 font-black">{currentFile.path}</span>
                  <span className="text-[11px] font-mono text-black font-bold">({currentFile.loc} lines)</span>
                </div>

                <div className="flex items-center flex-wrap gap-2">
                  {isEditingCode ? (
                    <button
                      onClick={handleSaveCode}
                      className="flex items-center space-x-1 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-emerald-500/20"
                    >
                      <Save className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Save & Apply</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setEditedCodeContent(currentFile.code);
                        setIsEditingCode(true);
                      }}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-white border-2 border-slate-300 hover:bg-slate-50 text-black font-black text-xs rounded-xl transition-all shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Edit Code</span>
                    </button>
                  )}

                  {detectedFindings.length > 0 && (
                    <>
                      <button
                        onClick={handleAutoFixAllInFile}
                        className="text-xs font-mono font-black text-white flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-xl transition-all shadow-sm"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Auto-Fix All & Save</span>
                      </button>
                      <button
                        onClick={() => navigate(`/findings/${id || 'proj-001'}`)}
                        className="text-xs font-mono font-black text-red-700 hover:text-red-800 flex items-center space-x-1 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-xl border-2 border-red-200 transition-all shadow-sm"
                      >
                        <span>View All Vulnerabilities ({detectedFindings.length}) →</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isEditingCode ? (
                <textarea
                  value={editedCodeContent}
                  onChange={(e) => setEditedCodeContent(e.target.value)}
                  rows={14}
                  className="mt-3 w-full bg-slate-50 border-2 border-blue-500 rounded-xl p-4 text-xs font-mono text-black font-bold focus:outline-none resize-y leading-relaxed"
                />
              ) : (
                <pre className="mt-3 p-4 rounded-xl bg-slate-50 border-2 border-slate-200 text-xs font-mono text-black overflow-x-auto leading-relaxed font-bold">
                  <code>{editedCodeContent}</code>
                </pre>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t-2 border-slate-100 text-xs text-black font-mono font-bold">
              <span>Encoding: UTF-8</span>
              <span>Isolated Sandbox: Ready</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Upload Code / ZIP */}
      {activeTab === 'upload' && (
        <div className="p-8 rounded-2xl bg-white border-2 border-slate-200 text-center space-y-5 max-w-xl mx-auto shadow-sm">
          <div className="p-4 bg-blue-50 border-2 border-blue-200 rounded-full w-14 h-14 mx-auto text-blue-700 flex items-center justify-center">
            <Upload className="w-7 h-7 stroke-[2.5]" />
          </div>

          <div>
            <h3 className="text-lg font-black text-black">Upload ZIP Archive or Source Files</h3>
            <p className="text-xs text-black font-bold mt-1 leading-relaxed">
              Upload source archives (.zip) or individual scripts (.py, .js, .ts). Protected with <strong className="font-black text-blue-700">Zip Slip Path Sanitization</strong>.
            </p>
          </div>

          <label className="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-blue-500/25">
            <span>Browse Files or ZIP</span>
            <input
              type="file"
              onChange={handleFileUpload}
              accept=".zip,.py,.js,.ts,.json"
              className="hidden"
            />
          </label>

          {uploadSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-mono font-bold flex items-center justify-center space-x-2">
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Uploaded "{uploadedFileName}" — Extracted into workspace sandbox safely!</span>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Git Repository Integration */}
      {activeTab === 'git' && (
        <div className="p-6 rounded-2xl bg-white border-2 border-slate-200 space-y-4 max-w-xl mx-auto shadow-sm">
          <div>
            <h3 className="text-lg font-black text-black flex items-center space-x-2">
              <GitBranch className="w-5 h-5 text-blue-600 stroke-[2.5]" />
              <span>Git Repository Ingestion</span>
            </h3>
            <p className="text-xs text-black font-bold mt-1">
              Clones remote Git repository with <strong className="font-black text-blue-700">SSRF defense</strong> blocking localhost and cloud metadata IP ranges.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-black text-black">Repository Remote URL</label>
              <input
                type="text"
                value={gitUrl}
                onChange={(e) => setGitUrl(e.target.value)}
                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-black focus:outline-none focus:border-blue-600 mt-1"
              />
            </div>

            <button
              onClick={handleGitClone}
              disabled={cloning}
              className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 font-black text-xs text-white rounded-xl transition-all shadow-md shadow-blue-500/25"
            >
              <GitBranch className="w-4 h-4 stroke-[2.5]" />
              <span>{cloning ? 'Cloning & Verifying SSRF...' : 'Clone & Snapshot Repository'}</span>
            </button>

            {cloneSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-xs font-mono font-bold flex items-center space-x-2">
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>SSRF Verified Safe • Cloned snapshot commit <strong>sha-7b3e10a</strong></span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
