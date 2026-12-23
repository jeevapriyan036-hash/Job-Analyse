import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Database, Shield, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

function AboutContent({ metrics, error }) {
  const svm = metrics?.svm_metrics;
  const ds = metrics?.dataset;
  const baselines = metrics?.baselines || {};

  const comparisonData = metrics
    ? [
        {
          model: 'LinearSVC (Balanced)',
          Accuracy: Number((svm.accuracy * 100).toFixed(1)),
          Precision: Number((svm.fraud_precision * 100).toFixed(1)),
          Recall: Number((svm.fraud_recall * 100).toFixed(1)),
          F1: Number((svm.fraud_f1 * 100).toFixed(1)),
        },
        ...(baselines.logistic_regression
          ? [
              {
                model: 'LogReg (Ref)',
                Accuracy: Number((baselines.logistic_regression.accuracy * 100).toFixed(1)),
                Precision: Number((baselines.logistic_regression.fraud_precision * 100).toFixed(1)),
                Recall: Number((baselines.logistic_regression.fraud_recall * 100).toFixed(1)),
                F1: Number((baselines.logistic_regression.fraud_f1 * 100).toFixed(1)),
              },
            ]
          : []),
        ...(baselines.majority_dummy
          ? [
              {
                model: 'Majority Dummy',
                Accuracy: Number((baselines.majority_dummy.accuracy * 100).toFixed(1)),
                Precision: Number((baselines.majority_dummy.fraud_precision * 100).toFixed(1)),
                Recall: Number((baselines.majority_dummy.fraud_recall * 100).toFixed(1)),
                F1: Number((baselines.majority_dummy.fraud_f1 * 100).toFixed(1)),
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="card p-6 sm:p-8">
        <h2 className="text-xl font-bold text-navy-900">About JobShield</h2>
        <p className="mt-2 text-sm leading-relaxed text-navy-700">
          <strong>JobShield: Intelligent Fake Job Recruitment Detection System Using Support Vector Machine (SVM)</strong>{' '}
          helps students, freshers, and job seekers identify potentially fraudulent recruitment advertisements by
          combining machine learning (TF-IDF + metadata + balanced LinearSVC) with transparent, negation-aware
          rule-based fraud indicators.
        </p>
        <div className="mt-4 rounded-lg border border-navy-200 bg-navy-50 p-4 text-xs text-navy-800 space-y-1">
          <p><strong>Documented Risk Score Formula (0–100 Heuristic Index, NOT a Probability):</strong></p>
          <code className="block">
            model_component = round(clip((svm_decision_score + 1.2) / 2.4, 0, 1) × 50)
          </code>
          <code className="block">
            rule_component  = min(50, sum(triggered_indicator_weights))
          </code>
          <code className="block">
            risk_score      = min(100, model_component + rule_component)
          </code>
          <p className="pt-1">
            Categories: <strong>Low</strong> (below 35), <strong>Medium</strong> (35 to 64), <strong>High</strong> (65 and above).
            No confidence percentage is displayed because LinearSVC outputs uncalibrated decision margins.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Model metrics could not be loaded from the API: {error}
        </div>
      )}

      {metrics && (
        <>
          {/* Dataset Overview */}
          <div className="card p-6">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <Database className="h-5 w-5 text-navy-800" />
              Dataset &amp; Leakage Prevention Summary
            </h2>
            <p className="mt-1 text-xs text-navy-500">{ds.name} — {ds.source_attribution}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              <div className="rounded-lg bg-slatebg p-3.5 border border-gray-200">
                <span className="block text-xs text-navy-500">Raw Postings</span>
                <span className="text-xl font-bold text-navy-900">{ds.raw_rows.toLocaleString()}</span>
              </div>
              <div className="rounded-lg bg-slatebg p-3.5 border border-gray-200">
                <span className="block text-xs text-navy-500">Duplicates Removed</span>
                <span className="text-xl font-bold text-navy-900">{ds.duplicates_removed.toLocaleString()}</span>
              </div>
              <div className="rounded-lg bg-slatebg p-3.5 border border-gray-200">
                <span className="block text-xs text-navy-500">Clean Dataset</span>
                <span className="text-xl font-bold text-navy-900">{ds.clean_rows.toLocaleString()}</span>
              </div>
              <div className="rounded-lg bg-slatebg p-3.5 border border-gray-200">
                <span className="block text-xs text-navy-500">Fraud Rate</span>
                <span className="text-xl font-bold text-red-700">{ds.fraud_rate_percent}%</span>
              </div>
            </div>
          </div>

          {/* Model Metrics & Baseline Chart */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">Model vs. Baseline (Fraud Class %)</h2>
              <p className="text-xs text-navy-500">
                Notice how the Majority Dummy reaches {Number((baselines.majority_dummy.accuracy * 100).toFixed(1))}%
                accuracy with 0% F1 on fraud!
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="model" tick={{ fill: '#334e68', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#334e68', fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Accuracy" fill="#9fb3c8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Precision" fill="#1b2e4b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Recall" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="F1" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">LinearSVC Confusion Matrix (Test Set: {ds.test_rows})</h2>
              <p className="text-xs text-navy-500">
                Stratified 20% hold-out split ({ds.test_genuine_count} genuine, {ds.test_fraudulent_count} fraudulent)
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-center text-sm">
                  <thead>
                    <tr>
                      <th className="p-2" />
                      <th className="border border-gray-200 bg-navy-50 p-2.5 text-xs font-semibold text-navy-700">
                        Pred: Genuine Job
                      </th>
                      <th className="border border-gray-200 bg-navy-50 p-2.5 text-xs font-semibold text-navy-700">
                        Pred: Suspicious Job
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th className="border border-gray-200 bg-navy-50 p-2.5 text-xs font-semibold text-navy-700">
                        Actual: Genuine
                      </th>
                      <td className="border border-gray-200 bg-emerald-50 p-4 font-mono text-lg font-bold text-emerald-800">
                        {svm.confusion_matrix.tn}
                        <span className="block text-[10px] font-sans font-semibold uppercase text-emerald-700">True Negative</span>
                      </td>
                      <td className="border border-gray-200 bg-amber-50 p-4 font-mono text-lg font-bold text-amber-800">
                        {svm.confusion_matrix.fp}
                        <span className="block text-[10px] font-sans font-semibold uppercase text-amber-700">False Positive</span>
                      </td>
                    </tr>
                    <tr>
                      <th className="border border-gray-200 bg-navy-50 p-2.5 text-xs font-semibold text-navy-700">
                        Actual: Fraudulent
                      </th>
                      <td className="border border-gray-200 bg-red-50 p-4 font-mono text-lg font-bold text-red-800">
                        {svm.confusion_matrix.fn}
                        <span className="block text-[10px] font-sans font-semibold uppercase text-red-700">False Negative</span>
                      </td>
                      <td className="border border-gray-200 bg-emerald-100 p-4 font-mono text-lg font-bold text-emerald-900">
                        {svm.confusion_matrix.tp}
                        <span className="block text-[10px] font-sans font-semibold uppercase text-emerald-800">True Positive</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-navy-700">
                <div className="rounded bg-slatebg px-3 py-2">Precision: <strong>{(svm.fraud_precision * 100).toFixed(2)}%</strong></div>
                <div className="rounded bg-slatebg px-3 py-2">Recall: <strong>{(svm.fraud_recall * 100).toFixed(2)}%</strong></div>
                <div className="rounded bg-slatebg px-3 py-2">F1 Score: <strong>{(svm.fraud_f1 * 100).toFixed(2)}%</strong></div>
                <div className="rounded bg-slatebg px-3 py-2">Accuracy: <strong>{(svm.accuracy * 100).toFixed(2)}%</strong></div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Limitations */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          Known Limitations
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-navy-700">
          <li>EMSCAD postings were collected primarily from 2012–2014; modern recruitment scams (e.g., Telegram task scams, crypto wallets, AI-polished phishing ads) may not match historical text patterns alone.</li>
          <li>The heuristic risk score is not a calibrated probability, and LinearSVC decision margins should not be interpreted as percentages.</li>
          <li>Rule-based checks rely on explicit patterns and negation heuristics; cleverly worded scams can still evade rules, and legitimate terse postings can occasionally trigger mild warnings.</li>
          <li>JobShield is an advisory screening aid—it never replaces independently verifying the employer, domain, and recruiter.</li>
        </ul>
      </div>
    </div>
  );
}

export default function AboutPage() {
  const { isAuthenticated } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .modelInfo()
      .then((res) => {
        if (active) setMetrics(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isAuthenticated) {
    return (
      <AppLayout
        title="About & SVM Evaluation"
        subtitle="Real EMSCAD dataset metrics, baseline comparisons, formula, and limitations"
      >
        <AboutContent metrics={metrics} error={error} />
      </AppLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slatebg flex flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 text-navy-900">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold">JobShield</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link to="/login" className="btn-secondary py-2">Login</Link>
            <Link to="/register" className="btn-primary py-2">Start Analysis</Link>
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 sm:p-8">
        <AboutContent metrics={metrics} error={error} />
      </main>
      <footer className="bg-navy-950 py-6 text-center text-xs text-navy-300">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" /> JobShield — EMSCAD Dataset Attribution: University of the Aegean
        </span>
      </footer>
    </div>
  );
}
