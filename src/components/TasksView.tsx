import { useMemo, useState } from 'react';
import { Check, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  getTodayIsoDate,
  type EmployeeRecord,
  type TaskCategory,
  type TaskItem,
  type TaskPriority,
} from '../shared/types';
import { useLanguage } from '../lib/i18n';

interface TasksViewProps {
  tasks: TaskItem[];
  employees: EmployeeRecord[];
  onCreateTask: (input: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    assigneeName?: string;
    dueDate: string;
    dueTime?: string;
    notes?: string;
  }) => Promise<void>;
  onSuggestTasks: () => Promise<Array<{ title: string; category: TaskCategory; priority: TaskPriority }>>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

export function TasksView({ tasks, employees, onCreateTask, onSuggestTasks, onToggleTask, onDeleteTask }: TasksViewProps) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('operations');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [assigneeName, setAssigneeName] = useState('');
  const [dueDate, setDueDate] = useState(getTodayIsoDate());
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ title: string; category: TaskCategory; priority: TaskPriority }>>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((item) => {
      if (filter === 'active' && item.completed) return false;
      if (filter === 'completed' && !item.completed) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q && !`${item.title} ${item.notes || ''} ${item.assigneeName || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, filter, categoryFilter, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreateTask({
        title: title.trim(),
        category,
        priority,
        assigneeName: assigneeName.trim(),
        dueDate,
      });
      setTitle('');
    } finally {
      setSaving(false);
    }
  };

  const handleSuggest = async () => {
    setSuggesting(true);
    try {
      const list = await onSuggestTasks();
      setSuggestions(list);
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="bg-white border border-[#E4DCE7] p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-4">
          <label htmlFor="new-task-title" className="block text-xs font-medium text-[#56485D] mb-1">
            {t.tasks.addTaskLabel}
          </label>
          <input
            id="new-task-title"
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.tasks.placeholder}
            className="w-full px-3 py-2 text-sm border border-[#D4C8DA] rounded-md"
          />
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="new-task-cat" className="block text-xs font-medium text-[#56485D] mb-1">
            {t.tasks.category}
          </label>
          <select
            id="new-task-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as TaskCategory)}
            className="w-full px-2.5 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
          >
            <option value="operations">{t.common.operations}</option>
            <option value="follow-up">{t.common.followUp}</option>
            <option value="inventory">{t.common.inventory}</option>
            <option value="billing">{t.common.billing}</option>
          </select>
        </div>
        <div className="lg:col-span-1">
          <label htmlFor="new-task-pri" className="block text-xs font-medium text-[#56485D] mb-1">
            {t.tasks.priority}
          </label>
          <select
            id="new-task-pri"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="w-full px-2 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
          >
            <option value="high">{t.common.high}</option>
            <option value="normal">{t.common.normal}</option>
            <option value="low">{t.common.low}</option>
          </select>
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="new-task-emp" className="block text-xs font-medium text-[#56485D] mb-1">
            {t.tasks.assignee}
          </label>
          {employees.length > 0 ? (
            <select
              id="new-task-emp"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
            >
              <option value="">{t.common.unassigned}</option>
              {employees.filter((e) => e.active).map((emp) => (
                <option key={emp.id} value={emp.name}>
                  {emp.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="new-task-emp"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              placeholder={t.common.optional}
              className="w-full px-2.5 py-2 text-xs border border-[#D4C8DA] rounded-md"
            />
          )}
        </div>
        <div className="lg:col-span-2">
          <label htmlFor="new-task-date" className="block text-xs font-medium text-[#56485D] mb-1">
            {t.tasks.dueDate}
          </label>
          <input
            id="new-task-date"
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-mono border border-[#D4C8DA] rounded-md"
          />
        </div>
        <div className="lg:col-span-1">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] disabled:opacity-60 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </form>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#ECE5F0] rounded-md">
            {(
              [
                ['active', t.tasks.filterActive],
                ['completed', t.tasks.filterCompleted],
                ['all', t.common.all],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  filter === key ? 'bg-white text-[#2E1F36] shadow-sm' : 'text-[#56485D] hover:text-[#2E1F36]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label={t.tasks.category}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | TaskCategory)}
            className="px-3 py-1.5 text-xs bg-white border border-[#D4C8DA] rounded-md"
          >
            <option value="all">{t.tasks.allCategories}</option>
            <option value="operations">{t.common.operations}</option>
            <option value="follow-up">{t.common.followUp}</option>
            <option value="inventory">{t.common.inventory}</option>
            <option value="billing">{t.common.billing}</option>
          </select>

          <button
            type="button"
            disabled={suggesting}
            onClick={() => void handleSuggest()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#764B80] bg-[#F4EEF7] border border-[#E4DCE7] rounded-md hover:bg-[#EAE0F0] cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{suggesting ? t.tasks.suggesting : t.tasks.suggestAi}</span>
          </button>
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[#8C7B95] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.tasks.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D4C8DA] rounded-md"
          />
        </div>
      </div>

      {suggestions.length > 0 && (
        <div className="bg-[#FAF6FC] border border-[#E4DCE7] p-4 space-y-2">
          {suggestions.map((s, idx) => (
            <div key={idx} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-[#2E1F36]">
                {s.title} <span className="text-xs text-[#6B5D72]">· {s.priority}</span>
              </span>
              <button
                type="button"
                onClick={async () => {
                  await onCreateTask({
                    title: s.title,
                    category: s.category,
                    priority: s.priority,
                    dueDate: getTodayIsoDate(),
                  });
                  setSuggestions((prev) => prev.filter((_, i) => i !== idx));
                }}
                className="text-xs font-medium text-[#764B80] hover:text-[#2E1F36] whitespace-nowrap cursor-pointer"
              >
                + {t.common.add}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-[#E4DCE7] divide-y divide-[#F0EAF2]">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#2E1F36]">{t.tasks.emptyTitle}</p>
            <p className="mt-1 text-xs text-[#6B5D72]">{t.tasks.emptyDesc}</p>
          </div>
        ) : (
          filtered.map((task) => {
            const catLabel = task.category === 'follow-up' ? t.common.followUp : t.common[task.category];
            return (
              <div key={task.id} className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[#FAF8FB] transition-colors">
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task)}
                    aria-label={`${t.common.complete} ${task.title}`}
                    className={`mt-0.5 w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      task.completed
                        ? 'bg-[#764B80] border-[#764B80] text-white'
                        : 'border-[#C6B8CD] hover:border-[#764B80]'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${task.completed ? 'line-through text-[#8C7B95]' : 'text-[#2E1F36]'}`}>
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B5D72]">
                      <span>{catLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className={task.priority === 'high' && !task.completed ? 'text-amber-700 font-medium' : ''}>
                        {t.common[task.priority]} ({t.tasks.priorityWord})
                      </span>
                      {task.assigneeName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{task.assigneeName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {task.dueDate}
                        {task.dueTime ? ` ${task.dueTime}` : ''}
                      </span>
                    </div>
                    {task.notes && <p className="mt-1 text-xs text-[#6B5D72]">{task.notes}</p>}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onDeleteTask(task.id)}
                  aria-label={`${t.common.delete} ${task.title}`}
                  className="p-1.5 text-[#8C7B95] hover:text-red-600 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
