import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, GitBranch, ArrowRight, FolderGit2, X, Search, Sparkles, CheckCircle2, Trash2, Code2, Zap, AlertTriangle, Shield } from 'lucide-react';
import { api, persistProjectFile } from '../../lib/api';
import { detectAllVulnerabilities } from '../../lib/vulnerabilityDetector';

export interface ProjectItem {
  id: string;
  name: string;
  desc: string;
  lang: string;
  repo: string;
  scans: number;
  date: string;
  sourceType?: 'git' | 'code';
}

const DEFAULT_PROJECTS: ProjectItem[] = [
  {
    id: 'proj-001',
    name: 'FastAPI Microservice Demo',
    desc: 'AI-generated Python REST API with SQL query concatenation and hardcoded credentials',
    lang: 'Python',
    repo: 'https://github.com/demo/fastapi-app',
    scans: 5,
    date: '2026-09-02',
    sourceType: 'git'
  },
  {
    id: 'proj-002',
    name: 'Node JWT Authentication',
    desc: 'JavaScript authentication service with JWT token verification and weak secrets',
    lang: 'JavaScript',
    repo: 'https://github.com/demo/node-auth',
    scans: 3,
    date: '2026-09-01',
    sourceType: 'git'
  },
  {
    id: 'proj-003',
    name: 'TypeScript E-Commerce Core',
    desc: 'Full-stack TypeScript frontend and backend microservices with permissive CORS',
    lang: 'TypeScript',
    repo: 'https://github.com/demo/ts-ecommerce',
    scans: 2,
    date: '2026-08-30',
    sourceType: 'git'
  },
];

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectItem[]>(() => {
    const saved = localStorage.getItem('user_projects_cache');
    return saved ? JSON.parse(saved) : DEFAULT_PROJECTS;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Form State
  const [sourceType, setSourceType] = useState<'git' | 'code'>('git');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [lang, setLang] = useState('Python');
  const [repo, setRepo] = useState('');
  const [fileName, setFileName] = useState('main.py');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync with backend API cleanly without creating duplicate cards
  useEffect(() => {
    let isMounted = true;
    const fetchBackendProjects = async () => {
      try {
        const res = await api.get('/projects/');
        if (res.data && Array.isArray(res.data) && res.data.length > 0 && isMounted) {
          const mapped: ProjectItem[] = res.data.map((p: any) => {
            const repoUrl: string = p.repositories?.[0]?.repo_url || 'https://github.com/workspace/project';
            return {
              id: p.id,
              name: p.name,
              desc: p.description || 'AI-generated repository project',
              lang: p.primary_language || 'Python',
              repo: repoUrl,
              scans: 1,
              date: new Date(p.created_at || Date.now()).toISOString().split('T')[0],
              sourceType: repoUrl.startsWith('Direct Code Snippet:') ? 'code' : 'git',
            };
          });

          const saved = localStorage.getItem('user_projects_cache');
          let customOnly: ProjectItem[] = [];
          if (saved) {
            try {
              const parsed: ProjectItem[] = JSON.parse(saved);
              for (const cp of parsed) {
                const byId = mapped.find((m) => m.id === cp.id);
                if (byId) continue;

                // Deduplicate legacy client proj-* duplicates that match an existing backend project
                const matchByNameAndRepo = mapped.find(
                  (m) => m.name === cp.name && (m.repo === cp.repo || cp.id === 'proj-001')
                );
                if (matchByNameAndRepo) {
                  const legacyCode = localStorage.getItem(`project_custom_code_${cp.id}`);
                  const legacyFile = localStorage.getItem(`project_custom_filename_${cp.id}`);
                  const legacyFindings = localStorage.getItem(`project_findings_${cp.id}`);
                  const legacyFinding = localStorage.getItem(`project_finding_${cp.id}`);
                  if (legacyCode && !localStorage.getItem(`project_custom_code_${matchByNameAndRepo.id}`)) {
                    localStorage.setItem(`project_custom_code_${matchByNameAndRepo.id}`, legacyCode);
                    if (legacyFile) localStorage.setItem(`project_custom_filename_${matchByNameAndRepo.id}`, legacyFile);
                    if (legacyFindings) localStorage.setItem(`project_findings_${matchByNameAndRepo.id}`, legacyFindings);
                    if (legacyFinding) localStorage.setItem(`project_finding_${matchByNameAndRepo.id}`, legacyFinding);
                    persistProjectFile(matchByNameAndRepo.id, legacyFile || 'main.py', legacyCode);
                  }
                  continue;
                }

                customOnly.push(cp);
              }
            } catch {
              // ignore
            }
          }

          const seenIds = new Set<string>();
          const merged = [...customOnly, ...mapped].filter((item) => {
            if (seenIds.has(item.id)) return false;
            seenIds.add(item.id);
            return true;
          });
          setProjects(merged);
          localStorage.setItem('user_projects_cache', JSON.stringify(merged));
        }
      } catch {
        // Fallback to local cached / default projects
      }
    };
    fetchBackendProjects();
    return () => { isMounted = false; };
  }, []);

  const handleOpenWorkspace = (id: string) => {
    navigate(`/projects/${id}`);
  };

  const handleCreateProject = async (e?: React.FormEvent, runImmediateScan: boolean = false) => {
    if (e) e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    const cleanName = name.trim();
    const cleanFileName = (fileName || 'main.py').trim() || 'main.py';
    const cleanDesc = desc.trim() || (sourceType === 'code' ? 'Direct code snippet analysis workspace' : 'AI-generated codebase targeted for SAST review');
    const cleanRepo = sourceType === 'git'
      ? (repo.trim() || `https://github.com/research/${cleanName.toLowerCase().replace(/\s+/g, '-')}`)
      : `Direct Code Snippet: ${cleanFileName}`;

    let canonicalId = `proj-${Date.now()}`;
    let createdOnBackend = false;

    try {
      const res = await api.post('/projects/', {
        name: cleanName,
        description: cleanDesc,
        primary_language: lang,
        repo_url: cleanRepo,
      });
      if (res.data?.id) {
        canonicalId = res.data.id;
        createdOnBackend = true;
      }
    } catch {
      // Backend request fallback to local state
    }

    const newProject: ProjectItem = {
      id: canonicalId,
      name: cleanName,
      desc: cleanDesc,
      lang,
      repo: cleanRepo,
      scans: runImmediateScan ? 1 : 0,
      date: new Date().toISOString().split('T')[0],
      sourceType,
    };

    // Store pasted code under the single canonical ID and sync file to backend sandbox
    if (sourceType === 'code') {
      localStorage.setItem(`project_custom_code_${canonicalId}`, codeSnippet);
      localStorage.setItem(`project_custom_filename_${canonicalId}`, cleanFileName);
      const allFindings = detectAllVulnerabilities(codeSnippet, cleanFileName, canonicalId);
      localStorage.setItem(`project_findings_${canonicalId}`, JSON.stringify(allFindings));
      if (allFindings.length > 0) {
        localStorage.setItem(`project_finding_${canonicalId}`, JSON.stringify(allFindings[0]));
      } else {
        localStorage.removeItem(`project_finding_${canonicalId}`);
      }

      if (createdOnBackend && codeSnippet.trim()) {
        await persistProjectFile(canonicalId, cleanFileName, codeSnippet);
      }
    }

    const updated = [newProject, ...projects.filter((p) => p.id !== canonicalId)];
    setProjects(updated);
    localStorage.setItem('user_projects_cache', JSON.stringify(updated));

    setSubmitting(false);
    setIsModalOpen(false);
    setName('');
    setDesc('');
    setRepo('');

    if (runImmediateScan) {
      setToastMessage(`Project "${newProject.name}" created! Launching SAST + LLM Security Review...`);
      setToastType('success');
      setTimeout(() => {
        navigate(`/projects/${canonicalId}?autofocus=scan`);
      }, 300);
    } else {
      showToast(`✓ Project "${newProject.name}" created successfully!`);
    }
  };

  const handleLoadGitPreset = () => {
    setName('LangChain Agent Pipeline');
    setDesc('Autonomous AI agent orchestration workflow with dynamic prompt templating and external tool execution');
    setLang('Python');
    setRepo('https://github.com/ai-research/agent-pipeline-vulnerable');
  };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleRequestDelete = (e: React.MouseEvent, proj: ProjectItem) => {
    e.stopPropagation();
    setDeleteTarget(proj);
    setDeleteConfirmText('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    api.delete(`/projects/${deleteTarget.id}`).catch(() => {});
    // Clear any stored code/findings for this project
    localStorage.removeItem(`project_custom_code_${deleteTarget.id}`);
    localStorage.removeItem(`project_custom_filename_${deleteTarget.id}`);
    localStorage.removeItem(`project_finding_${deleteTarget.id}`);
    localStorage.removeItem(`project_findings_${deleteTarget.id}`);
    const updated = projects.filter(p => p.id !== deleteTarget.id);
    setProjects(updated);
    localStorage.setItem('user_projects_cache', JSON.stringify(updated));
    setDeleteTarget(null);
    setDeleteConfirmText('');
    showToast(`"${deleteTarget.name}" has been permanently deleted.`, 'success');
  };

  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.lang.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-20 right-8 z-50 flex items-center space-x-2 px-4 py-3 rounded-xl border-2 text-xs font-mono font-bold shadow-2xl backdrop-blur-md animate-in fade-in ${
          toastType === 'error'
            ? 'bg-red-50 border-red-300 text-red-900'
            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
        }`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner matching Dashboard style */}
      <div className="p-6 rounded-2xl bg-white border-2 border-blue-200 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 font-extrabold border border-blue-300 uppercase tracking-wider">
              Workspace Registry
            </span>
            <span className="text-xs font-mono text-emerald-800 font-extrabold">{projects.length} Active Repositories</span>
          </div>
          <h1 className="text-2xl font-black text-black flex items-center space-x-2 tracking-tight">
            <FolderGit2 className="w-6 h-6 text-blue-600 stroke-[2.5]" />
            <span>Project Workspaces</span>
          </h1>
          <p className="text-xs text-black font-semibold leading-relaxed">
            Manage target repositories, paste direct source code, and run SAST + LLM vulnerability analysis
          </p>
        </div>

        <button
          onClick={() => {
            setName('');
            setDesc('');
            setIsModalOpen(true);
          }}
          className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>New Project / Paste Code</span>
        </button>
      </div>

      {/* Search & Statistics Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-white border-2 border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-black absolute left-3.5 top-3 stroke-[2.5]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by name, language..."
            className="w-full bg-white border-2 border-slate-300 rounded-xl pl-10 pr-3 py-2 text-xs text-black font-bold placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center space-x-4 text-xs font-mono text-black font-bold">
          <span>Total: <strong className="text-blue-700 font-black">{projects.length}</strong></span>
          <span>•</span>
          <span>Languages: <strong className="text-purple-700 font-black">{Array.from(new Set(projects.map(p => p.lang))).join(', ')}</strong></span>
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProjects.map((proj) => (
          <div
            key={proj.id}
            onClick={() => handleOpenWorkspace(proj.id)}
            className="cursor-pointer p-6 rounded-xl bg-white border-2 border-slate-200 shadow-sm hover:border-blue-500 hover:shadow-md flex flex-col justify-between space-y-4 group transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-blue-800 font-extrabold">
                  {proj.lang}
                </span>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-mono text-black font-black">{proj.scans} Scans</span>
                  <button
                    onClick={(e) => handleRequestDelete(e, proj)}
                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-all"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-black text-black mt-3 group-hover:text-blue-700 transition-colors">
                {proj.name}
              </h3>
              <p className="text-xs text-black font-semibold mt-1 line-clamp-2 leading-relaxed">
                {proj.desc}
              </p>
            </div>

            <div className="border-t-2 border-slate-100 pt-4 space-y-3">
              <div className="flex items-center space-x-2 text-xs text-black font-mono font-bold">
                {proj.sourceType === 'code' ? (
                  <Code2 className="w-4 h-4 text-purple-700 shrink-0 stroke-[2.5]" />
                ) : (
                  <GitBranch className="w-4 h-4 text-blue-700 shrink-0 stroke-[2.5]" />
                )}
                <span className="truncate">{proj.repo}</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenWorkspace(proj.id);
                }}
                className="w-full flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-black text-blue-800 hover:bg-blue-600 hover:text-white transition-all shadow-sm"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5] group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredProjects.length === 0 && (
        <div className="text-center py-12 bg-white rounded-xl border-2 border-slate-200 shadow-sm">
          <p className="text-sm text-black font-bold">No project workspaces match your search query.</p>
        </div>
      )}

      {/* Create Project / Code Popup Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-white border-2 border-slate-200 p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <FolderGit2 className="w-6 h-6 text-blue-600" />
                <h2 className="text-base font-black text-black">Add Workspace / Direct Code Analysis</h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-black hover:bg-slate-100"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Ingestion Mode Switcher */}
            <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-100 rounded-xl border-2 border-slate-200">
              <button
                type="button"
                onClick={() => setSourceType('git')}
                className={`flex items-center justify-center space-x-2 py-2.5 rounded-lg text-xs font-black transition-all ${
                  sourceType === 'git'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-black hover:text-blue-700'
                }`}
              >
                <GitBranch className="w-4 h-4 stroke-[2.5]" />
                <span>Git Repository Link</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceType('code');
                  if (!name) setName('Direct Code Review');
                  setCodeSnippet('');
                }}
                className={`flex items-center justify-center space-x-2 py-2.5 rounded-lg text-xs font-black transition-all ${
                  sourceType === 'code'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-black hover:text-blue-700'
                }`}
              >
                <Code2 className="w-4 h-4 stroke-[2.5]" />
                <span>Direct Code Input / Paste Code</span>
              </button>
            </div>

            <form onSubmit={(e) => handleCreateProject(e, false)} className="space-y-4">
              {/* Project Name & Language */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-black">Project Name *</label>
                    {sourceType === 'git' && (
                      <button
                        type="button"
                        onClick={handleLoadGitPreset}
                        className="flex items-center space-x-1 text-[11px] text-blue-700 hover:text-blue-800 font-mono font-bold"
                      >
                        <Sparkles className="w-3 h-3 stroke-[2.5]" />
                        <span>AI Git Preset</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={sourceType === 'git' ? 'e.g. FastAPI Microservice Demo' : 'e.g. Auth Token Validator'}
                    required
                    className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-black">Primary Language</label>
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                  >
                    <option value="Python">Python</option>
                    <option value="JavaScript">JavaScript</option>
                    <option value="TypeScript">TypeScript</option>
                    <option value="Go">Go</option>
                    <option value="Java">Java</option>
                  </select>
                </div>
              </div>

              {/* Mode A: Git Link */}
              {sourceType === 'git' && (
                <>
                  <div>
                    <label className="text-xs font-black text-black">Git Repository URL *</label>
                    <input
                      type="text"
                      value={repo}
                      onChange={(e) => setRepo(e.target.value)}
                      placeholder="https://github.com/organization/repo.git"
                      required
                      className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-mono font-bold focus:outline-none focus:border-blue-600 mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-black">Description</label>
                    <textarea
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      rows={2}
                      placeholder="Summary of codebase purpose and architecture"
                      className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1 resize-none"
                    />
                  </div>
                </>
              )}

              {/* Mode B: Direct Code Input */}
              {sourceType === 'code' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-black">File Name / Path</label>
                      <span className="text-[11px] text-black font-mono font-bold">e.g. main.py or server.js</span>
                    </div>
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="main.py"
                      className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-1.5 text-xs text-black font-mono font-bold focus:outline-none focus:border-blue-600 mt-1"
                    />
                  </div>

                  {/* Code Editor Box */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-black text-black">Paste / Type Code Directly *</label>
                      <span className="text-[11px] font-mono text-blue-700 font-extrabold">
                        {codeSnippet.split('\n').length} lines
                      </span>
                    </div>
                    <textarea
                      value={codeSnippet}
                      onChange={(e) => setCodeSnippet(e.target.value)}
                      rows={10}
                      placeholder="Paste your source code here and click 'Check & Scan Code Now' to detect vulnerabilities..."
                      required
                      className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-3 text-xs font-mono text-black font-bold focus:outline-none focus:border-blue-600 resize-y leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-full sm:w-auto px-5 py-2.5 bg-white border-2 border-slate-300 hover:bg-slate-50 text-xs font-black text-black rounded-xl transition-all"
                >
                  Cancel
                </button>

                <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !name.trim()}
                    className="flex-1 sm:flex-none px-5 py-2.5 bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-xs font-black text-black rounded-xl transition-all disabled:opacity-50"
                  >
                    {submitting ? 'Creating...' : 'Create Workspace'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCreateProject(undefined, true)}
                    disabled={submitting || !name.trim() || (sourceType === 'code' && !codeSnippet.trim())}
                    className="flex-1 sm:flex-none flex items-center justify-center space-x-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95 disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    <span>Check & Scan Code Now</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── Delete Confirmation Modal ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white border-2 border-red-200 p-6 space-y-5 shadow-2xl">
            {/* Header */}
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600 stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-base font-black text-black">Delete Project?</h2>
                <p className="text-xs text-black font-semibold mt-1">
                  This will permanently remove the project, all its scan history, and stored code from your workspace. This action <span className="text-red-600 font-bold">cannot be undone</span>.
                </p>
              </div>
            </div>

            {/* Project info */}
            <div className="p-3.5 rounded-xl bg-slate-50 border-2 border-slate-200">
              <div className="flex items-center space-x-2">
                <Shield className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-black text-black">{deleteTarget.name}</span>
                <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">{deleteTarget.lang}</span>
              </div>
              <p className="text-xs text-black font-semibold mt-1 ml-6">{deleteTarget.desc}</p>
            </div>

            {/* Confirm by typing project name */}
            <div>
              <label className="text-xs font-bold text-black">
                Type <span className="text-red-600 font-mono font-black">{deleteTarget.name}</span> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type project name exactly..."
                autoFocus
                className="w-full mt-2 bg-white border-2 border-slate-300 focus:border-red-500 rounded-xl px-3 py-2 text-xs text-black font-mono font-bold focus:outline-none"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end space-x-3 pt-1">
              <button
                onClick={() => { setDeleteTarget(null); setDeleteConfirmText(''); }}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border-2 border-slate-300 text-xs font-black text-black rounded-xl transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleteConfirmText.trim() !== deleteTarget.name}
                className="flex items-center space-x-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black text-white rounded-xl transition-all active:scale-95 shadow-md shadow-red-500/20"
              >
                <Trash2 className="w-4 h-4 stroke-[2.5]" />
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
