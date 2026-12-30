import { useRef, useState, type FormEvent } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Trash2, Volume2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { askReceptionist } from '../lib/apiClient';
import {
  getTodayIsoDate,
  type Appointment,
  type AssistantAction,
  type BusinessProfile,
  type CallLog,
  type EmployeeRecord,
  type ServiceItem,
} from '../shared/types';

interface ReceptionistViewProps {
  profile: BusinessProfile;
  services: ServiceItem[];
  employees: EmployeeRecord[];
  appointments: Appointment[];
  calls: CallLog[];
  onSaveConfig: (updates: {
    receptionistGreeting: string;
    receptionistTransferPhone: string;
    receptionistVoice: string;
  }) => Promise<void>;
  onLogCall: (call: {
    callerName: string;
    callerPhone: string;
    direction: 'incoming' | 'outgoing';
    outcome: CallLog['outcome'];
    durationSec: number;
    summary: string;
    language: string;
  }) => Promise<void>;
  onDeleteCall: (id: string) => Promise<void>;
  onExecuteAction: (action: AssistantAction) => Promise<void>;
}

interface SimLine {
  role: 'caller' | 'ai';
  text: string;
}

export function ReceptionistView({
  profile,
  services,
  employees,
  appointments,
  calls,
  onSaveConfig,
  onLogCall,
  onDeleteCall,
  onExecuteAction,
}: ReceptionistViewProps) {
  const { lang, t } = useLanguage();
  const [greeting, setGreeting] = useState(
    profile.receptionistGreeting ||
      (lang === 'pt'
        ? `Olá! Obrigado por ligar para ${profile.businessName}. Como posso ajudar hoje?`
        : `Hello! Thank you for calling ${profile.businessName}. How can I help you today?`)
  );
  const [transferPhone, setTransferPhone] = useState(profile.receptionistTransferPhone || profile.phone || '');
  const [voice, setVoice] = useState(profile.receptionistVoice || 'pt-PT');
  const [faqs, setFaqs] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Simulator state
  const [callActive, setCallActive] = useState(false);
  const [callerName, setCallerName] = useState('Cliente');
  const [callerPhone, setCallerPhone] = useState('+244923000000');
  const [lines, setLines] = useState<SimLine[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<'answered_ai' | 'transferred'>('answered_ai');
  const [lastSummary, setLastSummary] = useState('');
  const [speakReplies, setSpeakReplies] = useState(true);
  const [listening, setListening] = useState(false);
  const callStartedRef = useRef<number>(0);

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voice || (lang === 'pt' ? 'pt-PT' : 'en-US');
    window.speechSynthesis.speak(utter);
  };

  const handleSaveCfg = async (e: FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await onSaveConfig({
        receptionistGreeting: greeting.trim(),
        receptionistTransferPhone: transferPhone.trim(),
        receptionistVoice: voice,
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const startCall = () => {
    callStartedRef.current = Date.now();
    setCallActive(true);
    setLastOutcome('answered_ai');
    setLastSummary('');
    setLines([{ role: 'ai', text: greeting }]);
    if (speakReplies) speak(greeting);
  };

  const sendLine = async (e?: FormEvent) => {
    e?.preventDefault();
    const msg = input.trim();
    if (!msg || busy) return;
    setInput('');
    const nextHistory: SimLine[] = [...lines, { role: 'caller', text: msg }];
    setLines(nextHistory);
    setBusy(true);
    try {
      const res = await askReceptionist({
        callerMessage: msg,
        callerName: callerName.trim() || 'Caller',
        callerPhone: callerPhone.trim(),
        language: lang,
        history: lines,
        businessName: profile.businessName,
        businessType: profile.businessType,
        workingHours: profile.workingHours,
        address: profile.address,
        greeting,
        transferPhone,
        tone: profile.assistantTone,
        todayDate: getTodayIsoDate(),
        faqs,
        services: services.map((s) => ({ name: s.name, durationMin: s.durationMin, price: s.price })),
        employees: employees.filter((emp) => emp.active).map((emp) => ({ name: emp.name, specialty: emp.specialty })),
        appointments: appointments.slice(0, 30).map((a) => ({
          id: a.id,
          clientName: a.clientName,
          date: a.date,
          startTime: a.startTime,
          service: a.service,
          status: a.status,
        })),
      });

      for (const act of res.actions) {
        await onExecuteAction(act);
      }

      setLines([...nextHistory, { role: 'ai', text: res.reply }]);
      setLastOutcome(res.outcome);
      setLastSummary(res.summary);
      if (speakReplies) speak(res.reply);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Receptionist error';
      setLines([...nextHistory, { role: 'ai', text: errMsg }]);
    } finally {
      setBusy(false);
    }
  };

  const endCall = async () => {
    const durationSec = Math.max(1, Math.round((Date.now() - callStartedRef.current) / 1000));
    setCallActive(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    await onLogCall({
      callerName: callerName.trim() || 'Caller',
      callerPhone: callerPhone.trim() || '+244900000000',
      direction: 'incoming',
      outcome: lastOutcome,
      durationSec,
      summary: lastSummary || (lang === 'pt' ? 'Chamada simulada atendida pela IA.' : 'Simulated call handled by AI.'),
      language: lang,
    });
  };

  const startVoiceCapture = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = voice || (lang === 'pt' ? 'pt-PT' : 'en-US');
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const outcomeLabel = (o: CallLog['outcome']) =>
    o === 'answered_ai'
      ? t.receptionist.outcomeAi
      : o === 'transferred'
        ? t.receptionist.outcomeTransferred
        : o === 'missed'
          ? t.receptionist.outcomeMissed
          : t.receptionist.outcomeHuman;

  return (
    <div className="space-y-6">
      <p className="text-sm text-[#56485D]">{t.receptionist.subtitle}</p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Config panel */}
        <form onSubmit={(e) => void handleSaveCfg(e)} className="lg:col-span-5 bg-white border border-[#E4DCE7] p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#2E1F36]">{t.receptionist.configTitle}</h3>

          <div>
            <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.greetingLabel}</label>
            <textarea
              rows={3}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.voiceLabel}</label>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md bg-white"
              >
                <option value="pt-PT">Português (PT / AO)</option>
                <option value="pt-BR">Português (BR)</option>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.transferLabel}</label>
              <input
                value={transferPhone}
                onChange={(e) => setTransferPhone(e.target.value)}
                placeholder="+244923..."
                className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.faqsLabel}</label>
            <textarea
              rows={3}
              value={faqs}
              onChange={(e) => setFaqs(e.target.value)}
              placeholder={lang === 'pt' ? 'Ex.: Aceitamos Multicaixa Express e pagamento em numerário.' : 'E.g. Card and cash accepted. Free parking available.'}
              className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => speak(greeting)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#2E1F36] bg-[#F4EEF7] border border-[#E4DCE7] rounded-md cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t.receptionist.testVoice}</span>
            </button>
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md disabled:opacity-60 cursor-pointer"
            >
              {savingConfig ? t.common.saving : t.receptionist.saveConfig}
            </button>
          </div>

          <p className="text-xs text-[#6B5D72] pt-2 border-t border-[#EFE9F2]">{t.receptionist.carrierNote}</p>
        </form>

        {/* Live Simulator */}
        <div className="lg:col-span-7 bg-white border border-[#E4DCE7] p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4DCE7]">
            <h3 className="font-display text-base font-semibold text-[#2E1F36]">{t.receptionist.simulatorTitle}</h3>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#56485D] cursor-pointer">
              <input
                type="checkbox"
                checked={speakReplies}
                onChange={(e) => setSpeakReplies(e.target.checked)}
                className="accent-[#2E1F36]"
              />
              <span>{t.receptionist.speakReplies}</span>
            </label>
          </div>

          {!callActive ? (
            <div className="py-10 space-y-4 max-w-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.callerName}</label>
                  <input
                    value={callerName}
                    onChange={(e) => setCallerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3F3146] mb-1">{t.receptionist.callerPhone}</label>
                  <input
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={startCall}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{t.receptionist.startCall}</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col mt-4">
              <div className="flex-1 min-h-[200px] max-h-[300px] overflow-y-auto space-y-3 pb-3">
                {lines.map((ln, idx) => (
                  <div
                    key={idx}
                    className={`p-3 border text-sm ${
                      ln.role === 'ai'
                        ? 'bg-[#F4EEF7] border-[#E4DCE7] text-[#2E1F36]'
                        : 'bg-white border-[#D8CDDD] text-[#3F3146] ml-8'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-[#764B80] mb-0.5">
                      {ln.role === 'ai' ? 'INNOVAKC AI' : callerName}
                    </div>
                    {ln.text}
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void sendLine(e)} className="pt-3 border-t border-[#E4DCE7] flex flex-wrap gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.receptionist.placeholder}
                  className="flex-1 min-w-[180px] px-3 py-2 text-sm border border-[#D8CDDD] rounded-md"
                />
                <button
                  type="button"
                  onClick={startVoiceCapture}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#2E1F36] bg-[#F4EEF7] border border-[#E4DCE7] rounded-md cursor-pointer"
                >
                  {listening ? <MicOff className="w-3.5 h-3.5 text-red-700" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{listening ? t.receptionist.micStop : t.receptionist.micStart}</span>
                </button>
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {t.receptionist.sendLine}
                </button>
                <button
                  type="button"
                  onClick={() => void endCall()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>{t.receptionist.endCall}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Call history table */}
      <div className="bg-white border border-[#E4DCE7]">
        <div className="px-5 py-3.5 border-b border-[#E4DCE7] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#2E1F36]">{t.receptionist.historyTitle}</h3>
          <span className="font-mono tabular-nums text-xs text-[#6B5D72]">{calls.length}</span>
        </div>

        {calls.length === 0 ? (
          <p className="p-8 text-sm text-[#56485D] text-center">{t.receptionist.emptyHistory}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4EEF7] text-xs text-[#3F3146] border-b border-[#E4DCE7]">
                <tr>
                  <th className="px-4 py-2.5">{t.receptionist.callerName}</th>
                  <th className="px-4 py-2.5">{t.schedule.colStatus}</th>
                  <th className="px-4 py-2.5">{t.schedule.colDuration}</th>
                  <th className="px-4 py-2.5">{t.email.summaryLabel}</th>
                  <th className="px-4 py-2.5 text-right">{t.schedule.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9F2]">
                {calls.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF8FB]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#2E1F36]">{c.callerName}</div>
                      <div className="text-xs font-mono tabular-nums text-[#6B5D72]">{c.callerPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#3F3146]">{outcomeLabel(c.outcome)}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-[#56485D]">{c.durationSec}s</td>
                    <td className="px-4 py-3 text-xs text-[#56485D] max-w-md">{c.summary || t.common.none}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteCall(c.id)}
                        className="p-1.5 text-[#56485D] hover:text-red-700 cursor-pointer"
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
