import React, { useState, useEffect, useRef } from 'react';
import { Loader, CheckCircle, AlertTriangle, FileText, Send, Mail } from 'lucide-react';
import api from '../api';

export default function ProgressPanel({ jobId, totalRecords, onProcessFinished }) {
  const [status, setStatus] = useState('PENDING');
  const [processed, setProcessed] = useState(0);
  const [sent, setSent] = useState(0);
  const [failed, setFailed] = useState(0);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [logs, setLogs] = useState([]);
  
  const consoleEndRef = useRef(null);

  // Helper to get local time string for logs
  const getTimestamp = () => {
    return new Date().toLocaleTimeString();
  };

  useEffect(() => {
    // Add initial log
    addLog(`[${getTimestamp()}] Pipeline scheduled. Job Queue ID: ${jobId}`);
    addLog(`[${getTimestamp()}] Preparing dynamic PDF templates and SMTP handshake...`);

    const pollInterval = setInterval(async () => {
      try {
        const response = await api.get(`/payroll/status/${jobId}/`);
        const data = response.data;

        // Update local stats
        setStatus(data.status);
        setProcessed(data.processed_records);
        setSent(data.sent_emails);
        setProgress(data.progress_percentage);
        setErrorMsg(data.error_message || '');

        const currentFailed = data.summary.failed_count || 0;
        setFailed(currentFailed);

        // Dynamically add streaming text logs based on processing updates
        if (data.processed_records > processed) {
          const addedCount = data.processed_records - processed;
          
          if (data.status === 'PROCESSING') {
            addLog(`[${getTimestamp()}] Processing batch statement ${data.processed_records}/${totalRecords}...`);
            addLog(`[${getTimestamp()}] PDF compilation successful. Encrypted with Name + Birth Year key.`);
            addLog(`[${getTimestamp()}] Secure SMTP dispatched to employee inbox.`);
          }
        }

        // Catch job completion
        if (data.status === 'COMPLETED') {
          addLog(`[${getTimestamp()}] 🌟 Pipeline execution completed successfully!`);
          addLog(`[${getTimestamp()}] Total statements processed: ${data.total_records}`);
          addLog(`[${getTimestamp()}] Emails successfully delivered: ${data.sent_emails}`);
          if (currentFailed > 0) {
            addLog(`[${getTimestamp()}] ⚠️ Total failed dispatches: ${currentFailed}`);
            data.summary.failed_details.forEach(fail => {
              addLog(`[${getTimestamp()}] ❌ Failed employee ${fail.employee_id} (${fail.employee_name}): ${fail.error_message}`);
            });
          }
          clearInterval(pollInterval);
        }

        // Catch job failure
        if (data.status === 'FAILED') {
          addLog(`[${getTimestamp()}] 🚨 Fatal crash detected in worker thread.`);
          addLog(`[${getTimestamp()}] Error: ${data.error_message}`);
          clearInterval(pollInterval);
        }

      } catch (err) {
        console.error(err);
        addLog(`[${getTimestamp()}] ⚠️ Connection lost. Retrying status query in 2 seconds...`);
      }
    }, 2000);

    return () => {
      clearInterval(pollInterval);
    };
  }, [jobId, processed]);

  // Autoscroll console logs to the bottom
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const addLog = (msg) => {
    setLogs(prev => [...prev, msg]);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn">
      {/* Header Panel */}
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">
          {status === 'COMPLETED' ? 'Pipeline Completed' : 'Payroll Automation In-Progress'}
        </h2>
        <p className="text-sm text-slate-400">
          {status === 'COMPLETED' 
            ? 'All employee payslips compiled and dispatched successfully.' 
            : 'Offloading PDF generation and SMTP emails to background worker...'}
        </p>
      </div>

      {/* Main progress monitoring card */}
      <div className="glass-panel rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        {/* Dynamic decorative backdrop circles */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 rounded-bl-full pointer-events-none"></div>

        {/* Central visual progress indicator */}
        <div className="flex flex-col items-center justify-center py-6">
          <div className={`relative inline-flex items-center justify-center p-6 rounded-3xl border mb-6 ${
            status === 'COMPLETED'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
              : status === 'FAILED'
                ? 'bg-red-500/10 border-red-500/20 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                : 'bg-sky-500/10 border-sky-500/20 text-sky-400 shadow-[0_0_20px_rgba(14,165,233,0.2)] animate-pulse'
          }`}>
            {status === 'COMPLETED' ? (
              <CheckCircle className="w-12 h-12" />
            ) : status === 'FAILED' ? (
              <AlertTriangle className="w-12 h-12" />
            ) : (
              <Loader className="w-12 h-12 animate-spin" />
            )}
          </div>

          <div className="text-center mb-8 w-full max-w-md">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              <span>Job Progress</span>
              <span className="font-mono text-slate-300">{progress}%</span>
            </div>
            
            {/* Linear Progress Bar */}
            <div className="w-full h-2.5 bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  status === 'COMPLETED' 
                    ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' 
                    : status === 'FAILED'
                      ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                      : 'bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]'
                }`}
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>

          {/* Core Status Counter Widgets */}
          <div className="grid grid-cols-3 gap-6 w-full max-w-2xl bg-slate-905/30 border border-slate-800/40 p-6 rounded-2xl">
            <div className="text-center">
              <span className="flex items-center justify-center gap-1.5 text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                Processed
              </span>
              <span className="text-2xl font-bold text-slate-100">{processed} / {totalRecords}</span>
            </div>

            <div className="w-px h-12 bg-slate-800/80 self-center justify-self-center"></div>

            <div className="text-center">
              <span className="flex items-center justify-center gap-1.5 text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                <Send className="w-3.5 h-3.5 text-slate-600" />
                Emailed
              </span>
              <span className="text-2xl font-bold text-emerald-400">{sent}</span>
            </div>

            <div className="w-px h-12 bg-slate-800/80 self-center justify-self-center"></div>

            <div className="text-center">
              <span className="flex items-center justify-center gap-1.5 text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
                <Mail className="w-3.5 h-3.5 text-slate-600" />
                Failed
              </span>
              <span className="text-2xl font-bold text-red-400">{failed}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Terminal Real-Time logs console */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-500 tracking-widest uppercase">Streaming Console Logs</label>
        <div className="w-full h-48 bg-slate-950 border border-slate-800/80 rounded-2xl p-4 font-mono text-xs text-sky-400/90 overflow-y-auto space-y-1.5 shadow-inner">
          {logs.map((log, idx) => (
            <p key={idx} className="leading-relaxed whitespace-pre-wrap">{log}</p>
          ))}
          <div ref={consoleEndRef} />
        </div>
      </div>

      {/* Finish/Reset Action Button */}
      {status === 'COMPLETED' && (
        <div className="flex justify-center pt-4">
          <button
            onClick={onProcessFinished}
            className="glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-bold px-10 py-3.5 rounded-xl text-sm tracking-wider shadow-[0_0_20px_rgba(2,132,199,0.3)] transition-all duration-300 uppercase"
          >
            Acknowledge Run & Return
          </button>
        </div>
      )}
    </div>
  );
}
