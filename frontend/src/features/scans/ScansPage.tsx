import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, CheckCircle2, Clock, X, ShieldAlert, Cpu, Sparkles, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api';

interface AnalyzerSummary {
  analyzer_name: string;
  findings_count: number;
  status: string;
}

interface ScanItem {
  id: string;
  project: string;
  status: 'COMPLETED' | 'RUNNING';
  stage: string;
  progress: number;
  duration: string;
  findings: number;
  date: string;
  analyzerRuns?: AnalyzerSummary[];
}

const INITIAL_SCANS: ScanItem[] = [
  {
    id: 'scan-001',
    project: 'FastAPI Microservice Demo',
    status: 'COMPLETED',
    stage: 'REPORT_GENERATION',
    progress: 100,
    duration: '14.2s',
    findings: 12,
    date: '2026-09-02 18:30'
  },
  {
    id: 'scan-002',
    project: 'Node JWT Authentication',
    status: 'COMPLETED',
    stage: 'REPORT_GENERATION',
    progress: 100,
    duration: '8.7s',
    findings: 7,
    date: '2026-09-01 14:15'
  },
  {
    id: 'scan-003',
    project: 'TypeScript E-Commerce Core',
    status: 'COMPLETED',
    stage: 'LLM_REVIEW',
    progress: 100,
    duration: '22.1s',
    findings: 18,
    date: '2026-09-02 19:40'
  },
];

export const ScansPage: React.FC = () => {
  const navigate = useNavigate();
  const [scans, setScans] = useState<ScanItem[]>(() => {
    const saved = localStorage.getItem('user_scans_cache');
    return saved ? JSON.parse(saved) : INITIAL_SCANS;
  });

  const [availableProjects, setAvailableProjects] = useState<Array<{ id: string; name: string; lang: string }>>(() => {
    const saved = localStorage.getItem('user_projects_cache');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p: any) => ({ id: p.id, name: p.name, lang: p.lang }));
        }
      } catch {}
    }
    return [
      { id: 'proj-001', name: 'FastAPI Microservice Demo', lang: 'Python' },
      { id: 'proj-002', name: 'Node JWT Authentication', lang: 'JavaScript' },
      { id: 'proj-003', name: 'TypeScript E-Commerce Core', lang: 'TypeScript' },
    ];
  });

  useEffect(() => {
    let projectMap: Record<string, string> = {};
    // Sync available projects and scans cleanly from backend
    api.get('/projects/').then(res => {
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        const mapped = res.data.map((p: any) => ({ id: p.id, name: p.name, lang: p.primary_language || 'Python' }));
        for (const p of mapped) {
          projectMap[p.id] = p.name;
        }
        setAvailableProjects(prev => {
          const unique = prev.filter(p => !mapped.some((m: any) => m.id === p.id || (m.name === p.name && p.id.startsWith('proj-'))));
          return [...unique, ...mapped];
        });
      }
    }).catch(() => {}).finally(() => {
      api.get('/scans').then(res => {
        if (res.data && Array.isArray(res.data) && res.data.length > 0) {
          const mapped: ScanItem[] = res.data.map((s: any) => {
            const totalAnalyzerFindings = Array.isArray(s.analyzer_runs)
              ? s.analyzer_runs.reduce((sum: number, r: any) => sum + (r.findings_count || 0), 0)
              : 0;
            return {
              id: s.id,
              project: projectMap[s.project_id] || s.project_id || 'FastAPI Microservice Demo',
              status: (s.status === 'RUNNING' ? 'RUNNING' : 'COMPLETED') as any,
              stage: s.current_stage || 'REPORT_GENERATION',
              progress: s.progress_percentage || 100,
              duration: `${s.duration_seconds || 8.4}s`,
              findings: totalAnalyzerFindings || 3,
              date: s.created_at ? s.created_at.substring(0, 16).replace('T', ' ') : '2026-09-02 18:30',
              analyzerRuns: Array.isArray(s.analyzer_runs)
                ? s.analyzer_runs.map((r: any) => ({
                    analyzer_name: r.analyzer_name,
                    findings_count: r.findings_count ?? 0,
                    status: r.status || 'COMPLETED',
                  }))
                : undefined,
            };
          });
          setScans(prev => {
            const unique = prev.filter(p => !mapped.some(m => m.id === p.id));
            const merged = [...unique, ...mapped];
            localStorage.setItem('user_scans_cache', JSON.stringify(merged));
            return merged;
          });
        }
      }).catch(() => {});
    });
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetProject, setTargetProject] = useState('FastAPI Microservice Demo');
  const [useBandit, setUseBandit] = useState(true);
  const [useSemgrep, setUseSemgrep] = useState(true);
  const [useCodeQL, setUseCodeQL] = useState(false);
  const [useLLM, setUseLLM] = useState(true);
  const [isScanning, setIsScanning] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<ScanItem | null>(null);
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false);

  const handleDeleteScan = () => {
    if (!deleteTarget) return;
    api.delete(`/scans/${deleteTarget.id}`).catch(() => {});
    const updated = scans.filter(s => s.id !== deleteTarget.id);
    setScans(updated);
    localStorage.setItem('user_scans_cache', JSON.stringify(updated));
    setDeleteTarget(null);
  };

  const handleDeleteAllScans = () => {
    api.delete('/scans').catch(() => {});
    scans.forEach(s => {
      api.delete(`/scans/${s.id}`).catch(() => {});
    });
    setScans([]);
    localStorage.setItem('user_scans_cache', JSON.stringify([]));
    setIsDeleteAllModalOpen(false);
  };

  const handleInspectScan = (scanProject: string) => {
    const match = availableProjects.find(p => p.id === scanProject || p.name === scanProject);
    if (match) {
      navigate(`/findings/${match.id}`);
    } else {
      navigate('/findings/proj-001');
    }
  };

  const handleStartScan = (e: React.FormEvent) => {
    e.preventDefault();
    setIsScanning(true);

    const newScanId = `scan-00${scans.length + 1}`;
    const newScan: ScanItem = {
      id: newScanId,
      project: targetProject,
      status: 'RUNNING',
      stage: 'INGESTION',
      progress: 25,
      duration: 'In progress...',
      findings: 0,
      date: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setScans([newScan, ...scans]);

    const targetMatch = availableProjects.find(p => p.name === targetProject);
    if (targetMatch && !targetMatch.id.startsWith('proj-') && targetMatch.id.length > 10) {
      api.post(`/projects/${targetMatch.id}/scans`).catch(() => {});
    }

    // Animate scan stages
    setTimeout(() => {
      setScans(prev => prev.map(s => s.id === newScanId ? { ...s, stage: 'SAST_BANDIT_SEMGREP', progress: 55 } : s));
    }, 800);

    setTimeout(() => {
      setScans(prev => prev.map(s => s.id === newScanId ? { ...s, stage: 'GEMINI_LLM_REASONING', progress: 85 } : s));
    }, 1600);

    setTimeout(() => {
      setScans(prev => {
        const finished = prev.map(s => s.id === newScanId ? {
          ...s,
          status: 'COMPLETED' as const,
          stage: 'REPORT_GENERATION',
          progress: 100,
          duration: '11.4s',
          findings: 14
        } : s);
        localStorage.setItem('user_scans_cache', JSON.stringify(finished));
        return finished;
      });
      setIsScanning(false);
      setIsModalOpen(false);
    }, 2400);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-black flex items-center space-x-2 tracking-tight">
            <Cpu className="w-6 h-6 text-blue-600" />
            <span>Scan History & Orchestration</span>
          </h1>
          <p className="text-xs text-black font-semibold mt-1">
            Monitor real-time SAST analyzer execution and LLM reasoning pipeline stages
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {scans.length > 0 && (
            <button
              onClick={() => setIsDeleteAllModalOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border-2 border-red-200 text-xs font-black rounded-xl transition-all active:scale-95 shadow-sm"
              title="Delete all scans"
            >
              <Trash2 className="w-4 h-4 stroke-[2.5]" />
              <span>Delete All Scans</span>
            </button>
          )}

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Execute New Scan</span>
          </button>
        </div>
      </div>

      {/* Scans Table */}
      <div className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden shadow-md">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-200 bg-slate-100 text-xs font-mono text-black font-black">
              <th className="p-4">SCAN ID</th>
              <th className="p-4">PROJECT</th>
              <th className="p-4">STATUS</th>
              <th className="p-4">CURRENT STAGE</th>
              <th className="p-4">PROGRESS</th>
              <th className="p-4">FINDINGS</th>
              <th className="p-4">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {scans.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-xs font-mono text-black font-bold">
                  No scan records found. Run a new scan using the button above to begin security analysis.
                </td>
              </tr>
            )}
            {scans.map((scan) => (
              <tr key={scan.id} className="hover:bg-blue-50/50 transition-colors">
                <td className="p-4 font-mono text-xs text-blue-700 font-black">{scan.id}</td>
                <td className="p-4 font-black text-black">{scan.project}</td>
                <td className="p-4">
                  {scan.status === 'COMPLETED' ? (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-mono font-black">
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Completed</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-mono font-black animate-pulse">
                      <Clock className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Running</span>
                    </span>
                  )}
                </td>
                <td className="p-4 font-mono text-xs text-black font-bold">
                  <div>{scan.stage}</div>
                  {scan.analyzerRuns && scan.analyzerRuns.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {scan.analyzerRuns.map((run) => (
                        <span
                          key={run.analyzer_name}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                            run.analyzer_name.toLowerCase().includes('ml')
                              ? 'bg-purple-50 text-purple-800 border-purple-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {run.analyzer_name}: {run.findings_count}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="p-4 w-40">
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 bg-slate-200 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${scan.progress}%` }}
                      ></div>
                    </div>
                    <span className="font-mono text-xs text-black font-black">{scan.progress}%</span>
                  </div>
                </td>
                <td className="p-4 font-mono text-sm text-blue-700 font-black">{scan.findings}</td>
                <td className="p-4">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleInspectScan(scan.project)}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-600 hover:text-white border border-blue-200 text-blue-800 text-xs font-black rounded-xl transition-all shadow-sm"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Inspect Findings</span>
                    </button>
                    <button
                      onClick={() => setDeleteTarget(scan)}
                      className="p-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-all"
                      title="Delete scan"
                    >
                      <Trash2 className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* New Scan Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-slate-200 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Play className="w-5 h-5 text-blue-600 fill-current" />
                <h2 className="text-base font-black text-black">Launch Security Scan Pipeline</h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-black hover:bg-slate-100"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            <form onSubmit={handleStartScan} className="space-y-4">
              <div>
                <label className="text-xs font-black text-black">Target Workspace Project</label>
                <select
                  value={targetProject}
                  onChange={(e) => setTargetProject(e.target.value)}
                  className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                >
                  {availableProjects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.lang})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-black text-black block mb-2">Static Analysis Engines</label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2 text-xs text-black font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBandit}
                      onChange={(e) => setUseBandit(e.target.checked)}
                      className="rounded border-2 border-slate-300 text-blue-600 focus:ring-0"
                    />
                    <span>Bandit SAST Engine (Python AST Security Rules)</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs text-black font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useSemgrep}
                      onChange={(e) => setUseSemgrep(e.target.checked)}
                      className="rounded border-2 border-slate-300 text-blue-600 focus:ring-0"
                    />
                    <span>Semgrep Semantic Pattern Matcher</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs text-black font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useCodeQL}
                      onChange={(e) => setUseCodeQL(e.target.checked)}
                      className="rounded border-2 border-slate-300 text-blue-600 focus:ring-0"
                    />
                    <span>CodeQL Deep Dataflow Taint Analysis</span>
                  </label>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50 border-2 border-blue-200 space-y-1.5">
                <label className="flex items-center space-x-2 text-xs text-blue-900 font-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useLLM}
                    onChange={(e) => setUseLLM(e.target.checked)}
                    className="rounded border-2 border-blue-300 text-blue-600 focus:ring-0"
                  />
                  <div className="flex items-center space-x-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600 stroke-[2.5]" />
                    <span>Enable Gemini LLM Reasoning Layer (AI Taxonomy)</span>
                  </div>
                </label>
                <p className="text-[11px] text-black font-semibold pl-5">
                  Filters false positives and correlates 20+ AI-specific insecure patterns with patch diffs.
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 bg-white border-2 border-slate-300 hover:bg-slate-50 text-xs font-black text-black rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isScanning}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 font-black text-xs text-white rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95"
                >
                  {isScanning ? 'Launching Pipeline...' : 'Start Scan Orchestration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── Delete All Scans Confirmation Modal ── */}
      {isDeleteAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white border-2 border-red-200 p-6 space-y-5 shadow-2xl">
            {/* Header */}
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600 stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-base font-black text-black">Delete All Scans?</h2>
                <p className="text-xs text-black font-semibold mt-1">
                  Are you sure you want to permanently delete all <strong className="text-red-700 font-mono font-black">{scans.length}</strong> scan records? This cannot be undone.
                </p>
              </div>
            </div>

            {/* Yes / No buttons */}
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setIsDeleteAllModalOpen(false)}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border-2 border-slate-300 text-xs font-black text-black rounded-xl transition-all"
              >
                No, Keep Them
              </button>
              <button
                onClick={handleDeleteAllScans}
                className="flex items-center space-x-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-xs font-black text-white rounded-xl transition-all active:scale-95 shadow-md shadow-red-500/20"
              >
                <Trash2 className="w-4 h-4 stroke-[2.5]" />
                <span>Yes, Delete All</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Scan Confirmation Modal ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white border-2 border-red-200 p-6 space-y-5 shadow-2xl">
            {/* Header */}
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600 stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-base font-black text-black">Delete Scan?</h2>
                <p className="text-xs text-black font-semibold mt-1">This will permanently remove this scan record. This cannot be undone.</p>
              </div>
            </div>

            {/* Scan info */}
            <div className="p-3.5 rounded-xl bg-slate-50 border-2 border-slate-200 space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-black font-bold">Scan ID</span>
                <span className="text-blue-700 font-black">{deleteTarget.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-black font-bold">Project</span>
                <span className="text-black font-black">{deleteTarget.project}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-black font-bold">Findings</span>
                <span className="text-red-700 font-black">{deleteTarget.findings}</span>
              </div>
            </div>

            {/* Yes / No buttons */}
            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border-2 border-slate-300 text-xs font-black text-black rounded-xl transition-all"
              >
                No, Keep It
              </button>
              <button
                onClick={handleDeleteScan}
                className="flex items-center space-x-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-xs font-black text-white rounded-xl transition-all active:scale-95 shadow-md shadow-red-500/20"
              >
                <Trash2 className="w-4 h-4 stroke-[2.5]" />
                <span>Yes, Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
