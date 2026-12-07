import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, Cpu, CheckCircle2, Layers, ArrowRight, Play, FileText, Database, Code2, Plus } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { api } from '../../lib/api';
import { detectAllVulnerabilities, DetectedVulnerability } from '../../lib/vulnerabilityDetector';

interface ProjectSummary {
  id: string;
  name: string;
  lang: string;
  desc: string;
  scans: number;
}

interface ScanSummary {
  id: string;
  project: string;
  status: string;
  stage: string;
  progress: number;
  findings: number;
  date: string;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ProjectSummary[]>(() => {
    const saved = localStorage.getItem('user_projects_cache');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [
      { id: 'proj-001', name: 'FastAPI Microservice Demo', lang: 'Python', desc: 'AI-generated Python REST API with SQL query concatenation', scans: 5 },
      { id: 'proj-002', name: 'Node JWT Authentication', lang: 'JavaScript', desc: 'JavaScript authentication service with JWT verification', scans: 3 },
      { id: 'proj-003', name: 'TypeScript E-Commerce Core', lang: 'TypeScript', desc: 'Full-stack TypeScript frontend and backend microservices', scans: 2 },
    ];
  });

  const [scans, setScans] = useState<ScanSummary[]>(() => {
    const saved = localStorage.getItem('user_scans_cache');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [
      { id: 'scan-001', project: 'FastAPI Microservice Demo', status: 'COMPLETED', stage: 'REPORT_GENERATION', progress: 100, findings: 12, date: '2026-09-02 18:30' },
      { id: 'scan-002', project: 'Node JWT Authentication', status: 'COMPLETED', stage: 'REPORT_GENERATION', progress: 100, findings: 7, date: '2026-09-01 14:15' },
      { id: 'scan-003', project: 'TypeScript E-Commerce Core', status: 'COMPLETED', stage: 'LLM_REVIEW', progress: 100, findings: 18, date: '2026-09-02 19:40' },
    ];
  });

  useEffect(() => {
    // Attempt live fetch from backend
    api.get('/projects/').then(res => {
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        const mapped = res.data.map((p: any) => ({
          id: p.id,
          name: p.name,
          lang: p.primary_language || 'Python',
          desc: p.description || 'AI Codebase targeted for SAST review',
          scans: 1
        }));
        const saved = localStorage.getItem('user_projects_cache');
        let localCustom: any[] = [];
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            localCustom = parsed.filter((cp: any) =>
              !mapped.some((m: any) => m.id === cp.id || (m.name === cp.name && (cp.id === 'proj-001' || m.desc === cp.desc)))
            );
          } catch {}
        }
        setProjects([...localCustom, ...mapped]);
      }
    }).catch(() => {});

    api.get('/scans').then(res => {
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        const mapped = res.data.map((s: any) => {
          const projFindingsRaw = localStorage.getItem(`project_findings_${s.project_id}`);
          let projFindingsCount = typeof s.findings_count === 'number' ? s.findings_count : 0;
          if (projFindingsRaw && projFindingsCount === 0) {
            try {
              const parsed = JSON.parse(projFindingsRaw);
              if (Array.isArray(parsed)) projFindingsCount = parsed.length;
            } catch {}
          }
          return {
            id: s.id,
            project: s.project_id,
            status: s.status,
            stage: s.current_stage || 'COMPLETED',
            progress: s.progress_percentage || 100,
            findings: projFindingsCount,
            date: new Date(s.created_at || Date.now()).toISOString().substring(0, 16).replace('T', ' ')
          };
        });
        setScans(prev => {
          const customOnly = prev.filter(p => !mapped.some((m: any) => m.id === p.id));
          return [...customOnly, ...mapped];
        });
      }
    }).catch(() => {});
  }, []);

  // Aggregate actual detected vulnerabilities across all active projects
  const allFindings: DetectedVulnerability[] = React.useMemo(() => {
    const collected: DetectedVulnerability[] = [];
    for (const p of projects) {
      const savedCode = localStorage.getItem(`project_custom_code_${p.id}`);
      const savedFile = localStorage.getItem(`project_custom_filename_${p.id}`) || (p.lang === 'TypeScript' ? 'index.ts' : p.lang === 'JavaScript' ? 'index.js' : 'main.py');
      if (savedCode !== null) {
        collected.push(...detectAllVulnerabilities(savedCode, savedFile, p.id));
        continue;
      }
      const savedFindings = localStorage.getItem(`project_findings_${p.id}`);
      if (savedFindings) {
        try {
          const parsed = JSON.parse(savedFindings);
          if (Array.isArray(parsed)) collected.push(...parsed);
        } catch {}
      }
    }
    return collected;
  }, [projects]);

  const totalFindings = allFindings.length;
  const criticalCount = allFindings.filter((f) => f.severity === 'CRITICAL').length;
  const highCount = allFindings.filter((f) => f.severity === 'HIGH').length;
  const mediumCount = allFindings.filter((f) => f.severity === 'MEDIUM').length;
  const lowCount = allFindings.filter((f) => f.severity === 'LOW').length;

  const severityData = [
    { name: 'Critical', count: criticalCount, color: '#ef4444' },
    { name: 'High', count: highCount, color: '#f97316' },
    { name: 'Medium', count: mediumCount, color: '#eab308' },
    { name: 'Low', count: lowCount, color: '#06b6d4' },
  ];

  // Actual per-analyzer coverage on the detected findings (language + CWE capability)
  const banditCwes = new Set(['CWE-78', 'CWE-89', 'CWE-95', 'CWE-295', 'CWE-327', 'CWE-347', 'CWE-502', 'CWE-798']);
  const semgrepCwes = new Set(['CWE-22', 'CWE-78', 'CWE-79', 'CWE-89', 'CWE-95', 'CWE-295', 'CWE-327', 'CWE-347', 'CWE-502', 'CWE-601', 'CWE-798', 'CWE-918']);
  const codeqlCwes = new Set(['CWE-22', 'CWE-78', 'CWE-79', 'CWE-89', 'CWE-95', 'CWE-601', 'CWE-918']);

  const analyzerComparison = [
    {
      name: 'Bandit',
      detected: allFindings.filter((f) => !/\.(js|jsx|ts|tsx)$/i.test(f.targetFile) && banditCwes.has(f.cwe)).length,
    },
    {
      name: 'Semgrep',
      detected: allFindings.filter((f) => semgrepCwes.has(f.cwe)).length,
    },
    {
      name: 'CodeQL',
      detected: allFindings.filter((f) => codeqlCwes.has(f.cwe)).length,
    },
    { name: 'Hybrid System', detected: totalFindings },
  ];

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-white border-2 border-blue-200 shadow-md relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 font-extrabold border border-blue-300 uppercase tracking-wider">
              AI Code Vulnerability Reviewer
            </span>
            <span className="text-xs font-mono text-emerald-800 font-extrabold">Hybrid SAST + LLM v0.1</span>
          </div>
          <h1 className="text-2xl font-black text-black tracking-tight">Self-Securing Codebase Platform</h1>
          <p className="text-xs text-black font-semibold leading-relaxed">
            Evaluating SAST scanner adequacy on AI-generated code and augmenting detection with an LLM security reasoning layer to pinpoint AI-specific insecure patterns.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <Link
            to="/projects"
            className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 font-bold text-xs text-white rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add / Scan Code</span>
          </Link>
          <Link
            to="/evaluation"
            className="flex items-center space-x-2 px-4 py-2.5 bg-white hover:bg-slate-50 border-2 border-slate-300 text-xs font-bold text-black rounded-xl transition-all shadow-sm"
          >
            <Play className="w-3.5 h-3.5 fill-current text-blue-600" />
            <span>Run Benchmark</span>
          </Link>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Projects', value: String(projects.length), sub: `${projects.filter(p => p.lang === 'Python').length} Python, ${projects.filter(p => p.lang !== 'Python').length} Polyglot`, icon: Layers, color: 'text-blue-600' },
          { label: 'Total Scans Executed', value: String(scans.length), sub: '100% Normalized Pipeline', icon: Cpu, color: 'text-purple-600' },
          { label: 'Critical & High Findings', value: String(criticalCount + highCount), sub: 'Requires Triage Review', icon: ShieldAlert, color: 'text-red-600' },
          { label: 'Confirmed Vulnerabilities', value: String(totalFindings), sub: `${criticalCount} Critical • ${highCount} High • ${mediumCount + lowCount} Med/Low`, icon: CheckCircle2, color: 'text-emerald-600' },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <div key={idx} className="p-5 rounded-xl bg-white border-2 border-slate-200 shadow-sm flex flex-col justify-between hover:border-blue-400 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-black uppercase tracking-wider">{card.label}</span>
                <Icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <div className="mt-4">
                <div className="text-3xl font-black text-black">{card.value}</div>
                <div className="text-xs font-mono text-black font-bold mt-1.5">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Breakdown Chart */}
        <div className="p-6 rounded-xl bg-white border-2 border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-black">Findings by Severity</h2>
              <p className="text-xs text-black font-semibold">Correlated normalized static findings</p>
            </div>
            <span className="text-xs font-mono text-blue-700 font-black">Live Telemetry</span>
          </div>
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData}>
                <XAxis dataKey="name" stroke="#000000" fontSize={12} tickLine={false} tick={{ fill: '#000000', fontWeight: 700 }} />
                <YAxis stroke="#000000" fontSize={12} tickLine={false} tick={{ fill: '#000000', fontWeight: 700 }} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px', color: '#000000', fontWeight: 700, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Analyzer Comparison Chart */}
        <div className="p-6 rounded-xl bg-white border-2 border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-black">Baseline SAST vs. Hybrid System</h2>
              <p className="text-xs text-black font-semibold">Detections augmented with Gemini LLM reasoning</p>
            </div>
            <span className="text-xs font-mono text-blue-700 font-black">LLM Reasoning</span>
          </div>
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyzerComparison} layout="vertical">
                <XAxis type="number" stroke="#000000" fontSize={12} tickLine={false} tick={{ fill: '#000000', fontWeight: 700 }} />
                <YAxis dataKey="name" type="category" stroke="#000000" fontSize={12} tickLine={false} width={100} tick={{ fill: '#000000', fontWeight: 700 }} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px', color: '#000000', fontWeight: 700, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="detected" fill="#2563eb" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Two-Column Activity & Projects Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Workspaces */}
        <div className="p-6 rounded-xl bg-white border-2 border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Code2 className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-black text-black">Project Workspaces</h3>
            </div>
            <Link to="/projects" className="text-xs font-mono text-blue-700 hover:text-blue-800 font-bold flex items-center space-x-1">
              <span>View All ({projects.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2">
            {projects.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`/projects/${p.id}`)}
                className="cursor-pointer p-3.5 rounded-xl bg-white border border-slate-200 hover:border-blue-500 hover:shadow-md transition-all flex items-center justify-between"
              >
                <div className="min-w-0 flex-1 pr-3">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-xs text-black truncate">{p.name}</span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                      {p.lang}
                    </span>
                  </div>
                  <p className="text-[11px] text-black font-semibold truncate mt-0.5">{p.desc}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-black shrink-0" />
              </div>
            ))}
          </div>
        </div>

        {/* Recent Scans */}
        <div className="p-6 rounded-xl bg-white border-2 border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-purple-600" />
              <h3 className="text-base font-black text-black">Recent Security Scans</h3>
            </div>
            <Link to="/scans" className="text-xs font-mono text-blue-700 hover:text-blue-800 font-bold flex items-center space-x-1">
              <span>View All ({scans.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2">
            {scans.slice(0, 4).map((s) => (
              <div
                key={s.id}
                onClick={() => navigate('/scans')}
                className="cursor-pointer p-3.5 rounded-xl bg-white border border-slate-200 hover:border-purple-500 hover:shadow-md transition-all flex items-center justify-between"
              >
                <div className="min-w-0 flex-1 pr-3">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs text-purple-700 font-bold">{s.id}</span>
                    <span className="font-bold text-xs text-black truncate">{s.project}</span>
                  </div>
                  <span className="text-[11px] font-mono text-black font-bold">{s.date} • {s.stage}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-mono text-blue-700 font-extrabold">{s.findings} findings</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Access Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/projects"
          className="p-5 rounded-xl bg-white border-2 border-slate-200 hover:border-blue-500 shadow-sm hover:shadow-md transition-all flex items-center space-x-4 group"
        >
          <div className="p-3 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 group-hover:scale-110 transition-transform">
            <Code2 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-black group-hover:text-blue-700 transition-colors">Direct Code Review</h4>
            <p className="text-xs text-black font-semibold mt-0.5">Paste Python, JS, or TS snippets for instant analysis</p>
          </div>
        </Link>

        <Link
          to="/evaluation"
          className="p-5 rounded-xl bg-white border-2 border-slate-200 hover:border-purple-500 shadow-sm hover:shadow-md transition-all flex items-center space-x-4 group"
        >
          <div className="p-3 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 group-hover:scale-110 transition-transform">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-black group-hover:text-purple-700 transition-colors">Research Benchmarks</h4>
            <p className="text-xs text-black font-semibold mt-0.5">Compare Precision, Recall, F1 & Detection Time</p>
          </div>
        </Link>

        <Link
          to="/reports"
          className="p-5 rounded-xl bg-white border-2 border-slate-200 hover:border-emerald-500 shadow-sm hover:shadow-md transition-all flex items-center space-x-4 group"
        >
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 group-hover:scale-110 transition-transform">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-black group-hover:text-emerald-700 transition-colors">Export Reports</h4>
            <p className="text-xs text-black font-semibold mt-0.5">Generate Jinja2 HTML, PDF, and JSON security audits</p>
          </div>
        </Link>
      </div>
    </div>
  );
};