import { useTheme } from '@/context/ThemeContext';

export default function ChristmasMessage({ className = '' }) {
  const { christmasMode } = useTheme();
  if (!christmasMode) return null;

  return (
    <p className={`la-christmas-greeting ${className}`.trim()} aria-label="Merry Christmas from LearnAfrica">
      <span aria-hidden="true">🎅</span>
      <span>Merry Christmas from LearnAfrica</span>
      <span className="la-christmas-greeting__sparkle" aria-hidden="true">✦</span>
    </p>
  );
}
