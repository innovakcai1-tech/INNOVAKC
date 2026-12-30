import { useMemo, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { generateBusinessInsights } from '../lib/apiClient';
import {
  getTodayIsoDate,
  type Appointment,
  type BusinessProfile,
  type CallLog,
  type ClientRecord,
  type EmployeeRecord,
  type TaskItem,
} from '../shared/types';

interface AnalyticsViewProps {
  profile: BusinessProfile;
  appointments: Appointment[];
  tasks: TaskItem[];
  clients: ClientRecord[];
  calls: CallLog[];
  employees: EmployeeRecord[];
}

export function AnalyticsView({ profile, appointments, tasks, clients, calls, employees }: AnalyticsViewProps) {
  const { lang, t } = useLanguage();
  const [period, setPeriod] = useState<'daily' | 'all'>('all');
  const [insights, setInsights] = useState<string[]>([]);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const [error, setError] = useState('');

  const today = getTodayIsoDate();

  const stats = useMemo(() => {
    const scopedAppts = period === 'daily' ? appointments.filter((a) => a.date === today) : appointments;
    const total = scopedAppts.length;
    const completed = scopedAppts.filter((a) => a.status === 'completed').length;
    const confirmed = scopedAppts.filter((a) => a.status === 'confirmed').length;
    const scheduled = scopedAppts.filter((a) => a.status === 'scheduled').length;
    const cancelled = scopedAppts.filter((a) => a.status === 'cancelled').length;
    const cancelRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;
    const revenue = scopedAppts
      .filter((a) => a.status !== 'cancelled')
      .reduce((acc, a) => acc + (a.price || 0), 0);

    const callsAi = calls.filter((c) => c.outcome === 'answered_ai').length;
    const callsTransferred = calls.filter((c) => c.outcome === 'transferred').length;
    const callsMissed = calls.filter((c) => c.outcome === 'missed').length;
    const callsHuman = calls.filter((c) => c.outcome === 'answered_human').length;

    const staffCounts = new Map<string, number>();
    scopedAppts.forEach((a) => {
      const key = a.practitioner?.trim() || t.common.unassigned;
      staffCounts.set(key, (staffCounts.get(key) || 0) + 1);
    });
    const staffRows = Array.from(staffCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      total,
      completed,
      confirmed,
      scheduled,
      cancelled,
      cancelRate,
      revenue,
      callsAi,
      callsTransferred,
      callsMissed,
      callsHuman,
      staffRows,
    };
  }, [appointments, calls, period, t.common.unassigned, today]);

  const handleGenerate = async () => {
    setLoadingAi(true);
    setError('');
    try {
      const res = await generateBusinessInsights({
        language: lang,
        businessName: profile.businessName,
        businessType: profile.businessType,
        metrics: {
          totalAppointments: stats.total,
          completedAppointments: stats.completed,
          cancelledAppointments: stats.cancelled,
          totalClients: clients.length,
          totalCalls: calls.length,
          aiHandledCalls: stats.callsAi,
          missedCalls: stats.callsMissed,
          openTasks: tasks.filter((x) => !x.completed).length,
          completedTasks: tasks.filter((x) => x.completed).length,
          totalRevenueEstimate: stats.revenue,
          topEmployee: stats.staffRows[0]?.name,
        },
      });
      setInsights(res.insights);
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate insights.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Period', period],
      ['Total Appointments', String(stats.total)],
      ['Completed Appointments', String(stats.completed)],
      ['Cancelled Appointments', String(stats.cancelled)],
      ['Cancellation Rate (%)', String(stats.cancelRate)],
      ['Estimated Revenue (AOA)', String(stats.revenue)],
      ['Total Clients', String(clients.length)],
      ['Total Employees', String(employees.length)],
      ['Total Calls', String(calls.length)],
      ['AI Handled Calls', String(stats.callsAi)],
      ['Missed Calls', String(stats.callsMissed)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `innovakc-ai-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxStatus = Math.max(1, stats.scheduled, stats.confirmed, stats.completed, stats.cancelled);
  const maxCall = Math.max(1, stats.callsAi, stats.callsHuman, stats.callsTransferred, stats.callsMissed);
  const maxStaff = Math.max(1, ...stats.staffRows.map((r) => r.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-4 text-sm border-b border-[#E4DCE7]">
          <button
            type="button"
            onClick={() => setPeriod('daily')}
            className={`pb-2 border-b-2 cursor-pointer ${
              period === 'daily' ? 'border-[#2E1F36] text-[#2E1F36] font-medium' : 'border-transparent text-[#6B5D72]'
            }`}
          >
            {t.analytics.periodDaily}
          </button>
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className={`pb-2 border-b-2 cursor-pointer ${
              period === 'all' ? 'border-[#2E1F36] text-[#2E1F36] font-medium' : 'border-transparent text-[#6B5D72]'
            }`}
          >
            {t.analytics.periodMonthly}
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#2E1F36] bg-white border border-[#D8CDDD] rounded-md hover:bg-[#FAF8FB] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.common.exportCsv}</span>
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: t.analytics.kpiBookings, value: stats.total },
          { label: t.analytics.kpiCompleted, value: stats.completed },
          { label: t.analytics.kpiCancellations, value: `${stats.cancelRate}%` },
          { label: t.analytics.kpiRevenue, value: stats.revenue.toLocaleString('pt-PT') },
          { label: t.analytics.kpiCallsAi, value: stats.callsAi },
          { label: t.analytics.kpiMissed, value: stats.callsMissed },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E4DCE7] p-4">
            <div className="text-xs text-[#6B5D72]">{kpi.label}</div>
            <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#2E1F36]">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E4DCE7] p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#2E1F36]">{t.analytics.chartBookings}</h3>
          {[
            { label: t.common.scheduled, val: stats.scheduled, color: 'bg-[#A070AA]' },
            { label: t.common.confirmed, val: stats.confirmed, color: 'bg-[#764B80]' },
            { label: t.common.completed, val: stats.completed, color: 'bg-[#2E1F36]' },
            { label: t.common.cancelled, val: stats.cancelled, color: 'bg-[#B99CC1]' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs text-[#56485D]">
                <span>{row.label}</span>
                <span className="font-mono tabular-nums">{row.val}</span>
              </div>
              <div className="h-2 bg-[#F4EEF7]">
                <div className={`h-full ${row.color}`} style={{ width: `${Math.round((row.val / maxStatus) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white border border-[#E4DCE7] p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#2E1F36]">{t.analytics.chartCalls}</h3>
          {[
            { label: t.receptionist.outcomeAi, val: stats.callsAi, color: 'bg-[#2E1F36]' },
            { label: t.receptionist.outcomeHuman, val: stats.callsHuman, color: 'bg-[#764B80]' },
            { label: t.receptionist.outcomeTransferred, val: stats.callsTransferred, color: 'bg-[#A070AA]' },
            { label: t.receptionist.outcomeMissed, val: stats.callsMissed, color: 'bg-[#C9B7D0]' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs text-[#56485D]">
                <span>{row.label}</span>
                <span className="font-mono tabular-nums">{row.val}</span>
              </div>
              <div className="h-2 bg-[#F4EEF7]">
                <div className={`h-full ${row.color}`} style={{ width: `${Math.round((row.val / maxCall) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white border border-[#E4DCE7] p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#2E1F36]">{t.analytics.chartStaff}</h3>
          {stats.staffRows.length === 0 ? (
            <p className="text-xs text-[#6B5D72]">{t.common.none}</p>
          ) : (
            stats.staffRows.map((row) => (
              <div key={row.name} className="space-y-1">
                <div className="flex justify-between text-xs text-[#56485D]">
                  <span className="truncate pr-2">{row.name}</span>
                  <span className="font-mono tabular-nums">{row.count}</span>
                </div>
                <div className="h-2 bg-[#F4EEF7]">
                  <div className="h-full bg-[#764B80]" style={{ width: `${Math.round((row.count / maxStaff) * 100)}%` }} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* AI Insights */}
      <div className="bg-white border border-[#E4DCE7] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-[#2E1F36]">{t.analytics.aiTitle}</h3>
          <button
            type="button"
            disabled={loadingAi}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md disabled:opacity-60 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loadingAi ? t.analytics.generating : t.analytics.generateInsights}</span>
          </button>
        </div>

        {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{error}</p>}

        {insights.length === 0 && recommendations.length === 0 ? (
          <p className="text-sm text-[#56485D]">{t.analytics.insightsEmpty}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#EFE9F2]">
            <div>
              <div className="text-xs font-medium text-[#764B80] mb-2">{t.analytics.insightsCol}</div>
              <ul className="space-y-2 text-sm text-[#2E1F36]">
                {insights.map((ins, i) => (
                  <li key={i} className="pb-2 border-b border-[#F4EEF7] last:border-0">
                    {ins}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-medium text-[#764B80] mb-2">{t.analytics.recsCol}</div>
              <ul className="space-y-2 text-sm text-[#2E1F36]">
                {recommendations.map((rec, i) => (
                  <li key={i} className="pb-2 border-b border-[#F4EEF7] last:border-0">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
