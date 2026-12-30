import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildDefaultThankYouMessage,
  FIELD_LIMITS,
  getTodayIsoDate,
  shiftIsoDate,
  type Appointment,
  type AppointmentStatus,
  type AutomationChannel,
  type AutomationRule,
  type AutomationTrigger,
  type BusinessProfile,
  type BusinessType,
  type CallLog,
  type CallOutcome,
  type ClientRecord,
  type EmailDraft,
  type EmailFolder,
  type EmployeeRecord,
  type MessageChannel,
  type MessageLog,
  type MessageStatus,
  type MessageTemplate,
  type NotificationCategory,
  type NotificationItem,
  type ReminderStatus,
  type ServiceItem,
  type TaskCategory,
  type TaskItem,
  type TaskPriority,
  type TemplateCategory,
  type UserRole,
} from '../shared/types';

function clamp(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, FIELD_LIMITS.id);
}

function getTimeMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (val instanceof Date) return val.getTime();
  return 0;
}

export async function getBusinessProfile(uid: string): Promise<BusinessProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as BusinessProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createBusinessProfile(
  uid: string,
  payload: {
    email: string;
    displayName?: string;
    businessName: string;
    businessType: BusinessType;
    workingHours?: string;
    assistantTone?: 'warm' | 'clinical' | 'concise';
    phone?: string;
    address?: string;
    role?: UserRole;
  }
): Promise<BusinessProfile> {
  const path = `users/${uid}`;
  const docData = {
    ownerId: uid,
    email: clamp(payload.email, FIELD_LIMITS.email),
    displayName: clamp(payload.displayName || 'Proprietário', FIELD_LIMITS.displayName),
    role: payload.role || 'business_owner',
    businessName: clamp(payload.businessName, FIELD_LIMITS.businessName),
    businessType: payload.businessType,
    address: clamp(payload.address, FIELD_LIMITS.address),
    phone: clamp(payload.phone, FIELD_LIMITS.phone),
    workingHours: clamp(payload.workingHours || '09:00 - 18:00', FIELD_LIMITS.workingHours),
    timezone: clamp(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Luanda', FIELD_LIMITS.timezone),
    assistantTone: payload.assistantTone || (payload.businessType === 'clinic' ? 'clinical' : 'warm'),
    defaultGreeting: clamp(
      payload.businessType === 'clinic'
        ? `Olá da ${payload.businessName}. Como podemos ajudar com a sua consulta hoje?`
        : `Olá da ${payload.businessName}! Estamos aqui para cuidar do seu agendamento.`,
      FIELD_LIMITS.defaultGreeting
    ),
    googleReviewUrl: '',
    thankYouMessage: clamp(buildDefaultThankYouMessage('pt', payload.businessName), FIELD_LIMITS.thankYouMessage),
    autoThankYouEnabled: true,
    receptionistGreeting: clamp(
      `Olá! Obrigado por ligar para ${payload.businessName}. Sou o assistente virtual da receção. Como posso ajudar hoje?`,
      FIELD_LIMITS.receptionistGreeting
    ),
    receptionistTransferPhone: clamp(payload.phone, FIELD_LIMITS.phone),
    receptionistVoice: 'pt-PT',
    notifyNewBooking: true,
    notifyMessages: true,
    notifyCalls: true,
    demoSeeded: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), docData);
    return { ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBusinessProfile(
  uid: string,
  updates: Partial<
    Pick<
      BusinessProfile,
      | 'displayName'
      | 'role'
      | 'businessName'
      | 'businessType'
      | 'address'
      | 'phone'
      | 'workingHours'
      | 'timezone'
      | 'assistantTone'
      | 'defaultGreeting'
      | 'googleReviewUrl'
      | 'thankYouMessage'
      | 'autoThankYouEnabled'
      | 'receptionistGreeting'
      | 'receptionistTransferPhone'
      | 'receptionistVoice'
      | 'notifyNewBooking'
      | 'notifyMessages'
      | 'notifyCalls'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) payload.displayName = clamp(updates.displayName, FIELD_LIMITS.displayName);
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.businessName !== undefined) payload.businessName = clamp(updates.businessName, FIELD_LIMITS.businessName);
  if (updates.businessType !== undefined) payload.businessType = updates.businessType;
  if (updates.address !== undefined) payload.address = clamp(updates.address, FIELD_LIMITS.address);
  if (updates.phone !== undefined) payload.phone = clamp(updates.phone, FIELD_LIMITS.phone);
  if (updates.workingHours !== undefined) payload.workingHours = clamp(updates.workingHours, FIELD_LIMITS.workingHours);
  if (updates.timezone !== undefined) payload.timezone = clamp(updates.timezone, FIELD_LIMITS.timezone);
  if (updates.assistantTone !== undefined) payload.assistantTone = updates.assistantTone;
  if (updates.defaultGreeting !== undefined) payload.defaultGreeting = clamp(updates.defaultGreeting, FIELD_LIMITS.defaultGreeting);
  if (updates.googleReviewUrl !== undefined) payload.googleReviewUrl = clamp(updates.googleReviewUrl, FIELD_LIMITS.googleReviewUrl);
  if (updates.thankYouMessage !== undefined) payload.thankYouMessage = clamp(updates.thankYouMessage, FIELD_LIMITS.thankYouMessage);
  if (updates.autoThankYouEnabled !== undefined) payload.autoThankYouEnabled = Boolean(updates.autoThankYouEnabled);
  if (updates.receptionistGreeting !== undefined)
    payload.receptionistGreeting = clamp(updates.receptionistGreeting, FIELD_LIMITS.receptionistGreeting);
  if (updates.receptionistTransferPhone !== undefined)
    payload.receptionistTransferPhone = clamp(updates.receptionistTransferPhone, FIELD_LIMITS.phone);
  if (updates.receptionistVoice !== undefined)
    payload.receptionistVoice = clamp(updates.receptionistVoice, FIELD_LIMITS.receptionistVoice);
  if (updates.notifyNewBooking !== undefined) payload.notifyNewBooking = Boolean(updates.notifyNewBooking);
  if (updates.notifyMessages !== undefined) payload.notifyMessages = Boolean(updates.notifyMessages);
  if (updates.notifyCalls !== undefined) payload.notifyCalls = Boolean(updates.notifyCalls);

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllWorkspaceData(uid: string): Promise<{
  appointments: Appointment[];
  tasks: TaskItem[];
  clients: ClientRecord[];
  employees: EmployeeRecord[];
  services: ServiceItem[];
  calls: CallLog[];
  emails: EmailDraft[];
  notifications: NotificationItem[];
  templates: MessageTemplate[];
  automations: AutomationRule[];
  messages: MessageLog[];
}> {
  const load = async <T>(sub: string, maxDocs: number): Promise<T[]> => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(maxDocs));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [
    appointments,
    tasks,
    clients,
    employees,
    services,
    calls,
    emails,
    notifications,
    templates,
    automations,
    messages,
  ] = await Promise.all([
    load<Appointment>('appointments', 100),
    load<TaskItem>('tasks', 100),
    load<ClientRecord>('clients', 100),
    load<EmployeeRecord>('employees', 50),
    load<ServiceItem>('services', 50),
    load<CallLog>('calls', 100),
    load<EmailDraft>('emails', 50),
    load<NotificationItem>('notifications', 100),
    load<MessageTemplate>('templates', 50),
    load<AutomationRule>('automations', 50),
    load<MessageLog>('messages', 100),
  ]);

  appointments.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  tasks.sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate));
  clients.sort((a, b) => a.name.localeCompare(b.name));
  employees.sort((a, b) => a.name.localeCompare(b.name));
  services.sort((a, b) => a.name.localeCompare(b.name));
  calls.sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  emails.sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
  notifications.sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  templates.sort((a, b) => a.name.localeCompare(b.name));
  automations.sort((a, b) => a.name.localeCompare(b.name));
  messages.sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));

  return {
    appointments,
    tasks,
    clients,
    employees,
    services,
    calls,
    emails,
    notifications,
    templates,
    automations,
    messages,
  };
}

// Appointments CRUD
export async function createAppointment(
  uid: string,
  input: {
    clientName: string;
    clientPhone: string;
    service: string;
    practitioner?: string;
    employeeId?: string;
    date: string;
    startTime: string;
    durationMin?: number;
    price?: number;
    status?: AppointmentStatus;
    reminderStatus?: ReminderStatus;
    notes?: string;
  }
): Promise<Appointment> {
  const id = makeDocId('appt');
  const path = `users/${uid}/appointments/${id}`;
  const docData = {
    ownerId: uid,
    clientName: clamp(input.clientName, FIELD_LIMITS.clientName),
    clientPhone: clamp(input.clientPhone, FIELD_LIMITS.phone),
    service: clamp(input.service, FIELD_LIMITS.service),
    practitioner: clamp(input.practitioner, FIELD_LIMITS.practitioner),
    employeeId: clamp(input.employeeId, FIELD_LIMITS.id),
    date: input.date,
    startTime: input.startTime,
    durationMin: Math.max(5, Math.min(480, Math.round(input.durationMin ?? 60))),
    ...(typeof input.price === 'number' && !Number.isNaN(input.price)
      ? { price: Math.max(0, Math.min(10000000, input.price)) }
      : {}),
    status: input.status || 'scheduled',
    reminderStatus: input.reminderStatus || 'pending',
    notes: clamp(input.notes, FIELD_LIMITS.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'appointments', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppointment(
  uid: string,
  id: string,
  updates: Partial<
    Pick<
      Appointment,
      | 'clientName'
      | 'clientPhone'
      | 'service'
      | 'practitioner'
      | 'employeeId'
      | 'date'
      | 'startTime'
      | 'durationMin'
      | 'price'
      | 'status'
      | 'reminderStatus'
      | 'notes'
    >
  >
): Promise<void> {
  const path = `users/${uid}/appointments/${id}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.clientName !== undefined) payload.clientName = clamp(updates.clientName, FIELD_LIMITS.clientName);
  if (updates.clientPhone !== undefined) payload.clientPhone = clamp(updates.clientPhone, FIELD_LIMITS.phone);
  if (updates.service !== undefined) payload.service = clamp(updates.service, FIELD_LIMITS.service);
  if (updates.practitioner !== undefined) payload.practitioner = clamp(updates.practitioner, FIELD_LIMITS.practitioner);
  if (updates.employeeId !== undefined) payload.employeeId = clamp(updates.employeeId, FIELD_LIMITS.id);
  if (updates.date !== undefined) payload.date = updates.date;
  if (updates.startTime !== undefined) payload.startTime = updates.startTime;
  if (updates.durationMin !== undefined) payload.durationMin = Math.max(5, Math.min(480, Math.round(updates.durationMin)));
  if (updates.price !== undefined && typeof updates.price === 'number' && !Number.isNaN(updates.price)) {
    payload.price = Math.max(0, Math.min(10000000, updates.price));
  }
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.reminderStatus !== undefined) payload.reminderStatus = updates.reminderStatus;
  if (updates.notes !== undefined) payload.notes = clamp(updates.notes, FIELD_LIMITS.notes);

  try {
    await updateDoc(doc(db, 'users', uid, 'appointments', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAppointmentStatus(uid: string, id: string, status: AppointmentStatus): Promise<void> {
  return updateAppointment(uid, id, { status });
}

export async function updateAppointmentReminderStatus(
  uid: string,
  id: string,
  reminderStatus: ReminderStatus
): Promise<void> {
  return updateAppointment(uid, id, { reminderStatus });
}

export async function deleteAppointment(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/appointments/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'appointments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Tasks CRUD
export async function createTask(
  uid: string,
  input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    assigneeName?: string;
    dueDate: string;
    dueTime?: string;
    notes?: string;
  }
): Promise<TaskItem> {
  const id = makeDocId('task');
  const path = `users/${uid}/tasks/${id}`;
  const docData = {
    ownerId: uid,
    title: clamp(input.title, FIELD_LIMITS.taskTitle),
    category: input.category,
    priority: input.priority,
    assigneeName: clamp(input.assigneeName, FIELD_LIMITS.practitioner),
    dueDate: input.dueDate,
    dueTime: input.dueTime ? clamp(input.dueTime, 5) : '',
    completed: false,
    notes: clamp(input.notes, FIELD_LIMITS.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTaskCompleted(uid: string, id: string, completed: boolean): Promise<void> {
  const path = `users/${uid}/tasks/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', id), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/tasks/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Clients CRUD
export async function createClient(
  uid: string,
  input: {
    name: string;
    phone: string;
    email?: string;
    preferredService?: string;
    whatsappOptIn: boolean;
    notes?: string;
  }
): Promise<ClientRecord> {
  const id = makeDocId('client');
  const path = `users/${uid}/clients/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(input.name, FIELD_LIMITS.clientName),
    phone: clamp(input.phone, FIELD_LIMITS.phone),
    email: clamp(input.email, FIELD_LIMITS.email),
    preferredService: clamp(input.preferredService, FIELD_LIMITS.service),
    whatsappOptIn: Boolean(input.whatsappOptIn),
    notes: clamp(input.notes, FIELD_LIMITS.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'clients', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClientOptIn(uid: string, id: string, whatsappOptIn: boolean): Promise<void> {
  const path = `users/${uid}/clients/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'clients', id), {
      whatsappOptIn,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClient(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/clients/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'clients', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Employees CRUD
export async function createEmployee(
  uid: string,
  input: {
    name: string;
    email?: string;
    phone?: string;
    role: UserRole;
    specialty?: string;
    workingHours?: string;
    absenceDates?: string;
    active?: boolean;
    permissions?: string;
  }
): Promise<EmployeeRecord> {
  const id = makeDocId('emp');
  const path = `users/${uid}/employees/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(input.name, FIELD_LIMITS.clientName),
    email: clamp(input.email, FIELD_LIMITS.email),
    phone: clamp(input.phone, FIELD_LIMITS.phone),
    role: input.role,
    specialty: clamp(input.specialty, FIELD_LIMITS.specialty),
    workingHours: clamp(input.workingHours || '09:00 - 18:00', FIELD_LIMITS.workingHours),
    absenceDates: clamp(input.absenceDates, FIELD_LIMITS.absenceDates),
    active: input.active ?? true,
    permissions: clamp(input.permissions, FIELD_LIMITS.permissions),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'employees', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmployee(
  uid: string,
  id: string,
  updates: Partial<
    Pick<
      EmployeeRecord,
      'name' | 'email' | 'phone' | 'role' | 'specialty' | 'workingHours' | 'absenceDates' | 'active' | 'permissions'
    >
  >
): Promise<void> {
  const path = `users/${uid}/employees/${id}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, FIELD_LIMITS.clientName);
  if (updates.email !== undefined) payload.email = clamp(updates.email, FIELD_LIMITS.email);
  if (updates.phone !== undefined) payload.phone = clamp(updates.phone, FIELD_LIMITS.phone);
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.specialty !== undefined) payload.specialty = clamp(updates.specialty, FIELD_LIMITS.specialty);
  if (updates.workingHours !== undefined) payload.workingHours = clamp(updates.workingHours, FIELD_LIMITS.workingHours);
  if (updates.absenceDates !== undefined) payload.absenceDates = clamp(updates.absenceDates, FIELD_LIMITS.absenceDates);
  if (updates.active !== undefined) payload.active = Boolean(updates.active);
  if (updates.permissions !== undefined) payload.permissions = clamp(updates.permissions, FIELD_LIMITS.permissions);

  try {
    await updateDoc(doc(db, 'users', uid, 'employees', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployee(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/employees/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'employees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Services Catalog CRUD
export async function createServiceItem(
  uid: string,
  input: {
    name: string;
    durationMin: number;
    price: number;
    category?: string;
    description?: string;
  }
): Promise<ServiceItem> {
  const id = makeDocId('srv');
  const path = `users/${uid}/services/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(input.name, FIELD_LIMITS.service),
    durationMin: Math.max(5, Math.min(480, Math.round(input.durationMin))),
    price: Math.max(0, Math.min(10000000, input.price)),
    category: clamp(input.category, FIELD_LIMITS.serviceCategory),
    description: clamp(input.description, FIELD_LIMITS.serviceDescription),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'services', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateServiceItem(
  uid: string,
  id: string,
  updates: Partial<Pick<ServiceItem, 'name' | 'durationMin' | 'price' | 'category' | 'description'>>
): Promise<void> {
  const path = `users/${uid}/services/${id}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clamp(updates.name, FIELD_LIMITS.service);
  if (updates.durationMin !== undefined) payload.durationMin = Math.max(5, Math.min(480, Math.round(updates.durationMin)));
  if (updates.price !== undefined) payload.price = Math.max(0, Math.min(10000000, updates.price));
  if (updates.category !== undefined) payload.category = clamp(updates.category, FIELD_LIMITS.serviceCategory);
  if (updates.description !== undefined) payload.description = clamp(updates.description, FIELD_LIMITS.serviceDescription);

  try {
    await updateDoc(doc(db, 'users', uid, 'services', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/services/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'services', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Call Logs CRUD
export async function createCallLog(
  uid: string,
  input: {
    callerName: string;
    callerPhone: string;
    direction: 'incoming' | 'outgoing';
    outcome: CallOutcome;
    durationSec: number;
    summary?: string;
    language?: string;
  }
): Promise<CallLog> {
  const id = makeDocId('call');
  const path = `users/${uid}/calls/${id}`;
  const docData = {
    ownerId: uid,
    callerName: clamp(input.callerName, FIELD_LIMITS.clientName),
    callerPhone: clamp(input.callerPhone, FIELD_LIMITS.phone),
    direction: input.direction,
    outcome: input.outcome,
    durationSec: Math.max(0, Math.min(36000, Math.round(input.durationSec))),
    summary: clamp(input.summary, FIELD_LIMITS.callSummary),
    language: clamp(input.language || 'pt', 16),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'calls', id), docData);
    return { id, ...docData, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCallLog(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/calls/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'calls', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Emails / Drafts CRUD
export async function createEmailDraft(
  uid: string,
  input: {
    toEmail?: string;
    subject: string;
    body: string;
    summary?: string;
    folder: EmailFolder;
  }
): Promise<EmailDraft> {
  const id = makeDocId('mail');
  const path = `users/${uid}/emails/${id}`;
  const docData = {
    ownerId: uid,
    toEmail: clamp(input.toEmail, FIELD_LIMITS.email),
    subject: clamp(input.subject, FIELD_LIMITS.emailSubject),
    body: clamp(input.body, FIELD_LIMITS.emailBody),
    summary: clamp(input.summary, FIELD_LIMITS.callSummary),
    folder: input.folder,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'emails', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmailDraft(
  uid: string,
  id: string,
  updates: Partial<Pick<EmailDraft, 'toEmail' | 'subject' | 'body' | 'summary' | 'folder'>>
): Promise<void> {
  const path = `users/${uid}/emails/${id}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.toEmail !== undefined) payload.toEmail = clamp(updates.toEmail, FIELD_LIMITS.email);
  if (updates.subject !== undefined) payload.subject = clamp(updates.subject, FIELD_LIMITS.emailSubject);
  if (updates.body !== undefined) payload.body = clamp(updates.body, FIELD_LIMITS.emailBody);
  if (updates.summary !== undefined) payload.summary = clamp(updates.summary, FIELD_LIMITS.callSummary);
  if (updates.folder !== undefined) payload.folder = updates.folder;

  try {
    await updateDoc(doc(db, 'users', uid, 'emails', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmailDraft(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/emails/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'emails', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Notifications CRUD
export async function createNotification(
  uid: string,
  input: {
    category: NotificationCategory;
    title: string;
    detail?: string;
    read?: boolean;
  }
): Promise<NotificationItem> {
  const id = makeDocId('notif');
  const path = `users/${uid}/notifications/${id}`;
  const docData = {
    ownerId: uid,
    category: input.category,
    title: clamp(input.title, FIELD_LIMITS.notificationTitle),
    detail: clamp(input.detail, FIELD_LIMITS.notificationDetail),
    read: input.read ?? false,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), docData);
    return { id, ...docData, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(uid: string, id: string, read = true): Promise<void> {
  const path = `users/${uid}/notifications/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', id), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const batch = writeBatch(db);
  ids.slice(0, 100).forEach((id) => {
    batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/notifications`);
  }
}

export async function deleteNotification(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Templates CRUD
export async function createTemplate(
  uid: string,
  input: {
    name: string;
    category: TemplateCategory;
    body: string;
  }
): Promise<MessageTemplate> {
  const id = makeDocId('tpl');
  const path = `users/${uid}/templates/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(input.name, FIELD_LIMITS.templateName),
    category: input.category,
    body: clamp(input.body, FIELD_LIMITS.templateBody),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'templates', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTemplate(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/templates/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'templates', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Automation Rules CRUD
export async function createAutomationRule(
  uid: string,
  input: {
    name: string;
    trigger: AutomationTrigger;
    templateId: string;
    templateName: string;
    channel: AutomationChannel;
    active?: boolean;
  }
): Promise<AutomationRule> {
  const id = makeDocId('rule');
  const path = `users/${uid}/automations/${id}`;
  const docData = {
    ownerId: uid,
    name: clamp(input.name, FIELD_LIMITS.automationName),
    trigger: input.trigger,
    templateId: clamp(input.templateId, FIELD_LIMITS.id),
    templateName: clamp(input.templateName, FIELD_LIMITS.templateName),
    active: input.active ?? true,
    channel: input.channel,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'automations', id), docData);
    return { id, ...docData, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleAutomationRule(uid: string, id: string, active: boolean): Promise<void> {
  const path = `users/${uid}/automations/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'automations', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAutomationRule(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/automations/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'automations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Message Logs CRUD
export async function createMessageLog(
  uid: string,
  input: {
    recipientName: string;
    recipientPhone: string;
    body: string;
    status: MessageStatus;
    channel: MessageChannel;
    templateName?: string;
    appointmentId?: string;
    externalMessageId?: string;
  }
): Promise<MessageLog> {
  const id = makeDocId('msg');
  const path = `users/${uid}/messages/${id}`;
  const docData = {
    ownerId: uid,
    recipientName: clamp(input.recipientName, FIELD_LIMITS.clientName),
    recipientPhone: clamp(input.recipientPhone, FIELD_LIMITS.phone),
    body: clamp(input.body, FIELD_LIMITS.messageBody),
    status: input.status,
    channel: input.channel,
    templateName: clamp(input.templateName, FIELD_LIMITS.templateName),
    appointmentId: clamp(input.appointmentId, FIELD_LIMITS.id),
    externalMessageId: clamp(input.externalMessageId, FIELD_LIMITS.id),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'messages', id), docData);
    return { id, ...docData, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMessageLogStatus(
  uid: string,
  id: string,
  status: MessageStatus,
  externalMessageId?: string
): Promise<void> {
  const path = `users/${uid}/messages/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'messages', id), {
      status,
      externalMessageId: clamp(externalMessageId, FIELD_LIMITS.id),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMessageLog(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/messages/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Opt-in one-time sample workspace seeder (10 documents total, Angolan market context)
export async function seedSampleWorkspace(
  uid: string,
  businessType: BusinessType,
  businessName: string
): Promise<void> {
  const today = getTodayIsoDate();
  const tomorrow = shiftIsoDate(today, 1);
  const batch = writeBatch(db);
  const tplId = makeDocId('tpl');
  const empId = makeDocId('emp');
  const isClinic = businessType === 'clinic';

  batch.set(doc(db, 'users', uid, 'employees', empId), {
    ownerId: uid,
    name: isClinic ? 'Dra. Catarina Mendes' : 'Helena Domingos',
    email: isClinic ? 'catarina@clinica.ao' : 'helena@salao.ao',
    phone: '+244923410100',
    role: 'administrator',
    specialty: isClinic ? 'Dermatologia & Estética' : 'Tranças & Coloração',
    workingHours: '09:00 - 18:00',
    absenceDates: '',
    active: true,
    permissions: 'schedule,clients,tasks,whatsapp',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'services', makeDocId('srv')), {
    ownerId: uid,
    name: isClinic ? 'Consulta de Estética Facial' : 'Tranças Box Braids',
    durationMin: isClinic ? 60 : 120,
    price: isClinic ? 35000 : 28000,
    category: isClinic ? 'Consulta' : 'Cabelo',
    description: isClinic ? 'Avaliação completa e limpeza de pele.' : 'Execução completa com acabamento profissional.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const appts = isClinic
    ? [
        {
          clientName: 'Júlia Kiala',
          clientPhone: '+244923551020',
          service: 'Consulta de Estética Facial',
          practitioner: 'Dra. Catarina Mendes',
          employeeId: empId,
          date: today,
          startTime: '10:00',
          durationMin: 60,
          price: 35000,
          status: 'confirmed' as const,
          reminderStatus: 'sent' as const,
          notes: 'Primeira avaliação.',
        },
        {
          clientName: 'Paulo Nzinga',
          clientPhone: '+244931209844',
          service: 'Higiene Dentária',
          practitioner: 'Dra. Catarina Mendes',
          employeeId: empId,
          date: tomorrow,
          startTime: '14:30',
          durationMin: 45,
          price: 25000,
          status: 'scheduled' as const,
          reminderStatus: 'pending' as const,
          notes: 'Confirmar por WhatsApp.',
        },
      ]
    : [
        {
          clientName: 'Esperança Mateus',
          clientPhone: '+244923551020',
          service: 'Tranças Box Braids',
          practitioner: 'Helena Domingos',
          employeeId: empId,
          date: today,
          startTime: '10:30',
          durationMin: 120,
          price: 28000,
          status: 'confirmed' as const,
          reminderStatus: 'sent' as const,
          notes: 'Preferência por extensão castanho escuro.',
        },
        {
          clientName: 'Tatiana Lopes',
          clientPhone: '+244931209844',
          service: 'Manicure & Pedicure Gel',
          practitioner: 'Helena Domingos',
          employeeId: empId,
          date: tomorrow,
          startTime: '15:00',
          durationMin: 60,
          price: 15000,
          status: 'scheduled' as const,
          reminderStatus: 'pending' as const,
          notes: 'Cliente recorrente.',
        },
      ];

  appts.forEach((a) => {
    batch.set(doc(db, 'users', uid, 'appointments', makeDocId('appt')), {
      ownerId: uid,
      ...a,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const tasks = [
    {
      title: isClinic ? 'Confirmar stock de luvas e sérum facial' : 'Confirmar stock de extensões e gel de unhas',
      category: 'inventory' as const,
      priority: 'high' as const,
      assigneeName: isClinic ? 'Dra. Catarina Mendes' : 'Helena Domingos',
      dueDate: today,
      dueTime: '09:00',
      notes: 'Repor antes de sexta-feira.',
    },
    {
      title: 'Enviar lembretes de WhatsApp para amanhã',
      category: 'follow-up' as const,
      priority: 'normal' as const,
      assigneeName: '',
      dueDate: today,
      dueTime: '16:30',
      notes: 'Confirmar presença dos clientes.',
    },
  ];

  tasks.forEach((t) => {
    batch.set(doc(db, 'users', uid, 'tasks', makeDocId('task')), {
      ownerId: uid,
      ...t,
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch.set(doc(db, 'users', uid, 'clients', makeDocId('client')), {
    ownerId: uid,
    name: isClinic ? 'Júlia Kiala' : 'Esperança Mateus',
    phone: '+244923551020',
    email: isClinic ? 'julia.kiala@exemplo.ao' : 'esperanca.mateus@exemplo.ao',
    preferredService: isClinic ? 'Consulta de Estética Facial' : 'Tranças Box Braids',
    whatsappOptIn: true,
    notes: 'Prefere atendimento da manhã.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'calls', makeDocId('call')), {
    ownerId: uid,
    callerName: isClinic ? 'Júlia Kiala' : 'Esperança Mateus',
    callerPhone: '+244923551020',
    direction: 'incoming',
    outcome: 'answered_ai',
    durationSec: 74,
    summary: isClinic
      ? 'Cliente perguntou preços de estética facial e confirmou marcação de hoje.'
      : 'Cliente perguntou disponibilidade para tranças e confirmou horário das 10:30.',
    language: 'pt',
    createdAt: serverTimestamp(),
  });

  const tplName = 'Agradecimento e Avaliação Google';
  const tplBody = buildDefaultThankYouMessage('pt', businessName, '{{reviewUrl}}');

  batch.set(doc(db, 'users', uid, 'templates', tplId), {
    ownerId: uid,
    name: tplName,
    category: 'thank-you',
    body: tplBody,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'automations', makeDocId('rule')), {
    ownerId: uid,
    name: 'Agradecimento pós-serviço',
    trigger: 'on_completed',
    templateId: tplId,
    templateName: tplName,
    active: true,
    channel: 'whatsapp_link',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', uid), {
    demoSeeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
