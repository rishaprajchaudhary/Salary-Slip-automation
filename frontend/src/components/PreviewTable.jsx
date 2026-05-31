import React, { useState } from 'react';
import { Sparkles, ArrowLeft, Mail, AlertTriangle, AlertCircle } from 'lucide-react';

export default function PreviewTable({ initialRecords, onConfirmProcess, onBackToUpload }) {
  const [records, setRecords] = useState(initialRecords);
  const [editingCell, setEditingCell] = useState(null); // format: { index, field }
  const [editValue, setEditValue] = useState('');

  // Handle double-click to start inline editing
  const handleDoubleClick = (index, field, value) => {
    setEditingCell({ index, field });
    setEditValue(value.toString());
  };

  // Commit inline edit and dynamically calculate Net Salary in the client
  const handleCommitEdit = (index, field) => {
    if (editingCell) {
      const updatedRecords = [...records];
      const val = parseFloat(editValue);

      if (isNaN(val) && (field === 'base_salary' || field === 'hra' || field === 'allowances' || field === 'deductions')) {
        // Prevent corrupt inputs
        setEditingCell(null);
        return;
      }

      updatedRecords[index][field] = field === 'name' || field === 'designation' || field === 'email' ? editValue : val;

      // Recompute net salary dynamically: base_salary + hra + allowances - deductions
      const base = parseFloat(updatedRecords[index].base_salary || 0);
      const hra = parseFloat(updatedRecords[index].hra || 0);
      const allowances = parseFloat(updatedRecords[index].allowances || 0);
      const deductions = parseFloat(updatedRecords[index].deductions || 0);

      updatedRecords[index].net_salary = (base + hra + allowances) - deductions;

      setRecords(updatedRecords);
      setEditingCell(null);
    }
  };

  // Validation Warnings Check:
  // Yellow highlighting for missing designations, negative deduction guards
  const getValidationWarning = (row) => {
    if (!row.employee_id) return { type: 'error', msg: 'Missing unique Employee ID' };
    if (!row.email || !row.email.includes('@')) return { type: 'error', msg: 'Invalid email address' };
    if (parseFloat(row.deductions) < 0) return { type: 'error', msg: 'Negative deduction value detected' };
    if (parseFloat(row.base_salary) <= 0) return { type: 'warning', msg: 'Zero or negative base salary' };
    if (!row.designation || row.designation === 'Staff') return { type: 'warning', msg: 'Default designation assigned' };
    return null;
  };

  return (
    <div className="space-y-6 pb-24 relative animate-fadeIn">
      {/* Table Page Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">Payroll Sheet Verification</h2>
          <p className="text-sm text-slate-400">Review calculated net salaries. Double-click any numeric cell to edit directly.</p>
        </div>

        <button
          onClick={onBackToUpload}
          className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/40 rounded-xl font-semibold text-slate-400 text-sm tracking-wide transition-all duration-300"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Upload
        </button>
      </div>

      {/* Main Preview Table Container */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-slate-800/60 shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/70 border-b border-slate-800 text-slate-400 text-xs font-semibold tracking-wider uppercase">
                <th className="px-6 py-4">Employee</th>
                <th className="px-6 py-4">Designation</th>
                <th className="px-4 py-4 text-right">Base Salary</th>
                <th className="px-4 py-4 text-right">HRA</th>
                <th className="px-4 py-4 text-right">Allowances</th>
                <th className="px-4 py-4 text-right">Deductions</th>
                <th className="px-4 py-4 text-right">Net Salary</th>
                <th className="px-6 py-4 text-center">Security Checks</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/40 text-slate-300 text-sm font-medium">
              {records.map((row, idx) => {
                const warning = getValidationWarning(row);
                
                return (
                  <tr 
                    key={idx} 
                    className={`transition-colors duration-200 ${
                      warning?.type === 'error' 
                        ? 'bg-red-500/5 hover:bg-red-500/10 border-l-2 border-l-red-500' 
                        : warning?.type === 'warning'
                          ? 'bg-amber-500/5 hover:bg-amber-500/10 border-l-2 border-l-amber-500'
                          : 'hover:bg-slate-800/20 border-l-2 border-l-transparent'
                    }`}
                  >
                    {/* Employee Profile Cell */}
                    <td className="px-6 py-4">
                      <div>
                        <span className="block text-slate-100 font-semibold">{row.name}</span>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                          <span>{row.employee_id}</span>
                          <span className="w-1 h-1 bg-slate-700 rounded-full"></span>
                          <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{row.email}</span>
                        </div>
                      </div>
                    </td>

                    {/* Designation (Edit Support) */}
                    <td className="px-6 py-4">
                      {editingCell?.index === idx && editingCell?.field === 'designation' ? (
                        <input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={() => handleCommitEdit(idx, 'designation')}
                          onKeyDown={(e) => e.key === 'Enter' && handleCommitEdit(idx, 'designation')}
                          className="w-32 px-2.5 py-1 bg-slate-900 border border-sky-500 rounded text-slate-200 text-sm"
                          autoFocus
                        />
                      ) : (
                        <span 
                          onDoubleClick={() => handleDoubleClick(idx, 'designation', row.designation)}
                          className="cursor-pointer hover:underline decoration-sky-500/50"
                        >
                          {row.designation}
                        </span>
                      )}
                    </td>

                    {/* Numeric Columns (Edit + Dynamic Calc Support) */}
                    {['base_salary', 'hra', 'allowances', 'deductions'].map((field) => (
                      <td key={field} className="px-4 py-4 text-right">
                        {editingCell?.index === idx && editingCell?.field === field ? (
                          <input
                            type="number"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleCommitEdit(idx, field)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCommitEdit(idx, field)}
                            className="w-20 px-2 py-1 bg-slate-900 border border-sky-500 rounded text-slate-200 text-right text-sm"
                            autoFocus
                          />
                        ) : (
                          <span
                            onDoubleClick={() => handleDoubleClick(idx, field, row[field])}
                            className={`cursor-pointer font-mono hover:text-sky-400 hover:underline decoration-sky-500/30 transition-colors ${
                              field === 'deductions' && parseFloat(row[field]) > 0 ? 'text-red-400/90' : ''
                            }`}
                          >
                            {parseFloat(row[field]).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </td>
                    ))}

                    {/* Net Salary Calculated Output */}
                    <td className="px-4 py-4 text-right font-mono text-emerald-400 font-bold">
                      {row.net_salary.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>

                    {/* Security Validation Badges */}
                    <td className="px-6 py-4 text-center">
                      {warning ? (
                        <div 
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                            warning.type === 'error'
                              ? 'bg-red-500/10 border-red-500/25 text-red-400'
                              : 'bg-amber-500/10 border-amber-500/25 text-amber-400'
                          }`}
                          title={warning.msg}
                        >
                          {warning.type === 'error' ? <AlertCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                          {warning.msg}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/25 rounded-full text-emerald-400 text-xs font-semibold">
                          READY
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Bottom Action Footer */}
      <div className="fixed bottom-6 left-6 right-6 md:left-72 right-6 glass-panel rounded-2xl p-4 border border-sky-500/20 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 z-20 animate-slideUp">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-sky-500/10 border border-sky-500/25 rounded-xl text-sky-500 hidden md:block">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h5 className="font-bold text-slate-100 text-sm">Ingestion Verification Confirmed</h5>
            <p className="text-xs text-slate-500 mt-0.5">
              Parsed <strong className="text-slate-300">{records.length}</strong> payroll statements for <strong className="text-slate-300">{records[0]?.month_year}</strong>.
            </p>
          </div>
        </div>

        <button
          onClick={() => onConfirmProcess(records)}
          className="glass-panel glass-panel-hover bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-8 py-3 rounded-xl text-sm tracking-widest transition-all duration-300 shadow-[0_0_20px_rgba(16,185,129,0.35)] uppercase shrink-0"
        >
          Confirm & Send Slips
        </button>
      </div>
    </div>
  );
}
