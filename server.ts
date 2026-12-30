import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { buildWhatsAppLink, type AssistantAction } from './src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase project ID for IAM-free ID token verification only
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    firebaseProjectId = parsed.projectId || '';
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);
const adminAuth = getAuth(adminApp);

// Shared Gemini SDK client (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface AuthenticatedRequest extends Request {
  uid?: string;
  email?: string;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sign in required to access this endpoint.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.uid = decoded.uid;
    req.email = decoded.email;
    next();
  } catch {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

function getWhatsAppConfig() {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const verifyToken = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  const configured = Boolean(accessToken && phoneNumberId);
  return {
    accessToken,
    phoneNumberId,
    verifyToken,
    configured,
    phoneNumberConfigured: Boolean(phoneNumberId),
    webhookVerifyConfigured: Boolean(verifyToken),
    mode: configured ? ('cloud_api' as const) : ('wa_link' as const),
  };
}

function handleGeminiError(err: unknown, res: Response, fallback: string) {
  const status = (err as { status?: number })?.status;
  if (status === 429) {
    res.status(429).json({ error: 'Rate limit reached. Please wait a moment and try again.' });
    return;
  }
  if (status === 403 || status === 400) {
    res.status(502).json({ error: 'Please check your Gemini API key in Settings > Secrets.' });
    return;
  }
  res.status(502).json({ error: fallback });
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// WhatsApp integration status (never exposes secrets)
app.get('/api/whatsapp/status', requireAuth, (_req, res) => {
  const cfg = getWhatsAppConfig();
  res.json({
    configured: cfg.configured,
    phoneNumberConfigured: cfg.phoneNumberConfigured,
    webhookVerifyConfigured: cfg.webhookVerifyConfigured,
    mode: cfg.mode,
  });
});

// Meta WhatsApp Business Cloud API webhook verification
app.get('/api/whatsapp/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const cfg = getWhatsAppConfig();

  if (!cfg.verifyToken || mode !== 'subscribe' || typeof token !== 'string' || typeof challenge !== 'string') {
    res.status(403).send('Forbidden');
    return;
  }

  const provided = Buffer.from(token);
  const expected = Buffer.from(cfg.verifyToken);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    res.status(403).send('Forbidden');
    return;
  }

  res.status(200).type('text/plain').send(challenge);
});

app.post('/api/whatsapp/webhook', (req, res) => {
  const body = req.body as { object?: string } | undefined;
  if (body?.object === 'whatsapp_business_account') {
    res.status(200).json({ received: true });
    return;
  }
  res.status(404).json({ error: 'Unknown webhook object' });
});

// Telephony carrier webhook endpoint for AI Receptionist live phone integration
app.post('/api/receptionist/webhook', (req, res) => {
  const expectedSecret = (process.env.TELEPHONY_WEBHOOK_SECRET || '').trim();
  if (!expectedSecret) {
    res.status(503).json({
      error: 'Telephony webhook is not configured. Set TELEPHONY_WEBHOOK_SECRET in server environment secrets.',
    });
    return;
  }
  const providedSecret = String(req.headers['x-webhook-secret'] || '');
  const a = Buffer.from(providedSecret);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  res.status(200).json({ received: true });
});

const sendWhatsAppSchema = z.object({
  recipientPhone: z.string().min(5).max(32),
  recipientName: z.string().min(1).max(100),
  message: z.string().min(1).max(1200),
});

app.post('/api/whatsapp/send', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = sendWhatsAppSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid recipient phone number, name, and message.' });
    return;
  }

  const { recipientPhone, message } = parsed.data;
  const digits = recipientPhone.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) {
    res.status(400).json({ error: 'Phone number must include country code and 7 to 15 digits.' });
    return;
  }

  const waLink = buildWhatsAppLink(digits, message);
  const cfg = getWhatsAppConfig();

  if (!cfg.configured) {
    res.json({
      mode: 'wa_link',
      status: 'queued',
      waLink,
      externalMessageId: '',
      note: 'Direct WhatsApp Link ready. Connect WhatsApp Cloud API secrets on the server for silent automatic dispatch.',
    });
    return;
  }

  try {
    const apiRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.phoneNumberId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: digits,
        type: 'text',
        text: { preview_url: false, body: message },
      }),
    });

    const data = (await apiRes.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!apiRes.ok) {
      res.status(502).json({
        mode: 'cloud_api',
        status: 'failed',
        waLink,
        error: data.error?.message || 'WhatsApp Cloud API rejected the message.',
      });
      return;
    }

    const externalMessageId = data.messages?.[0]?.id || '';
    res.json({
      mode: 'cloud_api',
      status: 'sent',
      waLink,
      externalMessageId,
    });
  } catch {
    res.status(502).json({
      mode: 'cloud_api',
      status: 'failed',
      waLink,
      error: 'Unable to reach WhatsApp Cloud API right now.',
    });
  }
});

// Gemini AI Assistant tools for salon & clinic operations
const assistantTools = [
  {
    type: 'function' as const,
    name: 'create_appointment',
    description: 'Schedule a new salon or clinic appointment in the user calendar.',
    parameters: {
      type: 'object',
      properties: {
        clientName: { type: 'string', description: 'Client full name.' },
        clientPhone: { type: 'string', description: 'Client phone number with country code if known, else +244900000000.' },
        service: { type: 'string', description: 'Treatment, haircut, consultation, or procedure name.' },
        practitioner: { type: 'string', description: 'Stylist, therapist, doctor, or specialist name.' },
        date: { type: 'string', description: 'Appointment date in YYYY-MM-DD format.' },
        startTime: { type: 'string', description: 'Start time in 24-hour HH:MM format.' },
        durationMin: { type: 'integer', description: 'Duration in minutes (default 60).' },
        price: { type: 'number', description: 'Optional service price.' },
        notes: { type: 'string', description: 'Optional preparation or booking notes.' },
      },
      required: ['clientName', 'clientPhone', 'service', 'date', 'startTime'],
    },
  },
  {
    type: 'function' as const,
    name: 'reschedule_appointment',
    description: 'Reschedule an existing appointment from context to a new date and startTime.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'Exact ID of the appointment from context.' },
        date: { type: 'string', description: 'New date in YYYY-MM-DD format.' },
        startTime: { type: 'string', description: 'New start time in HH:MM format.' },
      },
      required: ['appointmentId', 'date', 'startTime'],
    },
  },
  {
    type: 'function' as const,
    name: 'cancel_appointment',
    description: 'Cancel an existing appointment from context.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'Exact ID of the appointment from context.' },
        reason: { type: 'string', description: 'Optional cancellation reason.' },
      },
      required: ['appointmentId'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_task',
    description: 'Add a daily operational, inventory, follow-up, or billing task.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Concise action item title.' },
        category: { type: 'string', enum: ['operations', 'follow-up', 'inventory', 'billing'] },
        priority: { type: 'string', enum: ['high', 'normal', 'low'] },
        dueDate: { type: 'string', description: 'Due date in YYYY-MM-DD format.' },
        dueTime: { type: 'string', description: 'Optional due time in HH:MM format.' },
        assigneeName: { type: 'string', description: 'Optional employee name assigned to the task.' },
        notes: { type: 'string', description: 'Optional details.' },
      },
      required: ['title', 'category', 'priority', 'dueDate'],
    },
  },
  {
    type: 'function' as const,
    name: 'complete_task',
    description: 'Mark an existing open task from the workspace context as completed.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Exact ID of the task from context.' },
        title: { type: 'string', description: 'Title of the task for confirmation.' },
      },
      required: ['taskId'],
    },
  },
  {
    type: 'function' as const,
    name: 'draft_whatsapp_message',
    description: 'Draft a WhatsApp message to a client (reminder, confirmation, thank-you, aftercare, or custom reply).',
    parameters: {
      type: 'object',
      properties: {
        recipientName: { type: 'string', description: 'Client name.' },
        recipientPhone: { type: 'string', description: 'Client phone number.' },
        body: { type: 'string', description: 'Clear, polite WhatsApp message copy matching business tone.' },
        templateName: { type: 'string', description: 'Optional template label.' },
        appointmentId: { type: 'string', description: 'Optional linked appointment ID.' },
      },
      required: ['recipientName', 'recipientPhone', 'body'],
    },
  },
  {
    type: 'function' as const,
    name: 'draft_email',
    description: 'Save a professional email draft to the user Email Assistant folder.',
    parameters: {
      type: 'object',
      properties: {
        toEmail: { type: 'string', description: 'Recipient email if known.' },
        subject: { type: 'string', description: 'Concise email subject line.' },
        body: { type: 'string', description: 'Full professional email body.' },
      },
      required: ['subject', 'body'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_automation_rule',
    description: 'Create an automated WhatsApp or email reminder, thank-you, cancellation, or reschedule rule.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Rule name.' },
        trigger: {
          type: 'string',
          enum: [
            'booking_created',
            'before_24h',
            'before_2h',
            'after_completed_24h',
            'on_completed',
            'on_cancelled',
            'on_rescheduled',
          ],
        },
        templateName: { type: 'string', description: 'Template name to associate with this rule.' },
        templateBody: { type: 'string', description: 'Message body if a new template should be created.' },
      },
      required: ['name', 'trigger', 'templateName'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_template',
    description:
      'Create a reusable WhatsApp message template using placeholders like {{clientName}}, {{businessName}}, {{service}}, {{date}}, {{time}}, {{reviewUrl}}.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Template name.' },
        category: {
          type: 'string',
          enum: ['reminder', 'confirmation', 'follow-up', 'rebooking', 'thank-you', 'cancellation', 'reschedule', 'custom'],
        },
        body: { type: 'string', description: 'Reusable message copy.' },
      },
      required: ['name', 'category', 'body'],
    },
  },
];

const VALID_TRIGGERS = [
  'booking_created',
  'before_24h',
  'before_2h',
  'after_completed_24h',
  'on_completed',
  'on_cancelled',
  'on_rescheduled',
] as const;

const VALID_TEMPLATE_CATEGORIES = [
  'reminder',
  'confirmation',
  'follow-up',
  'rebooking',
  'thank-you',
  'cancellation',
  'reschedule',
  'custom',
] as const;

function parseAssistantAction(name: string, rawArgs: unknown): AssistantAction | null {
  const args = (rawArgs && typeof rawArgs === 'object' ? rawArgs : {}) as Record<string, unknown>;
  switch (name) {
    case 'create_appointment': {
      const clientName = typeof args.clientName === 'string' ? args.clientName.trim() : '';
      const clientPhone = typeof args.clientPhone === 'string' ? args.clientPhone.trim() : '';
      const service = typeof args.service === 'string' ? args.service.trim() : '';
      const date = typeof args.date === 'string' ? args.date.trim() : '';
      const startTime = typeof args.startTime === 'string' ? args.startTime.trim() : '';
      if (!clientName || !clientPhone || !service || !date || !startTime) return null;
      return {
        type: 'create_appointment',
        args: {
          clientName: clientName.slice(0, 100),
          clientPhone: clientPhone.slice(0, 32),
          service: service.slice(0, 120),
          practitioner: typeof args.practitioner === 'string' ? args.practitioner.trim().slice(0, 100) : undefined,
          date: date.slice(0, 10),
          startTime: startTime.slice(0, 5),
          durationMin:
            typeof args.durationMin === 'number' ? Math.max(5, Math.min(480, Math.round(args.durationMin))) : 60,
          price: typeof args.price === 'number' ? Math.max(0, Math.min(10000000, args.price)) : undefined,
          notes: typeof args.notes === 'string' ? args.notes.trim().slice(0, 500) : undefined,
        },
      };
    }
    case 'reschedule_appointment': {
      const appointmentId = typeof args.appointmentId === 'string' ? args.appointmentId.trim() : '';
      const date = typeof args.date === 'string' ? args.date.trim() : '';
      const startTime = typeof args.startTime === 'string' ? args.startTime.trim() : '';
      if (!appointmentId || !date || !startTime) return null;
      return {
        type: 'reschedule_appointment',
        args: {
          appointmentId: appointmentId.slice(0, 128),
          date: date.slice(0, 10),
          startTime: startTime.slice(0, 5),
        },
      };
    }
    case 'cancel_appointment': {
      const appointmentId = typeof args.appointmentId === 'string' ? args.appointmentId.trim() : '';
      if (!appointmentId) return null;
      return {
        type: 'cancel_appointment',
        args: {
          appointmentId: appointmentId.slice(0, 128),
          reason: typeof args.reason === 'string' ? args.reason.trim().slice(0, 300) : undefined,
        },
      };
    }
    case 'create_task': {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const category = ['operations', 'follow-up', 'inventory', 'billing'].includes(String(args.category))
        ? (args.category as 'operations' | 'follow-up' | 'inventory' | 'billing')
        : 'operations';
      const priority = ['high', 'normal', 'low'].includes(String(args.priority))
        ? (args.priority as 'high' | 'normal' | 'low')
        : 'normal';
      const dueDate = typeof args.dueDate === 'string' ? args.dueDate.trim() : '';
      if (!title || !dueDate) return null;
      return {
        type: 'create_task',
        args: {
          title: title.slice(0, 140),
          category,
          priority,
          dueDate: dueDate.slice(0, 10),
          dueTime: typeof args.dueTime === 'string' ? args.dueTime.trim().slice(0, 5) : undefined,
          assigneeName: typeof args.assigneeName === 'string' ? args.assigneeName.trim().slice(0, 100) : undefined,
          notes: typeof args.notes === 'string' ? args.notes.trim().slice(0, 500) : undefined,
        },
      };
    }
    case 'complete_task': {
      const taskId = typeof args.taskId === 'string' ? args.taskId.trim() : '';
      if (!taskId) return null;
      return {
        type: 'complete_task',
        args: {
          taskId: taskId.slice(0, 128),
          title: typeof args.title === 'string' ? args.title.trim().slice(0, 140) : undefined,
        },
      };
    }
    case 'draft_whatsapp_message': {
      const recipientName = typeof args.recipientName === 'string' ? args.recipientName.trim() : '';
      const recipientPhone = typeof args.recipientPhone === 'string' ? args.recipientPhone.trim() : '';
      const body = typeof args.body === 'string' ? args.body.trim() : '';
      if (!recipientName || !recipientPhone || !body) return null;
      return {
        type: 'draft_whatsapp_message',
        args: {
          recipientName: recipientName.slice(0, 100),
          recipientPhone: recipientPhone.slice(0, 32),
          body: body.slice(0, 1200),
          templateName: typeof args.templateName === 'string' ? args.templateName.trim().slice(0, 100) : undefined,
          appointmentId: typeof args.appointmentId === 'string' ? args.appointmentId.trim().slice(0, 128) : undefined,
        },
      };
    }
    case 'draft_email': {
      const subject = typeof args.subject === 'string' ? args.subject.trim() : '';
      const body = typeof args.body === 'string' ? args.body.trim() : '';
      if (!subject || !body) return null;
      return {
        type: 'draft_email',
        args: {
          toEmail: typeof args.toEmail === 'string' ? args.toEmail.trim().slice(0, 200) : undefined,
          subject: subject.slice(0, 200),
          body: body.slice(0, 3000),
        },
      };
    }
    case 'create_automation_rule': {
      const name = typeof args.name === 'string' ? args.name.trim() : '';
      const templateName = typeof args.templateName === 'string' ? args.templateName.trim() : '';
      const triggerRaw = String(args.trigger);
      const trigger = VALID_TRIGGERS.includes(triggerRaw as (typeof VALID_TRIGGERS)[number])
        ? (triggerRaw as (typeof VALID_TRIGGERS)[number])
        : 'before_24h';
      if (!name || !templateName) return null;
      return {
        type: 'create_automation_rule',
        args: {
          name: name.slice(0, 100),
          trigger,
          templateName: templateName.slice(0, 100),
          templateBody: typeof args.templateBody === 'string' ? args.templateBody.trim().slice(0, 1000) : undefined,
        },
      };
    }
    case 'create_template': {
      const name = typeof args.name === 'string' ? args.name.trim() : '';
      const body = typeof args.body === 'string' ? args.body.trim() : '';
      const catRaw = String(args.category);
      const category = VALID_TEMPLATE_CATEGORIES.includes(catRaw as (typeof VALID_TEMPLATE_CATEGORIES)[number])
        ? (catRaw as (typeof VALID_TEMPLATE_CATEGORIES)[number])
        : 'custom';
      if (!name || !body) return null;
      return {
        type: 'create_template',
        args: {
          name: name.slice(0, 100),
          category,
          body: body.slice(0, 1000),
        },
      };
    }
    default:
      return null;
  }
}

const aiChatSchema = z.object({
  prompt: z.string().min(1).max(2000),
  language: z.enum(['en', 'pt']).optional(),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) }))
    .max(20)
    .optional(),
  context: z.object({
    businessName: z.string().max(120),
    businessType: z.enum(['salon', 'clinic']),
    assistantTone: z.enum(['warm', 'clinical', 'concise']),
    workingHours: z.string().max(80).optional(),
    todayDate: z.string().max(10),
    whatsAppMode: z.enum(['cloud_api', 'wa_link']),
    appointments: z
      .array(
        z.object({
          id: z.string().max(128),
          clientName: z.string().max(100),
          clientPhone: z.string().max(32),
          service: z.string().max(120),
          practitioner: z.string().max(100).optional(),
          date: z.string().max(10),
          startTime: z.string().max(5),
          durationMin: z.number(),
          status: z.string().max(32),
          reminderStatus: z.string().max(32),
        })
      )
      .max(40),
    tasks: z
      .array(
        z.object({
          id: z.string().max(128),
          title: z.string().max(140),
          category: z.string().max(32),
          priority: z.string().max(16),
          dueDate: z.string().max(10),
          completed: z.boolean(),
          assigneeName: z.string().max(100).optional(),
        })
      )
      .max(40),
    clients: z
      .array(
        z.object({
          name: z.string().max(100),
          phone: z.string().max(32),
          email: z.string().max(200).optional(),
          whatsappOptIn: z.boolean(),
          preferredService: z.string().max(120).optional(),
        })
      )
      .max(40),
    templates: z.array(z.object({ name: z.string().max(100), category: z.string().max(32) })).max(20),
    services: z
      .array(z.object({ name: z.string().max(120), durationMin: z.number(), price: z.number() }))
      .max(40)
      .optional(),
    employees: z
      .array(z.object({ name: z.string().max(100), role: z.string().max(32), specialty: z.string().max(100).optional() }))
      .max(30)
      .optional(),
    callsSummary: z.object({ total: z.number(), answeredAi: z.number(), missed: z.number() }).optional(),
  }),
});

app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }

  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assistant request payload.' });
    return;
  }

  const { prompt, language = 'pt', history = [], context } = parsed.data;
  const toneGuide =
    context.assistantTone === 'clinical'
      ? 'Keep communication calm, precise, reassuring, and professional suitable for a clinic.'
      : context.assistantTone === 'concise'
        ? 'Be brief, direct, and executive-ready with short actionable sentences.'
        : 'Keep communication warm, welcoming, polished, and attentive suitable for a boutique salon or spa.';

  const langInstruction =
    language === 'pt'
      ? 'ALWAYS reply and draft all WhatsApp messages, emails, task titles, and templates in natural Portuguese.'
      : 'ALWAYS reply and draft all WhatsApp messages, emails, task titles, and templates in clear English.';

  const systemInstruction = [
    `You are INNOVAKC AI, the personal operations, scheduling, task, email, and WhatsApp assistant for ${context.businessName} (${context.businessType}).`,
    langInstruction,
    toneGuide,
    `Today's date is ${context.todayDate}. Working hours: ${context.workingHours || '09:00 - 18:00'}.`,
    `WhatsApp dispatch mode: ${context.whatsAppMode === 'cloud_api' ? 'Meta Cloud API connected' : 'Direct WhatsApp Link ready (drafts include a one-click wa.me link)'}.`,
    'When asked to book, reschedule, or cancel appointments, manage tasks, write/draft emails, create templates/automation rules, or draft WhatsApp messages, ALWAYS call the corresponding tool(s).',
    'Never fabricate phone numbers or emails for existing clients—look them up in context first. Respect whatsappOptIn=false by alerting the user.',
    'Keep responses concise (2–5 short sentences), plain language, no markdown code blocks.',
    '',
    'Current Workspace Snapshot:',
    `Appointments (${context.appointments.length}): ${JSON.stringify(context.appointments)}`,
    `Tasks (${context.tasks.length}): ${JSON.stringify(context.tasks)}`,
    `Clients (${context.clients.length}): ${JSON.stringify(context.clients)}`,
    `Templates (${context.templates.length}): ${JSON.stringify(context.templates)}`,
    `Services (${context.services?.length || 0}): ${JSON.stringify(context.services || [])}`,
    `Employees (${context.employees?.length || 0}): ${JSON.stringify(context.employees || [])}`,
    context.callsSummary ? `Calls summary: ${JSON.stringify(context.callsSummary)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const priorHistoryText = history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'INNOVAKC AI'}: ${m.text}`)
      .join('\n');
    const fullUserPrompt = priorHistoryText ? `${priorHistoryText}\nUser: ${prompt}` : prompt;

    const interaction1 = await ai.interactions.create({
      model: 'gemini-helium',
      input: fullUserPrompt,
      system_instruction: systemInstruction,
      tools: assistantTools,
      store: false,
    });

    const functionCalls = (interaction1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
    );

    const actions: AssistantAction[] = [];
    for (const call of functionCalls) {
      const action = parseAssistantAction(call.name, call.arguments);
      if (action) actions.push(action);
    }

    let replyText = interaction1.output_text?.trim() || '';

    if (functionCalls.length > 0) {
      const resultSteps = functionCalls.map((call) => ({
        type: 'function_result' as const,
        call_id: call.id,
        name: call.name,
        result: JSON.stringify({ status: 'applied_to_workspace', action: call.name }),
      }));

      const interaction2 = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'user_input', content: [{ type: 'text', text: fullUserPrompt }] },
          ...(interaction1.steps ?? []),
          ...resultSteps,
        ],
        system_instruction: systemInstruction,
        tools: assistantTools,
        store: false,
      });

      replyText =
        interaction2.output_text?.trim() ||
        replyText ||
        (language === 'pt' ? 'Feito — atualizei o teu espaço.' : 'Done — I updated your workspace.');
    }

    if (!replyText) {
      replyText =
        language === 'pt'
          ? 'Como posso ajudar a organizar a tua agenda, tarefas ou mensagens hoje?'
          : 'How can I help manage your schedule, tasks, or WhatsApp messages today?';
    }

    res.json({ reply: replyText, actions });
  } catch (err) {
    handleGeminiError(err, res, 'INNOVAKC AI assistant could not complete that request right now.');
  }
});

// AI Receptionist call simulator endpoint
const receptionistTools = [
  assistantTools[0], // create_appointment
  assistantTools[1], // reschedule_appointment
  assistantTools[2], // cancel_appointment
  {
    type: 'function' as const,
    name: 'transfer_to_human',
    description: 'Transfer the caller to a human staff member when the request requires personal assistance or they ask for a person.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Short reason for transferring to a human.' },
      },
      required: ['reason'],
    },
  },
];

const receptionistSchema = z.object({
  callerMessage: z.string().min(1).max(1000),
  callerName: z.string().max(100).optional(),
  callerPhone: z.string().max(32).optional(),
  language: z.enum(['en', 'pt']).optional(),
  history: z
    .array(z.object({ role: z.enum(['caller', 'ai']), text: z.string().max(1000) }))
    .max(20)
    .optional(),
  businessName: z.string().max(120),
  businessType: z.enum(['salon', 'clinic']),
  workingHours: z.string().max(80).optional(),
  address: z.string().max(200).optional(),
  greeting: z.string().max(400).optional(),
  transferPhone: z.string().max(32).optional(),
  tone: z.enum(['warm', 'clinical', 'concise']),
  todayDate: z.string().max(10),
  faqs: z.string().max(1500).optional(),
  services: z.array(z.object({ name: z.string().max(120), durationMin: z.number(), price: z.number() })).max(40),
  employees: z.array(z.object({ name: z.string().max(100), specialty: z.string().max(100).optional() })).max(30),
  appointments: z
    .array(
      z.object({
        id: z.string().max(128),
        clientName: z.string().max(100),
        date: z.string().max(10),
        startTime: z.string().max(5),
        service: z.string().max(120),
        status: z.string().max(32),
      })
    )
    .max(40),
});

app.post('/api/ai/receptionist', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }

  const parsed = receptionistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid receptionist request.' });
    return;
  }

  const d = parsed.data;
  const lang = d.language || 'pt';
  const systemInstruction = [
    `You are the AI Telephone Receptionist for ${d.businessName} (${d.businessType}).`,
    lang === 'pt'
      ? 'Speak strictly in polite, natural, spoken-style Portuguese suitable for a phone call.'
      : 'Speak strictly in polite, natural, spoken-style English suitable for a phone call.',
    `Tone: ${d.tone}. Keep every reply brief (1–3 short sentences) with no bullet lists or markdown.`,
    `Today: ${d.todayDate}. Hours: ${d.workingHours || '09:00 - 18:00'}. Address: ${d.address || 'Not provided'}.`,
    `Services & Prices: ${JSON.stringify(d.services)}`,
    `Team: ${JSON.stringify(d.employees)}`,
    `Existing Bookings: ${JSON.stringify(d.appointments)}`,
    d.faqs ? `FAQs: ${d.faqs}` : '',
    `Caller info: ${d.callerName || 'Unknown'} (${d.callerPhone || 'no phone'}).`,
    'Answer questions about services, prices, and hours. Check availability before booking. Use tools to book, reschedule, cancel, or transfer_to_human if needed.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const transcript = (d.history || [])
      .slice(-10)
      .map((m) => `${m.role === 'caller' ? 'Caller' : 'Receptionist'}: ${m.text}`)
      .join('\n');
    const input = transcript ? `${transcript}\nCaller: ${d.callerMessage}` : `Caller: ${d.callerMessage}`;

    const i1 = await ai.interactions.create({
      model: 'gemini-helium',
      input,
      system_instruction: systemInstruction,
      tools: receptionistTools,
      store: false,
    });

    const fnCalls = (i1.steps ?? []).filter(
      (s): s is Extract<typeof s, { type: 'function_call' }> => s.type === 'function_call'
    );

    const actions: AssistantAction[] = [];
    let outcome: 'answered_ai' | 'transferred' = 'answered_ai';
    let transferNote = '';
    for (const c of fnCalls) {
      if (c.name === 'transfer_to_human') {
        outcome = 'transferred';
        const args = (c.arguments && typeof c.arguments === 'object' ? c.arguments : {}) as { reason?: string };
        transferNote = args.reason || '';
      } else {
        const parsedAction = parseAssistantAction(c.name, c.arguments);
        if (parsedAction) actions.push(parsedAction);
      }
    }

    let reply = i1.output_text?.trim() || '';
    if (fnCalls.length > 0) {
      const resultSteps = fnCalls.map((call) => ({
        type: 'function_result' as const,
        call_id: call.id,
        name: call.name,
        result: JSON.stringify({ status: 'ok' }),
      }));
      const i2 = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'user_input', content: [{ type: 'text', text: input }] },
          ...(i1.steps ?? []),
          ...resultSteps,
        ],
        system_instruction: systemInstruction,
        tools: receptionistTools,
        store: false,
      });
      reply = i2.output_text?.trim() || reply;
    }

    if (!reply) {
      reply =
        outcome === 'transferred'
          ? lang === 'pt'
            ? `Vou transferir a sua chamada para um membro da nossa equipa (${d.transferPhone || 'receção'}).`
            : `I am transferring your call to a human team member (${d.transferPhone || 'front desk'}).`
          : lang === 'pt'
            ? 'Obrigado por ligar. Em que mais posso ajudar?'
            : 'Thank you for calling. How else can I assist you?';
    }

    const summary =
      outcome === 'transferred'
        ? (lang === 'pt' ? `Transferida para humano: ${transferNote}` : `Transferred to human: ${transferNote}`).slice(0, 500)
        : (lang === 'pt'
            ? `Chamada atendida por IA. Pedido: "${d.callerMessage.slice(0, 120)}"${actions.length ? ` (${actions.length} ação)` : ''}`
            : `Answered by AI. Request: "${d.callerMessage.slice(0, 120)}"${actions.length ? ` (${actions.length} action)` : ''}`
          ).slice(0, 500);

    res.json({ reply, summary, outcome, actions });
  } catch (err) {
    handleGeminiError(err, res, 'AI Receptionist could not respond right now.');
  }
});

// Template copy generator
const templateGenSchema = z.object({
  purpose: z.string().min(3).max(300),
  language: z.enum(['en', 'pt']).optional(),
  category: z.enum(VALID_TEMPLATE_CATEGORIES),
  businessName: z.string().max(120),
  businessType: z.enum(['salon', 'clinic']),
  assistantTone: z.enum(['warm', 'clinical', 'concise']),
});

app.post('/api/ai/template', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }

  const parsed = templateGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe what the template should communicate.' });
    return;
  }

  const { purpose, language = 'pt', category, businessName, businessType, assistantTone } = parsed.data;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You write concise, polished WhatsApp Business templates for salons and clinics in ${
        language === 'pt' ? 'Portuguese' : 'English'
      }. Return JSON with name and body only. Use merge variables {{clientName}}, {{businessName}}, {{service}}, {{date}}, {{time}}, {{reviewUrl}} where helpful. Keep body under 450 characters with no hashtags or spammy wording.`,
      input: `Business: ${businessName} (${businessType})\nTone: ${assistantTone}\nCategory: ${category}\nGoal: ${purpose}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['name', 'body'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as { name?: string; body?: string };
    res.json({
      name: (data.name || 'Custom Template').slice(0, 100),
      body: (data.body || '').slice(0, 1000),
    });
  } catch (err) {
    handleGeminiError(err, res, 'Unable to draft template copy right now.');
  }
});

// AI Email Assistant endpoint
const emailAssistSchema = z.object({
  mode: z.enum(['write', 'reply', 'summarize']),
  language: z.enum(['en', 'pt']).optional(),
  businessName: z.string().max(120),
  businessType: z.enum(['salon', 'clinic']),
  tone: z.enum(['warm', 'clinical', 'concise']),
  recipientName: z.string().max(100).optional(),
  promptOrEmail: z.string().min(5).max(3000),
});

app.post('/api/ai/email', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }

  const parsed = emailAssistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide email instructions or content.' });
    return;
  }

  const { mode, language = 'pt', businessName, businessType, tone, recipientName, promptOrEmail } = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an executive email assistant for ${businessName} (${businessType}). Respond strictly in ${
        language === 'pt' ? 'Portuguese' : 'English'
      } with tone "${tone}". Return JSON with subject, body, and summary.
- mode "write": compose a complete professional email.
- mode "reply": write a polite reply to the pasted incoming email.
- mode "summarize": summarize the pasted long email concisely in "summary" and provide a short suggested reply in "body".`,
      input: `Mode: ${mode}\nRecipient: ${recipientName || 'Client'}\nInput:\n${promptOrEmail}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            body: { type: 'string' },
            summary: { type: 'string' },
          },
          required: ['subject', 'body', 'summary'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as {
      subject?: string;
      body?: string;
      summary?: string;
    };
    res.json({
      subject: (data.subject || '').slice(0, 200),
      body: (data.body || '').slice(0, 3000),
      summary: (data.summary || '').slice(0, 600),
    });
  } catch (err) {
    handleGeminiError(err, res, 'Unable to process email request right now.');
  }
});

// AI Business Analytics insights endpoint
const insightsSchema = z.object({
  language: z.enum(['en', 'pt']).optional(),
  businessName: z.string().max(120),
  businessType: z.enum(['salon', 'clinic']),
  metrics: z.object({
    totalAppointments: z.number(),
    completedAppointments: z.number(),
    cancelledAppointments: z.number(),
    totalClients: z.number(),
    totalCalls: z.number(),
    aiHandledCalls: z.number(),
    missedCalls: z.number(),
    openTasks: z.number(),
    completedTasks: z.number(),
    totalRevenueEstimate: z.number(),
    topEmployee: z.string().max(100).optional(),
  }),
});

app.post('/api/ai/insights', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }
  const parsed = insightsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics metrics payload.' });
    return;
  }

  const { language = 'pt', businessName, businessType, metrics } = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a business analyst for ${businessName} (${businessType}). Respond in ${
        language === 'pt' ? 'Portuguese' : 'English'
      }. Analyze the provided real operational metrics and return JSON with 3 concise factual "insights" and 3 practical "recommendations" (each under 160 chars). Never invent numbers not implied by metrics.`,
      input: JSON.stringify(metrics),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            insights: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
          },
          required: ['insights', 'recommendations'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as {
      insights?: string[];
      recommendations?: string[];
    };
    res.json({
      insights: Array.isArray(data.insights) ? data.insights.slice(0, 5) : [],
      recommendations: Array.isArray(data.recommendations) ? data.recommendations.slice(0, 5) : [],
    });
  } catch (err) {
    handleGeminiError(err, res, 'Unable to generate analytics insights right now.');
  }
});

// AI Daily Task Suggestions endpoint
const taskSuggestSchema = z.object({
  language: z.enum(['en', 'pt']).optional(),
  businessName: z.string().max(120),
  businessType: z.enum(['salon', 'clinic']),
  appointmentsToday: z.number(),
  openTasks: z.number(),
  pendingReminders: z.number(),
});

app.post('/api/ai/tasks-suggest', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({ error: 'Gemini API key is not configured in Settings > Secrets.' });
    return;
  }
  const parsed = taskSuggestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid task suggestion payload.' });
    return;
  }

  const { language = 'pt', businessName, businessType, appointmentsToday, openTasks, pendingReminders } = parsed.data;
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Suggest exactly 3 practical daily tasks for ${businessName} (${businessType}) in ${
        language === 'pt' ? 'Portuguese' : 'English'
      }. Return JSON with tasks array of { title, category, priority }. category must be operations, follow-up, inventory, or billing. priority must be high, normal, or low.`,
      input: `Today bookings: ${appointmentsToday}, open tasks: ${openTasks}, pending WhatsApp reminders: ${pendingReminders}.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: { type: 'string' },
                  priority: { type: 'string' },
                },
                required: ['title', 'category', 'priority'],
              },
            },
          },
          required: ['tasks'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as {
      tasks?: Array<{ title?: string; category?: string; priority?: string }>;
    };
    const validCats = ['operations', 'follow-up', 'inventory', 'billing'];
    const validPrios = ['high', 'normal', 'low'];
    const tasks = (Array.isArray(data.tasks) ? data.tasks : []).slice(0, 4).map((t) => ({
      title: String(t.title || '').slice(0, 140),
      category: (validCats.includes(String(t.category)) ? t.category : 'operations') as
        | 'operations'
        | 'follow-up'
        | 'inventory'
        | 'billing',
      priority: (validPrios.includes(String(t.priority)) ? t.priority : 'normal') as 'high' | 'normal' | 'low',
    }));
    res.json({ tasks: tasks.filter((t) => t.title) });
  } catch (err) {
    handleGeminiError(err, res, 'Unable to suggest tasks right now.');
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`INNOVAKC AI server listening on port ${PORT}`);
  });
}

startServer();
