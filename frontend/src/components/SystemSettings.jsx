import React, { useState, useEffect } from 'react';
import { Server, Save, Loader, ShieldAlert, CheckCircle2, Eye, EyeOff, Shield } from 'lucide-react';
import api from '../api';

export default function SystemSettings() {
  const [companyName, setCompanyName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');

  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchProfileSettings();
  }, []);

  const fetchProfileSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/auth/profile/');
      const data = response.data;
      setCompanyName(data.company_name || '');
      setSenderEmail(data.sender_email || '');
      setSmtpHost(data.smtp_host || '');
      setSmtpPort(data.smtp_port || '');
    } catch (err) {
      console.error(err);
      setError('Failed to fetch admin profile settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSettings = async (e) => {
    e.preventDefault();
    if (!senderEmail || !smtpHost || !smtpPort) {
      setError('Sender Email, SMTP Host, and SMTP Port are required fields.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        company_name: companyName,
        sender_email: senderEmail,
        smtp_host: smtpHost,
        smtp_port: parseInt(smtpPort) || 587,
      };

      if (smtpPassword) {
        payload.smtp_password = smtpPassword;
      }

      await api.put('/auth/profile/', payload);
      setSuccess('SMTP Profile settings updated successfully!');
      setSmtpPassword(''); // Clear passcode input for security
      
      // Re-fetch updated settings to verify
      fetchProfileSettings();
    } catch (err) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Failed to update SMTP configurations.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="glass-panel rounded-2xl p-16 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader className="w-8 h-8 animate-spin text-sky-500" />
          <p className="text-sm font-medium tracking-wide">Loading System Settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl animate-fadeIn">
      {/* Header Info */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">System & Mailer Configurations</h2>
        <p className="text-sm text-slate-400">Manage your active SMTP server dispatch credentials and company profile metadata.</p>
      </div>

      {/* Error / Success badges */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings Form Card */}
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800/80 shadow-2xl">
          <form onSubmit={handleUpdateSettings} className="space-y-5">
            <h3 className="text-base font-bold text-slate-200 border-b border-slate-800 pb-2 flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-400" />
              Dynamic SMTP & Profile Configurations
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Company Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full glass-input rounded-xl py-2.5 px-4 text-slate-200 text-xs placeholder:text-slate-600"
                  placeholder="Acme Corporation"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">Sender Email Address *</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  className="w-full glass-input rounded-xl py-2.5 px-4 text-slate-200 text-xs placeholder:text-slate-600"
                  placeholder="olson.myles123@gmail.com"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">SMTP Server Host *</label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full glass-input rounded-xl py-2.5 px-4 text-slate-200 text-xs font-mono"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">SMTP Port *</label>
                <input
                  type="text"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full glass-input rounded-xl py-2.5 px-4 text-slate-200 text-xs font-mono"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">
                Google App Password / SMTP Password
              </label>
              <div className="relative">
                <input
                  type={showSmtpPassword ? 'text' : 'password'}
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  className="w-full glass-input rounded-xl py-2.5 pl-4 pr-10 text-slate-200 text-xs font-mono"
                  placeholder="•••••••••••••••• (Leave blank to keep current password)"
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPassword(!showSmtpPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-300"
                >
                  {showSmtpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[9px] text-slate-500 mt-1">
                For Gmail SMTP configurations, ensure you paste a generated **16-digit Google App Password**.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-end">
              <button
                type="submit"
                className="glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-semibold px-6 py-2.5 rounded-xl text-xs tracking-wider transition-all duration-300 shadow-[0_0_15px_rgba(2,132,199,0.2)] flex items-center gap-1.5 uppercase"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader className="w-3.5 h-3.5 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    Commit Configurations
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Security / Health status Sidebar */}
        <div className="space-y-6">
          {/* Security Information Panel */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2 mb-3 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              Cryptography Status
            </h4>
            <div className="space-y-3 text-xs text-slate-400">
              <div className="flex items-center justify-between">
                <span>Database Encryption</span>
                <span className="font-bold text-emerald-400">AES-256</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Key Derivation</span>
                <span className="font-mono text-slate-300">SHA-256 Wrap</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Local Database Port</span>
                <span className="font-mono text-slate-300">3306</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed mt-2 border-t border-slate-800/60 pt-2">
                All password keys are encrypted securely before saving to MySQL using a derived salt from the server's private secret configuration.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
