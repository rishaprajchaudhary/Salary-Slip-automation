import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import api from './api';

export default function App() {
  const [adminUser, setAdminUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    validateSession();
  }, []);

  const validateSession = async () => {
    // Check if a backup token exists in LocalStorage
    const fallbackToken = localStorage.getItem('access_token');
    
    try {
      // Validate session by calling history endpoint
      const response = await api.get('/history/');
      
      // Session is active and authenticated!
      const cachedUser = localStorage.getItem('admin_username') || 'Administrator';
      setAdminUser(cachedUser);
    } catch (err) {
      console.warn('No active cookie/header session found.');
      // Clear local states
      localStorage.removeItem('access_token');
      localStorage.removeItem('admin_username');
      setAdminUser(null);
    } finally {
      setCheckingSession(false);
    }
  };

  const handleLoginSuccess = (username) => {
    localStorage.setItem('admin_username', username);
    setAdminUser(username);
  };

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('admin_username');
    setAdminUser(null);
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3">
        <svg className="animate-spin h-10 w-10 text-sky-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <p className="text-slate-400 text-xs font-semibold tracking-wider uppercase animate-pulse">
          Validating Security Session...
        </p>
      </div>
    );
  }

  return (
    <>
      {adminUser ? (
        <Dashboard adminUser={adminUser} onLogout={handleLogout} />
      ) : (
        <Login onLoginSuccess={handleLoginSuccess} />
      )}
    </>
  );
}
