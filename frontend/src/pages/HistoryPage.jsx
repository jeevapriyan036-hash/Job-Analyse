import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileSearch, Search, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { ClassificationBadge, RiskBadge } from '../components/Badges';
import { api } from '../services/api';

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [classification, setClassification] = useState('');
  const [riskCategory, setRiskCategory] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getHistory({
        q: search.trim(),
        classification,
        risk_category: riskCategory,
      });
      setItems(res.items || []);
    } catch (err) {
      setError(err.message || 'Unable to fetch analysis history.');
    } finally {
      setLoading(false);
    }
  }, [search, classification, riskCategory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to permanently delete this analysis record?')) return;
    setDeletingId(id);
    try {
      await api.deleteHistory(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete record.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AppLayout
      title="Analysis History"
      subtitle="Only your own private job screening records are visible here"
    >
      {/* Filters */}
      <div className="card p-4 mb-6">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by job title or company name..."
              className="form-input pl-9"
              aria-label="Search history"
            />
          </div>
          <select
            value={classification}
            onChange={(e) => setClassification(e.target.value)}
            className="form-input"
            aria-label="Filter by classification"
          >
            <option value="">All Classifications</option>
            <option value="Genuine Job">Genuine Job</option>
            <option value="Suspicious Job">Suspicious Job</option>
          </select>
          <select
            value={riskCategory}
            onChange={(e) => setRiskCategory(e.target.value)}
            className="form-input"
            aria-label="Filter by risk category"
          >
            <option value="">All Risk Levels</option>
            <option value="Low">Low Risk</option>
            <option value="Medium">Medium Risk</option>
            <option value="High">High Risk</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-navy-500">Loading history...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-navy-600">No matching analysis records found.</p>
            <Link to="/analyze" className="btn-primary mt-4">
              <FileSearch className="h-4 w-4" />
              Analyze a Job Posting
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase tracking-wider text-navy-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Job Title</th>
                  <th className="px-5 py-3 font-semibold">Company</th>
                  <th className="px-5 py-3 font-semibold">Classification</th>
                  <th className="px-5 py-3 font-semibold">Risk</th>
                  <th className="px-5 py-3 font-semibold">Flags</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slatebg/70">
                    <td className="px-5 py-3.5 font-semibold text-navy-900">
                      {item.job_title}
                      {item.has_disagreement && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          Disagreement
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-navy-600">{item.company_name || '—'}</td>
                    <td className="px-5 py-3.5">
                      <ClassificationBadge classification={item.classification} />
                    </td>
                    <td className="px-5 py-3.5">
                      <RiskBadge category={item.risk_category} score={item.risk_score} />
                    </td>
                    <td className="px-5 py-3.5 text-navy-700">{item.triggered_count}</td>
                    <td className="px-5 py-3.5 text-xs text-navy-500">
                      {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/result/${item.id}`}
                          className="btn-secondary py-1.5 px-2.5 text-xs"
                          aria-label={`View report for ${item.job_title}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          className="btn-danger py-1.5 px-2.5 text-xs"
                          aria-label={`Delete report for ${item.job_title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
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
