import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, Mail, User, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', { email, full_name: fullName, password, role: 'researcher' });
      localStorage.setItem('access_token', res.data.access_token);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-slate-100 px-4">
      <div className="w-full max-w-md p-8 rounded-2xl bg-white border-2 border-slate-200 shadow-xl shadow-blue-500/5 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex p-3.5 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/25 text-white mb-2">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-black">Create Research Profile</h1>
          <p className="text-xs text-black font-bold">Self-Securing Codebase Platform Access</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-200 text-red-700 text-xs font-mono font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-black text-black">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-black absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-black font-bold placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all"
                placeholder="Dr. Jane Doe"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-black">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-black absolute left-3.5 top-3.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-black font-bold placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all"
                placeholder="researcher@university.edu"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-black">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-black absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-black font-bold placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center space-x-2 py-3 bg-blue-600 hover:bg-blue-700 font-black text-white text-sm rounded-xl transition-all shadow-md shadow-blue-500/25 active:scale-[0.98]"
          >
            <span>{loading ? 'Creating Profile...' : 'Register & Access System'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center text-xs text-black font-bold">
          Already registered?{' '}
          <Link to="/login" className="text-blue-700 font-black hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
