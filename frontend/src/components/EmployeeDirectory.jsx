import React, { useState, useEffect } from 'react';
import { Search, UserCheck, Briefcase, Mail, Calendar, Loader } from 'lucide-react';
import api from '../api';

export default function EmployeeDirectory() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const response = await api.get('/employees/');
      setEmployees(response.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch employee list.');
    } finally {
      setLoading(false);
    }
  };

  const filteredEmployees = employees.filter(emp =>
    emp.name.toLowerCase().includes(search.toLowerCase()) ||
    emp.employee_id.toLowerCase().includes(search.toLowerCase()) ||
    emp.email.toLowerCase().includes(search.toLowerCase()) ||
    emp.designation.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Directory Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">Employee Directory</h2>
          <p className="text-sm text-slate-400">View and manage registered employee payroll profiles.</p>
        </div>

        {/* Live Search Input Bar */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full glass-input rounded-xl py-2.5 pl-10 pr-4 text-slate-200 text-sm placeholder:text-slate-600 focus:ring-sky-500 focus:border-sky-500"
            placeholder="Search name, ID, email..."
          />
        </div>
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-16 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader className="w-8 h-8 animate-spin text-sky-500" />
            <p className="text-sm font-medium tracking-wide">Loading Directory database...</p>
          </div>
        </div>
      ) : error ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-red-400 border border-red-500/10 bg-red-500/5">
          <p className="text-sm font-semibold">{error}</p>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="glass-panel rounded-2xl p-16 text-center text-slate-500">
          <UserCheck className="w-12 h-12 text-slate-700 mx-auto mb-4" />
          <p className="text-sm font-medium">No registered employees found.</p>
          <p className="text-xs text-slate-600 mt-1">Ingest a payroll CSV or Excel file to automatically register profiles.</p>
        </div>
      ) : (
        /* Employees Grid Layout */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
          {filteredEmployees.map((emp) => (
            <div key={emp.employee_id} className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden flex flex-col justify-between">
              {/* Slate Decorative Gradient */}
              <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/5 rounded-bl-full pointer-events-none"></div>

              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-100 leading-tight mb-1">{emp.name}</h3>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-slate-800 border border-slate-700/50 rounded-full text-sky-400 tracking-wide">
                      {emp.employee_id}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 mt-4 text-sm text-slate-400 border-t border-slate-800/60 pt-4">
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{emp.designation}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Birth Year: <strong className="text-slate-300">{emp.birth_year}</strong></span>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-800/60 pt-4 flex items-center justify-between text-xs text-slate-500">
                <span>Registered:</span>
                <span>{new Date(emp.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
