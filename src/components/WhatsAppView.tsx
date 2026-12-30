import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Send, Trash2 } from 'lucide-react';
import {
  buildWhatsAppLink,
  interpolateTemplate,
  type AutomationRule,
  type AutomationTrigger,
  type BusinessProfile,
  type ClientRecord,
  type MessageLog,
  type MessageTemplate,
  type TemplateCategory,
  type WhatsAppStatus,
} from '../shared/types';
import { generateTemplateCopy } from '../lib/apiClient';
import { useLanguage } from '../lib/i18n';

interface WhatsAppViewProps {
  profile: BusinessProfile;
  clients: ClientRecord[];
  templates: MessageTemplate[];
  automations: AutomationRule[];
  messages: MessageLog[];
  whatsAppStatus: WhatsAppStatus | null;
  prefillRecipient?: { name: string; phone: string } | null;
  onClearPrefill?: () => void;
  onSendMessage: (payload: {
    recipientName: string;
    recipientPhone: string;
    body: string;
    templateName?: string;
  }) => Promise<{ waLink: string; status: string; note?: string }>;
  onCreateTemplate: (input: { name: string; category: TemplateCategory; body: string }) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onCreateAutomation: (input: {
    name: string;
    trigger: AutomationTrigger;
    templateId: string;
    templateName: string;
  }) => Promise<void>;
  onToggleAutomation: (rule: AutomationRule) => Promise<void>;
  onDeleteAutomation: (id: string) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
}

export function WhatsAppView({
  profile,
  clients,
  templates,
  automations,
  messages,
  whatsAppStatus,
  prefillRecipient,
  onClearPrefill,
  onSendMessage,
  onCreateTemplate,
  onDeleteTemplate,
  onCreateAutomation,
  onToggleAutomation,
  onDeleteAutomation,
  onDeleteMessage,
}: WhatsAppViewProps) {
  const { lang, t } = useLanguage();
  const [subTab, setSubTab] = useState<'composer' | 'templates' | 'rules'>('composer');

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; waLink?: string; isError?: boolean } | null>(null);

  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<TemplateCategory>('reminder');
  const [tplBody, setTplBody] = useState('');
  const [aiPurpose, setAiPurpose] = useState('');
  const [generatingTpl, setGeneratingTpl] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);

  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState<AutomationTrigger>('before_24h');
  const [ruleTemplateId, setRuleTemplateId] = useState('');
  const [savingRule, setSavingRule] = useState(false);

  useEffect(() => {
    if (prefillRecipient) {
      setSubTab('composer');
      setRecipientName(prefillRecipient.name);
      setRecipientPhone(prefillRecipient.phone);
      onClearPrefill?.();
    }
  }, [prefillRecipient, onClearPrefill]);

  const applyTemplate = (id: string) => {
    setSelectedTemplateId(id);
    const tpl = templates.find((item) => item.id === id);
    if (!tpl) return;
    setMessageBody(
      interpolateTemplate(tpl.body, {
        clientName: recipientName || (lang === 'pt' ? 'cliente' : 'there'),
        businessName: profile.businessName,
        service: lang === 'pt' ? 'a sua marcação' : 'your appointment',
        date: lang === 'pt' ? 'amanhã' : 'tomorrow',
        time: lang === 'pt' ? 'o seu horário' : 'your scheduled time',
        reviewUrl: profile.googleReviewUrl || '',
      })
    );
  };

  const handlePickClient = (id: string) => {
    const c = clients.find((item) => item.id === id);
    if (!c) return;
    setRecipientName(c.name);
    setRecipientPhone(c.phone);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!recipientName.trim() || !recipientPhone.trim() || !messageBody.trim()) {
      setFeedback({ text: t.whatsapp.requiredMsg, isError: true });
      return;
    }
    setSending(true);
    try {
      const tpl = templates.find((item) => item.id === selectedTemplateId);
      const res = await onSendMessage({
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        body: messageBody.trim(),
        templateName: tpl?.name,
      });
      setFeedback({
        text: res.status === 'sent' ? t.whatsapp.sentViaApi : t.whatsapp.queuedReady,
        waLink: res.waLink,
      });
      setMessageBody('');
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Unable to send WhatsApp message.',
        isError: true,
      });
    } finally {
      setSending(false);
    }
  };

  const handleGenerateTemplate = async () => {
    if (!aiPurpose.trim()) return;
    setGeneratingTpl(true);
    try {
      const result = await generateTemplateCopy({
        purpose: aiPurpose.trim(),
        language: lang,
        category: tplCategory,
        businessName: profile.businessName,
        businessType: profile.businessType,
        assistantTone: profile.assistantTone,
      });
      setTplName(result.name);
      setTplBody(result.body);
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Could not draft template copy.',
        isError: true,
      });
    } finally {
      setGeneratingTpl(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplBody.trim()) return;
    setSavingTpl(true);
    try {
      await onCreateTemplate({
        name: tplName.trim(),
        category: tplCategory,
        body: tplBody.trim(),
      });
      setTplName('');
      setTplBody('');
      setAiPurpose('');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = templates.find((item) => item.id === ruleTemplateId) || templates[0];
    if (!ruleName.trim() || !tpl) return;
    setSavingRule(true);
    try {
      await onCreateAutomation({
        name: ruleName.trim(),
        trigger: ruleTrigger,
        templateId: tpl.id,
        templateName: tpl.name,
      });
      setRuleName('');
    } finally {
      setSavingRule(false);
    }
  };

  const getTemplateCatLabel = (cat: TemplateCategory) => {
    if (cat === 'reminder') return t.whatsapp.catReminder;
    if (cat === 'confirmation') return t.whatsapp.catConfirmation;
    if (cat === 'follow-up') return t.whatsapp.catFollowUp;
    if (cat === 'rebooking') return t.whatsapp.catRebooking;
    if (cat === 'thank-you') return t.whatsapp.catThankYou;
    if (cat === 'cancellation') return t.whatsapp.catCancellation;
    if (cat === 'reschedule') return t.whatsapp.catReschedule;
    return t.whatsapp.catCustom;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E4DCE7] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#2E1F36]">
            {whatsAppStatus?.mode === 'cloud_api' ? t.whatsapp.apiConnected : t.whatsapp.linkActive}
          </p>
          <p className="text-xs text-[#6B5D72] mt-0.5">
            {whatsAppStatus?.mode === 'cloud_api' ? t.whatsapp.apiDesc : t.whatsapp.linkDesc}
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#ECE5F0] rounded-md shrink-0">
          {(
            [
              ['composer', t.whatsapp.tabComposer],
              ['templates', t.whatsapp.tabTemplates],
              ['rules', t.whatsapp.tabRules],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                subTab === key ? 'bg-white text-[#2E1F36] shadow-sm' : 'text-[#56485D] hover:text-[#2E1F36]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'composer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSend} className="lg:col-span-5 bg-white border border-[#E4DCE7] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.sendTitle}</h2>

            {clients.length > 0 && (
              <div>
                <label htmlFor="wa-pick-client" className="block text-xs font-medium text-[#56485D] mb-1">
                  {t.whatsapp.quickFill}
                </label>
                <select
                  id="wa-pick-client"
                  defaultValue=""
                  onChange={(e) => handlePickClient(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
                >
                  <option value="">{t.whatsapp.chooseClient}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.phone} {!c.whatsappOptIn ? t.whatsapp.optedOutTag : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="wa-name" className="block text-xs font-medium text-[#56485D] mb-1">
                  {t.whatsapp.recipientName}
                </label>
                <input
                  id="wa-name"
                  type="text"
                  required
                  maxLength={100}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
                />
              </div>
              <div>
                <label htmlFor="wa-phone" className="block text-xs font-medium text-[#56485D] mb-1">
                  {t.whatsapp.phoneCountry}
                </label>
                <input
                  id="wa-phone"
                  type="tel"
                  required
                  maxLength={32}
                  placeholder="+351912345678"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
                />
              </div>
            </div>

            {templates.length > 0 && (
              <div>
                <label htmlFor="wa-template" className="block text-xs font-medium text-[#56485D] mb-1">
                  {t.whatsapp.applyTemplate}
                </label>
                <select
                  id="wa-template"
                  value={selectedTemplateId}
                  onChange={(e) => applyTemplate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
                >
                  <option value="">{t.whatsapp.customMessage}</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="wa-body" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.messageBody}
              </label>
              <textarea
                id="wa-body"
                rows={4}
                required
                maxLength={1200}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder={`${profile.businessName}...`}
                className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
              />
            </div>

            {feedback && (
              <div
                className={`p-3 text-xs rounded-md border ${
                  feedback.isError
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-[#F4EEF7] border-[#A070AA]/35 text-[#2E1F36]'
                }`}
              >
                <p>{feedback.text}</p>
                {feedback.waLink && (
                  <a
                    href={feedback.waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-medium text-[#764B80] hover:underline"
                  >
                    <span>{t.common.openInWhatsApp}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {sending
                  ? t.whatsapp.dispatching
                  : whatsAppStatus?.mode === 'cloud_api'
                    ? t.whatsapp.sendApi
                    : t.whatsapp.sendQueue}
              </span>
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4DCE7]">
            <div className="px-6 py-4 border-b border-[#E4DCE7] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.logTitle}</h2>
              <span className="text-xs font-mono tabular-nums text-[#6B5D72]">
                {messages.length} {t.common.entries}
              </span>
            </div>

            {messages.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#2E1F36]">{t.whatsapp.emptyLogTitle}</p>
                <p className="mt-1 text-xs text-[#6B5D72]">{t.whatsapp.emptyLogDesc}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#F0EAF2]">
                {messages.map((msg) => {
                  const waHref = buildWhatsAppLink(msg.recipientPhone, msg.body);
                  return (
                    <div key={msg.id} className="px-6 py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5D72]">
                          <span className="font-medium text-[#2E1F36]">{msg.recipientName}</span>
                          <span className="font-mono tabular-nums">{msg.recipientPhone}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.common[msg.status]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.channel === 'cloud_api' ? t.common.cloudApi : t.common.waLink}</span>
                        </div>
                        <p className="mt-1.5 text-sm text-[#3F3146] whitespace-pre-line">{msg.body}</p>
                        <div className="mt-2 flex items-center gap-4 text-xs">
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#764B80] hover:underline"
                          >
                            <span>{t.common.openInWhatsApp}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {msg.templateName && (
                            <span className="text-[#8C7B95]">
                              {t.whatsapp.templateTag}: {msg.templateName}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.id)}
                        aria-label={`${t.common.delete} ${msg.recipientName}`}
                        className="p-1.5 text-[#8C7B95] hover:text-red-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveTemplate} className="lg:col-span-5 bg-white border border-[#E4DCE7] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.createTplTitle}</h2>

            <div className="p-3.5 bg-[#F4EEF7] border border-[#E4DCE7] space-y-2">
              <label htmlFor="ai-tpl-goal" className="block text-xs font-medium text-[#2E1F36]">
                {t.whatsapp.draftWithAi}
              </label>
              <div className="flex gap-2">
                <input
                  id="ai-tpl-goal"
                  type="text"
                  maxLength={300}
                  value={aiPurpose}
                  onChange={(e) => setAiPurpose(e.target.value)}
                  placeholder={t.whatsapp.draftPlaceholder}
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-[#D4C8DA] rounded-md"
                />
                <button
                  type="button"
                  onClick={handleGenerateTemplate}
                  disabled={generatingTpl || !aiPurpose.trim()}
                  className="px-3 py-1.5 text-xs font-medium text-[#764B80] bg-white border border-[#A070AA]/45 hover:bg-[#FAF8FB] disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {generatingTpl ? t.whatsapp.drafting : t.whatsapp.draftBtn}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="tpl-name" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.tplName}
              </label>
              <input
                id="tpl-name"
                type="text"
                required
                maxLength={100}
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
              />
            </div>

            <div>
              <label htmlFor="tpl-cat" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.tplCat}
              </label>
              <select
                id="tpl-cat"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value as TemplateCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C8DA] rounded-md"
              >
                <option value="reminder">{t.whatsapp.catReminder}</option>
                <option value="confirmation">{t.whatsapp.catConfirmation}</option>
                <option value="follow-up">{t.whatsapp.catFollowUp}</option>
                <option value="rebooking">{t.whatsapp.catRebooking}</option>
                <option value="thank-you">{t.whatsapp.catThankYou}</option>
                <option value="cancellation">{t.whatsapp.catCancellation}</option>
                <option value="reschedule">{t.whatsapp.catReschedule}</option>
                <option value="custom">{t.whatsapp.catCustom}</option>
              </select>
            </div>

            <div>
              <label htmlFor="tpl-body" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.messageBody}
              </label>
              <textarea
                id="tpl-body"
                rows={4}
                required
                maxLength={1000}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="{{clientName}}, {{businessName}}, {{service}}, {{date}}, {{time}}"
                className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
              />
              <p className="mt-1 text-xs text-[#8C7B95]">
                {t.whatsapp.tplVars} {'{{clientName}}'}, {'{{businessName}}'}, {'{{service}}'}, {'{{date}}'}, {'{{time}}'}
              </p>
            </div>

            <button
              type="submit"
              disabled={savingTpl}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingTpl ? t.common.saving : t.whatsapp.saveTpl}</span>
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4DCE7] divide-y divide-[#F0EAF2]">
            <div className="px-6 py-4 border-b border-[#E4DCE7]">
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.savedTplsTitle}</h2>
            </div>
            {templates.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6B5D72]">{t.whatsapp.emptyTpls}</div>
            ) : (
              templates.map((tpl) => (
                <div key={tpl.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2E1F36]">
                      {tpl.name}{' '}
                      <span className="text-xs font-normal text-[#6B5D72]">
                        · {getTemplateCatLabel(tpl.category)}
                      </span>
                    </p>
                    <p className="mt-1.5 text-sm text-[#56485D] whitespace-pre-line">{tpl.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    aria-label={`${t.common.delete} ${tpl.name}`}
                    className="p-1.5 text-[#8C7B95] hover:text-red-600 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {subTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveRule} className="lg:col-span-5 bg-white border border-[#E4DCE7] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.newRuleTitle}</h2>
            <div>
              <label htmlFor="rule-name" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.ruleName}
              </label>
              <input
                id="rule-name"
                type="text"
                required
                maxLength={100}
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder={t.whatsapp.rulePlaceholder}
                className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
              />
            </div>

            <div>
              <label htmlFor="rule-trigger" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.triggerTiming}
              </label>
              <select
                id="rule-trigger"
                value={ruleTrigger}
                onChange={(e) => setRuleTrigger(e.target.value as AutomationTrigger)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C8DA] rounded-md"
              >
                {Object.entries(t.whatsapp.triggers).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rule-tpl" className="block text-xs font-medium text-[#56485D] mb-1">
                {t.whatsapp.linkedTemplate}
              </label>
              {templates.length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-md">
                  {t.whatsapp.needTemplateFirst}
                </p>
              ) : (
                <select
                  id="rule-tpl"
                  value={ruleTemplateId || templates[0]?.id || ''}
                  onChange={(e) => setRuleTemplateId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4C8DA] rounded-md"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="submit"
              disabled={savingRule || templates.length === 0}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-50 rounded-md cursor-pointer"
            >
              {savingRule ? t.common.saving : t.whatsapp.createRule}
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E4DCE7] divide-y divide-[#F0EAF2]">
            <div className="px-6 py-4 border-b border-[#E4DCE7]">
              <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.whatsapp.rulesListTitle}</h2>
            </div>
            {automations.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6B5D72]">{t.whatsapp.emptyRules}</div>
            ) : (
              automations.map((rule) => (
                <div key={rule.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2E1F36]">{rule.name}</p>
                    <p className="mt-0.5 text-xs text-[#6B5D72]">
                      {t.whatsapp.triggers[rule.trigger]} · {t.whatsapp.templateTag}: {rule.templateName} ·{' '}
                      {rule.active ? t.common.active : t.common.paused}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleAutomation(rule)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                        rule.active
                          ? 'border-[#A070AA]/45 text-[#764B80] hover:bg-[#F4EEF7]'
                          : 'border-[#D4C8DA] text-[#56485D] hover:bg-[#FAF8FB]'
                      }`}
                    >
                      {rule.active ? t.whatsapp.pause : t.whatsapp.enable}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAutomation(rule.id)}
                      aria-label={`${t.common.delete} ${rule.name}`}
                      className="p-1.5 text-[#8C7B95] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
