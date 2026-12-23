import React from 'react';
import { ShieldAlert, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function ClassificationBadge({ classification }) {
  const isSuspicious = classification === 'Suspicious Job';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        isSuspicious
          ? 'bg-red-50 text-red-700 border border-red-200'
          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      }`}
    >
      {isSuspicious ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
      {classification}
    </span>
  );
}

export function RiskBadge({ category, score }) {
  const styles = {
    Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Medium: 'bg-amber-50 text-amber-800 border-amber-200',
    High: 'bg-red-50 text-red-700 border-red-200',
  };
  const cls = styles[category] || 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {category === 'High' ? (
        <AlertTriangle className="h-3 w-3" />
      ) : category === 'Low' ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : (
        <AlertTriangle className="h-3 w-3" />
      )}
      {category} Risk{typeof score === 'number' ? ` (${score}/100)` : ''}
    </span>
  );
}
