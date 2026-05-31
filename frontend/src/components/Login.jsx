import React, { useState } from 'react';
import { Lock, User, AlertCircle, Eye, EyeOff } from 'lucide-react';
import api from '../api';

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await api.post('/auth/login/', { username, password });
      
      // If server returns backup token payload, store it as a robust fallback
      if (response.data.token) {
        localStorage.setItem('access_token', response.data.token);
      }
      
      onLoginSuccess(response.data.user || username);
    } catch (err) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Connection failed. Please ensure MySQL server is active.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-slate-950 px-4">
      {/* Dynamic Ambient Background Glows */}
      <div className="ambient-glow glow-sky -top-40 -left-40 animate-pulse-slow"></div>
      <div className="ambient-glow glow-indigo -bottom-40 -right-40 animate-pulse-slow"></div>

      <div className="relative w-full max-w-md glass-panel rounded-2xl shadow-2xl p-8 z-10">
        {/* Header Title Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 bg-sky-500/10 border border-sky-500/20 rounded-xl mb-4 text-sky-500 shadow-[0_0_15px_rgba(14,165,233,0.15)] animate-bounce">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100 mb-1">Administrative Login</h2>
          <p className="text-sm text-slate-400">Secure Employee Payroll Portal</p>
        </div>

        {/* Error Badge */}
        {error && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm animate-shake">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Username</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full glass-input rounded-xl py-3 pl-11 pr-4 text-slate-200 text-sm placeholder:text-slate-600 focus:ring-sky-500 focus:border-sky-500"
                placeholder="Enter administrative username"
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full glass-input rounded-xl py-3 pl-11 pr-11 text-slate-200 text-sm placeholder:text-slate-600 focus:ring-sky-500 focus:border-sky-500"
                placeholder="Enter administrative passcode"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300 transition-colors"
                disabled={loading}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-semibold py-3 rounded-xl tracking-wider text-sm transition-all duration-300 flex items-center justify-center shadow-[0_0_15px_rgba(2,132,199,0.3)] disabled:opacity-50 disabled:cursor-not-allowed uppercase"
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Verifying Authority...
              </span>
            ) : (
              'Verify Access Authority'
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Corporate Systems. Authorized Admin Access Only.</p>
        </div>
      </div>
    </div>
  );
}
