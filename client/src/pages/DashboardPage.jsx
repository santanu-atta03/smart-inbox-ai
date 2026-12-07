import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { KpiCards } from '../components/analytics/KpiCards';
import { ChartsPanel } from '../components/analytics/ChartsPanel';
import { CategoryBadge, PriorityBadge } from '../components/common/Badge';

export const DashboardPage = ({ onOpenInbox }) => {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [recentEmails, setRecentEmails] = useState([]);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [ovRes, trRes, mailRes] = await Promise.all([
          axiosClient.get('/analytics/overview').catch(() => null),
          axiosClient.get('/analytics/trends', { params: { granularity: 'daily', days: 7 } }).catch(() => null),
          axiosClient.get('/emails', { params: { folder: 'inbox', page: 1, limit: 5 } }).catch(() => null),
        ]);
        if (ovRes?.data?.data) setOverview(ovRes.data.data);
        if (trRes?.data?.data?.points) setTrends(trRes.data.data.points);
        if (mailRes?.data?.data?.emails) setRecentEmails(mailRes.data.data.emails);
      } catch {
        // Handled gracefully
      }
    };
    loadDashboard();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Inbox Command Overview
          </h1>
          <p className="text-xs text-slate-500">
            Welcome back, {user?.name}. Live telemetry across categories, priorities, and recent messages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenInbox?.()}
          className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 self-start sm:self-auto"
        >
          Open Smart Inbox
        </button>
      </div>

      <KpiCards summary={overview?.summary || {}} />

      <ChartsPanel
        categoryDistribution={overview?.categoryDistribution || []}
        priorityDistribution={overview?.priorityDistribution || []}
        trendPoints={trends}
      />

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Inbox Messages</h2>
        {recentEmails.length === 0 ? (
          <p className="text-xs text-slate-500">No recent inbox messages yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentEmails.map((item) => (
              <div
                key={item._id}
                onClick={() => onOpenInbox?.()}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 px-2 rounded-lg"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {item.subject || '(No Subject)'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {item.from?.name || item.from?.email}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <CategoryBadge category={item.category} />
                  <PriorityBadge priority={item.priority} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};