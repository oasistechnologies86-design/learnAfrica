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
    <div className={`sticky top-0 z-30 border-b backdrop-blur supports-[backdrop-filter]:bg-background/90 ${met ? "border-green-300 bg-green-50/95 dark:border-green-800 dark:bg-green-950/45" : "border-red-300 bg-red-50/95 dark:border-red-800 dark:bg-red-950/45"}`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-3">
        {met
          ? <CheckCircle2 className="h-4 w-4 text-green-700 dark:text-green-400 shrink-0" />
          : <Clock className="h-4 w-4 text-red-700 dark:text-red-400 shrink-0" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className={`font-semibold ${met ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}`}>
              Required Study Time{met ? ' · Completed' : ''}
            </span>
            <span className={`font-semibold tabular-nums ${met ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}`}>
              {formatTime(safeSpent, !met)} / {formatTime(safeRequired)}
            </span>
          </div>
          <div className={`h-2 w-full rounded-full overflow-hidden ${met ? "bg-green-200 dark:bg-green-900" : "bg-red-200 dark:bg-red-900"}`}>
            <div
              className={`h-full rounded-full transition-all duration-500 ${met ? 'bg-green-600 dark:bg-green-500' : 'bg-red-600 dark:bg-red-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
