import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  History,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/AppLayout';
import { ClassificationBadge, RiskBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const RISK_COLORS = {
  Low: '#059669',
  Medium: '#d97706',
  High: '#dc2626',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.getHistory();
        if (active) setItems(res.items || []);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const total = items.length;
    const suspicious = items.filter((i) => i.classification === 'Suspicious Job').length;
    const genuine = total - suspicious;
    const avgRisk = total ? Math.round(items.reduce((acc, i) => acc + i.risk_score, 0) / total) : 0;
    const disagreements = items.filter((i) => i.has_disagreement).length;
    const riskBuckets = [
      { name: 'Low', count: items.filter((i) => i.risk_category === 'Low').length },
      { name: 'Medium', count: items.filter((i) => i.risk_category === 'Medium').length },
      { name: 'High', count: items.filter((i) => i.risk_category === 'High').length },
    ];
    const classBuckets = [
      { name: 'Genuine Job', value: genuine, color: '#059669' },
      { name: 'Suspicious Job', value: suspicious, color: '#dc2626' },
    ];
    return { total, suspicious, genuine, avgRisk, disagreements, riskBuckets, classBuckets };
  }, [items]);

  return (
    <AppLayout
      title={`Welcome, ${user?.full_name?.split(' ')[0] || 'User'}`}
      subtitle="Overview of your personal job posting screening history"
    >
      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-navy-500">Total Analyses</span>
            <FileSearch className="h-4 w-4 text-navy-700" />
          </div>
          <p className="mt-2 text-3xl font-bold text-navy-900">{loading ? '—' : stats.total}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-navy-500">Genuine Jobs</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{loading ? '—' : stats.genuine}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-navy-500">Suspicious Jobs</span>
            <ShieldAlert className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-red-700">{loading ? '—' : stats.suspicious}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-navy-500">Avg Risk Score</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-navy-900">
            {loading ? '—' : `${stats.avgRisk}`}
            <span className="text-sm font-medium text-navy-400"> / 100</span>
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Risk Category Distribution</h2>
          <p className="text-xs text-navy-500">Low (&lt;35), Medium (35–64), High (65+)</p>
          <div className="mt-4 h-64">
            {stats.total === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-navy-400">
                No analyses yet. Screen your first job posting to see charts.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.riskBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fill: '#334e68', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#334e68', fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {stats.riskBuckets.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-bold text-navy-900">Classification Split</h2>
          <p className="text-xs text-navy-500">Genuine Job vs. Suspicious Job counts</p>
          <div className="mt-4 h-64">
            {stats.total === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-navy-400">
                Analyze a job posting to populate your classification breakdown.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.classBuckets.filter((b) => b.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={86}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {stats.classBuckets
                      .filter((b) => b.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent History */}
      <div className="mt-6 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-navy-700" />
            <h2 className="text-base font-bold text-navy-900">Recent Analyses</h2>
          </div>
          <Link to="/history" className="text-sm font-semibold text-navy-700 hover:text-navy-900 inline-flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading recent analyses...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-navy-600">You haven&apos;t analyzed any job postings yet.</p>
            <Link to="/analyze" className="btn-primary mt-4">
              <FileSearch className="h-4 w-4" />
              Analyze Your First Job Posting
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wider text-navy-600">
                <tr>
                  <th className="px-6 py-3 font-semibold">Job Title</th>
                  <th className="px-6 py-3 font-semibold">Company</th>
                  <th className="px-6 py-3 font-semibold">Classification</th>
                  <th className="px-6 py-3 font-semibold">Risk</th>
                  <th className="px-6 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.slice(0, 5).map((item) => (
                  <tr key={item.id} className="hover:bg-slatebg/70">
                    <td className="px-6 py-3.5 font-semibold text-navy-900">{item.job_title}</td>
                    <td className="px-6 py-3.5 text-navy-600">{item.company_name || 'Not provided'}</td>
                    <td className="px-6 py-3.5">
                      <ClassificationBadge classification={item.classification} />
                    </td>
                    <td className="px-6 py-3.5">
                      <RiskBadge category={item.risk_category} score={item.risk_score} />
                    </td>
                    <td className="px-6 py-3.5">
                      <Link to={`/result/${item.id}`} className="font-semibold text-navy-700 hover:text-navy-900">
                        View Report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
