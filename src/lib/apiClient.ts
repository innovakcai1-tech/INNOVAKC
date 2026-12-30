import { auth } from './firebase';
import type { AssistantAction, TemplateCategory, WhatsAppStatus } from '../shared/types';
import type { Language } from './i18n';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchWhatsAppStatus(): Promise<WhatsAppStatus> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/whatsapp/status', { headers });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not check WhatsApp connection status.');
  }
  return (await res.json()) as WhatsAppStatus;
}

export async function sendWhatsAppViaServer(payload: {
  recipientName: string;
  recipientPhone: string;
  message: string;
}): Promise<{
  mode: 'cloud_api' | 'wa_link';
  status: 'sent' | 'queued' | 'failed';
  waLink: string;
  externalMessageId?: string;
  note?: string;
  error?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/whatsapp/send', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    mode?: 'cloud_api' | 'wa_link';
    status?: 'sent' | 'queued' | 'failed';
    waLink?: string;
    externalMessageId?: string;
    note?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not send WhatsApp message.');
  }
  return {
    mode: data.mode || 'wa_link',
    status: data.status || 'queued',
    waLink: data.waLink || '',
    externalMessageId: data.externalMessageId || '',
    note: data.note,
    error: data.error,
  };
}

export async function askAssistant(payload: {
  prompt: string;
  language: Language;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  context: {
    businessName: string;
    businessType: 'salon' | 'clinic';
    assistantTone: 'warm' | 'clinical' | 'concise';
    workingHours?: string;
    todayDate: string;
    whatsAppMode: 'cloud_api' | 'wa_link';
    appointments: Array<{
      id: string;
      clientName: string;
      clientPhone: string;
      service: string;
      practitioner?: string;
      date: string;
      startTime: string;
      durationMin: number;
      status: string;
      reminderStatus: string;
    }>;
    tasks: Array<{
      id: string;
      title: string;
      category: string;
      priority: string;
      dueDate: string;
      completed: boolean;
      assigneeName?: string;
    }>;
    clients: Array<{
      name: string;
      phone: string;
      email?: string;
      whatsappOptIn: boolean;
      preferredService?: string;
    }>;
    templates: Array<{
      name: string;
      category: string;
    }>;
    services?: Array<{
      name: string;
      durationMin: number;
      price: number;
    }>;
    employees?: Array<{
      name: string;
      role: string;
      specialty?: string;
    }>;
    callsSummary?: {
      total: number;
      answeredAi: number;
      missed: number;
    };
  };
}): Promise<{ reply: string; actions: AssistantAction[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    reply?: string;
    actions?: AssistantAction[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Assistant request failed.');
  }
  return {
    reply: data.reply || '',
    actions: Array.isArray(data.actions) ? data.actions : [],
  };
}

export async function generateTemplateCopy(payload: {
  purpose: string;
  language: Language;
  category: TemplateCategory;
  businessName: string;
  businessType: 'salon' | 'clinic';
  assistantTone: 'warm' | 'clinical' | 'concise';
}): Promise<{ name: string; body: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/template', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    name?: string;
    body?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to generate template.');
  }
  return {
    name: data.name || 'New Template',
    body: data.body || '',
  };
}

export async function askReceptionist(payload: {
  callerMessage: string;
  callerName?: string;
  callerPhone?: string;
  language: Language;
  history: Array<{ role: 'caller' | 'ai'; text: string }>;
  businessName: string;
  businessType: 'salon' | 'clinic';
  workingHours?: string;
  address?: string;
  greeting?: string;
  transferPhone?: string;
  tone: 'warm' | 'clinical' | 'concise';
  todayDate: string;
  faqs?: string;
  services: Array<{ name: string; durationMin: number; price: number }>;
  employees: Array<{ name: string; specialty?: string }>;
  appointments: Array<{ id: string; clientName: string; date: string; startTime: string; service: string; status: string }>;
}): Promise<{
  reply: string;
  summary: string;
  outcome: 'answered_ai' | 'transferred';
  actions: AssistantAction[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/receptionist', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    reply?: string;
    summary?: string;
    outcome?: 'answered_ai' | 'transferred';
    actions?: AssistantAction[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Receptionist request failed.');
  }
  return {
    reply: data.reply || '',
    summary: data.summary || '',
    outcome: data.outcome === 'transferred' ? 'transferred' : 'answered_ai',
    actions: Array.isArray(data.actions) ? data.actions : [],
  };
}

export async function assistEmail(payload: {
  mode: 'write' | 'reply' | 'summarize';
  language: Language;
  businessName: string;
  businessType: 'salon' | 'clinic';
  tone: 'warm' | 'clinical' | 'concise';
  recipientName?: string;
  promptOrEmail: string;
}): Promise<{ subject: string; body: string; summary: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/email', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    subject?: string;
    body?: string;
    summary?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to process email request.');
  }
  return {
    subject: data.subject || '',
    body: data.body || '',
    summary: data.summary || '',
  };
}

export async function generateBusinessInsights(payload: {
  language: Language;
  businessName: string;
  businessType: 'salon' | 'clinic';
  metrics: {
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    totalClients: number;
    totalCalls: number;
    aiHandledCalls: number;
    missedCalls: number;
    openTasks: number;
    completedTasks: number;
    totalRevenueEstimate: number;
    topEmployee?: string;
  };
}): Promise<{ insights: string[]; recommendations: string[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/insights', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    insights?: string[];
    recommendations?: string[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to generate insights.');
  }
  return {
    insights: Array.isArray(data.insights) ? data.insights : [],
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
  };
}

export async function suggestDailyTasks(payload: {
  language: Language;
  businessName: string;
  businessType: 'salon' | 'clinic';
  appointmentsToday: number;
  openTasks: number;
  pendingReminders: number;
}): Promise<Array<{ title: string; category: 'operations' | 'follow-up' | 'inventory' | 'billing'; priority: 'high' | 'normal' | 'low' }>> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/tasks-suggest', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    tasks?: Array<{ title: string; category: 'operations' | 'follow-up' | 'inventory' | 'billing'; priority: 'high' | 'normal' | 'low' }>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to suggest tasks.');
  }
  return Array.isArray(data.tasks) ? data.tasks : [];
}
