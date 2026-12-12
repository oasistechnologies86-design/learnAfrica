import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Settings, ChevronDown, User, Shield, BookMarked, Receipt, Award } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import MobileProfileDrawer from './MobileProfileDrawer';
import LogoutButton from '@/components/common/LogoutButton';

export default function ProfileDropdown({ hideChevron = false, closeMainMenu, dashboardHeader = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const { user, isLoading } = useAuth();

  const isAdmin = ['admin', 'superadmin'].includes(user?.role);
  const isInstructor = isAdmin || (user?.role === 'instructor' && user?.instructor_status === 'approved');

  const close = useCallback(() => {
    setIsOpen(false);
    if (closeMainMenu) closeMainMenu();
  }, [closeMainMenu]);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(256, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
    setMenuPosition({ left, top, width, maxHeight: Math.max(160, window.innerHeight - top - 12) });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    const handler = (event) => {
      if (dropdownRef.current?.contains(event.target)) return;
      if (menuRef.current?.contains(event.target)) return;
      if (event.target.closest?.('[data-profile-drawer]')) return;
      if (event.target.closest?.('[data-logout-confirm]')) return;
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const homeLink = isInstructor ? '/instructor' : '/dashboard';
  const settingsLink = '/settings';

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label="Open profile menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={cn(
          dashboardHeader
            ? 'group relative flex h-12 w-[68px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-input bg-card p-1 text-foreground shadow-sm transition-all hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] sm:h-12 sm:w-[68px] sm:min-w-0 sm:rounded-full sm:px-1'
            : 'group flex w-full h-14 px-3 md:w-auto md:min-w-[64px] md:px-2 md:gap-1 md:h-10 cursor-pointer items-center md:justify-center rounded-full border border-primary/25 bg-primary/10 text-primary hover:bg-primary/15 hover:border-primary/40 transition-all active:scale-[0.98]',
          isOpen && 'ring-2 ring-primary/25'
        )}
      >
        <span className={cn('flex shrink-0 items-center justify-center rounded-full', dashboardHeader ? 'ml-0' : 'ml-1 md:ml-0')}>
          <span className={cn('relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full ring-1', dashboardHeader ? 'bg-muted ring-border' : 'bg-primary/10 ring-primary/30')}>
            {!imgError && user?.avatar
              ? <img src={user.avatar} onError={() => setImgError(true)} className="h-full w-full rounded-full object-cover" alt="" />
              : <User className={cn('h-5 w-5', dashboardHeader ? 'text-foreground' : 'text-primary')} />}
          </span>
        </span>
        {!dashboardHeader && <span className="ml-3 text-sm font-bold md:hidden">Profile</span>}
        {!hideChevron && (
          <ChevronDown className={cn('h-4 w-4 shrink-0', dashboardHeader ? '' : 'ml-auto md:ml-0')} />
        )}
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label="Profile menu"
          style={menuPosition ? {
            position: 'fixed',
            left: menuPosition.left,
            top: menuPosition.top,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
            overflowY: 'auto',
          } : { position: 'fixed', visibility: 'hidden', width: 256 }}
          className="z-[10000] hidden md:flex flex-col rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in slide-in-from-top-2 duration-200"
        >
          <Link to="/profile" onClick={close} role="menuitem"
            className="flex items-center gap-3 p-4 bg-primary/10 hover:bg-primary/15 border-b border-primary/20 transition-colors">
            <div className="h-10 w-10 rounded-full overflow-hidden bg-primary/10 border border-primary/30 ring-1 ring-primary/15 shrink-0">
              {!imgError && user?.avatar
                ? <img src={user.avatar} className="h-full w-full rounded-full object-cover" alt="" />
                : <div className="h-full w-full flex items-center justify-center rounded-full bg-primary/10 text-primary"><User className="h-5 w-5" /></div>}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              <p className="text-[10px] font-semibold text-primary mt-0.5">View and edit profile</p>
              <span className={cn('text-3xs font-bold uppercase', isAdmin ? 'text-destructive' : isInstructor ? 'text-primary' : 'text-muted-foreground')}>
                {user?.role}
              </span>
            </div>
          </Link>
          <div className="p-2 space-y-0.5">
            <DropLink to={homeLink} icon={<LayoutDashboard className="h-4 w-4" />} label={isInstructor ? 'Instructor Dashboard' : 'My Dashboard'} onClick={close} />
            {isInstructor && <DropLink to="/instructor/courses" icon={<BookMarked className="h-4 w-4" />} label="My Courses" onClick={close} />}
            {isAdmin && <DropLink to="/admin" icon={<Shield className="h-4 w-4" />} label="Admin Panel" onClick={close} variant="accent" />}
            {user?.role === 'student' && <DropLink to="/my-certificates" icon={<Award className="h-4 w-4" />} label="My Certificates" onClick={close} />}
            <DropLink to={settingsLink} icon={<Settings className="h-4 w-4" />} label="Settings" onClick={close} />
            <DropLink to="/receipts" icon={<Receipt className="h-4 w-4" />} label="Receipts" onClick={close} />
          </div>
          <div className="p-2 border-t border-border">
            <LogoutButton variant="menu" onLoggedOut={close} />
          </div>
        </div>,
        document.body
      )}

      <MobileProfileDrawer isOpen={isOpen} onClose={close} user={user} isLoading={isLoading}
        isInstructor={isInstructor} isAdmin={isAdmin} imgError={imgError} isDesktopPopover={false} />
    </div>
  );
}

function DropLink({ to, icon, label, onClick, variant = 'default' }) {
  return (
    <Link to={to} onClick={onClick} role="menuitem"
      className={cn('flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
        variant === 'accent' ? 'text-primary hover:bg-primary/10' : 'text-foreground/80 hover:bg-muted')}>
      <span className="text-muted-foreground">{icon}</span>{label}
    </Link>
  );
}
