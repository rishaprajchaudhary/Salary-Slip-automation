import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  History, 
  Settings as SettingsIcon, 
  LogOut, 
  User,
  Shield,
  Menu,
  X
} from 'lucide-react';
import UploadDropzone from './UploadDropzone';
import SkeletonLoader from './SkeletonLoader';
import PreviewTable from './PreviewTable';
import ProgressPanel from './ProgressPanel';
import EmployeeDirectory from './EmployeeDirectory';
import PayrollHistory from './PayrollHistory';
import api from '../api';

export default function Dashboard({ adminUser, onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  // Dashboard states
  const [dashboardState, setDashboardState] = useState('upload'); // upload | loading | preview | processing
  const [records, setRecords] = useState([]);
  const [jobId, setJobId] = useState('');

  const handleLogoutClick = async () => {
    try {
      // Clear access token fallback
      localStorage.removeItem('access_token');
      
      // Let standard logout triggers happen
      onLogout();
    } catch (err) {
      console.error(err);
      onLogout();
    }
  };

  const handleFileParsed = (parsedRecords) => {
    setRecords(parsedRecords);
    setDashboardState('preview');
  };

  const handleConfirmProcess = async (confirmedRecords) => {
    setDashboardState('loading');
    try {
      // Trigger Execution API 3 (/api/payroll/process/)
      const response = await api.post('/payroll/process/', { records: confirmedRecords });
      
      setJobId(response.data.job_id);
      setDashboardState('processing');
    } catch (err) {
      console.error(err);
      alert('Failed to trigger payroll execution pipeline.');
      setDashboardState('preview');
    }
  };

  const handleProcessFinished = () => {
    setRecords([]);
    setJobId('');
    setDashboardState('upload');
  };

  const renderDashboardMain = () => {
    switch (dashboardState) {
      case 'loading':
        return <SkeletonLoader />;
      case 'preview':
        return (
          <PreviewTable 
            initialRecords={records}
            onConfirmProcess={handleConfirmProcess}
            onBackToUpload={() => setDashboardState('upload')}
          />
        );
      case 'processing':
        return (
          <ProgressPanel 
            jobId={jobId}
            totalRecords={records.length}
            onProcessFinished={handleProcessFinished}
          />
        );
      case 'upload':
      default:
        return (
          <UploadDropzone 
            onFileParsed={handleFileParsed}
            onLoadingStart={() => setDashboardState('loading')}
            onLoadingEnd={() => setDashboardState('upload')}
          />
        );
    }
  };

  const renderWorkspace = () => {
    switch (activeTab) {
      case 'directory':
        return <EmployeeDirectory />;
      case 'history':
        return <PayrollHistory />;
      case 'settings':
        return (
          <div className="glass-panel rounded-2xl p-8 max-w-2xl">
            <h3 className="text-xl font-bold text-slate-100 mb-4">System Settings</h3>
            <div className="space-y-4 text-sm text-slate-400">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span>MySQL Server Port</span>
                <span className="font-mono text-slate-200">3306</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span>SMTP Server Host</span>
                <span className="font-mono text-slate-200">smtp.gmail.com</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span>Encryption Algorithm</span>
                <span className="font-semibold text-sky-400">AES-256 (Fernet)</span>
              </div>
              <div className="flex items-center justify-between pb-3">
                <span>System Health</span>
                <span className="text-emerald-400 font-semibold uppercase tracking-wider">ONLINE</span>
              </div>
            </div>
          </div>
        );
      case 'dashboard':
      default:
        return renderDashboardMain();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex relative overflow-hidden">
      {/* Dynamic Glows */}
      <div className="ambient-glow glow-sky -top-40 -left-40 animate-pulse-slow"></div>
      <div className="ambient-glow glow-indigo -bottom-40 -right-40 animate-pulse-slow"></div>

      {/* MOBILE SIDEBAR TRIGGER TOGGLE */}
      <button 
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="absolute top-4 left-4 p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-200 z-50 md:hidden"
      >
        {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* SIDEBAR NAVIGATION SHELL */}
      <aside className={`fixed top-0 bottom-0 left-0 w-64 glass-panel border-r border-slate-800/60 p-6 flex flex-col justify-between z-40 transition-transform duration-300 md:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="space-y-8">
          {/* Logo Brand Header */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-sky-500/10 border border-sky-500/25 rounded-xl text-sky-500">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100 tracking-tight leading-tight">PaySafe Engine</h1>
              <span className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Admin Workspace</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-2">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'directory', label: 'Employee Directory', icon: Users },
              { id: 'history', label: 'Payroll History', icon: History },
              { id: 'settings', label: 'Settings', icon: SettingsIcon },
            ].map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              
              return (
                <button
                  key={link.id}
                  onClick={() => {
                    setActiveTab(link.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all duration-200 ${
                    isActive 
                      ? 'bg-sky-500/10 border border-sky-500/20 text-sky-400 shadow-[0_0_15px_rgba(14,165,233,0.1)]' 
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900/40 border border-transparent'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {link.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile Card & Logout Footer */}
        <div className="space-y-4 pt-6 border-t border-slate-800/80">
          <div className="flex items-center gap-3 bg-slate-900/40 border border-slate-800/60 p-3 rounded-xl">
            <div className="p-2 bg-slate-800 border border-slate-700/50 rounded-lg text-slate-400">
              <User className="w-5 h-5" />
            </div>
            <div className="truncate">
              <span className="block text-xs font-semibold text-slate-500 uppercase tracking-widest leading-none mb-1">Signed In</span>
              <span className="text-sm font-bold text-slate-200 truncate block">{adminUser}</span>
            </div>
          </div>

          <button
            onClick={handleLogoutClick}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-950 border border-slate-800 hover:border-red-500/20 hover:bg-red-500/5 hover:text-red-400 rounded-xl font-bold tracking-wider text-sm text-slate-500 transition-all duration-300 uppercase shadow-sm"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            Exit Workspace
          </button>
        </div>
      </aside>

      {/* MAIN CONTAINER WORKSPACE */}
      <main className="flex-1 md:pl-64 min-h-screen flex flex-col z-10">
        {/* Dynamic header */}
        <header className="h-16 border-b border-slate-800/60 glass-panel px-8 flex items-center justify-end md:justify-end shrink-0">
          {/* Admin Identity indicator */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 font-bold text-sm tracking-wide">
              {adminUser.slice(0, 2).toUpperCase()}
            </div>
            <span className="text-sm font-semibold text-slate-300 hidden sm:block">{adminUser}</span>
          </div>
        </header>

        {/* Dynamic Panel Workspace */}
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {renderWorkspace()}
          </div>
        </div>
      </main>
    </div>
  );
}
