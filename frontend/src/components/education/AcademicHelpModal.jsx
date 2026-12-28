import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const CONTENT = {
  shs: {
    title: 'Your SHS academic information',
    intro: 'Keep your school, form and class accurate so LearnAfrica can show courses intended for your current learning group.',
    items: [
      ['School', 'Your school comes from the institution recorded during registration. If it is incorrect, contact LearnAfrica support to have your registration checked.'],
      ['Form', 'Choose the form you are currently in. When you move to another form, update it here.'],
      ['Class', 'Choose a class configured for the form you selected. The available class options update when you change form.'],
      ['Course availability', 'Your school, form and class help determine which courses are relevant to you. Updating these details affects course availability for new enrolments; it does not remove your existing enrolments or learning records.'],
    ],
  },
  university: {
    title: 'Your university academic information',
    intro: 'Keep your academic level and index number accurate and up to date. These details help LearnAfrica identify your academic group and apply the correct course access and eligible student benefits.',
    items: [
      ['University and programme', 'These details come from your registration. If either is incorrect, contact LearnAfrica support to have your registration checked.'],
      ['Academic level', 'Update this whenever your current level changes. Choose the level you are presently studying.'],
      ['Index number', 'Enter your official university index number exactly as issued. Check it carefully before saving.'],
      ['Why accuracy matters', 'LearnAfrica uses your academic information to identify your student group and determine relevant course access and any discounts or other benefits for which you are eligible. Keeping it current helps avoid incorrect or missed eligibility.'],
    ],
  },
};

export default function AcademicHelpModal({ type, open, onClose }) {
  const content = CONTENT[type];
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => { if (event.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !content || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]"
      onMouseDown={event => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="academic-help-title"
        className="flex max-h-[min(85vh,42rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl">
        <header className="flex shrink-0 items-start gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 id="academic-help-title" className="text-base font-bold">{content.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{content.intro}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close help"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {content.items.map(([heading, description]) => (
            <div key={heading}>
              <h3 className="text-sm font-semibold">{heading}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
        <footer className="shrink-0 border-t border-border px-4 py-3 text-right sm:px-5">
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Got it</button>
        </footer>
      </section>
    </div>,
    document.body
  );
}
