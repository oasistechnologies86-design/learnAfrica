import { Children, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

function flattenOptions(children) {
  const result = [];
  const visit = (nodes) => Children.forEach(nodes, (node) => {
    if (!node) return;
    if (node.type === Fragment) visit(node.props.children);
    else if (node.type === 'option') {
      const text = (value) => {
        if (value == null || typeof value === 'boolean') return '';
        if (typeof value === 'string' || typeof value === 'number') return String(value);
        if (Array.isArray(value)) return value.map(text).join('');
        if (value.props?.children != null) return text(value.props.children);
        return '';
      };
      result.push({
        value: String(node.props.value ?? text(node.props.children)),
        label: node.props.children,
        searchText: text(node.props.children).trim(),
        disabled: Boolean(node.props.disabled),
      });
    } else if (Array.isArray(node)) visit(node);
  });
  visit(children);
  return result;
}

/**
 * LearnAfrica's accessible, theme-aware select control.
 * Keeps the familiar select onChange contract: onChange({ target: { value } }).
 *
 * The menu is rendered in document.body and positioned against the trigger.
 * This prevents editor cards, accordion panels and scroll containers from
 * clipping the final options while keeping the menu aligned during scrolling.
 */
export function BrandedSelect({
  children, value, defaultValue, onChange, className = '', containerClassName = '', disabled = false,
  id, name, required = false, placeholder, triggerStyle, onMouseDown, 'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid, title, menuZIndex = 10050,
}) {
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuPosition, setMenuPosition] = useState(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? '');
  const options = useMemo(() => flattenOptions(children), [children]);
  const current = value === undefined ? uncontrolledValue : value;
  const selected = options.find(option => option.value === String(current ?? ''));
  const searchable = options.length > 8;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter(option => option.searchText.toLowerCase().includes(q)) : options;
  }, [options, query]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const visualViewport = window.visualViewport;
      const viewportTop = visualViewport?.offsetTop || 0;
      const viewportHeight = visualViewport?.height || window.innerHeight;
      const viewportWidth = visualViewport?.width || window.innerWidth;
      const viewportBottom = viewportTop + viewportHeight;
      const edge = 8;
      const gap = 6;
      const below = Math.max(0, viewportBottom - rect.bottom - edge - gap);
      const above = Math.max(0, rect.top - viewportTop - edge - gap);
      const openAbove = below < 220 && above > below;
      const available = openAbove ? above : below;
      // Never size the menu using the space on the opposite side of the
      // trigger. A minimum larger than the available space caused clipping.
      const maxHeight = Math.max(80, Math.min(320, available));
      const width = Math.min(rect.width, viewportWidth - edge * 2);
      const left = Math.max(edge, Math.min(rect.left, viewportWidth - width - edge));
      const top = openAbove
        ? Math.max(viewportTop + edge, rect.top - gap - maxHeight)
        : Math.min(viewportBottom - edge - maxHeight, rect.bottom + gap);

      setMenuPosition({ top, left, width, maxHeight, openAbove });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    // Mobile keyboards and browser chrome resize the visual viewport without
    // always firing a window resize event.
    window.visualViewport?.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('scroll', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.visualViewport?.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('scroll', updatePosition);
    };
  }, [open]);

  // maxHeight is only a ceiling; short menus can be much shorter. Measure
  // the rendered menu and align its actual edge to the trigger, rather than
  // leaving a large visual gap when the menu opens above the field.
  useLayoutEffect(() => {
    if (!open || !menuPosition || !menuRef.current || !triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const menuHeight = menuRef.current.getBoundingClientRect().height;
    const visualViewport = window.visualViewport;
    const viewportTop = visualViewport?.offsetTop || 0;
    const viewportBottom = viewportTop + (visualViewport?.height || window.innerHeight);
    const edge = 8;
    const gap = 6;
    const top = menuPosition.openAbove
      ? Math.max(viewportTop + edge, triggerRect.top - gap - menuHeight)
      : Math.min(viewportBottom - edge - menuHeight, triggerRect.bottom + gap);
    if (Math.abs(top - menuPosition.top) > 1) {
      setMenuPosition(position => position ? { ...position, top } : position);
    }
  }, [open, menuPosition?.top, menuPosition?.maxHeight, menuPosition?.openAbove]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = event => {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') { setOpen(false); setQuery(''); }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) searchRef.current?.focus();
  }, [open, searchable]);

  const choose = option => {
    if (!option || option.disabled) return;
    if (value === undefined) setUncontrolledValue(option.value);
    onChange?.({ target: { value: option.value } });
    setOpen(false);
    setQuery('');
  };

  const moveActive = direction => {
    if (!filtered.length) return;
    setActiveIndex(index => {
      let next = index;
      for (let step = 0; step < filtered.length; step += 1) {
        next = (next + direction + filtered.length) % filtered.length;
        if (!filtered[next].disabled) return next;
      }
      return index;
    });
  };

  const menu = open && menuPosition && typeof document !== 'undefined' ? createPortal(
    <div ref={menuRef}
      className="fixed z-[10050] flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl"
      style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width, maxHeight: menuPosition.maxHeight, zIndex: menuZIndex }}>
      {searchable && (
        <div className="shrink-0 border-b border-border p-2">
          <div className="flex items-center gap-2 rounded-lg border border-input bg-background px-2.5">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input ref={searchRef} value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(0); }}
              placeholder="Search options…" className="h-9 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
        </div>
      )}
      <div id={id ? `${id}-options` : undefined} role="listbox" aria-label={ariaLabel || title || 'Options'}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 [scrollbar-gutter:stable]">
        {filtered.length ? filtered.map((option, index) => {
          const isSelected = option.value === String(current ?? '');
          return (
            <button key={`${option.value}-${index}`} type="button" role="option" aria-selected={isSelected}
              disabled={option.disabled}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option)}
              className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${isSelected ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted'} ${option.disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
              <span className="min-w-0 break-words">{option.label}</span>
              {isSelected && <Check className="h-4 w-4 shrink-0" />}
            </button>
          );
        }) : <p className="px-3 py-4 text-center text-sm text-muted-foreground">No matching options</p>}
      </div>
      <div className="flex shrink-0 items-center justify-between border-t border-border px-3 py-2">
        <span className="text-[11px] text-muted-foreground">{filtered.length} option{filtered.length === 1 ? '' : 's'}</span>
        <button type="button" onClick={() => { setOpen(false); setQuery(''); }}
          className="rounded-md px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">Close</button>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <div ref={rootRef} className={`relative min-w-0 ${containerClassName}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id ? `${id}-options` : undefined}
        aria-required={required || undefined}
        aria-invalid={ariaInvalid || undefined}
        disabled={disabled}
        title={title}
        onMouseDown={onMouseDown}
        onClick={() => { setOpen(currentOpen => !currentOpen); setQuery(''); setActiveIndex(Math.max(0, options.findIndex(option => option.value === String(current ?? '')))); }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) setOpen(true);
            else moveActive(event.key === 'ArrowDown' ? 1 : -1);
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            choose(filtered[activeIndex]);
          } else if (event.key === ' ' && !open) {
            event.preventDefault(); setOpen(true);
          }
        }}
        style={triggerStyle}
        className={`relative flex w-full min-w-0 items-center justify-between gap-2 text-left ${className} pr-9 outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      >
        <span className={`min-w-0 truncate ${selected ? '' : 'text-muted-foreground'}`}>
          {selected?.label ?? placeholder ?? options.find(option => option.value === '')?.label ?? 'Select an option'}
        </span>
        <ChevronDown className={`pointer-events-none absolute right-3 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {menu}
      {!disabled && (name || required) && (
        <input
          type={required ? 'text' : 'hidden'}
          name={name}
          value={current ?? ''}
          onChange={() => {}}
          required={required}
          tabIndex={required ? -1 : undefined}
          aria-hidden={required ? 'true' : undefined}
          onInvalid={required ? event => {
            event.preventDefault();
            triggerRef.current?.focus();
            setOpen(true);
          } : undefined}
          className={required ? 'pointer-events-none absolute h-px w-px opacity-0' : undefined}
        />
      )}
    </div>
  );
}
