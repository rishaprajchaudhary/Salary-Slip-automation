import React, { useState, useRef } from 'react';
import { UploadCloud, FileSpreadsheet, AlertCircle, Trash2, CheckCircle2 } from 'lucide-react';
import api from '../api';

export default function UploadDropzone({ onFileParsed, onLoadingStart, onLoadingEnd }) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [validationError, setValidationError] = useState('');
  const fileInputRef = useRef(null);

  // Optimistic Client-Side Validation
  const validateFile = (selectedFile) => {
    setValidationError('');
    
    if (!selectedFile) return false;

    // Check extension strictly
    const name = selectedFile.name;
    const extension = name.slice(((name.lastIndexOf(".") - 1) >>> 0) + 2).toLowerCase();
    
    if (extension !== 'csv' && extension !== 'xlsx' && extension !== 'xls') {
      setValidationError('Invalid file format. Only spreadsheet files (.csv, .xlsx, .xls) are supported.');
      return false;
    }

    // Check size limit: Strictly under 10MB (10 * 1024 * 1024 bytes)
    const max_size = 10 * 1024 * 1024;
    if (selectedFile.size > max_size) {
      setValidationError('File size exceeds the allowable 10MB limit.');
      return false;
    }

    return true;
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (validateFile(droppedFile)) {
        setFile(droppedFile);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (validateFile(selectedFile)) {
        setFile(selectedFile);
      }
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current.click();
  };

  const removeFile = () => {
    setFile(null);
    setValidationError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadSubmit = async () => {
    if (!file) return;

    onLoadingStart();
    const formData = new FormData();
    formData.append('file', file);

    try {
      // Direct call to API 2 (Upload-Preview view) using Axios API client
      const response = await api.post('/payroll/upload-preview/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      onFileParsed(response.data.records);
    } catch (err) {
      console.error(err);
      if (err.response && err.response.data && err.response.data.error) {
        setValidationError(err.response.data.error);
      } else {
        setValidationError('Failed to parse file. Please verify CSV/Excel formatting.');
      }
      onLoadingEnd();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-100 mb-1">Payroll Ingestion Panel</h2>
        <p className="text-sm text-slate-400">Ingest a CSV or Excel spreadsheet containing employee monthly payroll details.</p>
      </div>

      {/* Optimistic Client-Side Alert Banner */}
      {validationError && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm animate-shake">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <span className="font-semibold block mb-0.5">Ingestion Guard Rejected File</span>
            <p className="text-slate-300 text-xs">{validationError}</p>
          </div>
        </div>
      )}

      {/* Main Drag-and-Drop Container */}
      {!file ? (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={triggerFileInput}
          className={`glass-panel rounded-2xl p-16 border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 ${
            dragActive 
              ? 'border-sky-500 bg-sky-500/5 shadow-[0_0_30px_rgba(2,132,199,0.15)] scale-[1.01]' 
              : 'border-slate-800 hover:border-slate-700 hover:bg-slate-800/20'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept=".csv, .xlsx, .xls"
          />

          <div className="p-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl mb-4 text-slate-400">
            <UploadCloud className="w-10 h-10 text-sky-500" />
          </div>

          <h3 className="text-lg font-bold text-slate-200 mb-1">Upload Payroll Worksheet</h3>
          <p className="text-sm text-slate-400 max-w-sm mb-4">
            Drag and drop your spreadsheet here, or <span className="text-sky-400 font-semibold hover:text-sky-300 transition-colors">browse desktop files</span>.
          </p>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 uppercase tracking-widest bg-slate-900/40 px-4 py-2 rounded-full border border-slate-800/50">
            <span>CSV</span>
            <span className="w-1.5 h-1.5 bg-slate-800 rounded-full"></span>
            <span>Excel (.xlsx)</span>
            <span className="w-1.5 h-1.5 bg-slate-800 rounded-full"></span>
            <span>Max 10MB</span>
          </div>
        </div>
      ) : (
        /* Selected File Card View */
        <div className="glass-panel rounded-2xl p-8 border border-sky-500/20 animate-fadeIn">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3.5 bg-sky-500/10 border border-sky-500/25 rounded-2xl text-sky-500">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-bold text-slate-200 text-lg">{file.name}</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  File Size: {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
                <div className="inline-flex items-center gap-1.5 mt-2 text-emerald-400 text-xs font-semibold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  VALIDATED LOCALLY
                </div>
              </div>
            </div>

            <button
              onClick={removeFile}
              className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-500 hover:text-red-400 hover:border-red-500/20 transition-all duration-300"
              title="Remove File"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-8 border-t border-slate-800/80 pt-6 flex items-center justify-end gap-3">
            <button
              onClick={removeFile}
              className="px-6 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800/40 rounded-xl font-semibold text-slate-400 text-sm tracking-wide transition-all duration-300"
            >
              Cancel
            </button>
            <button
              onClick={handleUploadSubmit}
              className="glass-panel glass-panel-hover bg-sky-600 hover:bg-sky-500 text-white font-semibold px-8 py-2.5 rounded-xl text-sm tracking-wide transition-all duration-300 shadow-[0_0_15px_rgba(2,132,199,0.3)] flex items-center gap-2 uppercase"
            >
              Parse Worksheet Slips
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
