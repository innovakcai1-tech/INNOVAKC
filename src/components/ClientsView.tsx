import { useMemo, useState } from 'react';
import { MessageSquare, Plus, Search, Trash2, X } from 'lucide-react';
import type { ClientRecord } from '../shared/types';
import { useLanguage } from '../lib/i18n';

interface ClientsViewProps {
  clients: ClientRecord[];
  onCreateClient: (input: {
    name: string;
    phone: string;
    email?: string;
    preferredService?: string;
    whatsappOptIn: boolean;
    notes?: string;
  }) => Promise<void>;
  onToggleOptIn: (client: ClientRecord) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onMessageClient: (client: ClientRecord) => void;
}

export function ClientsView({
  clients,
  onCreateClient,
  onToggleOptIn,
  onDeleteClient,
  onMessageClient,
}: ClientsViewProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredService, setPreferredService] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => `${c.name} ${c.phone} ${c.email || ''} ${c.preferredService || ''}`.toLowerCase().includes(q));
  }, [clients, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      await onCreateClient({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        preferredService: preferredService.trim(),
        whatsappOptIn,
        notes: notes.trim(),
      });
      setName('');
      setPhone('');
      setEmail('');
      setPreferredService('');
      setNotes('');
      setWhatsappOptIn(true);
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-[#8C7B95] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.clients.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.clients.addClient}</span>
        </button>
      </div>

      <div className="bg-white border border-[#E4DCE7] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#2E1F36]">{t.clients.emptyTitle}</p>
            <p className="mt-1 text-xs text-[#6B5D72]">{t.clients.emptyDesc}</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E4DCE7] bg-[#FAF8FB] text-xs font-medium text-[#6B5D72]">
                <th className="py-3 px-5">{t.clients.colClient}</th>
                <th className="py-3 px-4">{t.clients.colPhone}</th>
                <th className="py-3 px-4">{t.clients.colPreferred}</th>
                <th className="py-3 px-4">{t.clients.colConsent}</th>
                <th className="py-3 px-5 text-right">{t.clients.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAF2] text-sm">
              {filtered.map((client) => (
                <tr key={client.id} className="hover:bg-[#FAF8FB] transition-colors">
                  <td className="py-3 px-5">
                    <div className="font-medium text-[#2E1F36]">{client.name}</div>
                    {client.email && <div className="text-xs text-[#6B5D72]">{client.email}</div>}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#3F3146]">{client.phone}</td>
                  <td className="py-3 px-4 text-xs text-[#56485D]">{client.preferredService || t.common.none}</td>
                  <td className="py-3 px-4 text-xs">
                    <button
                      type="button"
                      onClick={() => onToggleOptIn(client)}
                      className="text-left hover:underline text-[#2E1F36] cursor-pointer"
                    >
                      {client.whatsappOptIn ? t.common.optedIn : t.common.optedOut}
                    </button>
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onMessageClient(client)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#764B80] border border-[#A070AA]/45 hover:bg-[#F4EEF7] rounded cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t.clients.message}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClient(client.id)}
                        aria-label={`${t.common.delete} ${client.name}`}
                        className="p-1.5 text-[#8C7B95] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#2E1F36]/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E4DCE7] p-6">
            <div className="flex items-center justify-between border-b border-[#E4DCE7] pb-4">
              <h2 className="font-display text-lg font-semibold text-[#2E1F36]">{t.clients.modalTitle}</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label={t.common.close}
                className="p-1 text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="cli-name" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.clients.fullName}
                </label>
                <input
                  id="cli-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                />
              </div>

              <div>
                <label htmlFor="cli-phone" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.schedule.whatsappPhone}
                </label>
                <input
                  id="cli-phone"
                  type="tel"
                  required
                  maxLength={32}
                  placeholder="+351912345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md"
                />
              </div>

              <div>
                <label htmlFor="cli-email" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.clients.emailOpt}
                </label>
                <input
                  id="cli-email"
                  type="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                />
              </div>

              <div>
                <label htmlFor="cli-service" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.clients.prefServiceOpt}
                </label>
                <input
                  id="cli-service"
                  type="text"
                  maxLength={120}
                  value={preferredService}
                  onChange={(e) => setPreferredService(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#3F3146] cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="w-4 h-4 accent-[#764B80]"
                />
                <span>{t.clients.optInCheck}</span>
              </label>

              <div>
                <label htmlFor="cli-notes" className="block text-xs font-medium text-[#3F3146] mb-1">
                  {t.clients.notes}
                </label>
                <textarea
                  id="cli-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
                />
              </div>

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
                  {saving ? t.common.saving : t.clients.saveClient}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
