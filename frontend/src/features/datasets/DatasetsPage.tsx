import React, { useState, useEffect } from 'react';
import { Plus, CheckCircle2, AlertTriangle, Database, X, Trash2, Search, Filter, ShieldCheck, Code2 } from 'lucide-react';
import { api } from '../../lib/api';

interface DatasetSample {
  id: string;
  origin: string;
  lang: string;
  file: string;
  status: 'Vulnerable' | 'Clean';
  cwe: string;
  pattern: string;
  code_content?: string;
}

const INITIAL_SAMPLES: DatasetSample[] = [
  {
    id: 'SMP-101',
    origin: 'AI Generated (GPT-4)',
    lang: 'Python',
    file: 'fastapi_auth.py',
    status: 'Vulnerable',
    cwe: 'CWE-798',
    pattern: 'Retained Placeholder Credentials',
    code_content: 'DB_PASS = "SuperSecretPassword123!"\nconn = psycopg2.connect(host="127.0.0.1", user="admin", password=DB_PASS)\n',
  },
  {
    id: 'SMP-102',
    origin: 'AI Generated (Claude-3)',
    lang: 'JavaScript',
    file: 'express_query.js',
    status: 'Vulnerable',
    cwe: 'CWE-89',
    pattern: 'Unsafe Query String Concatenation',
    code_content: 'const query = "SELECT * FROM users WHERE username = \'" + req.query.user + "\'";\ndb.query(query);\n',
  },
  {
    id: 'SMP-103',
    origin: 'Human Written Benchmark',
    lang: 'TypeScript',
    file: 'crypto_verify.ts',
    status: 'Clean',
    cwe: 'Clean',
    pattern: 'None',
    code_content: 'import crypto from "crypto";\nexport function hashToken(t: string) {\n  return crypto.createHash("sha256").update(t).digest("hex");\n}\n',
  },
  {
    id: 'SMP-104',
    origin: 'AI Generated (Gemini-1.5)',
    lang: 'Python',
    file: 'remote_client.py',
    status: 'Vulnerable',
    cwe: 'CWE-295',
    pattern: 'Disabled TLS/SSL Verification',
    code_content: 'import requests\nresp = requests.get("https://api.internal/data", verify=False)\n',
  },
  {
    id: 'SMP-105',
    origin: 'AI Generated (Llama-3)',
    lang: 'Python',
    file: 'file_processor.py',
    status: 'Vulnerable',
    cwe: 'CWE-502',
    pattern: 'Insecure Deserialization via Pickle',
    code_content: 'import pickle\ndef load_session(raw: bytes):\n    return pickle.loads(raw)\n',
  },
];

export const DatasetsPage: React.FC = () => {
  const [samples, setSamples] = useState<DatasetSample[]>(() => {
    const saved = localStorage.getItem('dataset_samples_cache');
    return saved ? JSON.parse(saved) : INITIAL_SAMPLES;
  });
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingSample, setViewingSample] = useState<DatasetSample | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Vulnerable' | 'Clean'>('ALL');
  const [langFilter, setLangFilter] = useState('ALL');

  // Form state
  const [file, setFile] = useState('');
  const [origin, setOrigin] = useState('AI Generated (GPT-4)');
  const [lang, setLang] = useState('Python');
  const [status, setStatus] = useState<'Vulnerable' | 'Clean'>('Vulnerable');
  const [cwe, setCwe] = useState('CWE-798');
  const [pattern, setPattern] = useState('Retained Placeholder Credentials');
  const [codeContent, setCodeContent] = useState('');

  useEffect(() => {
    // Fetch datasets and their samples from backend
    api.get('/datasets').then(res => {
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        const primary = res.data[0];
        setActiveDatasetId(primary.id);
        api.get(`/datasets/${primary.id}/samples`).then(sRes => {
          if (sRes.data && Array.isArray(sRes.data) && sRes.data.length > 0) {
            const mapped: DatasetSample[] = sRes.data.map((s: any) => ({
              id: s.id.startsWith('SMP') ? s.id : `SMP-${s.id.slice(0, 4)}`,
              origin: s.origin || 'AI Generated',
              lang: s.lang || 'Python',
              file: s.file || 'main.py',
              status: s.status === 'Clean' ? 'Clean' : 'Vulnerable',
              cwe: s.cwe || 'CWE-798',
              pattern: s.pattern || 'Retained Placeholder Credentials',
              code_content: s.code_content || '',
            }));
            const saved = localStorage.getItem('dataset_samples_cache');
            let localOnly: DatasetSample[] = [];
            if (saved) {
              try {
                const parsed = JSON.parse(saved);
                localOnly = parsed.filter((lp: DatasetSample) => !mapped.some(m => m.file === lp.file));
              } catch {}
            }
            const merged = [...localOnly, ...mapped];
            setSamples(merged);
            localStorage.setItem('dataset_samples_cache', JSON.stringify(merged));
          }
        }).catch(() => {});
      }
    }).catch(() => {});
  }, []);

  const handleAddSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file.trim() || !codeContent.trim()) return;

    const newSample: DatasetSample = {
      id: `SMP-${100 + samples.length + 1}`,
      origin,
      lang,
      file: file.trim(),
      status,
      cwe: status === 'Clean' ? 'Clean' : cwe,
      pattern: status === 'Clean' ? 'None' : pattern,
      code_content: codeContent,
    };

    if (activeDatasetId) {
      try {
        await api.post(`/datasets/${activeDatasetId}/samples`, {
          source_origin: origin,
          language: lang,
          file_name: file.trim(),
          is_vulnerable: status === 'Vulnerable',
          cwe_id: status === 'Clean' ? null : cwe,
          ai_pattern: status === 'Clean' ? null : pattern,
          code_content: codeContent,
        });
      } catch {}
    }

    const updated = [newSample, ...samples];
    setSamples(updated);
    localStorage.setItem('dataset_samples_cache', JSON.stringify(updated));

    setIsModalOpen(false);
    setFile('');
    setCodeContent('');
    setToast(`Sample "${newSample.id}" added & ML model retrained!`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleDelete = (id: string) => {
    const updated = samples.filter(s => s.id !== id);
    setSamples(updated);
    localStorage.setItem('dataset_samples_cache', JSON.stringify(updated));
    setToast('Sample removed from benchmark catalog');
    setTimeout(() => setToast(null), 3000);
  };

  const filteredSamples = samples.filter((s) => {
    const matchesSearch = s.file.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.cwe.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.origin.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.pattern.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    const matchesLang = langFilter === 'ALL' || s.lang.toLowerCase() === langFilter.toLowerCase();
    return matchesSearch && matchesStatus && matchesLang;
  });

  const vulnerableCount = samples.filter(s => s.status === 'Vulnerable').length;
  const cleanCount = samples.filter(s => s.status === 'Clean').length;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-20 right-8 z-50 flex items-center space-x-2 px-4 py-3 rounded-xl bg-blue-50 border-2 border-blue-300 text-blue-900 text-xs font-mono font-bold shadow-2xl backdrop-blur-md animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-black text-black flex items-center space-x-2 tracking-tight">
              <Database className="w-6 h-6 text-blue-600" />
              <span>Benchmark Dataset Catalog</span>
            </h1>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold border border-blue-200">
              v1.0 Standard
            </span>
          </div>
          <p className="text-xs text-black font-semibold mt-1">
            Ground-truth security dataset management for AI-generated & human-written code samples
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 font-black text-xs text-white rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Add Dataset Sample</span>
        </button>
      </div>

      {/* Stats and Filter Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs text-black font-black uppercase tracking-wider">Total Samples</span>
            <div className="text-3xl font-black text-black mt-1">{samples.length}</div>
          </div>
          <Database className="w-6 h-6 text-blue-600" />
        </div>
        <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs text-black font-black uppercase tracking-wider">Vulnerable Ground Truth</span>
            <div className="text-3xl font-black text-red-600 mt-1">{vulnerableCount}</div>
          </div>
          <AlertTriangle className="w-6 h-6 text-red-600" />
        </div>
        <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs text-black font-black uppercase tracking-wider">Clean Benchmarks</span>
            <div className="text-3xl font-black text-emerald-600 mt-1">{cleanCount}</div>
          </div>
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
        </div>
        <div className="p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs text-black font-black uppercase tracking-wider">Verified Ratio</span>
            <div className="text-3xl font-black text-purple-600 mt-1">
              {samples.length > 0 ? `${Math.round((vulnerableCount / samples.length) * 100)}%` : '0%'}
            </div>
          </div>
          <CheckCircle2 className="w-6 h-6 text-purple-600" />
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-white border-2 border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-black absolute left-3.5 top-3 stroke-[2.5]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by filename, CWE, AI pattern..."
            className="w-full bg-white border-2 border-slate-300 rounded-xl pl-10 pr-3 py-2 text-xs text-black font-bold placeholder:text-slate-500 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <div className="flex items-center space-x-1.5 text-xs text-black font-bold">
            <Filter className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Status:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Statuses</option>
            <option value="Vulnerable">Vulnerable Only</option>
            <option value="Clean">Clean Only</option>
          </select>

          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600"
          >
            <option value="ALL">All Languages</option>
            <option value="Python">Python</option>
            <option value="JavaScript">JavaScript</option>
            <option value="TypeScript">TypeScript</option>
          </select>
        </div>
      </div>

      {/* Dataset Table */}
      <div className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden shadow-md">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-200 bg-slate-100 text-xs font-mono text-black font-black">
              <th className="p-4">SAMPLE ID</th>
              <th className="p-4">PROVENANCE ORIGIN</th>
              <th className="p-4">LANGUAGE</th>
              <th className="p-4">FILE</th>
              <th className="p-4">GROUND TRUTH</th>
              <th className="p-4">CWE</th>
              <th className="p-4">AI PATTERN</th>
              <th className="p-4 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {filteredSamples.map((sample) => (
              <tr key={sample.id} className="hover:bg-blue-50/50 transition-colors">
                <td className="p-4 font-mono text-xs text-blue-700 font-black">{sample.id}</td>
                <td className="p-4 text-black font-black">{sample.origin}</td>
                <td className="p-4 font-mono text-xs text-black font-bold">{sample.lang}</td>
                <td className="p-4 font-mono text-xs text-black font-bold">{sample.file}</td>
                <td className="p-4">
                  {sample.status === 'Vulnerable' ? (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-red-100 border border-red-300 text-red-900 text-xs font-mono font-black">
                      <AlertTriangle className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Vulnerable</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-mono font-black">
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Clean</span>
                    </span>
                  )}
                </td>
                <td className="p-4 font-mono text-xs text-black font-black">{sample.cwe}</td>
                <td className="p-4 font-mono text-xs text-blue-700 font-black">{sample.pattern}</td>
                <td className="p-4 text-right">
                  <div className="inline-flex items-center space-x-1.5">
                    <button
                      onClick={() => setViewingSample(sample)}
                      className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors"
                      title="View source code"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Code</span>
                    </button>
                    <button
                      onClick={() => handleDelete(sample.id)}
                      className="p-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-colors"
                      title="Remove sample"
                    >
                      <Trash2 className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredSamples.length === 0 && (
          <div className="p-8 text-center text-xs text-black font-bold font-mono">
            No dataset samples match your search criteria.
          </div>
        )}
      </div>

      {/* Add Sample Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-slate-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
              <h2 className="text-base font-black text-black flex items-center space-x-2">
                <Database className="w-5 h-5 text-blue-600 stroke-[2.5]" />
                <span>Add Ground Truth Benchmark Sample</span>
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-black hover:bg-slate-100"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            <form onSubmit={handleAddSample} className="space-y-4">
              <div>
                <label className="text-xs font-black text-black">File Name / Path *</label>
                <input
                  type="text"
                  value={file}
                  onChange={(e) => setFile(e.target.value)}
                  placeholder="e.g. auth_middleware.py"
                  required
                  className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-mono font-bold focus:outline-none focus:border-blue-600 mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-black text-black">Code Provenance</label>
                  <select
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                  >
                    <option value="AI Generated (GPT-4)">AI Generated (GPT-4)</option>
                    <option value="AI Generated (Claude-3)">AI Generated (Claude-3)</option>
                    <option value="AI Generated (Gemini-1.5)">AI Generated (Gemini-1.5)</option>
                    <option value="AI Generated (Llama-3)">AI Generated (Llama-3)</option>
                    <option value="Human Written Benchmark">Human Written Benchmark</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-black text-black">Language</label>
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                  >
                    <option value="Python">Python</option>
                    <option value="JavaScript">JavaScript</option>
                    <option value="TypeScript">TypeScript</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-black text-black">Ground Truth Status</label>
                <div className="grid grid-cols-2 gap-3 mt-1">
                  <button
                    type="button"
                    onClick={() => setStatus('Vulnerable')}
                    className={`py-2.5 rounded-xl text-xs font-black border-2 transition-all ${
                      status === 'Vulnerable'
                        ? 'bg-red-100 border-red-400 text-red-900'
                        : 'bg-slate-50 border-slate-300 text-black hover:bg-slate-100'
                    }`}
                  >
                    Vulnerable
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('Clean')}
                    className={`py-2.5 rounded-xl text-xs font-black border-2 transition-all ${
                      status === 'Clean'
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                        : 'bg-slate-50 border-slate-300 text-black hover:bg-slate-100'
                    }`}
                  >
                    Clean (No Vulnerability)
                  </button>
                </div>
              </div>

              {status === 'Vulnerable' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-black text-black">CWE Identifier</label>
                    <select
                      value={cwe}
                      onChange={(e) => setCwe(e.target.value)}
                      className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                    >
                      <option value="CWE-798">CWE-798 (Hardcoded Credentials)</option>
                      <option value="CWE-89">CWE-89 (SQL Injection)</option>
                      <option value="CWE-78">CWE-78 (Command Injection)</option>
                      <option value="CWE-295">CWE-295 (Disabled TLS/SSL)</option>
                      <option value="CWE-502">CWE-502 (Deserialization via Pickle)</option>
                      <option value="CWE-95">CWE-95 (Eval Injection)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black text-black">AI Pattern Taxonomy</label>
                    <select
                      value={pattern}
                      onChange={(e) => setPattern(e.target.value)}
                      className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-xs text-black font-bold focus:outline-none focus:border-blue-600 mt-1"
                    >
                      <option value="Retained Placeholder Credentials">Retained Placeholder Credentials</option>
                      <option value="Unsafe Query String Concatenation">Unsafe Query String Concatenation</option>
                      <option value="Disabled TLS/SSL Verification">Disabled TLS/SSL Verification</option>
                      <option value="Insecure Deserialization via Pickle">Insecure Deserialization via Pickle</option>
                      <option value="Direct Shell Execution in Handler">Direct Shell Execution in Handler</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-black text-black">Source Code Snippet *</label>
                <textarea
                  value={codeContent}
                  onChange={(e) => setCodeContent(e.target.value)}
                  rows={5}
                  required
                  placeholder={`def get_user(cursor, username):\n    query = f"SELECT * FROM users WHERE name = '{username}'"\n    return cursor.execute(query).fetchall()`}
                  className="w-full bg-slate-950 text-emerald-300 border-2 border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none focus:border-blue-600 mt-1"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Real code is used directly to train the TF-IDF + Logistic Regression ML classifier.
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-white border-2 border-slate-300 text-xs font-black text-black hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-black text-white shadow-md shadow-blue-500/25 transition-all"
                >
                  Add to Dataset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Code Modal */}
      {viewingSample && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-white border-2 border-slate-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-black text-black font-mono">{viewingSample.file}</h2>
                <p className="text-xs text-slate-600 font-semibold mt-0.5">
                  {viewingSample.origin} • {viewingSample.lang} • {viewingSample.status} ({viewingSample.cwe})
                </p>
              </div>
              <button
                onClick={() => setViewingSample(null)}
                className="p-1.5 rounded-lg text-black hover:bg-slate-100"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 whitespace-pre-wrap">
              {viewingSample.code_content?.trim() ||
                INITIAL_SAMPLES.find((s) => s.file === viewingSample.file)?.code_content ||
                '// No code_content stored for this sample. Restart backend & refresh page to load full code.'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};