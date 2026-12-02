/**
 * CourseTimeBar — the visible minimum-time indicator, shown wherever a
 * student is inside a course (lessons and quizzes both). Renders nothing
 * at all when the course doesn't have the minimum-time rule turned on,
 * so it never appears for courses where it doesn't apply.
 */
import { Clock, CheckCircle2 } from 'lucide-react';

function formatTime(totalSeconds, showSeconds = false) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return showSeconds && s ? `${h}h ${m}m ${s}s` : (m ? `${h}h ${m}m` : `${h}h`);
  if (m > 0) return showSeconds && s ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

export function CourseTimeBar({ timeSpent, timeRequired, timeEnforce, timeMet = false }) {
  if (!timeEnforce || timeRequired <= 0) return null;

  const safeRequired = Math.max(0, Number(timeRequired) || 0);
  const safeSpent = Math.min(safeRequired, Math.max(0, Number(timeSpent) || 0));
  const pct = safeRequired > 0 ? Math.min(100, Math.round((safeSpent / safeRequired) * 100)) : 0;
  const met = Boolean(timeMet) && safeSpent >= safeRequired;

  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-3">
        {met
          ? <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
          : <Clock className="h-4 w-4 text-destructive shrink-0" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className={`font-semibold ${met ? 'text-success' : 'text-destructive'}`}>
              Required Study Time{met ? ' · Completed' : ''}
            </span>
            <span className={`font-semibold tabular-nums ${met ? 'text-success' : 'text-destructive'}`}>
              {formatTime(safeSpent, !met)} / {formatTime(safeRequired)}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${met ? 'bg-success' : 'bg-destructive'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
