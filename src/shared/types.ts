export type BusinessType = 'salon' | 'clinic';
export type UserRole = 'business_owner' | 'administrator' | 'employee';
export type AssistantTone = 'warm' | 'clinical' | 'concise';
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';
export type ReminderStatus = 'pending' | 'queued' | 'sent' | 'skipped';
export type TaskCategory = 'operations' | 'follow-up' | 'inventory' | 'billing';
export type TaskPriority = 'high' | 'normal' | 'low';
export type TemplateCategory =
  | 'reminder'
  | 'confirmation'
  | 'follow-up'
  | 'rebooking'
  | 'thank-you'
  | 'cancellation'
  | 'reschedule'
  | 'custom';
export type AutomationTrigger =
  | 'booking_created'
  | 'before_24h'
  | 'before_2h'
  | 'after_completed_24h'
  | 'on_completed'
  | 'on_cancelled'
  | 'on_rescheduled';
export type AutomationChannel = 'whatsapp_api' | 'whatsapp_link' | 'email';
export type MessageStatus = 'sent' | 'queued' | 'draft' | 'failed';
export type MessageChannel = 'cloud_api' | 'wa_link';
export type CallOutcome = 'answered_ai' | 'answered_human' | 'transferred' | 'missed';
export type EmailFolder = 'inbox' | 'draft' | 'sent' | 'template';
export type NotificationCategory =
  | 'appointment'
  | 'reminder'
  | 'message'
  | 'customer'
  | 'employee'
  | 'payment'
  | 'alert';

export const FIELD_LIMITS = {
  id: 128,
  email: 200,
  displayName: 100,
  businessName: 120,
  address: 200,
  phone: 32,
  workingHours: 80,
  timezone: 64,
  defaultGreeting: 300,
  googleReviewUrl: 300,
  thankYouMessage: 600,
  receptionistGreeting: 400,
  receptionistVoice: 80,
  clientName: 100,
  service: 120,
  practitioner: 100,
  specialty: 100,
  absenceDates: 300,
  permissions: 200,
  serviceCategory: 80,
  serviceDescription: 300,
  notes: 500,
  taskTitle: 140,
  templateName: 100,
  templateBody: 1000,
  automationName: 100,
  messageBody: 1200,
  callSummary: 600,
  emailSubject: 200,
  emailBody: 3000,
  notificationTitle: 140,
  notificationDetail: 400,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const TIME_PATTERN = /^[0-9]{2}:[0-9]{2}$/;

export interface BusinessProfile {
  ownerId: string;
  email: string;
  displayName?: string;
  role?: UserRole;
  businessName: string;
  businessType: BusinessType;
  address?: string;
  phone?: string;
  workingHours?: string;
  timezone?: string;
  assistantTone: AssistantTone;
  defaultGreeting?: string;
  googleReviewUrl?: string;
  thankYouMessage?: string;
  autoThankYouEnabled?: boolean;
  receptionistGreeting?: string;
  receptionistTransferPhone?: string;
  receptionistVoice?: string;
  notifyNewBooking?: boolean;
  notifyMessages?: boolean;
  notifyCalls?: boolean;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  ownerId: string;
  clientName: string;
  clientPhone: string;
  service: string;
  practitioner?: string;
  employeeId?: string;
  date: string;
  startTime: string;
  durationMin: number;
  price?: number;
  status: AppointmentStatus;
  reminderStatus: ReminderStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  assigneeName?: string;
  dueDate: string;
  dueTime?: string;
  completed: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClientRecord {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email?: string;
  preferredService?: string;
  whatsappOptIn: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmployeeRecord {
  id: string;
  ownerId: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  specialty?: string;
  workingHours?: string;
  absenceDates?: string;
  active: boolean;
  permissions?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  ownerId: string;
  name: string;
  durationMin: number;
  price: number;
  category?: string;
  description?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CallLog {
  id: string;
  ownerId: string;
  callerName: string;
  callerPhone: string;
  direction: 'incoming' | 'outgoing';
  outcome: CallOutcome;
  durationSec: number;
  summary?: string;
  language?: string;
  createdAt?: unknown;
}

export interface EmailDraft {
  id: string;
  ownerId: string;
  toEmail?: string;
  subject: string;
  body: string;
  summary?: string;
  folder: EmailFolder;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  category: NotificationCategory;
  title: string;
  detail?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface MessageTemplate {
  id: string;
  ownerId: string;
  name: string;
  category: TemplateCategory;
  body: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AutomationRule {
  id: string;
  ownerId: string;
  name: string;
  trigger: AutomationTrigger;
  templateId: string;
  templateName: string;
  active: boolean;
  channel: AutomationChannel;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MessageLog {
  id: string;
  ownerId: string;
  recipientName: string;
  recipientPhone: string;
  body: string;
  status: MessageStatus;
  channel: MessageChannel;
  templateName?: string;
  appointmentId?: string;
  externalMessageId?: string;
  createdAt?: unknown;
}

export interface WhatsAppStatus {
  configured: boolean;
  phoneNumberConfigured: boolean;
  webhookVerifyConfigured: boolean;
  mode: 'cloud_api' | 'wa_link';
}

export type AssistantAction =
  | {
      type: 'create_appointment';
      args: {
        clientName: string;
        clientPhone: string;
        service: string;
        practitioner?: string;
        date: string;
        startTime: string;
        durationMin?: number;
        price?: number;
        notes?: string;
      };
    }
  | {
      type: 'reschedule_appointment';
      args: {
        appointmentId: string;
        date: string;
        startTime: string;
      };
    }
  | {
      type: 'cancel_appointment';
      args: {
        appointmentId: string;
        reason?: string;
      };
    }
  | {
      type: 'create_task';
      args: {
        title: string;
        category: TaskCategory;
        priority: TaskPriority;
        dueDate: string;
        dueTime?: string;
        assigneeName?: string;
        notes?: string;
      };
    }
  | {
      type: 'complete_task';
      args: {
        taskId: string;
        title?: string;
      };
    }
  | {
      type: 'draft_whatsapp_message';
      args: {
        recipientName: string;
        recipientPhone: string;
        body: string;
        templateName?: string;
        appointmentId?: string;
      };
    }
  | {
      type: 'draft_email';
      args: {
        toEmail?: string;
        subject: string;
        body: string;
      };
    }
  | {
      type: 'create_automation_rule';
      args: {
        name: string;
        trigger: AutomationTrigger;
        templateName: string;
        templateBody?: string;
      };
    }
  | {
      type: 'create_template';
      args: {
        name: string;
        category: TemplateCategory;
        body: string;
      };
    };

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: Array<{
    action: AssistantAction;
    status: 'applied' | 'drafted' | 'failed';
    summary: string;
    waLink?: string;
  }>;
  createdAt: string;
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const safeText = encodeURIComponent(text.slice(0, 1200));
  return digits ? `https://wa.me/${digits}?text=${safeText}` : `https://wa.me/?text=${safeText}`;
}

export function buildGoogleCalendarUrl(appt: {
  service: string;
  clientName: string;
  date: string;
  startTime: string;
  durationMin: number;
  businessName?: string;
  address?: string;
}): string {
  const [y, m, d] = appt.date.split('-').map(Number);
  const [hh, mm] = appt.startTime.split(':').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0);
  const end = new Date(start.getTime() + (appt.durationMin || 60) * 60_000);
  const fmt = (dt: Date) =>
    dt
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const title = encodeURIComponent(`${appt.service} — ${appt.clientName}`);
  const details = encodeURIComponent(`${appt.businessName || 'INNOVAKC AI'} booking`);
  const loc = encodeURIComponent(appt.address || '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(start)}/${fmt(end)}&details=${details}&location=${loc}`;
}

export function buildAppointmentIcs(appt: {
  id: string;
  service: string;
  clientName: string;
  date: string;
  startTime: string;
  durationMin: number;
  businessName?: string;
  address?: string;
}): string {
  const [y, m, d] = appt.date.split('-').map(Number);
  const [hh, mm] = appt.startTime.split(':').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0);
  const end = new Date(start.getTime() + (appt.durationMin || 60) * 60_000);
  const fmt = (dt: Date) =>
    dt
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//INNOVAKC AI//Schedule//EN',
    'BEGIN:VEVENT',
    `UID:${appt.id}@innovakc.ai`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${appt.service} - ${appt.clientName}`,
    `LOCATION:${(appt.address || '').replace(/[\r\n,]/g, ' ')}`,
    `DESCRIPTION:${(appt.businessName || 'INNOVAKC AI').replace(/[\r\n]/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function interpolateTemplate(
  templateBody: string,
  vars: {
    clientName?: string;
    businessName?: string;
    service?: string;
    date?: string;
    time?: string;
    practitioner?: string;
    reviewUrl?: string;
  }
): string {
  return templateBody
    .replace(/\{\{clientName\}\}/g, vars.clientName || 'cliente')
    .replace(/\{\{businessName\}\}/g, vars.businessName || 'INNOVAKC AI')
    .replace(/\{\{service\}\}/g, vars.service || 'serviço')
    .replace(/\{\{date\}\}/g, vars.date || '')
    .replace(/\{\{time\}\}/g, vars.time || '')
    .replace(/\{\{practitioner\}\}/g, vars.practitioner || '')
    .replace(/\{\{reviewUrl\}\}/g, vars.reviewUrl || '');
}

export function hasTimeOverlap(
  existing: Array<{ id?: string; date: string; startTime: string; durationMin: number; practitioner?: string; status: AppointmentStatus }>,
  candidate: { id?: string; date: string; startTime: string; durationMin: number; practitioner?: string }
): boolean {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const cStart = toMinutes(candidate.startTime);
  const cEnd = cStart + (candidate.durationMin || 60);
  const cStaff = (candidate.practitioner || '').trim().toLowerCase();

  return existing.some((a) => {
    if (candidate.id && a.id === candidate.id) return false;
    if (a.status === 'cancelled') return false;
    if (a.date !== candidate.date) return false;
    const aStaff = (a.practitioner || '').trim().toLowerCase();
    if (cStaff && aStaff && cStaff !== aStaff) return false;
    if (cStaff !== aStaff && (cStaff || aStaff)) return false;
    const aStart = toMinutes(a.startTime);
    const aEnd = aStart + (a.durationMin || 60);
    return cStart < aEnd && cEnd > aStart;
  });
}

export function getTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function buildDefaultThankYouMessage(lang: 'pt' | 'en', businessName: string, reviewUrl?: string): string {
  if (lang === 'pt') {
    const reviewPart = reviewUrl
      ? ` Se gostaste da tua experiência, ficamos muito gratos se nos deixares uma avaliação no Google: ${reviewUrl}`
      : ' Se gostaste do atendimento, adoraríamos receber a tua avaliação no Google!';
    return `Obrigado pela tua visita à ${businessName}! Foi um prazer cuidar de ti — a nossa porta está sempre aberta para o teu regresso.${reviewPart}`;
  }
  const reviewPart = reviewUrl
    ? ` If you enjoyed your visit, we would truly appreciate a quick Google review: ${reviewUrl}`
    : ' If you enjoyed your visit, we would love a quick Google review!';
  return `Thank you for visiting ${businessName}! It was a pleasure taking care of you — you are always welcome back anytime.${reviewPart}`;
}
