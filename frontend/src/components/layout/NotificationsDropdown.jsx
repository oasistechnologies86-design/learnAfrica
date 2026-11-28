// src/components/layout/NotificationsDropdown.jsx
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import MobileNotificationsDrawer from './MobileNotificationsDrawer';
import { useAuth } from '@/context/AuthContext';
import { Bell, BellRing, ChevronDown, BookOpen, Trophy, Clock, Settings, UserPlus, MessageSquare, ShieldCheck, Info, Volume2, VolumeX } from 'lucide-react';

const notificationIcons = {
  course: <BookOpen className="w-5 h-5" />,
  achievement: <Trophy className="w-5 h-5" />,
  reminder: <Clock className="w-5 h-5" />,
  system: <Settings className="w-5 h-5" />,
  enrollment: <UserPlus className="w-5 h-5" />,
  community: <MessageSquare className="w-5 h-5" />,
  security: <ShieldCheck className="w-5 h-5" />,
  info: <Info className="w-5 h-5" />,
};

const notificationColors = {
  course: 'bg-primary/10 text-primary',
  achievement: 'bg-yellow-500/10 text-yellow-600',
  reminder: 'bg-orange-500/10 text-orange-600',
  system: 'bg-slate-500/10 text-slate-600',
  enrollment: 'bg-green-500/10 text-green-600',
  community: 'bg-blue-500/10 text-blue-600',
  security: 'bg-red-500/10 text-red-600',
  info: 'bg-cyan-500/10 text-cyan-600',
};

const NotificationIconHelper = ({ type }) => {
  const icon = notificationIcons[type] || notificationIcons.info;
  const colorClass = notificationColors[type] || notificationColors.info;
  return <div className={cn("p-2 rounded-full shrink-0", colorClass)}>{icon}</div>;
};

export default function NotificationsDropdown({ hideChevron = false, closeMainMenu, compact = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification, clearAllNotifications, notificationSoundEnabled, setNotificationSoundEnabled } = useAuth();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!dropdownRef.current) return;
      if (dropdownRef.current.contains(e.target)) return;
      if (e.target.closest && e.target.closest('[data-notifications-drawer]')) return;
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCloseEverything = () => {
    setIsOpen(false);
    if (closeMainMenu) closeMainMenu();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        role="button"
        tabIndex={0}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsOpen(v => !v); } }}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'group cursor-pointer flex items-center rounded-lg transition-colors',
          compact
            ? 'h-10 w-10 justify-center border border-input bg-background hover:bg-muted active:scale-95'
            : 'md:h-9 h-14 md:justify-center bg-card md:bg-transparent border md:border-none border-input px-3 md:px-1 hover:bg-muted'
        )}
      >
        <div className="relative flex shrink-0 items-center justify-center">
          {unreadCount > 0 ? <BellRing className="w-[18px] h-[18px] animate-pulse" /> : <Bell className="w-[18px] h-[18px]" />}
          {unreadCount > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-2xs font-bold rounded-full flex items-center justify-center">{unreadCount}</span>}
        </div>
        {!compact && <span className="ml-4 md:hidden text-sm font-semibold">Notifications</span>}
        {!hideChevron && !compact && <ChevronDown className={cn("ml-auto md:ml-0 h-4 w-4 transition-transform", isOpen && "rotate-180")} />}
      </div>

      <MobileNotificationsDrawer isOpen={isOpen} onClose={handleCloseEverything} notifications={notifications} unreadCount={unreadCount} markAllAsRead={markAllAsRead} markAsRead={markAsRead} onDelete={deleteNotification} onClearAll={clearAllNotifications} NotificationIcon={NotificationIconHelper} isLoading={false} isDesktopPopover={true} />
      <MobileNotificationsDrawer isOpen={isOpen} onClose={handleCloseEverything} notifications={notifications} unreadCount={unreadCount} markAllAsRead={markAllAsRead} markAsRead={markAsRead} onDelete={deleteNotification} onClearAll={clearAllNotifications} NotificationIcon={NotificationIconHelper} isLoading={false} isDesktopPopover={false} />
      {isOpen && (
        <div className="absolute right-0 top-12 z-[95] flex min-w-[190px] items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 shadow-lg">
          <span className="text-xs font-semibold text-foreground">Notification sound</span>
          <button type="button" onClick={() => setNotificationSoundEnabled(!notificationSoundEnabled)} aria-pressed={notificationSoundEnabled} aria-label={notificationSoundEnabled ? 'Turn notification sound off' : 'Turn notification sound on'} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {notificationSoundEnabled ? <Volume2 className="h-4 w-4 text-primary" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
            {notificationSoundEnabled ? 'On' : 'Off'}
          </button>
        </div>
      )}
    </div>
  );
}