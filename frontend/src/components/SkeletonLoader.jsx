import React from 'react';

export default function SkeletonLoader() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header pulsing panel */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-slate-800 rounded-lg"></div>
          <div className="h-4 w-96 bg-slate-800/60 rounded-lg"></div>
        </div>
        <div className="h-10 w-32 bg-slate-800 rounded-xl"></div>
      </div>

      {/* Table grid skeleton */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-slate-800/60">
        {/* Table header skeleton */}
        <div className="bg-slate-900/60 border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="h-4 w-24 bg-slate-800 rounded"></div>
          <div className="h-4 w-32 bg-slate-800 rounded"></div>
          <div className="h-4 w-40 bg-slate-800 rounded"></div>
          <div className="h-4 w-28 bg-slate-800 rounded"></div>
          <div className="h-4 w-20 bg-slate-800 rounded"></div>
        </div>

        {/* Table rows pulsing skeletons */}
        <div className="divide-y divide-slate-800/40">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="px-6 py-5 flex items-center justify-between gap-4">
              <div className="h-4 w-20 skeleton-bar rounded"></div>
              <div className="h-4 w-36 skeleton-bar rounded"></div>
              <div className="h-4.5 w-44 skeleton-bar rounded"></div>
              <div className="h-4 w-24 skeleton-bar rounded"></div>
              <div className="h-5 w-24 skeleton-bar rounded-lg"></div>
            </div>
          ))}
        </div>
      </div>

      {/* Action footer skeleton */}
      <div className="h-16 w-full bg-slate-900/50 border border-slate-800/80 rounded-2xl"></div>
    </div>
  );
}
