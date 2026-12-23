import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  FileSearch,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/AppLayout';
import { ClassificationBadge, RiskBadge } from '../components/Badges';
import { api } from '../services/api';

const RISK_COLORS = { Low: '#059669', Medium: '#d97706', High: '#dc2626' };
const CLASS_COLORS = { 'Genuine Job': '#059669', 'Suspicious Job': '#dc2626' };

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.getAdminStats();
        if (active) setStats(res);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load admin statistics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppLayout
      title="Admin Dashboard"
      subtitle="System-wide metrics, risk trends, and recent recruitment analyses"
    >
      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card p-12 text-center text-sm text-navy-500">Loading system statistics...</div>
      ) : stats ? (
        <div className="space-y-6">
          {/* Totals */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-navy-500">Total Users</span>
                <Users className="h-4 w-4 text-navy-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-navy-900">{stats.totals.users}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-navy-500">Total Analyses</span>
                <FileSearch className="h-4 w-4 text-navy-700" />
              </div>
              <p className="mt-2 text-3xl font-bold text-navy-900">{stats.totals.analyses}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-navy-500">Genuine</span>
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-emerald-700">{stats.totals.genuine}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-navy-500">Suspicious</span>
                <ShieldAlert className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-red-700">{stats.totals.suspicious}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-navy-500">Disagreements</span>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-amber-700">{stats.totals.disagreements}</p>
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">Genuine vs. Suspicious Breakdown</h2>
              <div className="mt-4 h-64">
                {stats.totals.analyses === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-navy-400">
                    No analyses recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.classification_distribution.filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={86}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {stats.classification_distribution
                          .filter((d) => d.value > 0)
                          .map((entry) => (
                            <Cell key={entry.name} fill={CLASS_COLORS[entry.name] || '#334e68'} />
                          ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">Risk Category Counts</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.risk_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fill: '#334e68', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#334e68', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Analyses" radius={[6, 6, 0, 0]}>
                      {stats.risk_distribution.map((entry) => (
                        <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#334e68'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">Daily Analysis Activity</h2>
              <div className="mt-4 h-64">
                {stats.daily_activity.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-navy-400">
                    No activity data yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.daily_activity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fill: '#334e68', fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: '#334e68', fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="genuine" stroke="#059669" strokeWidth={2} name="Genuine" />
                      <Line type="monotone" dataKey="suspicious" stroke="#dc2626" strokeWidth={2} name="Suspicious" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-base font-bold text-navy-900">Most Frequent Triggered Indicators</h2>
              <div className="mt-4 h-64">
                {stats.top_indicators.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-navy-400">
                    No indicators have been triggered yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.top_indicators} layout="vertical" margin={{ left: 24 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: '#334e68', fontSize: 12 }} />
                      <YAxis
                        type="category"
                        dataKey="indicator"
                        width={165}
                        tick={{ fill: '#334e68', fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1b2e4b" radius={[0, 6, 6, 0]} name="Triggers" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Recent Activity Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-gray-200 px-6 py-4">
              <Activity className="h-4 w-4 text-navy-700" />
              <h2 className="text-base font-bold text-navy-900">Recent Platform Activity</h2>
            </div>
            {stats.recent_activity.length === 0 ? (
              <div className="p-8 text-center text-sm text-navy-500">No recent activity yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-navy-50 text-xs uppercase tracking-wider text-navy-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Job Title</th>
                      <th className="px-5 py-3 font-semibold">Submitted By</th>
                      <th className="px-5 py-3 font-semibold">Classification</th>
                      <th className="px-5 py-3 font-semibold">Risk</th>
                      <th className="px-5 py-3 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {stats.recent_activity.map((row) => (
                      <tr key={row.id} className="hover:bg-slatebg/70">
                        <td className="px-5 py-3.5 font-semibold text-navy-900">
                          {row.job_title}
                          {row.company_name ? (
                            <span className="block text-xs font-normal text-navy-500">{row.company_name}</span>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-medium text-navy-800">{row.user_name}</span>
                          <span className="block text-xs text-navy-500">{row.user_email}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <ClassificationBadge classification={row.classification} />
                        </td>
                        <td className="px-5 py-3.5">
                          <RiskBadge category={row.risk_category} score={row.risk_score} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-navy-500">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
