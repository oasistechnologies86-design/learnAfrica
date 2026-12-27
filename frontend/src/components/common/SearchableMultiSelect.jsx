import { useMemo, useState } from 'react';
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
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = useMemo(() => options.filter(option => value.includes(option.value)), [options, value]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter(option => `${option.label} ${option.description || ''}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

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
        {open && (
          <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl">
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
            <div className="max-h-60 overflow-y-auto overscroll-contain p-1.5">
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
          </div>
        )}
      </div>
    </div>
  );
}
