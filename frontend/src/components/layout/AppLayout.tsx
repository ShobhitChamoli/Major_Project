import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Shield, LayoutDashboard, FolderGit2, Scan, Database, BarChart3, FileText, LogOut, Terminal } from 'lucide-react';

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    navigate('/login');
  };

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Projects', path: '/projects', icon: FolderGit2 },
    { label: 'Scans', path: '/scans', icon: Scan },
    { label: 'Datasets', path: '/datasets', icon: Database },
    { label: 'Evaluation', path: '/evaluation', icon: BarChart3 },
    { label: 'Reports', path: '/reports', icon: FileText },
  ];

  return (
    <div className="min-h-screen flex bg-white text-black font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r-2 border-slate-200 flex flex-col justify-between p-4 shadow-sm shrink-0">
        <div>
          {/* Logo / Header */}
          <div className="flex items-center space-x-3 px-2 py-3 mb-6">
            <div className="p-2.5 bg-blue-600 rounded-2xl shadow-md shadow-blue-500/20 text-white">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-black text-base text-black leading-tight">Self-Securing</h1>
              <p className="text-xs text-blue-700 font-mono font-black">CODEBASE v0.1</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-black transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/20'
                      : 'text-black hover:text-blue-700 hover:bg-slate-100 font-bold'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-black'}`} />
                  <span className="font-black">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer info & Logout */}
        <div className="border-t-2 border-slate-100 pt-4 space-y-3">
          <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border-2 border-blue-200 flex items-center justify-between text-xs font-mono text-black font-bold">
            <span className="flex items-center gap-1.5 font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              SAST Engine
            </span>
            <span className="text-blue-700 font-black">Active</span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-black text-black hover:bg-red-50 hover:text-red-700 border-2 border-slate-200 hover:border-red-200 transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-white">
        {/* Top Header */}
        <header className="h-16 border-b-2 border-slate-200 bg-white px-6 flex items-center justify-between sticky top-0 z-10 shadow-sm">
          <div className="flex items-center space-x-2 text-xs font-mono text-black font-bold">
            <Terminal className="w-4 h-4 text-blue-600" />
            <span>Hybrid Vulnerability Detection & Reasoning Layer</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-xs px-3.5 py-1.5 rounded-full bg-blue-50 border-2 border-blue-200 text-blue-800 font-mono font-black">
              Academic Major Project Mode
            </span>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-8 bg-white min-h-[calc(100vh-4rem)]">
          {children}
        </div>
      </main>
    </div>
  );
};
