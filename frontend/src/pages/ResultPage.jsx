import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSearch,
  Info,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ClassificationBadge, RiskBadge } from '../components/Badges';
import { api } from '../services/api';

const DEFAULT_CHECKLIST = [
  'Verify the company domain, official website, and careers page independently via a search engine.',
  'Cross-check the recruiter email domain against the official corporate domain.',
  'Never pay registration, training, laptop, visa, or security fees to apply or receive an offer.',
  'Never share OTPs, banking credentials, card numbers, or government ID scans before official onboarding.',
];

export default function ResultPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [result, setResult] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(!location.state?.result && Boolean(id));
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchDetail() {
      if (!id) return;
      if (location.state?.result && String(location.state.result.id) === String(id)) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await api.getHistoryDetail(id);
        if (active) setResult(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load this analysis report.');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchDetail();
    return () => {
      active = false;
    };
  }, [id, location.state]);

  async function handleDelete() {
    if (!result?.id) return;
    if (!window.confirm('Delete this analysis record permanently from your history?')) return;
    setDeleting(true);
    try {
      await api.deleteHistory(result.id);
      navigate('/history', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to delete record.');
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <AppLayout title="Analysis Result">
        <div className="card p-10 text-center text-sm text-navy-500">Loading analysis report...</div>
      </AppLayout>
    );
  }

  if (error || !result) {
    return (
      <AppLayout title="Analysis Result">
        <div className="card max-w-2xl p-8">
          <div className="flex items-start gap-3 text-red-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="font-bold">Report unavailable</h2>
              <p className="mt-1 text-sm">{error || 'No analysis record was specified.'}</p>
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <Link to="/history" className="btn-secondary">Back to History</Link>
            <Link to="/analyze" className="btn-primary">Analyze a Job</Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  const isSuspicious = result.classification === 'Suspicious Job';
  const riskBarColor =
    result.risk_category === 'High'
      ? 'bg-red-600'
      : result.risk_category === 'Medium'
      ? 'bg-amber-500'
      : 'bg-emerald-600';
  const indicators = result.indicators || [];
  const triggeredCount = indicators.filter((i) => i.triggered).length;
  const advice = result.verification_advice || DEFAULT_CHECKLIST;
  const summary = result.job_summary || {};

  return (
    <AppLayout
      title="Analysis Result"
      subtitle={`Report #${result.id} · ${result.created_at ? new Date(result.created_at).toLocaleString() : ''}`}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/history" className="btn-secondary py-2">
            <ArrowLeft className="h-4 w-4" />
            Back to History
          </Link>
          <div className="flex gap-2.5">
            <Link to="/analyze" className="btn-primary py-2">
              <FileSearch className="h-4 w-4" />
              Analyze Another
            </Link>
            <button type="button" onClick={handleDelete} disabled={deleting} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>

        {/* Disagreement Alert Banner */}
        {result.disagreement?.has_disagreement && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-900">
                Model &amp; Rules Disagreement Detected
              </h2>
              <p className="mt-1 text-sm leading-relaxed">{result.disagreement.message}</p>
            </div>
          </div>
        )}

        {/* Primary Verdict Card */}
        <div className="card overflow-hidden">
          <div
            className={`border-b px-6 py-5 sm:flex sm:items-center sm:justify-between ${
              isSuspicious ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  isSuspicious ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                }`}
              >
                {isSuspicious ? <ShieldAlert className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
                  Classification Verdict
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-extrabold text-navy-900">{result.classification}</h2>
                  <RiskBadge category={result.risk_category} />
                </div>
              </div>
            </div>
            <div className="mt-4 sm:mt-0 sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Risk Score Index</p>
              <p className="text-4xl font-extrabold text-navy-900">
                {result.risk_score}
                <span className="text-lg font-medium text-navy-400"> / 100</span>
              </p>
              <p className="text-[11px] font-semibold text-navy-600">Not a probability</p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Risk Score Bar */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-navy-600 mb-1.5">
                <span>Low (0–34)</span>
                <span>Medium (35–64)</span>
                <span>High (65–100)</span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${riskBarColor}`}
                  style={{ width: `${Math.max(2, Math.min(100, result.risk_score))}%` }}
                  role="progressbar"
                  aria-valuenow={result.risk_score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                />
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-lg bg-slatebg px-3.5 py-2.5 border border-gray-200">
                  <span className="block text-navy-500">SVM Margin Score (Uncalibrated)</span>
                  <span className="font-mono text-sm font-bold text-navy-900">
                    {Number(result.decision_score) >= 0 ? '+' : ''}
                    {Number(result.decision_score).toFixed(4)}
                  </span>
                </div>
                <div className="rounded-lg bg-slatebg px-3.5 py-2.5 border border-gray-200">
                  <span className="block text-navy-500">Model Component</span>
                  <span className="font-mono text-sm font-bold text-navy-900">
                    {result.score_breakdown?.model_component ?? 0} / {result.score_breakdown?.model_max ?? 50}
                  </span>
                </div>
                <div className="rounded-lg bg-slatebg px-3.5 py-2.5 border border-gray-200">
                  <span className="block text-navy-500">Rule Indicator Component</span>
                  <span className="font-mono text-sm font-bold text-navy-900">
                    {result.score_breakdown?.rule_component ?? 0} / {result.score_breakdown?.rule_max ?? 50}
                  </span>
                </div>
              </div>
            </div>

            {/* Explanation & Probability Disclaimer */}
            <div className="rounded-lg border border-navy-200 bg-navy-50 p-4 text-sm text-navy-800">
              <h3 className="font-bold text-navy-900 flex items-center gap-2">
                <Info className="h-4 w-4 text-navy-700" />
                Assessment Explanation
              </h3>
              <p className="mt-1.5 leading-relaxed">{result.explanation}</p>
              <p className="mt-2 text-xs text-navy-600">
                <strong>Important:</strong> No confidence percentage is displayed because LinearSVC is uncalibrated.
                The risk score is a documented heuristic index (0–100), not a statistical probability of fraud.
              </p>
            </div>
          </div>
        </div>

        {/* Red Flag Indicators */}
        <div className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-navy-900">Fraud Indicator Breakdown</h2>
              <p className="text-xs text-navy-500">
                {triggeredCount} of {indicators.length} rule categories triggered (negation-safe matching enabled)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {indicators.map((ind) => (
              <div
                key={ind.key}
                className={`rounded-lg border p-4 ${
                  ind.triggered
                    ? ind.severity === 'high'
                      ? 'border-red-200 bg-red-50/70'
                      : 'border-amber-200 bg-amber-50/70'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {ind.triggered ? (
                      <AlertTriangle
                        className={`h-4 w-4 shrink-0 ${
                          ind.severity === 'high' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                    <h3 className="text-sm font-bold text-navy-900">{ind.label}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        ind.triggered
                          ? ind.severity === 'high'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {ind.triggered ? `Triggered (+${ind.weight} pts)` : 'Clear'}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-sm text-navy-700">{ind.explanation}</p>
                {ind.triggered && ind.evidence?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ind.evidence.map((ev, idx) => (
                      <span
                        key={idx}
                        className="rounded border border-gray-300 bg-white px-2 py-0.5 font-mono text-xs text-navy-800"
                      >
                        &ldquo;{ev}&rdquo;
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Job Summary & Employer Verification Advice */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="text-lg font-bold text-navy-900 mb-4">Submitted Job Summary</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Title</dt>
                <dd className="text-right font-semibold text-navy-900">{summary.title}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Company</dt>
                <dd className="text-right text-navy-800">{summary.company_name || 'Not provided'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Location</dt>
                <dd className="text-right text-navy-800">{summary.location || 'Not provided'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Employment Type</dt>
                <dd className="text-right text-navy-800">{summary.employment_type || 'Unknown'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Experience</dt>
                <dd className="text-right text-navy-800">{summary.experience || 'Unknown'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-gray-100 pb-2">
                <dt className="font-semibold text-navy-500">Salary Range</dt>
                <dd className="text-right text-navy-800">{summary.salary_range || 'Not provided'}</dd>
              </div>
              <div className="flex justify-between gap-4 pb-1">
                <dt className="font-semibold text-navy-500">Application Method</dt>
                <dd className="text-right text-navy-800">{summary.application_method || 'Not provided'}</dd>
              </div>
            </dl>
            <div className="mt-4 rounded-lg bg-slatebg p-3 text-xs text-navy-700">
              <p className="font-semibold text-navy-900 mb-1">Description Excerpt</p>
              <p className="line-clamp-5 leading-relaxed">{summary.description}</p>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-navy-800" />
              How to Verify This Employer
            </h2>
            <ul className="space-y-3 text-sm text-navy-700">
              {advice.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-lg border border-gray-200 bg-slatebg p-3 text-xs text-navy-600">
              <p className="font-semibold text-navy-800 mb-1">Documented Risk Score Formula</p>
              <code className="block break-words text-[11px]">{result.score_breakdown?.formula}</code>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
