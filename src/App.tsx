import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  CheckSquare,
  ExternalLink,
  Home,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquare,
  PhoneCall,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createAppointment,
  createAutomationRule,
  createBusinessProfile,
  createCallLog,
  createClient,
  createEmailDraft,
  createEmployee,
  createMessageLog,
  createNotification,
  createServiceItem,
  createTask,
  createTemplate,
  deleteAppointment,
  deleteAutomationRule,
  deleteCallLog,
  deleteClient,
  deleteEmailDraft,
  deleteEmployee,
  deleteMessageLog,
  deleteNotification,
  deleteServiceItem,
  deleteTask,
  deleteTemplate,
  getBusinessProfile,
  listAllWorkspaceData,
  markAllNotificationsRead,
  markNotificationRead,
  seedSampleWorkspace,
  toggleAutomationRule,
  toggleTaskCompleted,
  updateAppointment,
  updateAppointmentReminderStatus,
  updateAppointmentStatus,
  updateBusinessProfile,
  updateClientOptIn,
  updateEmployee,
} from './lib/firestoreData';
import { askAssistant, fetchWhatsAppStatus, sendWhatsAppViaServer, suggestDailyTasks } from './lib/apiClient';
import { getInitialLanguage, LanguageContext, saveLanguage, translations, type Language } from './lib/i18n';
import {
  buildDefaultThankYouMessage,
  buildWhatsAppLink,
  getTodayIsoDate,
  interpolateTemplate,
  type Appointment,
  type AppointmentStatus,
  type AssistantAction,
  type AssistantTone,
  type AutomationRule,
  type AutomationTrigger,
  type BusinessProfile,
  type BusinessType,
  type CallLog,
  type ChatMessage,
  type ClientRecord,
  type EmailDraft,
  type EmployeeRecord,
  type MessageLog,
  type MessageTemplate,
  type NotificationItem,
  type ServiceItem,
  type TaskCategory,
  type TaskItem,
  type TaskPriority,
  type TemplateCategory,
  type WhatsAppStatus,
} from './shared/types';
import { LandingView } from './components/LandingView';
import { OnboardingView } from './components/OnboardingView';
import { OverviewView } from './components/OverviewView';
import { ScheduleView } from './components/ScheduleView';
import { TasksView } from './components/TasksView';
import { WhatsAppView } from './components/WhatsAppView';
import { EmailView } from './components/EmailView';
import { ReceptionistView } from './components/ReceptionistView';
import { AssistantView } from './components/AssistantView';
import { ClientsView } from './components/ClientsView';
import { EmployeesView } from './components/EmployeesView';
import { AnalyticsView } from './components/AnalyticsView';
import { NotificationsView } from './components/NotificationsView';
import { SettingsView } from './components/SettingsView';
import { LanguageToggle } from './components/LanguageToggle';

type TabId =
  | 'overview'
  | 'schedule'
  | 'tasks'
  | 'whatsapp'
  | 'email'
  | 'receptionist'
  | 'assistant'
  | 'clients'
  | 'employees'
  | 'analytics'
  | 'notifications'
  | 'settings';

export default function App() {
  const [lang, setLangState] = useState<Language>(() => getInitialLanguage());
  const setLang = useCallback((next: Language) => {
    setLangState(next);
    saveLanguage(next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = translations[lang];
  const langCtxValue = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t.nav.overview, icon: LayoutDashboard },
    { id: 'schedule', label: t.nav.schedule, icon: CalendarDays },
    { id: 'tasks', label: t.nav.tasks, icon: CheckSquare },
    { id: 'whatsapp', label: t.nav.whatsapp, icon: MessageSquare },
    { id: 'email', label: t.nav.email, icon: Mail },
    { id: 'receptionist', label: t.nav.receptionist, icon: PhoneCall },
    { id: 'assistant', label: t.nav.assistant, icon: Bot },
    { id: 'clients', label: t.nav.clients, icon: Users },
    { id: 'employees', label: t.nav.employees, icon: UserCog },
    { id: 'analytics', label: t.nav.analytics, icon: BarChart3 },
    { id: 'notifications', label: t.nav.notifications, icon: Bell },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [emails, setEmails] = useState<EmailDraft[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [automations, setAutomations] = useState<AutomationRule[]>([]);
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [whatsAppStatus, setWhatsAppStatus] = useState<WhatsAppStatus | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [showHomePage, setShowHomePage] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ text: string; waLink?: string; isError?: boolean } | null>(null);
  const [prefillRecipient, setPrefillRecipient] = useState<{ name: string; phone: string } | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [assistantBusy, setAssistantBusy] = useState(false);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const showToast = useCallback((text: string, opts?: { waLink?: string; isError?: boolean }) => {
    setToast({ text, waLink: opts?.waLink, isError: opts?.isError });
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshWorkspace = useCallback(async (uid: string) => {
    setLoadingWorkspace(true);
    setWorkspaceError('');
    try {
      const [prof, data, wa] = await Promise.all([
        getBusinessProfile(uid),
        listAllWorkspaceData(uid),
        fetchWhatsAppStatus().catch(() => ({
          configured: false,
          phoneNumberConfigured: false,
          webhookVerifyConfigured: false,
          mode: 'wa_link' as const,
        })),
      ]);
      setProfile(prof);
      setAppointments(data.appointments);
      setTasks(data.tasks);
      setClients(data.clients);
      setEmployees(data.employees);
      setServices(data.services);
      setCalls(data.calls);
      setEmails(data.emails);
      setNotifications(data.notifications);
      setTemplates(data.templates);
      setAutomations(data.automations);
      setMessages(data.messages);
      setWhatsAppStatus(wa);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setAppointments([]);
      setTasks([]);
      setClients([]);
      setEmployees([]);
      setServices([]);
      setCalls([]);
      setEmails([]);
      setNotifications([]);
      setTemplates([]);
      setAutomations([]);
      setMessages([]);
      setChatMessages([]);
      return;
    }
    void refreshWorkspace(user.uid);
  }, [authReady, user, refreshWorkspace]);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user') return t.landing.signInCancelled;
    if (code === 'auth/popup-blocked') return t.landing.popupBlocked;
    if (code === 'auth/email-already-in-use') return lang === 'pt' ? 'Este email já está registado.' : 'This email is already registered.';
    if (code === 'auth/weak-password') return lang === 'pt' ? 'A palavra-passe deve ter pelo menos 6 caracteres.' : 'Password must be at least 6 characters.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return lang === 'pt' ? 'Email ou palavra-passe incorretos.' : 'Invalid email or password.';
    }
    return t.landing.signInError;
  };

  const handleSignInGoogle = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignInEmail = async (email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleRegisterEmail = async (name: string, email: string, password: string) => {
    setSigningIn(true);
    setAuthError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user).catch(() => undefined);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setSigningIn(true);
    setAuthError('');
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('overview');
    setShowHomePage(false);
  };

  const pushNotification = useCallback(
    async (category: NotificationItem['category'], title: string, detail?: string) => {
      if (!user || !user.emailVerified) return;
      try {
        const created = await createNotification(user.uid, { category, title, detail });
        setNotifications((prev) => [created, ...prev]);
      } catch {
        // Non-blocking notification log
      }
    },
    [user]
  );

  const handleCompleteOnboarding = async (input: {
    businessName: string;
    businessType: BusinessType;
    workingHours: string;
    assistantTone: AssistantTone;
    phone: string;
  }) => {
    if (!user) return;
    const created = await createBusinessProfile(user.uid, {
      email: user.email || '',
      displayName: user.displayName || 'Proprietário',
      ...input,
    });
    setProfile(created);
    showToast(created.businessName);
  };

  const handleSeedSample = async () => {
    if (!user || !profile) return;
    setSeeding(true);
    try {
      await seedSampleWorkspace(user.uid, profile.businessType, profile.businessName);
      await refreshWorkspace(user.uid);
      showToast(lang === 'pt' ? 'Dados de exemplo carregados com sucesso.' : 'Sample data loaded successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load sample data.', { isError: true });
    } finally {
      setSeeding(false);
    }
  };

  const handleSendWhatsApp = useCallback(
    async (payload: {
      recipientName: string;
      recipientPhone: string;
      body: string;
      templateName?: string;
      appointmentId?: string;
    }) => {
      if (!user) throw new Error('Please sign in first.');
      const result = await sendWhatsAppViaServer({
        recipientName: payload.recipientName,
        recipientPhone: payload.recipientPhone,
        message: payload.body,
      });

      const logged = await createMessageLog(user.uid, {
        recipientName: payload.recipientName,
        recipientPhone: payload.recipientPhone,
        body: payload.body,
        status: result.status,
        channel: result.mode,
        templateName: payload.templateName,
        appointmentId: payload.appointmentId,
        externalMessageId: result.externalMessageId,
      });
      setMessages((prev) => [logged, ...prev]);

      if (payload.appointmentId) {
        await updateAppointmentReminderStatus(
          user.uid,
          payload.appointmentId,
          result.status === 'sent' ? 'sent' : 'queued'
        );
        setAppointments((prev) =>
          prev.map((a) =>
            a.id === payload.appointmentId
              ? { ...a, reminderStatus: result.status === 'sent' ? 'sent' : 'queued' }
              : a
          )
        );
      }

      if (profile?.notifyMessages !== false) {
        void pushNotification('message', `WhatsApp: ${payload.recipientName}`, payload.body.slice(0, 120));
      }

      return { waLink: result.waLink, status: result.status, note: result.note };
    },
    [user, profile, pushNotification]
  );

  const handleSendAppointmentReminder = async (appt: Appointment) => {
    if (!profile) return;
    const reminderTpl = templates.find((item) => item.category === 'reminder') || templates[0];
    const defaultMsg =
      lang === 'pt'
        ? `Olá ${appt.clientName}, lembrete simpático de ${profile.businessName} para ${appt.service} no dia ${appt.date} às ${appt.startTime}. Responda SIM para confirmar.`
        : `Hi ${appt.clientName}, friendly reminder from ${profile.businessName} for your ${appt.service} on ${appt.date} at ${appt.startTime}. Reply YES to confirm.`;
    const body = reminderTpl
      ? interpolateTemplate(reminderTpl.body, {
          clientName: appt.clientName,
          businessName: profile.businessName,
          service: appt.service,
          date: appt.date,
          time: appt.startTime,
          practitioner: appt.practitioner,
          reviewUrl: profile.googleReviewUrl || '',
        })
      : defaultMsg;

    try {
      const res = await handleSendWhatsApp({
        recipientName: appt.clientName,
        recipientPhone: appt.clientPhone,
        body,
        templateName: reminderTpl?.name,
        appointmentId: appt.id,
      });
      showToast(
        res.status === 'sent' ? `${t.common.sent}: ${appt.clientName}` : `${t.common.queued}: ${appt.clientName}`,
        { waLink: res.waLink }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send reminder.', { isError: true });
    }
  };

  // Automatic thank-you + Google Review preparation when a booking is marked Completed
  const handleAppointmentStatusChange = async (appt: Appointment, status: AppointmentStatus) => {
    if (!user || !profile) return;
    await updateAppointmentStatus(user.uid, appt.id, status);
    setAppointments((prev) => prev.map((a) => (a.id === appt.id ? { ...a, status } : a)));

    if (status === 'completed' && profile.autoThankYouEnabled !== false) {
      const rawTemplate =
        profile.thankYouMessage?.trim() ||
        buildDefaultThankYouMessage(lang, profile.businessName, profile.googleReviewUrl);
      const body = interpolateTemplate(rawTemplate, {
        clientName: appt.clientName,
        businessName: profile.businessName,
        service: appt.service,
        date: appt.date,
        time: appt.startTime,
        practitioner: appt.practitioner,
        reviewUrl: profile.googleReviewUrl || '',
      });

      try {
        const res = await handleSendWhatsApp({
          recipientName: appt.clientName,
          recipientPhone: appt.clientPhone,
          body,
          templateName: 'Post-Service Thank-You & Google Review',
          appointmentId: appt.id,
        });
        void pushNotification('appointment', `${t.common.completed}: ${appt.clientName}`, t.schedule.thankYouSent);
        showToast(t.schedule.thankYouSent, { waLink: res.waLink });
      } catch {
        const waLink = buildWhatsAppLink(appt.clientPhone, body);
        showToast(t.schedule.thankYouSent, { waLink });
      }
    }
  };

  const executeAssistantAction = useCallback(
    async (
      action: AssistantAction
    ): Promise<{ action: AssistantAction; status: 'applied' | 'drafted' | 'failed'; summary: string; waLink?: string }> => {
      if (!user) return { action, status: 'failed', summary: 'Not signed in.' };

      try {
        switch (action.type) {
          case 'create_appointment': {
            const created = await createAppointment(user.uid, action.args);
            setAppointments((prev) =>
              [...prev, created].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
            );
            void pushNotification('appointment', created.clientName, `${created.service} · ${created.date} ${created.startTime}`);
            return {
              action,
              status: 'applied',
              summary: `${created.clientName} · ${created.service} · ${created.date} ${created.startTime}`,
            };
          }
          case 'reschedule_appointment': {
            await updateAppointment(user.uid, action.args.appointmentId, {
              date: action.args.date,
              startTime: action.args.startTime,
            });
            setAppointments((prev) =>
              prev
                .map((a) =>
                  a.id === action.args.appointmentId
                    ? { ...a, date: action.args.date, startTime: action.args.startTime }
                    : a
                )
                .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
            );
            return { action, status: 'applied', summary: `${action.args.date} ${action.args.startTime}` };
          }
          case 'cancel_appointment': {
            await updateAppointmentStatus(user.uid, action.args.appointmentId, 'cancelled');
            setAppointments((prev) =>
              prev.map((a) => (a.id === action.args.appointmentId ? { ...a, status: 'cancelled' } : a))
            );
            return { action, status: 'applied', summary: action.args.reason || t.common.cancelled };
          }
          case 'create_task': {
            const created = await createTask(user.uid, action.args);
            setTasks((prev) => [created, ...prev]);
            return { action, status: 'applied', summary: `"${created.title}" (${created.dueDate})` };
          }
          case 'complete_task': {
            const target = tasks.find((item) => item.id === action.args.taskId);
            if (!target) return { action, status: 'failed', summary: action.args.title || action.args.taskId };
            await toggleTaskCompleted(user.uid, target.id, true);
            setTasks((prev) => prev.map((item) => (item.id === target.id ? { ...item, completed: true } : item)));
            return { action, status: 'applied', summary: `"${target.title}"` };
          }
          case 'draft_whatsapp_message': {
            const waLink = buildWhatsAppLink(action.args.recipientPhone, action.args.body);
            const logged = await createMessageLog(user.uid, {
              recipientName: action.args.recipientName,
              recipientPhone: action.args.recipientPhone,
              body: action.args.body,
              status: 'draft',
              channel: whatsAppStatus?.mode === 'cloud_api' ? 'cloud_api' : 'wa_link',
              templateName: action.args.templateName,
              appointmentId: action.args.appointmentId,
            });
            setMessages((prev) => [logged, ...prev]);
            return {
              action,
              status: 'drafted',
              summary: `${action.args.recipientName} (${action.args.recipientPhone})`,
              waLink,
            };
          }
          case 'draft_email': {
            const created = await createEmailDraft(user.uid, {
              toEmail: action.args.toEmail,
              subject: action.args.subject,
              body: action.args.body,
              folder: 'draft',
            });
            setEmails((prev) => [created, ...prev]);
            return { action, status: 'drafted', summary: `"${created.subject}"` };
          }
          case 'create_template': {
            const created = await createTemplate(user.uid, action.args);
            setTemplates((prev) => [...prev, created]);
            return { action, status: 'applied', summary: `"${created.name}"` };
          }
          case 'create_automation_rule': {
            let tpl = templates.find((item) => item.name.toLowerCase() === action.args.templateName.toLowerCase());
            if (!tpl) {
              tpl = await createTemplate(user.uid, {
                name: action.args.templateName,
                category: action.args.trigger === 'on_completed' ? 'thank-you' : 'reminder',
                body:
                  action.args.templateBody ||
                  (lang === 'pt'
                    ? 'Olá {{clientName}}, lembrete de {{businessName}} para {{service}} em {{date}} às {{time}}.'
                    : 'Hi {{clientName}}, reminder from {{businessName}} about your {{service}} on {{date}} at {{time}}.'),
              });
              setTemplates((prev) => [...prev, tpl!]);
            }
            const rule = await createAutomationRule(user.uid, {
              name: action.args.name,
              trigger: action.args.trigger,
              templateId: tpl.id,
              templateName: tpl.name,
              channel: whatsAppStatus?.mode === 'cloud_api' ? 'whatsapp_api' : 'whatsapp_link',
            });
            setAutomations((prev) => [...prev, rule]);
            return { action, status: 'applied', summary: `"${rule.name}"` };
          }
        }
      } catch (err) {
        return {
          action,
          status: 'failed',
          summary: err instanceof Error ? err.message : 'Action could not be completed.',
        };
      }
    },
    [user, tasks, templates, whatsAppStatus, lang, pushNotification, t.common.cancelled]
  );

  const handleAssistantPrompt = useCallback(
    async (text: string) => {
      if (!profile || !user) return;
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
      setAssistantBusy(true);

      try {
        const res = await askAssistant({
          prompt: text,
          language: lang,
          history: chatMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          context: {
            businessName: profile.businessName,
            businessType: profile.businessType,
            assistantTone: profile.assistantTone,
            workingHours: profile.workingHours,
            todayDate: getTodayIsoDate(),
            whatsAppMode: whatsAppStatus?.mode || 'wa_link',
            appointments: appointments.slice(0, 40).map((a) => ({
              id: a.id,
              clientName: a.clientName,
              clientPhone: a.clientPhone,
              service: a.service,
              practitioner: a.practitioner,
              date: a.date,
              startTime: a.startTime,
              durationMin: a.durationMin,
              status: a.status,
              reminderStatus: a.reminderStatus,
            })),
            tasks: tasks.slice(0, 40).map((item) => ({
              id: item.id,
              title: item.title,
              category: item.category,
              priority: item.priority,
              dueDate: item.dueDate,
              completed: item.completed,
              assigneeName: item.assigneeName,
            })),
            clients: clients.slice(0, 40).map((c) => ({
              name: c.name,
              phone: c.phone,
              email: c.email,
              whatsappOptIn: c.whatsappOptIn,
              preferredService: c.preferredService,
            })),
            templates: templates.slice(0, 20).map((tpl) => ({ name: tpl.name, category: tpl.category })),
            services: services.slice(0, 40).map((s) => ({ name: s.name, durationMin: s.durationMin, price: s.price })),
            employees: employees.slice(0, 30).map((e) => ({ name: e.name, role: e.role, specialty: e.specialty })),
            callsSummary: {
              total: calls.length,
              answeredAi: calls.filter((c) => c.outcome === 'answered_ai').length,
              missed: calls.filter((c) => c.outcome === 'missed').length,
            },
          },
        });

        const outcomes = [];
        for (const action of res.actions) {
          outcomes.push(await executeAssistantAction(action));
        }

        const aiMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          actions: outcomes,
          createdAt: new Date().toISOString(),
        };
        setChatMessages((prev) => [...prev, aiMsg]);
      } catch (err) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: err instanceof Error ? err.message : 'Unable to reach INNOVAKC AI assistant.',
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setAssistantBusy(false);
      }
    },
    [
      profile,
      user,
      lang,
      chatMessages,
      appointments,
      tasks,
      clients,
      templates,
      services,
      employees,
      calls,
      whatsAppStatus,
      executeAssistantAction,
    ]
  );

  return (
    <LanguageContext.Provider value={langCtxValue}>
      {!authReady ? (
        <div className="min-h-screen bg-[#F7F5F8] flex items-center justify-center">
          <p className="text-sm text-[#6B5D72]">{t.workspace.loadingApp}</p>
        </div>
      ) : !user || showHomePage ? (
        <LandingView
          onSignInGoogle={handleSignInGoogle}
          onSignInEmail={handleSignInEmail}
          onRegisterEmail={handleRegisterEmail}
          onResetPassword={handleResetPassword}
          signingIn={signingIn}
          authError={authError}
          onClearAuthError={() => setAuthError('')}
          isSignedIn={Boolean(user)}
          onOpenDashboard={() => setShowHomePage(false)}
        />
      ) : loadingWorkspace && !profile ? (
        <div className="min-h-screen bg-[#F7F5F8] flex items-center justify-center">
          <p className="text-sm text-[#6B5D72]">{t.workspace.opening}</p>
        </div>
      ) : workspaceError && !profile ? (
        <div className="min-h-screen bg-[#F7F5F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4DCE7] p-8">
            <h1 className="font-display text-lg font-semibold text-[#2E1F36]">{t.workspace.loadErrorTitle}</h1>
            <p className="mt-2 text-sm text-[#56485D]">{workspaceError}</p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => void refreshWorkspace(user.uid)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] rounded-md cursor-pointer"
              >
                {t.common.retry}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-4 py-2 text-sm font-medium text-[#3F3146] border border-[#D4C8DA] rounded-md cursor-pointer"
              >
                {t.common.signOut}
              </button>
            </div>
          </div>
        </div>
      ) : !profile ? (
        <OnboardingView
          defaultName={user.displayName || ''}
          email={user.email || ''}
          onComplete={handleCompleteOnboarding}
          onSignOut={handleSignOut}
        />
      ) : (
        <div className="min-h-screen bg-[#F7F5F8] text-[#241A2A] flex">
          <aside className="hidden lg:flex w-60 shrink-0 bg-[#2E1F36] text-white flex-col justify-between">
            <div className="overflow-y-auto">
              <button
                type="button"
                onClick={() => setShowHomePage(true)}
                className="w-full h-16 px-5 flex items-center gap-2.5 border-b border-white/10 hover:bg-white/5 transition-colors cursor-pointer text-left"
              >
                <img
                  src="/assets/aistudio/Innovakc_logo_480481a6.png"
                  alt="INNOVAKC AI logo"
                  className="w-9 h-9 rounded-md object-cover border border-white/10 shrink-0"
                />
                <span className="font-display text-base font-bold tracking-tight text-white truncate">{t.brand}</span>
              </button>

              <nav className="p-3 space-y-0.5">
                {navItems.map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'bg-[#A070AA]/25 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D6B4DD]' : 'text-white/60'}`} />
                        <span>{label}</span>
                      </span>
                      {id === 'notifications' && unreadCount > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-[#D6B4DD]">{unreadCount}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-white/20 bg-[#A070AA]/30 shrink-0 flex items-center justify-center">
                  {!avatarFailed ? (
                    <img
                      src={user.photoURL || '/src/assets/images/avatar_business_owner_1798474294969.jpg'}
                      alt={profile.displayName || profile.businessName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-white">
                      {(profile.businessName || 'IN').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{profile.businessName}</p>
                  <p className="text-[11px] text-white/60 truncate">
                    {profile.businessType === 'clinic' ? t.common.clinic : t.common.salon} ·{' '}
                    {whatsAppStatus?.mode === 'cloud_api' ? t.workspace.apiReady : t.workspace.waLinks}
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div className="fixed inset-0 bg-[#2E1F36]/55" onClick={() => setMobileMenuOpen(false)} />
              <aside className="relative w-64 max-w-[80vw] bg-[#2E1F36] text-white h-full border-r border-white/10 flex flex-col overflow-y-auto">
                <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
                  <div className="inline-flex items-center gap-2.5">
                    <img
                      src="/assets/aistudio/Innovakc_logo_480481a6.png"
                      alt="INNOVAKC AI logo"
                      className="w-8 h-8 rounded object-cover"
                    />
                    <span className="font-display text-base font-bold tracking-tight">{t.brand}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label={t.common.close}
                    className="p-1.5 text-white/70 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="p-3 space-y-1">
                  {navItems.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveTab(id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-sm font-medium rounded-md ${
                        activeTab === id ? 'bg-[#A070AA]/25 text-white' : 'text-white/70'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </span>
                      {id === 'notifications' && unreadCount > 0 && (
                        <span className="font-mono text-[11px]">{unreadCount}</span>
                      )}
                    </button>
                  ))}
                </nav>
              </aside>
            </div>
          )}

          <div className="flex-1 min-w-0 flex flex-col">
            <header className="h-16 bg-white border-b border-[#E4DCE7] px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  className="lg:hidden p-2 -ml-2 text-[#56485D] hover:text-[#2E1F36]"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <span className="hidden sm:inline text-[#8C7B95] truncate max-w-[180px]">{profile.businessName}</span>
                  <span className="hidden sm:inline text-[#D4C8DA]" aria-hidden="true">/</span>
                  <h1 className="font-display font-semibold text-[#2E1F36] truncate">{t.titles[activeTab]}</h1>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowHomePage(true)}
                  aria-label={t.nav.homePage}
                  title={t.nav.homePage}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#56485D] hover:text-[#2E1F36] cursor-pointer whitespace-nowrap"
                >
                  <Home className="w-4 h-4" />
                  <span className="hidden md:inline">{t.nav.homePage}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  aria-label={t.nav.notifications}
                  className="relative p-2 text-[#56485D] hover:text-[#2E1F36] cursor-pointer inline-flex items-center gap-1"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#764B80]">{unreadCount}</span>
                  )}
                </button>
                <LanguageToggle variant="light" />
                {activeTab !== 'assistant' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('assistant')}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] rounded-md whitespace-nowrap cursor-pointer"
                  >
                    {t.nav.askAssistant}
                  </button>
                )}
              </div>
            </header>

            <main className="flex-1 p-6 max-w-[1320px] w-full mx-auto">
              {!user.emailVerified && (
                <div className="mb-6 bg-[#FAF6FC] border border-[#A070AA]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#2E1F36]">{t.auth.verifyBannerTitle}</p>
                    <p className="text-xs text-[#56485D] mt-0.5">{t.auth.verifyBannerDesc}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await sendEmailVerification(user);
                        showToast(t.auth.verifySentToast);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#2E1F36] bg-white border border-[#D4C8DA] rounded-md cursor-pointer"
                    >
                      {t.auth.resendVerify}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await user.reload();
                        await user.getIdToken(true);
                        if (auth.currentUser?.emailVerified) {
                          setUser(auth.currentUser);
                          showToast(t.auth.verifiedToast);
                        } else {
                          showToast(t.auth.stillUnverified, { isError: true });
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#2E1F36] rounded-md cursor-pointer"
                    >
                      {t.auth.refreshVerify}
                    </button>
                  </div>
                </div>
              )}

              {toast && (
                <div
                  role="status"
                  className={`mb-6 px-4 py-3 border text-sm flex flex-wrap items-center justify-between gap-3 ${
                    toast.isError
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-[#F4EEF7] border-[#A070AA]/35 text-[#2E1F36]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span>{toast.text}</span>
                    {toast.waLink && (
                      <a
                        href={toast.waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#764B80] hover:underline"
                      >
                        <span>{t.common.openInWhatsApp}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    aria-label={t.common.close}
                    className="p-1 text-[#6B5D72] hover:text-[#2E1F36] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeTab === 'overview' && (
                <OverviewView
                  profile={profile}
                  appointments={appointments}
                  tasks={tasks}
                  clients={clients}
                  calls={calls}
                  notifications={notifications}
                  automations={automations}
                  messages={messages}
                  whatsAppStatus={whatsAppStatus}
                  onNavigate={(tab) => setActiveTab(tab as TabId)}
                  onQuickAsk={(prompt) => {
                    setPendingPrompt(prompt);
                    setActiveTab('assistant');
                  }}
                  onSendReminder={handleSendAppointmentReminder}
                  onConfirmAppointment={async (appt) => {
                    await handleAppointmentStatusChange(appt, 'confirmed');
                    showToast(`${t.common.confirmed}: ${appt.clientName}`);
                  }}
                  onToggleTask={async (task) => {
                    await toggleTaskCompleted(user.uid, task.id, !task.completed);
                    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, completed: !item.completed } : item)));
                  }}
                  onSeedSample={handleSeedSample}
                  seeding={seeding}
                />
              )}

              {activeTab === 'schedule' && (
                <ScheduleView
                  profile={profile}
                  appointments={appointments}
                  clients={clients}
                  employees={employees}
                  services={services}
                  onCreateAppointment={async (input) => {
                    const created = await createAppointment(user.uid, input);
                    setAppointments((prev) =>
                      [...prev, created].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
                    );
                    if (profile.notifyNewBooking !== false) {
                      void pushNotification('appointment', created.clientName, `${created.service} · ${created.date} ${created.startTime}`);
                    }
                    showToast(`${created.clientName} · ${created.service}`);
                  }}
                  onUpdateAppointment={async (id, updates) => {
                    await updateAppointment(user.uid, id, updates);
                    setAppointments((prev) =>
                      prev
                        .map((a) => (a.id === id ? { ...a, ...updates } : a))
                        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
                    );
                  }}
                  onUpdateStatus={handleAppointmentStatusChange}
                  onSendReminder={handleSendAppointmentReminder}
                  onDeleteAppointment={async (id) => {
                    await deleteAppointment(user.uid, id);
                    setAppointments((prev) => prev.filter((a) => a.id !== id));
                  }}
                />
              )}

              {activeTab === 'tasks' && (
                <TasksView
                  tasks={tasks}
                  employees={employees}
                  onCreateTask={async (input: {
                    title: string;
                    category: TaskCategory;
                    priority: TaskPriority;
                    assigneeName?: string;
                    dueDate: string;
                    dueTime?: string;
                    notes?: string;
                  }) => {
                    const created = await createTask(user.uid, input);
                    setTasks((prev) => [created, ...prev]);
                  }}
                  onSuggestTasks={() =>
                    suggestDailyTasks({
                      language: lang,
                      businessName: profile.businessName,
                      businessType: profile.businessType,
                      appointmentsToday: appointments.filter((a) => a.date === getTodayIsoDate()).length,
                      openTasks: tasks.filter((x) => !x.completed).length,
                      pendingReminders: appointments.filter((a) => a.reminderStatus === 'pending').length,
                    })
                  }
                  onToggleTask={async (task) => {
                    await toggleTaskCompleted(user.uid, task.id, !task.completed);
                    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, completed: !item.completed } : item)));
                  }}
                  onDeleteTask={async (id) => {
                    await deleteTask(user.uid, id);
                    setTasks((prev) => prev.filter((item) => item.id !== id));
                  }}
                />
              )}

              {activeTab === 'whatsapp' && (
                <WhatsAppView
                  profile={profile}
                  clients={clients}
                  templates={templates}
                  automations={automations}
                  messages={messages}
                  whatsAppStatus={whatsAppStatus}
                  prefillRecipient={prefillRecipient}
                  onClearPrefill={() => setPrefillRecipient(null)}
                  onSendMessage={handleSendWhatsApp}
                  onCreateTemplate={async (input: { name: string; category: TemplateCategory; body: string }) => {
                    const created = await createTemplate(user.uid, input);
                    setTemplates((prev) => [...prev, created]);
                    showToast(created.name);
                  }}
                  onDeleteTemplate={async (id) => {
                    await deleteTemplate(user.uid, id);
                    setTemplates((prev) => prev.filter((item) => item.id !== id));
                  }}
                  onCreateAutomation={async (input: {
                    name: string;
                    trigger: AutomationTrigger;
                    templateId: string;
                    templateName: string;
                  }) => {
                    const created = await createAutomationRule(user.uid, {
                      ...input,
                      channel: whatsAppStatus?.mode === 'cloud_api' ? 'whatsapp_api' : 'whatsapp_link',
                    });
                    setAutomations((prev) => [...prev, created]);
                    showToast(created.name);
                  }}
                  onToggleAutomation={async (rule) => {
                    await toggleAutomationRule(user.uid, rule.id, !rule.active);
                    setAutomations((prev) => prev.map((r) => (r.id === rule.id ? { ...r, active: !r.active } : r)));
                  }}
                  onDeleteAutomation={async (id) => {
                    await deleteAutomationRule(user.uid, id);
                    setAutomations((prev) => prev.filter((r) => r.id !== id));
                  }}
                  onDeleteMessage={async (id) => {
                    await deleteMessageLog(user.uid, id);
                    setMessages((prev) => prev.filter((m) => m.id !== id));
                  }}
                />
              )}

              {activeTab === 'email' && (
                <EmailView
                  profile={profile}
                  emails={emails}
                  onCreateEmail={async (input) => {
                    const created = await createEmailDraft(user.uid, input);
                    setEmails((prev) => [created, ...prev]);
                    showToast(created.subject);
                  }}
                  onDeleteEmail={async (id) => {
                    await deleteEmailDraft(user.uid, id);
                    setEmails((prev) => prev.filter((e) => e.id !== id));
                  }}
                />
              )}

              {activeTab === 'receptionist' && (
                <ReceptionistView
                  profile={profile}
                  services={services}
                  employees={employees}
                  appointments={appointments}
                  calls={calls}
                  onSaveConfig={async (updates) => {
                    await updateBusinessProfile(user.uid, updates);
                    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
                    showToast(t.settings.saved);
                  }}
                  onLogCall={async (call) => {
                    const created = await createCallLog(user.uid, call);
                    setCalls((prev) => [created, ...prev]);
                    if (profile.notifyCalls !== false) {
                      void pushNotification('alert', `${call.callerName} (${call.outcome})`, call.summary);
                    }
                  }}
                  onDeleteCall={async (id) => {
                    await deleteCallLog(user.uid, id);
                    setCalls((prev) => prev.filter((c) => c.id !== id));
                  }}
                  onExecuteAction={async (act) => {
                    await executeAssistantAction(act);
                  }}
                />
              )}

              {activeTab === 'assistant' && (
                <AssistantView
                  profile={profile}
                  messages={chatMessages}
                  pendingPrompt={pendingPrompt}
                  onClearPendingPrompt={() => setPendingPrompt(null)}
                  onSendPrompt={handleAssistantPrompt}
                  sending={assistantBusy}
                />
              )}

              {activeTab === 'clients' && (
                <ClientsView
                  clients={clients}
                  onCreateClient={async (input) => {
                    const created = await createClient(user.uid, input);
                    setClients((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
                    void pushNotification('customer', created.name, created.phone);
                    showToast(created.name);
                  }}
                  onToggleOptIn={async (client) => {
                    await updateClientOptIn(user.uid, client.id, !client.whatsappOptIn);
                    setClients((prev) =>
                      prev.map((c) => (c.id === client.id ? { ...c, whatsappOptIn: !c.whatsappOptIn } : c))
                    );
                  }}
                  onDeleteClient={async (id) => {
                    await deleteClient(user.uid, id);
                    setClients((prev) => prev.filter((c) => c.id !== id));
                  }}
                  onMessageClient={(client) => {
                    setPrefillRecipient({ name: client.name, phone: client.phone });
                    setActiveTab('whatsapp');
                  }}
                />
              )}

              {activeTab === 'employees' && (
                <EmployeesView
                  employees={employees}
                  appointments={appointments}
                  tasks={tasks}
                  onCreate={async (input) => {
                    const created = await createEmployee(user.uid, input);
                    setEmployees((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
                    void pushNotification('employee', created.name, created.role);
                  }}
                  onUpdate={async (id, updates) => {
                    await updateEmployee(user.uid, id, updates);
                    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
                  }}
                  onDelete={async (id) => {
                    await deleteEmployee(user.uid, id);
                    setEmployees((prev) => prev.filter((e) => e.id !== id));
                  }}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsView
                  profile={profile}
                  appointments={appointments}
                  tasks={tasks}
                  clients={clients}
                  calls={calls}
                  employees={employees}
                />
              )}

              {activeTab === 'notifications' && (
                <NotificationsView
                  notifications={notifications}
                  onMarkRead={async (id) => {
                    await markNotificationRead(user.uid, id, true);
                    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
                  }}
                  onMarkAllRead={async () => {
                    const ids = notifications.filter((n) => !n.read).map((n) => n.id);
                    await markAllNotificationsRead(user.uid, ids);
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }}
                  onDelete={async (id) => {
                    await deleteNotification(user.uid, id);
                    setNotifications((prev) => prev.filter((n) => n.id !== id));
                  }}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  profile={profile}
                  services={services}
                  emailVerified={user.emailVerified}
                  whatsAppStatus={whatsAppStatus}
                  onSaveProfile={async (updates) => {
                    await updateBusinessProfile(user.uid, updates);
                    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
                  }}
                  onCreateService={async (input) => {
                    const created = await createServiceItem(user.uid, input);
                    setServices((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
                  }}
                  onDeleteService={async (id) => {
                    await deleteServiceItem(user.uid, id);
                    setServices((prev) => prev.filter((s) => s.id !== id));
                  }}
                  onSendPasswordReset={async () => {
                    if (user.email) await sendPasswordResetEmail(auth, user.email);
                  }}
                  onSeedSample={handleSeedSample}
                  seeding={seeding}
                  onSignOut={handleSignOut}
                />
              )}
            </main>
          </div>
        </div>
      )}
    </LanguageContext.Provider>
  );
}
