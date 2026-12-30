import { useState, type FormEvent } from 'react';
import { ExternalLink, Mail, Sparkles, Trash2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { assistEmail } from '../lib/apiClient';
import type { BusinessProfile, EmailDraft, EmailFolder } from '../shared/types';

interface EmailViewProps {
  profile: BusinessProfile;
  emails: EmailDraft[];
  onCreateEmail: (input: {
    toEmail?: string;
    subject: string;
    body: string;
    summary?: string;
    folder: EmailFolder;
  }) => Promise<void>;
  onDeleteEmail: (id: string) => Promise<void>;
}

export function EmailView({ profile, emails, onCreateEmail, onDeleteEmail }: EmailViewProps) {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'drafts' | 'composer' | 'templates'>('composer');
  const [mode, setMode] = useState<'write' | 'reply' | 'summarize'>('write');
  const [toEmail, setToEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [promptOrEmail, setPromptOrEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [summary, setSummary] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (promptOrEmail.trim().length < 5) return;
    setGenerating(true);
    setError('');
    try {
      const res = await assistEmail({
        mode,
        language: lang,
        businessName: profile.businessName,
        businessType: profile.businessType,
        tone: profile.assistantTone,
        recipientName: recipientName.trim() || undefined,
        promptOrEmail: promptOrEmail.trim(),
      });
      setSubject(res.subject);
      setBody(res.body);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error generating email');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (folder: EmailFolder) => {
    if (!subject.trim() || !body.trim()) return;
    setSaving(true);
    try {
      await onCreateEmail({
        toEmail: toEmail.trim(),
        subject: subject.trim(),
        body: body.trim(),
        summary: summary.trim(),
        folder,
      });
      setTab(folder === 'template' ? 'templates' : 'drafts');
    } finally {
      setSaving(false);
    }
  };

  const mailtoUrl = (to: string | undefined, subj: string, text: string) =>
    `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(text)}`;

  const list = emails.filter((e) => (tab === 'templates' ? e.folder === 'template' : e.folder !== 'template'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DCE7]">
        <div className="flex gap-6 text-sm">
          {(['composer', 'drafts', 'templates'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`pb-3 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === k
                  ? 'border-[#2E1F36] text-[#2E1F36] font-medium'
                  : 'border-transparent text-[#6B5D72] hover:text-[#2E1F36]'
              }`}
            >
              {k === 'composer' ? t.email.tabComposer : k === 'drafts' ? t.email.tabDrafts : t.email.tabTemplates}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-[#6B5D72]">{t.email.syncNote}</p>

      {tab === 'composer' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={(e) => void handleGenerate(e)} className="lg:col-span-5 bg-white border border-[#E4DCE7] p-5 space-y-4">
            <div className="flex flex-wrap gap-3 text-xs">
              {(['write', 'reply', 'summarize'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`pb-1 border-b-2 transition-colors cursor-pointer ${
                    mode === m ? 'border-[#A070AA] text-[#2E1F36] font-medium' : 'border-transparent text-[#6B5D72]'
                  }`}
                >
                  {m === 'write' ? t.email.modeWrite : m === 'reply' ? t.email.modeReply : t.email.modeSummarize}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.email.recipientNameLabel}</label>
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.email.recipientLabel}</label>
                <input
                  type="email"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.email.promptLabel}</label>
              <textarea
                required
                rows={6}
                value={promptOrEmail}
                onChange={(e) => setPromptOrEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
              />
            </div>

            {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{error}</p>}

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{generating ? t.email.generating : t.email.generateBtn}</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E4DCE7] p-5 space-y-4">
            {summary && (
              <div className="p-3 bg-[#F4EEF7] border border-[#E4DCE7]">
                <div className="text-xs font-medium text-[#764B80] mb-1">{t.email.summaryLabel}</div>
                <p className="text-sm text-[#2E1F36]">{summary}</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.email.subjectLabel}</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.email.bodyLabel}</label>
              <textarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
              />
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving || !subject.trim() || !body.trim()}
                onClick={() => void handleSave('draft')}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] rounded-md disabled:opacity-50 cursor-pointer"
              >
                {t.email.saveDraft}
              </button>
              <button
                type="button"
                disabled={saving || !subject.trim() || !body.trim()}
                onClick={() => void handleSave('template')}
                className="px-4 py-2 text-sm font-medium text-[#2E1F36] bg-[#F4EEF7] border border-[#E4DCE7] rounded-md disabled:opacity-50 cursor-pointer"
              >
                {t.email.saveTemplate}
              </button>
              {subject && body && (
                <a
                  href={mailtoUrl(toEmail, subject, body)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#764B80] border border-[#D8CDDD] rounded-md hover:bg-[#FAF8FB]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.email.openMailApp}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white border border-[#E4DCE7] p-12 text-center">
          <Mail className="w-8 h-8 text-[#A070AA] mx-auto" />
          <p className="mt-3 text-sm text-[#56485D]">{t.email.emptyList}</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4DCE7] divide-y divide-[#EFE9F2]">
          {list.map((item) => (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="font-medium text-[#2E1F36]">{item.subject}</div>
                <div className="text-xs text-[#6B5D72] mt-0.5">
                  {item.toEmail || t.common.none} · {item.folder}
                </div>
                <p className="text-sm text-[#56485D] mt-2 whitespace-pre-line line-clamp-3">{item.body}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={mailtoUrl(item.toEmail, item.subject, item.body)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#764B80] border border-[#D8CDDD] rounded-md whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.email.openMailApp}</span>
                </a>
                <button
                  type="button"
                  onClick={() => void onDeleteEmail(item.id)}
                  className="p-1.5 text-[#56485D] hover:text-red-700 cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
