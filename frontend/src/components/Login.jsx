import React, { useState } from 'react';
import { Lock, User, AlertCircle, CheckCircle2, Eye, EyeOff, Shield, Mail, Briefcase, Server, HelpCircle } from 'lucide-react';
import api from '../api';

export default function Login({ onLoginSuccess }) {
  const [isLoginTab, setIsLoginTab] = useState(true);
  
  // Login fields state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  
  // Signup fields state
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpPassword, setSmtpPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginUsername || !loginPassword) {
      setError('Please fill in all credentials.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.post('/auth/login/', { 
        username: loginUsername, 
        password: loginPassword 
      });
      
      if (response.data.token) {
        localStorage.setItem('access_token', response.data.token);
      }
      
      onLoginSuccess(response.data.user || loginUsername);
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

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (!signupUsername || !signupPassword || !signupEmail || !senderEmail || !smtpPassword) {
      setError('Please fill in all required setup fields.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.post('/auth/signup/', {
        username: signupUsername,
        password: signupPassword,
        email: signupEmail,
        company_name: companyName,
        sender_email: senderEmail,
        smtp_host: smtpHost,
        smtp_port: parseInt(smtpPort) || 587,
        smtp_password: smtpPassword
      });

      if (response.data.token) {
        localStorage.setItem('access_token', response.data.token);
      }

      setSuccess('Signup successful! Configuring secure profile workspace...');
      setTimeout(() => {
        onLoginSuccess(response.data.user || signupUsername);
      }, 1500);
      
    } catch (err) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Signup setup failed. Please check connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-y-auto bg-slate-950 px-4 py-12">
      {/* Dynamic Ambient Background Glows */}
      <div className="ambient-glow glow-sky -top-40 -left-40 animate-pulse-slow"></div>
      <div className="ambient-glow glow-indigo -bottom-40 -right-40 animate-pulse-slow"></div>

      <div className={`relative w-full glass-panel rounded-2xl shadow-2xl p-8 z-10 transition-all duration-500 ${
        isLoginTab ? 'max-w-md' : 'max-w-3xl'
      }`}>
        {/* Logo Title Brand */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-3 bg-sky-500/10 border border-sky-500/20 rounded-xl mb-3 text-sky-500 shadow-[0_0_15px_rgba(14,165,233,0.15)]">
            <Shield className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100 mb-1">PaySafe Control Gate</h2>
          <p className="text-xs text-slate-400">Secure Multi-Tenant Administrative Payroll Portal</p>
        </div>

        {/* Dynamic Dual Tabs Selector */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950/60 border border-slate-900 rounded-xl mb-6">
          <button
            onClick={() => { setIsLoginTab(true); setError(''); setSuccess(''); }}
            className={`py-2 text-xs font-bold rounded-lg uppercase tracking-wider transition-all duration-300 ${
              isLoginTab 
                ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Administrator Sign In
          </button>
          <button
            onClick={() => { setIsLoginTab(false); setError(''); setSuccess(''); }}
            className={`py-2 text-xs font-bold rounded-lg uppercase tracking-wider transition-all duration-300 ${
              !isLoginTab 
                ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Register SMTP Account
          </button>
        </div>

        {/* Error / Success Alerts */}
        {error && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm animate-shake">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-xs">{error}</p>
          </div>
        )}

        {success && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <p className="text-xs">{success}</p>
          </div>
        )}

        {/* TAB 1: SIGN IN VIEW */}
        {isLoginTab ? (
          <form onSubmit={handleLoginSubmit} className="space-y-5 animate-fadeIn">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Username</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full glass-input rounded-xl py-3 pl-10 pr-4 text-slate-200 text-sm placeholder:text-slate-700"
                  placeholder="Enter username"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full glass-input rounded-xl py-3 pl-10 pr-10 text-slate-200 text-sm placeholder:text-slate-700"
                  placeholder="Enter passcode"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300"
                  disabled={loading}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 rounded-xl tracking-wider text-xs uppercase shadow-[0_0_15px_rgba(2,132,199,0.3)] disabled:opacity-50 transition-all duration-300"
              disabled={loading}
            >
              {loading ? 'Verifying Credentials...' : 'Authenticate Access'}
            </button>
          </form>
        ) : (
          /* TAB 2: REGISTER & SETUP VIEW */
          <form onSubmit={handleSignupSubmit} className="space-y-6 animate-fadeIn">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Column 1: Account credentials */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-sky-400 border-b border-slate-800 pb-1.5 uppercase tracking-wider">1. Account Credentials</h3>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Username *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      value={signupUsername}
                      onChange={(e) => setSignupUsername(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-3 text-slate-200 text-xs placeholder:text-slate-700"
                      placeholder="Admin username"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Passcode *</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-9 text-slate-200 text-xs placeholder:text-slate-700"
                      placeholder="Account password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Admin Email *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-3 text-slate-200 text-xs placeholder:text-slate-700"
                      placeholder="contact@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Company Name</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-3 text-slate-200 text-xs placeholder:text-slate-700"
                      placeholder="Acme Corporation"
                    />
                  </div>
                </div>
              </div>

              {/* Column 2: SMTP Mailer Configuration */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-sky-400 border-b border-slate-800 pb-1.5 uppercase tracking-wider">2. SMTP Mailer Profile</h3>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Sender Email Address *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="email"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-3 text-slate-200 text-xs placeholder:text-slate-700"
                      placeholder="olson.myles123@gmail.com"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">SMTP Host *</label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 px-3 text-slate-200 text-xs font-mono"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Port *</label>
                    <input
                      type="text"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 px-3 text-slate-200 text-xs font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Google App Passcode *</label>
                    <span 
                      className="text-[9px] font-semibold text-sky-400 cursor-pointer flex items-center gap-0.5"
                      title="Google Account -> Security -> App Passwords"
                    >
                      <HelpCircle className="w-3 h-3" /> App Key Info
                    </span>
                  </div>
                  <div className="relative">
                    <Server className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type={showSmtpPassword ? 'text' : 'password'}
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      className="w-full glass-input rounded-xl py-2 pl-9 pr-9 text-slate-200 text-xs font-mono"
                      placeholder="16-character google app key"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmtpPassword(!showSmtpPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300"
                    >
                      {showSmtpPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <p className="text-[9px] text-slate-500 leading-normal">
                  * Note: Real Gmail accounts require a secure **16-digit Google App Password** instead of your regular password.
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="w-full glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 rounded-xl tracking-wider text-xs uppercase shadow-[0_0_15px_rgba(2,132,199,0.3)] disabled:opacity-50 transition-all duration-300 mt-2"
              disabled={loading}
            >
              {loading ? 'Initializing Custom Profile Workspace...' : 'Configure Profile & Register'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-[10px] text-slate-500">
          <p>© {new Date().getFullYear()} PaySafe Automated Systems. Authorized Access Only.</p>
        </div>
      </div>
    </div>
  );
}
