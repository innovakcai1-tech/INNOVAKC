import { useState } from 'react';
import { Bell, Check, Trash2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import type { NotificationItem } from '../shared/types';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function NotificationsView({ notifications, onMarkRead, onMarkAllRead, onDelete }: NotificationsViewProps) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DCE7] pb-3">
        <div className="flex gap-6 text-sm">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`pb-1 border-b-2 cursor-pointer ${
              filter === 'all' ? 'border-[#2E1F36] text-[#2E1F36] font-medium' : 'border-transparent text-[#6B5D72]'
            }`}
          >
            {t.common.all} ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`pb-1 border-b-2 cursor-pointer ${
              filter === 'unread' ? 'border-[#2E1F36] text-[#2E1F36] font-medium' : 'border-transparent text-[#6B5D72]'
            }`}
          >
            {t.common.unread} ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void onMarkAllRead()}
            className="text-xs font-medium text-[#764B80] hover:text-[#2E1F36] cursor-pointer"
          >
            {t.notifications.markAllRead}
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-[#E4DCE7] p-12 text-center">
          <Bell className="w-8 h-8 text-[#A070AA] mx-auto" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#2E1F36]">{t.notifications.emptyTitle}</h3>
          <p className="mt-1 text-sm text-[#56485D]">{t.notifications.emptyDesc}</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4DCE7] divide-y divide-[#EFE9F2]">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`p-4 flex items-start justify-between gap-4 ${item.read ? 'bg-white' : 'bg-[#FAF6FC]'}`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#764B80] uppercase tracking-wider">{item.category}</div>
                <div className="text-sm font-medium text-[#2E1F36] mt-0.5">{item.title}</div>
                {item.detail && <p className="text-xs text-[#56485D] mt-1">{item.detail}</p>}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(item.id)}
                    className="p-1.5 text-[#764B80] hover:text-[#2E1F36] cursor-pointer"
                    title={t.notifications.markRead}
                    aria-label={t.notifications.markRead}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onDelete(item.id)}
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
