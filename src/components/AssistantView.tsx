import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Mic, MicOff, Send, Volume2 } from 'lucide-react';
import type { BusinessProfile, ChatMessage } from '../shared/types';
import { useLanguage } from '../lib/i18n';

interface AssistantViewProps {
  profile: BusinessProfile;
  messages: ChatMessage[];
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
  onSendPrompt: (text: string) => Promise<void>;
  sending: boolean;
}

export function AssistantView({
  profile,
  messages,
  pendingPrompt,
  onClearPendingPrompt,
  onSendPrompt,
  sending,
}: AssistantViewProps) {
  const { lang, t } = useLanguage();
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastSpokenIdRef = useRef<string>('');

  const starterPrompts =
    profile.businessType === 'clinic' ? t.assistant.clinicStarters : t.assistant.salonStarters;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    const latest = messages[messages.length - 1];
    if (speakReplies && latest && latest.role === 'assistant' && latest.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = latest.id;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(latest.text);
        utter.lang = lang === 'pt' ? 'pt-PT' : 'en-US';
        window.speechSynthesis.speak(utter);
      }
    }
  }, [messages, sending, speakReplies, lang]);

  useEffect(() => {
    if (pendingPrompt && !sending) {
      const text = pendingPrompt;
      onClearPendingPrompt();
      void onSendPrompt(text);
    }
  }, [pendingPrompt, sending, onClearPendingPrompt, onSendPrompt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendPrompt(trimmed);
  };

  const handleVoiceInput = () => {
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
    rec.lang = lang === 'pt' ? 'pt-PT' : 'en-US';
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="bg-white border border-[#E4DCE7] flex flex-col min-h-[600px] h-[calc(100vh-12rem)]">
      <div className="px-6 py-4 border-b border-[#E4DCE7] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="font-display text-base font-semibold text-[#2E1F36]">{t.titles.assistant}</h2>
          <p className="text-xs text-[#6B5D72]">
            {t.assistant.subtitle(profile.businessName, t.common[profile.assistantTone])}
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs text-[#56485D] cursor-pointer">
          <Volume2 className="w-3.5 h-3.5 text-[#764B80]" />
          <input
            type="checkbox"
            checked={speakReplies}
            onChange={(e) => setSpeakReplies(e.target.checked)}
            className="accent-[#2E1F36]"
          />
          <span>{t.assistant.speakToggle}</span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto py-8">
            <h3 className="font-display text-xl font-semibold text-[#2E1F36]">{t.assistant.emptyTitle}</h3>
            <p className="mt-2 text-sm text-[#56485D] leading-relaxed">{t.assistant.emptyDesc(profile.businessName)}</p>
            <div className="mt-6 grid grid-cols-1 gap-2.5">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void onSendPrompt(prompt)}
                  disabled={sending}
                  className="text-left px-4 py-3 text-sm text-[#3F3146] border border-[#E4DCE7] hover:border-[#A070AA] hover:bg-[#F4EEF7]/60 rounded-md transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-3xl ${msg.role === 'user' ? 'ml-auto text-right' : 'mr-auto text-left'}`}
            >
              <p className="text-xs text-[#8C7B95] mb-1">{msg.role === 'user' ? t.assistant.you : t.brand}</p>
              <div
                className={`inline-block text-left px-4 py-3 text-sm leading-relaxed whitespace-pre-line rounded-md border ${
                  msg.role === 'user'
                    ? 'bg-[#2E1F36] text-white border-[#2E1F36]'
                    : 'bg-[#F4EEF7] text-[#2E1F36] border-[#E4DCE7]'
                }`}
              >
                {msg.text}
              </div>

              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2.5 space-y-2 text-left">
                  {msg.actions.map((item, idx) => (
                    <div
                      key={`${msg.id}-act-${idx}`}
                      className="px-4 py-2.5 border border-[#E4DCE7] bg-white text-xs text-[#3F3146] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-medium text-[#2E1F36] capitalize">{item.status}:</span>{' '}
                        <span>{item.summary}</span>
                      </div>
                      {item.waLink && (
                        <a
                          href={item.waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#764B80] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>{t.common.openInWhatsApp}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="max-w-xs mr-auto">
            <p className="text-xs text-[#8C7B95] mb-1">{t.brand}</p>
            <div className="px-4 py-3 text-sm text-[#6B5D72] bg-[#F4EEF7] border border-[#E4DCE7] rounded-md">
              {t.assistant.working}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="p-4 border-t border-[#E4DCE7] flex items-center gap-2.5 shrink-0 bg-white">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          maxLength={2000}
          placeholder={t.assistant.placeholder}
          className="flex-1 min-w-0 px-4 py-2.5 text-sm border border-[#D4C8DA] rounded-md focus:outline-none focus:border-[#764B80]"
        />
        <button
          type="button"
          onClick={handleVoiceInput}
          disabled={sending}
          title={listening ? t.assistant.micStop : t.assistant.micStart}
          className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#2E1F36] bg-[#F4EEF7] border border-[#E4DCE7] hover:bg-[#EAE0F0] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          {listening ? <MicOff className="w-4 h-4 text-red-700" /> : <Mic className="w-4 h-4" />}
          <span className="hidden sm:inline">{listening ? t.assistant.micStop : t.assistant.micStart}</span>
        </button>
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{t.assistant.send}</span>
        </button>
      </form>
    </div>
  );
}
