import { useState } from 'react';
import { ArrowRight, Check, MessageSquare, Plus } from 'lucide-react';
import {
  getTodayIsoDate,
  type Appointment,
  type AutomationRule,
  type BusinessProfile,
  type CallLog,
  type ClientRecord,
  type MessageLog,
  type NotificationItem,
  type TaskItem,
  type WhatsAppStatus,
} from '../shared/types';
import { useLanguage } from '../lib/i18n';

interface OverviewViewProps {
  profile: BusinessProfile;
  appointments: Appointment[];
  tasks: TaskItem[];
  clients: ClientRecord[];
  calls: CallLog[];
  notifications: NotificationItem[];
  automations: AutomationRule[];
  messages: MessageLog[];
  whatsAppStatus: WhatsAppStatus | null;
  onNavigate: (tab: string) => void;
  onQuickAsk: (prompt: string) => void;
  onSendReminder: (appt: Appointment) => Promise<void>;
  onConfirmAppointment: (appt: Appointment) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  profile,
  appointments,
  tasks,
  clients,
  calls,
  notifications,
  automations,
  messages,
  whatsAppStatus,
  onNavigate,
  onQuickAsk,
  onSendReminder,
  onConfirmAppointment,
  onToggleTask,
  onSeedSample,
  seeding,
}: OverviewViewProps) {
  const { t } = useLanguage();
  const [quickPrompt, setQuickPrompt] = useState('');
  const [sendingApptId, setSendingApptId] = useState<string | null>(null);
  const today = getTodayIsoDate();

  const upcomingAppointments = appointments
    .filter((a) => a.date >= today && a.status !== 'cancelled')
    .slice(0, 6);
  const todaysCount = appointments.filter((a) => a.date === today).length;
  const pendingReminders = appointments.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'completed' && a.reminderStatus === 'pending'
  ).length;
  const openTasks = tasks.filter((tItem) => !tItem.completed);
  const activeRules = automations.filter((r) => r.active).length;
  const aiCalls = calls.filter((c) => c.outcome === 'answered_ai').length;
  const missedCalls = calls.filter((c) => c.outcome === 'missed').length;
  const unreadAlerts = notifications.filter((n) => !n.read).slice(0, 4);

  const isFreshEmpty =
    !profile.demoSeeded && appointments.length === 0 && tasks.length === 0 && automations.length === 0;
  const bizTypeLabel = profile.businessType === 'clinic' ? t.common.clinic : t.common.salon;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    onQuickAsk(quickPrompt.trim());
    setQuickPrompt('');
  };

  const handleRemind = async (appt: Appointment) => {
    setSendingApptId(appt.id);
    try {
      await onSendReminder(appt);
    } finally {
      setSendingApptId(null);
    }
  };

  return (
    <div className="space-y-8">
      {isFreshEmpty && (
        <section className="bg-white border border-[#E4DCE7] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#2E1F36]">
              {t.overview.readyTitle(bizTypeLabel)}
            </h2>
            <p className="mt-1 text-sm text-[#56485D]">{t.overview.readyDesc}</p>
          </div>
          <button
            type="button"
            onClick={onSeedSample}
            disabled={seeding}
            className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer shrink-0"
          >
            {seeding ? t.overview.loadingSample : t.overview.loadSample(bizTypeLabel)}
          </button>
        </section>
      )}

      {/* 5-column KPI hairline strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#E4DCE7] divide-y lg:divide-y-0 lg:divide-x divide-[#E4DCE7]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#6B5D72]">{t.overview.kpiToday}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#2E1F36] tabular-nums">{todaysCount}</p>
          <p className="mt-1 text-xs text-[#6B5D72] tabular-nums">{t.overview.kpiTotal(appointments.length)}</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#6B5D72]">{t.overview.kpiClients}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#2E1F36] tabular-nums">{clients.length}</p>
          <p className="mt-1 text-xs text-[#6B5D72] tabular-nums">
            {activeRules} · {messages.length} msg
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#6B5D72]">{t.overview.kpiCalls}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#2E1F36] tabular-nums">{calls.length}</p>
          <p className="mt-1 text-xs text-[#6B5D72] tabular-nums">{t.overview.kpiCallsDetail(aiCalls, missedCalls)}</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#6B5D72]">{t.overview.kpiReminders}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#2E1F36] tabular-nums">{pendingReminders}</p>
          <p className="mt-1 text-xs text-[#6B5D72]">
            {whatsAppStatus?.mode === 'cloud_api' ? t.overview.kpiApiMode : t.overview.kpiLinkMode}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#6B5D72]">{t.overview.kpiTasks}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#2E1F36] tabular-nums">{openTasks.length}</p>
          <p className="mt-1 text-xs text-[#6B5D72] tabular-nums">
            {t.overview.kpiHighPriority(openTasks.filter((tItem) => tItem.priority === 'high').length)}
          </p>
        </div>
      </section>

      {/* Quick module shortcuts */}
      <section className="flex flex-wrap items-center gap-2.5 text-xs">
        <span className="text-[#6B5D72] font-medium mr-1">{t.overview.quickAccess}:</span>
        {(['schedule', 'whatsapp', 'receptionist', 'email', 'employees', 'analytics'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onNavigate(tab)}
            className="px-3 py-1.5 bg-white border border-[#E4DCE7] text-[#2E1F36] hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
          >
            {t.nav[tab]}
          </button>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upcoming Agenda */}
        <section className="lg:col-span-7 bg-white border border-[#E4DCE7]">
          <div className="px-6 py-4 border-b border-[#E4DCE7] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.overview.agendaTitle}</h2>
              <p className="text-xs text-[#6B5D72] font-mono tabular-nums mt-0.5">{today}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-medium text-[#764B80] hover:text-[#2E1F36] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>{t.overview.fullSchedule}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingAppointments.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#2E1F36]">{t.overview.emptyAgendaTitle}</p>
              <p className="mt-1 text-xs text-[#6B5D72]">{t.overview.emptyAgendaDesc}</p>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.overview.addAppointment}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#F0EAF2]">
              {upcomingAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8FB] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#6B5D72] font-mono tabular-nums">
                      <span>{appt.date}</span>
                      <span className="font-medium text-[#2E1F36]">{appt.startTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {appt.durationMin} {t.common.mins}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans text-[#56485D]">{t.common[appt.status]}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#2E1F36] truncate">
                      {appt.clientName} — {appt.service}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B5D72]">
                      {appt.practitioner || t.common.unassigned} · {t.common.reminderLabel} {t.common[appt.reminderStatus]}
                    </p>
                  </div>

                  {appt.status !== 'completed' && (
                    <div className="flex items-center gap-2 shrink-0">
                      {appt.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => void onConfirmAppointment(appt)}
                          className="px-3 py-1.5 text-xs font-medium text-[#3F3146] border border-[#D4C8DA] hover:bg-[#F4EEF7] rounded-md whitespace-nowrap cursor-pointer"
                        >
                          {t.overview.confirm}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRemind(appt)}
                        disabled={sendingApptId === appt.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#764B80] border border-[#A070AA]/45 hover:bg-[#F4EEF7] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{sendingApptId === appt.id ? t.overview.preparing : t.overview.remind}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right rail: Quick Ask + Tasks + Recent Notifications */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-[#E4DCE7] p-6">
            <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.overview.askTitle}</h2>
            <p className="mt-1 text-xs text-[#6B5D72]">{t.overview.askDesc}</p>
            <form onSubmit={handleQuickSubmit} className="mt-4 flex gap-2">
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder={t.overview.askPlaceholder}
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.overview.askBtn}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
              <button
                type="button"
                onClick={() => onQuickAsk(t.overview.chipRemindersPrompt)}
                className="text-[#764B80] hover:underline cursor-pointer text-left"
              >
                {t.overview.chipReminders}
              </button>
              <button
                type="button"
                onClick={() => onQuickAsk(t.overview.chipTaskPrompt)}
                className="text-[#764B80] hover:underline cursor-pointer text-left"
              >
                {t.overview.chipTask}
              </button>
            </div>
          </section>

          <section className="bg-white border border-[#E4DCE7]">
            <div className="px-6 py-4 border-b border-[#E4DCE7] flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.overview.priorityTasks}</h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-[#764B80] hover:text-[#2E1F36] whitespace-nowrap cursor-pointer"
              >
                {t.overview.viewAll}
              </button>
            </div>

            {openTasks.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#6B5D72]">{t.overview.allCaughtUp}</div>
            ) : (
              <div className="divide-y divide-[#F0EAF2]">
                {openTasks.slice(0, 4).map((task) => {
                  const catLabel = task.category === 'follow-up' ? t.common.followUp : t.common[task.category];
                  return (
                    <div key={task.id} className="px-6 py-3 flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void onToggleTask(task)}
                        aria-label={`${t.common.complete} ${task.title}`}
                        className="mt-0.5 w-4 h-4 rounded-sm border border-[#C6B8CD] hover:border-[#764B80] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        {task.completed && <Check className="w-3 h-3 text-[#764B80]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[#2E1F36] leading-snug">{task.title}</p>
                        <p className="mt-0.5 text-xs text-[#6B5D72]">
                          {catLabel} · {t.common[task.priority]} ·{' '}
                          <span className="font-mono tabular-nums">{task.dueDate}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#E4DCE7]">
            <div className="px-6 py-4 border-b border-[#E4DCE7] flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.overview.recentAlerts}</h2>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-medium text-[#764B80] hover:text-[#2E1F36] whitespace-nowrap cursor-pointer"
              >
                {t.overview.viewAll}
              </button>
            </div>
            {unreadAlerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B5D72]">{t.overview.noAlerts}</div>
            ) : (
              <div className="divide-y divide-[#F0EAF2]">
                {unreadAlerts.map((n) => (
                  <div key={n.id} className="px-6 py-3">
                    <div className="text-xs font-medium text-[#2E1F36]">{n.title}</div>
                    {n.detail && <p className="text-xs text-[#6B5D72] mt-0.5">{n.detail}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
