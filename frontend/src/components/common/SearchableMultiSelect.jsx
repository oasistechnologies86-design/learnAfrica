import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Searchable multi-select for long Admin-managed education option lists.
 * Keeps selected IDs in the parent so course targeting payloads stay unchanged.
 */
export function SearchableMultiSelect({
  label,
  placeholder = 'Select options',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No matching options found.',
  options = [],
  value = [],
  onChange,
}) {
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [menuPosition, setMenuPosition] = useState(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = useMemo(() => options.filter(option => value.includes(option.value)), [options, value]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter(option => `${option.label} ${option.description || ''}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = event => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) { setMenuPosition(null); return undefined; }
    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop || 0;
      const viewportHeight = viewport?.height || window.innerHeight;
      const viewportWidth = viewport?.width || window.innerWidth;
      const viewportBottom = viewportTop + viewportHeight;
      const edge = 8, gap = 6;
      const below = Math.max(0, viewportBottom - rect.bottom - edge - gap);
      const above = Math.max(0, rect.top - viewportTop - edge - gap);
      const openAbove = below < 260 && above > below;
      const width = Math.min(rect.width, viewportWidth - edge * 2);
      const maxHeight = Math.max(80, Math.min(340, openAbove ? above : below));
      setMenuPosition({
        left: Math.max(edge, Math.min(rect.left, viewportWidth - width - edge)),
        top: openAbove ? Math.max(viewportTop + edge, rect.top - gap - maxHeight) : Math.min(viewportBottom - edge - maxHeight, rect.bottom + gap),
        width, maxHeight,
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.visualViewport?.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('scroll', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.visualViewport?.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('scroll', updatePosition);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !menuPosition || !menuRef.current || !triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current.getBoundingClientRect().height;
    const viewport = window.visualViewport;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportBottom = viewportTop + (viewport?.height || window.innerHeight);
    const edge = 8, gap = 6;
    const below = Math.max(0, viewportBottom - triggerRect.bottom - edge - gap);
    const above = Math.max(0, triggerRect.top - viewportTop - edge - gap);
    const openAbove = below < 260 && above > below;
    const top = openAbove
      ? Math.max(viewportTop + edge, triggerRect.top - gap - menuHeight)
      : Math.min(viewportBottom - edge - menuHeight, triggerRect.bottom + gap);
    if (Math.abs(top - menuPosition.top) > 1) {
      setMenuPosition(position => position ? { ...position, top } : position);
    }
  }, [open, menuPosition?.top, menuPosition?.maxHeight, filtered.length]);

  const toggle = optionValue => {
    onChange(value.includes(optionValue)
      ? value.filter(item => item !== optionValue)
      : [...value, optionValue]);
  };

  return (
    <div className="space-y-2">
      {label && <p className="text-xs font-semibold text-foreground">{label}</p>}
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(current => !current)}
          className={cn(
            'flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-input bg-background px-3 py-2 text-left text-sm transition-colors',
            open ? 'border-primary ring-2 ring-primary/15' : 'hover:border-primary/50'
          )}
        >
          <span className="min-w-0 flex-1">
            {selected.length ? (
              <span className="flex flex-wrap gap-1.5">
                {selected.slice(0, 3).map(option => (
                  <span key={option.value} className="max-w-full truncate rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{option.label}</span>
                ))}
                {selected.length > 3 && <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">+{selected.length - 3} more</span>}
              </span>
            ) : <span className="text-muted-foreground">{placeholder}</span>}
          </span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
        </button>
        {open && menuPosition && typeof document !== 'undefined' && createPortal(
          <div ref={menuRef} className="fixed z-[10060] flex flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl" style={{ left: menuPosition.left, top: menuPosition.top, width: menuPosition.width, maxHeight: menuPosition.maxHeight }}>
            <div className="border-b border-border p-2">
              <div className="flex items-center gap-2 rounded-lg border border-input bg-background px-2.5">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X className="h-4 w-4" /></button>}
              </div>
              <div className="flex items-center justify-between px-1 pt-2 text-[11px] text-muted-foreground">
                <span>{filtered.length} available</span>
                <span>{value.length} selected</span>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
              {filtered.length ? filtered.map(option => {
                const checked = value.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggle(option.value)}
                    className={cn('flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted', checked && 'bg-primary/5')}
                  >
                    <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border', checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium">{option.label}</span>
                      {option.description && <span className="mt-0.5 block text-[11px] text-muted-foreground">{option.description}</span>}
                    </span>
                  </button>
                );
              }) : <p className="px-3 py-6 text-center text-xs text-muted-foreground">{emptyMessage}</p>}
            </div>
            <div className="flex items-center justify-between border-t border-border px-3 py-2">
              <button type="button" onClick={() => onChange([])} disabled={!value.length} className="text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-40">Clear selection</button>
              <button type="button" onClick={() => { setOpen(false); setQuery(''); }} className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Done</button>
            </div>
          </div>, document.body
        )}
      </div>
    </div>
  );
}
