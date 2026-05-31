import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, XCircle, AlertCircle, Loader, FileText } from 'lucide-react';
import api from '../api';

export default function PayrollHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const response = await api.get('/history/');
      setHistory(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load past payroll jobs.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/25 rounded-full text-emerald-400 font-semibold text-xs tracking-wide">
            <CheckCircle2 className="w-3.5 h-3.5" />
            COMPLETED
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-500/10 border border-red-500/25 rounded-full text-red-400 font-semibold text-xs tracking-wide">
            <XCircle className="w-3.5 h-3.5" />
            FAILED
          </span>
        );
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/25 rounded-full text-amber-400 font-semibold text-xs tracking-wide animate-pulse">
            <Loader className="w-3.5 h-3.5 animate-spin" />
            PROCESSING
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-500/10 border border-slate-500/25 rounded-full text-slate-400 font-semibold text-xs tracking-wide">
            <AlertCircle className="w-3.5 h-3.5" />
            PENDING
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">Payroll Processing History</h2>
        <p className="text-sm text-slate-400">Review status logs of past paycheck and salary statement dispatches.</p>
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-16 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader className="w-8 h-8 animate-spin text-sky-500" />
            <p className="text-sm font-medium tracking-wide">Loading Job History logs...</p>
          </div>
        </div>
      ) : error ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-red-400 border border-red-500/10 bg-red-500/5">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      ) : history.length === 0 ? (
        <div className="glass-panel rounded-2xl p-16 text-center text-slate-500">
          <Clock className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-sm font-medium">No past payroll dispatch runs found.</p>
          <p className="text-xs text-slate-600 mt-1">Upload a payroll CSV or Excel file to schedule your first automation run.</p>
        </div>
      ) : (
        /* History Grid List */
        <div className="space-y-4 animate-fadeIn">
          {history.map((job) => (
            <div key={job.job_id} className="glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-slate-800/60 border border-slate-700/50 rounded-xl text-slate-400 self-start">
                  <FileText className="w-6 h-6 text-sky-400" />
                </div>
                
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-bold text-slate-200 text-sm md:text-base tracking-wide truncate max-w-[250px] md:max-w-[400px]">
                      Job ID: {job.job_id}
                    </h3>
                    {getStatusBadge(job.status)}
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-medium mt-1">
                    <span>Started: {new Date(job.created_at).toLocaleString()}</span>
                    {job.completed_at && (
                      <span>Completed: {new Date(job.completed_at).toLocaleString()}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Job Counters Card Panel */}
              <div className="flex items-center gap-6 border-t md:border-t-0 border-slate-800/80 pt-4 md:pt-0 shrink-0">
                <div className="text-center px-4">
                  <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Total Tasks</span>
                  <span className="text-lg font-bold text-slate-200">{job.total_records}</span>
                </div>
                <div className="w-px h-8 bg-slate-800/80"></div>
                <div className="text-center px-4">
                  <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Success</span>
                  <span className="text-lg font-bold text-emerald-400">{job.sent_emails}</span>
                </div>
                <div className="w-px h-8 bg-slate-800/80"></div>
                <div className="text-center px-4">
                  <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Failed</span>
                  <span className="text-lg font-bold text-red-400">
                    {job.processed_records - job.sent_emails}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
