import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import type { Appointment, EmployeeRecord, TaskItem, UserRole } from '../shared/types';

interface EmployeesViewProps {
  employees: EmployeeRecord[];
  appointments: Appointment[];
  tasks: TaskItem[];
  onCreate: (input: Omit<EmployeeRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (
    id: string,
    updates: Partial<
      Pick<
        EmployeeRecord,
        'name' | 'email' | 'phone' | 'role' | 'specialty' | 'workingHours' | 'absenceDates' | 'active' | 'permissions'
      >
    >
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PERM_KEYS = ['schedule', 'clients', 'tasks', 'whatsapp', 'analytics'] as const;

export function EmployeesView({ employees, appointments, tasks, onCreate, onUpdate, onDelete }: EmployeesViewProps) {
  const { t } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('employee');
  const [specialty, setSpecialty] = useState('');
  const [workingHours, setWorkingHours] = useState('09:00 - 18:00');
  const [absenceDates, setAbsenceDates] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>(['schedule', 'clients']);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setPhone('');
    setRole('employee');
    setSpecialty('');
    setWorkingHours('09:00 - 18:00');
    setAbsenceDates('');
    setSelectedPerms(['schedule', 'clients']);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (emp: EmployeeRecord) => {
    setEditingId(emp.id);
    setName(emp.name);
    setEmail(emp.email || '');
    setPhone(emp.phone || '');
    setRole(emp.role);
    setSpecialty(emp.specialty || '');
    setWorkingHours(emp.workingHours || '09:00 - 18:00');
    setAbsenceDates(emp.absenceDates || '');
    setSelectedPerms(emp.permissions ? emp.permissions.split(',').filter(Boolean) : ['schedule']);
    setActive(emp.active);
    setModalOpen(true);
  };

  const togglePerm = (perm: string) => {
    setSelectedPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        specialty: specialty.trim(),
        workingHours: workingHours.trim() || '09:00 - 18:00',
        absenceDates: absenceDates.trim(),
        active,
        permissions: selectedPerms.join(','),
      };
      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = (r: UserRole) =>
    r === 'business_owner' ? t.common.owner : r === 'administrator' ? t.common.admin : t.common.employee;

  const permLabel = (p: string) => {
    if (p === 'schedule') return t.employees.permSchedule;
    if (p === 'clients') return t.employees.permClients;
    if (p === 'tasks') return t.employees.permTasks;
    if (p === 'whatsapp') return t.employees.permWhatsApp;
    return t.employees.permAnalytics;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-[#56485D]">
          <span className="font-mono tabular-nums text-[#2E1F36] font-medium">{employees.length}</span> {t.common.entries}
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.employees.addBtn}</span>
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="bg-white border border-[#E4DCE7] p-12 text-center">
          <Users className="w-8 h-8 text-[#A070AA] mx-auto" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#2E1F36]">{t.employees.emptyTitle}</h3>
          <p className="mt-1.5 text-sm text-[#56485D] max-w-md mx-auto">{t.employees.emptyDesc}</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4DCE7] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4EEF7] text-[#3F3146] text-xs font-medium border-b border-[#E4DCE7]">
              <tr>
                <th className="px-4 py-3">{t.employees.nameLabel}</th>
                <th className="px-4 py-3">{t.employees.roleLabel}</th>
                <th className="px-4 py-3">{t.employees.specialtyLabel}</th>
                <th className="px-4 py-3">{t.employees.hoursLabel}</th>
                <th className="px-4 py-3">{t.employees.absencesLabel}</th>
                <th className="px-4 py-3 text-right">Activity</th>
                <th className="px-4 py-3 text-right">{t.schedule.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9F2]">
              {employees.map((emp) => {
                const apptCount = appointments.filter(
                  (a) => a.employeeId === emp.id || (a.practitioner && a.practitioner.toLowerCase() === emp.name.toLowerCase())
                ).length;
                const openTaskCount = tasks.filter(
                  (tk) => !tk.completed && tk.assigneeName && tk.assigneeName.toLowerCase() === emp.name.toLowerCase()
                ).length;
                return (
                  <tr key={emp.id} className="hover:bg-[#FAF8FB]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#2E1F36]">{emp.name}</div>
                      <div className="text-xs text-[#6B5D72]">
                        {[emp.phone, emp.email].filter(Boolean).join(' · ') || t.common.none}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#3F3146]">
                      <div>{roleLabel(emp.role)}</div>
                      <div className="text-xs text-[#6B5D72]">
                        {emp.active ? t.common.active : t.common.inactive}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#3F3146]">{emp.specialty || t.common.none}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#3F3146]">
                      {emp.workingHours || '09:00 - 18:00'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B5D72]">{emp.absenceDates || t.common.none}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#3F3146] whitespace-nowrap">
                      {apptCount} {t.employees.bookingsCount} · {openTaskCount} {t.employees.tasksCount}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        className="p-1.5 text-[#56485D] hover:text-[#2E1F36] cursor-pointer"
                        aria-label={t.common.edit}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(emp.id)}
                        className="p-1.5 text-[#56485D] hover:text-red-700 cursor-pointer"
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#23172A]/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E4DCE7] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-[#2E1F36]">
                {editingId ? t.employees.editTitle : t.employees.modalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.nameLabel}</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.roleLabel}</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md bg-white"
                  >
                    <option value="business_owner">{t.common.owner}</option>
                    <option value="administrator">{t.common.admin}</option>
                    <option value="employee">{t.common.employee}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.phoneLabel}</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+244923..."
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.emailLabel}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.specialtyLabel}</label>
                  <input
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.hoursLabel}</label>
                  <input
                    value={workingHours}
                    onChange={(e) => setWorkingHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.employees.absencesLabel}</label>
                <input
                  value={absenceDates}
                  onChange={(e) => setAbsenceDates(e.target.value)}
                  placeholder="2026-12-30, 2026-12-31"
                  className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3F3146] mb-2">{t.employees.permissionsLabel}</label>
                <div className="flex flex-wrap gap-4 text-xs text-[#3F3146]">
                  {PERM_KEYS.map((pk) => (
                    <label key={pk} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPerms.includes(pk)}
                        onChange={() => togglePerm(pk)}
                        className="accent-[#2E1F36]"
                      />
                      <span>{permLabel(pk)}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#3F3146] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#2E1F36]"
                />
                <span>{t.common.active}</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4DCE7]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-[#56485D] border border-[#D8CDDD] rounded-md cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md disabled:opacity-60 cursor-pointer"
                >
                  {saving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
