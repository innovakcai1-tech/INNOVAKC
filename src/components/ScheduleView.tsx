import { useMemo, useState } from 'react';
import { CalendarPlus, Download, MessageSquare, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  buildAppointmentIcs,
  buildGoogleCalendarUrl,
  getTodayIsoDate,
  hasTimeOverlap,
  shiftIsoDate,
  type Appointment,
  type AppointmentStatus,
  type BusinessProfile,
  type ClientRecord,
  type EmployeeRecord,
  type ServiceItem,
} from '../shared/types';
import { useLanguage } from '../lib/i18n';

interface ScheduleViewProps {
  profile: BusinessProfile;
  appointments: Appointment[];
  clients: ClientRecord[];
  employees: EmployeeRecord[];
  services: ServiceItem[];
  onCreateAppointment: (input: {
    clientName: string;
    clientPhone: string;
    service: string;
    practitioner?: string;
    employeeId?: string;
    date: string;
    startTime: string;
    durationMin: number;
    price?: number;
    notes?: string;
  }) => Promise<void>;
  onUpdateAppointment: (
    id: string,
    updates: Partial<
      Pick<
        Appointment,
        'clientName' | 'clientPhone' | 'service' | 'practitioner' | 'employeeId' | 'date' | 'startTime' | 'durationMin' | 'price' | 'notes'
      >
    >
  ) => Promise<void>;
  onUpdateStatus: (appt: Appointment, status: AppointmentStatus) => Promise<void>;
  onSendReminder: (appt: Appointment) => Promise<void>;
  onDeleteAppointment: (id: string) => Promise<void>;
}

export function ScheduleView({
  profile,
  appointments,
  clients,
  employees,
  services,
  onCreateAppointment,
  onUpdateAppointment,
  onUpdateStatus,
  onSendReminder,
  onDeleteAppointment,
}: ScheduleViewProps) {
  const { t } = useLanguage();
  const today = getTodayIsoDate();

  const [viewMode, setViewMode] = useState<'list' | 'day' | 'week' | 'month'>('list');
  const [anchorDate, setAnchorDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [service, setService] = useState('');
  const [practitioner, setPractitioner] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('10:00');
  const [durationMin, setDurationMin] = useState(60);
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => shiftIsoDate(anchorDate, i)), [anchorDate]);
  const monthPrefix = anchorDate.slice(0, 7);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (viewMode === 'day' && a.date !== anchorDate) return false;
      if (viewMode === 'week' && !weekDates.includes(a.date)) return false;
      if (viewMode === 'month' && !a.date.startsWith(monthPrefix)) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (q && !`${a.clientName} ${a.service} ${a.practitioner || ''} ${a.clientPhone}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [appointments, viewMode, anchorDate, weekDates, monthPrefix, statusFilter, search]);

  const openCreateModal = () => {
    setEditingId(null);
    setClientName('');
    setClientPhone('');
    setService('');
    setPractitioner('');
    setEmployeeId('');
    setDate(anchorDate || today);
    setStartTime('10:00');
    setDurationMin(60);
    setPrice('');
    setNotes('');
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (appt: Appointment) => {
    setEditingId(appt.id);
    setClientName(appt.clientName);
    setClientPhone(appt.clientPhone);
    setService(appt.service);
    setPractitioner(appt.practitioner || '');
    setEmployeeId(appt.employeeId || '');
    setDate(appt.date);
    setStartTime(appt.startTime);
    setDurationMin(appt.durationMin);
    setPrice(typeof appt.price === 'number' ? String(appt.price) : '');
    setNotes(appt.notes || '');
    setFormError('');
    setShowModal(true);
  };

  const handleSelectClient = (clientId: string) => {
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    setClientName(found.name);
    setClientPhone(found.phone);
    if (found.preferredService && !service) setService(found.preferredService);
  };

  const handleSelectService = (srvId: string) => {
    const found = services.find((s) => s.id === srvId);
    if (!found) return;
    setService(found.name);
    setDurationMin(found.durationMin);
    setPrice(String(found.price));
  };

  const handleSelectEmployee = (empId: string) => {
    const found = employees.find((e) => e.id === empId);
    setEmployeeId(empId);
    setPractitioner(found?.name || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!clientName.trim() || !clientPhone.trim() || !service.trim()) {
      setFormError(t.schedule.requiredFields);
      return;
    }

    const dur = Number(durationMin) || 60;
    if (
      hasTimeOverlap(appointments, {
        id: editingId || undefined,
        date,
        startTime,
        durationMin: dur,
        practitioner: practitioner.trim(),
      })
    ) {
      setFormError(t.schedule.overlapError);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        service: service.trim(),
        practitioner: practitioner.trim(),
        employeeId: employeeId.trim(),
        date,
        startTime,
        durationMin: dur,
        price: price.trim() ? Number(price) : undefined,
        notes: notes.trim(),
      };
      if (editingId) {
        await onUpdateAppointment(editingId, payload);
      } else {
        await onCreateAppointment(payload);
      }
      setShowModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIcs = (appt: Appointment) => {
    const ics = buildAppointmentIcs({
      id: appt.id,
      service: appt.service,
      clientName: appt.clientName,
      date: appt.date,
      startTime: appt.startTime,
      durationMin: appt.durationMin,
      businessName: profile.businessName,
      address: profile.address,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `innovakc-${appt.date}-${appt.startTime.replace(':', '')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runRemind = async (appt: Appointment) => {
    setBusyId(appt.id);
    try {
      await onSendReminder(appt);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#ECE5F0] rounded-md">
            {(
              [
                ['list', t.schedule.viewList],
                ['day', t.schedule.viewDay],
                ['week', t.schedule.viewWeek],
                ['month', t.schedule.viewMonth],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === key ? 'bg-white text-[#2E1F36] shadow-sm' : 'text-[#56485D] hover:text-[#2E1F36]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="date"
            aria-label={t.schedule.dateLabel}
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
          />

          <select
            aria-label={t.schedule.colStatus}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            className="px-3 py-1.5 text-xs bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
          >
            <option value="all">{t.schedule.allStatuses}</option>
            <option value="scheduled">{t.common.scheduled}</option>
            <option value="confirmed">{t.common.confirmed}</option>
            <option value="completed">{t.common.completed}</option>
            <option value="cancelled">{t.common.cancelled}</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[#8C7B95] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.schedule.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
            />
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.schedule.newBooking}</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-[#6B5D72]">{t.schedule.syncNote}</p>

      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((d) => {
            const items = filtered.filter((a) => a.date === d);
            return (
              <div key={d} className="bg-white border border-[#E4DCE7] p-3 min-h-[160px]">
                <div className="font-mono tabular-nums text-xs font-semibold text-[#2E1F36] pb-2 border-b border-[#F0EAF2]">
                  {d.slice(5)}
                </div>
                <div className="mt-2 space-y-2">
                  {items.length === 0 ? (
                    <p className="text-[11px] text-[#8C7B95]">{t.common.none}</p>
                  ) : (
                    items.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => openEditModal(a)}
                        className="w-full text-left p-2 bg-[#F4EEF7] border border-[#E4DCE7] hover:border-[#A070AA] text-[11px] cursor-pointer"
                      >
                        <div className="font-mono font-semibold text-[#2E1F36]">{a.startTime}</div>
                        <div className="font-medium text-[#2E1F36] truncate">{a.clientName}</div>
                        <div className="text-[#6B5D72] truncate">{a.service}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E4DCE7] overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-[#2E1F36]">{t.schedule.emptyTitle}</p>
              <p className="mt-1 text-xs text-[#6B5D72]">{t.schedule.emptyDesc}</p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md cursor-pointer"
              >
                {t.schedule.addFirst}
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-[#E4DCE7] bg-[#FAF8FB] text-xs font-medium text-[#6B5D72]">
                  <th className="py-3 px-5">{t.schedule.colDateTime}</th>
                  <th className="py-3 px-4">{t.schedule.colClient}</th>
                  <th className="py-3 px-4">{t.schedule.colService}</th>
                  <th className="py-3 px-4">{t.schedule.colStaff}</th>
                  <th className="py-3 px-4 text-right">{t.schedule.colDuration}</th>
                  <th className="py-3 px-4 text-right">{t.schedule.colPrice}</th>
                  <th className="py-3 px-4">{t.schedule.colStatus}</th>
                  <th className="py-3 px-5 text-right">{t.schedule.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAF2] text-sm">
                {filtered.map((appt) => {
                  const locked = appt.status === 'completed' || appt.status === 'cancelled';
                  const gcalUrl = buildGoogleCalendarUrl({
                    service: appt.service,
                    clientName: appt.clientName,
                    date: appt.date,
                    startTime: appt.startTime,
                    durationMin: appt.durationMin,
                    businessName: profile.businessName,
                    address: profile.address,
                  });
                  return (
                    <tr key={appt.id} className="hover:bg-[#FAF8FB] transition-colors">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#2E1F36] whitespace-nowrap">
                        <div>{appt.date}</div>
                        <div className="text-[#6B5D72]">{appt.startTime}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#2E1F36]">{appt.clientName}</div>
                        <div className="text-xs font-mono tabular-nums text-[#6B5D72]">{appt.clientPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-[#3F3146]">{appt.service}</td>
                      <td className="py-3 px-4 text-[#56485D] text-xs">{appt.practitioner || t.common.unassigned}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#3F3146] whitespace-nowrap">
                        {appt.durationMin}m
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#3F3146] whitespace-nowrap">
                        {typeof appt.price === 'number' ? `${appt.price.toLocaleString('pt-PT')} Kz` : t.common.none}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <div className="font-medium text-[#2E1F36]">{t.common[appt.status]}</div>
                        <div className="text-[#6B5D72]">
                          {t.common.reminderLabel}: {t.common[appt.reminderStatus]}
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={gcalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={t.schedule.addGoogleCal}
                            className="p-1.5 text-[#56485D] hover:text-[#2E1F36]"
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDownloadIcs(appt)}
                            title={t.schedule.downloadIcs}
                            className="p-1.5 text-[#56485D] hover:text-[#2E1F36] cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {!locked && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(appt)}
                                aria-label={t.common.edit}
                                className="p-1.5 text-[#56485D] hover:text-[#2E1F36] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void runRemind(appt)}
                                disabled={busyId === appt.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#764B80] border border-[#A070AA]/45 hover:bg-[#F4EEF7] rounded cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>{busyId === appt.id ? '...' : t.overview.remind}</span>
                              </button>
                              <select
                                aria-label={`${t.schedule.colStatus} ${appt.clientName}`}
                                value={appt.status}
                                onChange={(e) => void onUpdateStatus(appt, e.target.value as AppointmentStatus)}
                                className="px-2 py-1.5 text-xs border border-[#D4C8DA] rounded bg-white text-[#3F3146] cursor-pointer"
                              >
                                <option value="scheduled">{t.common.scheduled}</option>
                                <option value="confirmed">{t.common.confirmed}</option>
                                <option value="completed">{t.common.complete}</option>
                                <option value="cancelled">{t.common.cancel}</option>
                              </select>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeleteAppointment(appt.id)}
                            aria-label={`${t.common.delete} ${appt.clientName}`}
                            className="p-1.5 text-[#8C7B95] hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#2E1F36]/45 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E4DCE7] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4DCE7] pb-4">
              <h2 className="font-display text-lg font-semibold text-[#2E1F36]">
                {editingId ? t.schedule.editBooking : t.schedule.modalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label={t.common.close}
                className="p-1 text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              {clients.length > 0 && !editingId && (
                <div>
                  <label htmlFor="pick-client" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.prefillClient}
                  </label>
                  <select
                    id="pick-client"
                    defaultValue=""
                    onChange={(e) => handleSelectClient(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md bg-white"
                  >
                    <option value="">{t.schedule.selectClient}</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {services.length > 0 && (
                <div>
                  <label htmlFor="pick-srv" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.selectService}
                  </label>
                  <select
                    id="pick-srv"
                    defaultValue=""
                    onChange={(e) => handleSelectService(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md bg-white"
                  >
                    <option value="">{t.schedule.selectService}</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.durationMin}m ({s.price.toLocaleString('pt-PT')} Kz)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="appt-name" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.clientName}
                  </label>
                  <input
                    id="appt-name"
                    type="text"
                    required
                    maxLength={100}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="appt-phone" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.whatsappPhone}
                  </label>
                  <input
                    id="appt-phone"
                    type="tel"
                    required
                    maxLength={32}
                    placeholder="+244923..."
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="appt-service" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.serviceLabel}
                  </label>
                  <input
                    id="appt-service"
                    type="text"
                    required
                    maxLength={120}
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="appt-staff" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.staffLabel}
                  </label>
                  {employees.length > 0 ? (
                    <select
                      id="appt-staff"
                      value={employeeId}
                      onChange={(e) => handleSelectEmployee(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md bg-white"
                    >
                      <option value="">{t.schedule.selectEmployee}</option>
                      {employees.filter((e) => e.active).map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="appt-staff"
                      type="text"
                      maxLength={100}
                      value={practitioner}
                      onChange={(e) => setPractitioner(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="appt-date" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.dateLabel}
                  </label>
                  <input
                    id="appt-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-[#D4C8DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="appt-time" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.timeLabel}
                  </label>
                  <input
                    id="appt-time"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-[#D4C8DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="appt-dur" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.minsLabel}
                  </label>
                  <input
                    id="appt-dur"
                    type="number"
                    min={5}
                    max={480}
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-[#D4C8DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="appt-price" className="block text-xs font-medium text-[#3F3146] mb-1">
                    {t.schedule.priceLabel}
                  </label>
                  <input
                    id="appt-price"
                    type="number"
                    min={0}
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-[#D4C8DA] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="appt-notes" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.schedule.notesLabel}
                </label>
                <textarea
                  id="appt-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                />
              </div>

              {formError && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{formError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#56485D] hover:bg-[#F4EEF7] rounded-md cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {saving ? t.common.saving : t.schedule.saveBooking}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
