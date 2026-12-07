import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { KpiCards } from '../components/analytics/KpiCards';
import { ChartsPanel } from '../components/analytics/ChartsPanel';

export const AnalyticsPage = () => {
  const [overview, setOverview] = useState(null);
  const [granularity, setGranularity] = useState('daily');
  const [days, setDays] = useState(14);
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const [ovRes, trRes] = await Promise.all([
          axiosClient.get('/analytics/overview'),
          axiosClient.get('/analytics/trends', { params: { granularity, days } }),
        ]);
        setOverview(ovRes.data?.data || null);
        setTrends(trRes.data?.data?.points || []);
      } catch {
        // Keep existing state
      }
    };
    loadAnalytics();
  }, [granularity, days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Email Analytics</h1>
          <p className="text-xs text-slate-500">
            Category breakdown, priority signals, volume trends, and top senders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value)}
            className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>

          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      <KpiCards summary={overview?.summary || {}} />

      <ChartsPanel
        categoryDistribution={overview?.categoryDistribution || []}
        priorityDistribution={overview?.priorityDistribution || []}
        trendPoints={trends}
      />

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Top Senders</h3>
        {(overview?.topSenders || []).length === 0 ? (
          <p className="text-xs text-slate-500">No sender statistics available yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Sender</th>
                  <th className="py-2 px-4 font-medium">Total Messages</th>
                  <th className="py-2 pl-4 font-medium">Unread</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.topSenders.map((s) => (
                  <tr key={s.email}>
                    <td className="py-2 pr-4 font-medium text-slate-800">{s.email}</td>
                    <td className="py-2 px-4 tabular-nums">{s.count}</td>
                    <td className="py-2 pl-4 tabular-nums">{s.unreadCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};