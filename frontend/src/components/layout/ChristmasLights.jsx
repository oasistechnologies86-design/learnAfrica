import { useTheme } from '@/context/ThemeContext';

const bulbs = [
  { color: '#F8E8B2', glow: '#FFE6A0' },
  { color: '#F4D88A', glow: '#FFD978' },
  { color: '#F7E9C4', glow: '#FFE7AC' },
  { color: '#B94A43', glow: '#E66B5E' },
  { color: '#F6E3AE', glow: '#FFE6A0' },
  { color: '#E6C36F', glow: '#F5D78E' },
  { color: '#F8E8B2', glow: '#FFE6A0' },
  { color: '#B94A43', glow: '#E66B5E' },
  { color: '#F7E9C4', glow: '#FFE7AC' },
  { color: '#E6C36F', glow: '#F5D78E' },
  { color: '#F8E8B2', glow: '#FFE6A0' },
  { color: '#B94A43', glow: '#E66B5E' },
  { color: '#F7E9C4', glow: '#FFE7AC' },
];

export default function ChristmasLights() {
  const { christmasMode } = useTheme();
  if (!christmasMode) return null;

  return (
    <div className="la-christmas-lights" aria-hidden="true">
      <svg viewBox="0 0 1408 8" preserveAspectRatio="none" focusable="false">
        <path d="M0 2 C175 2 185 6 352 6 S535 2 704 2 S878 6 1056 6 S1234 2 1408 2"
          fill="none" stroke="#8B7548" strokeWidth="1.25" />
      </svg>
      {bulbs.map(({ color, glow }, index) => (
        <span
          key={index}
          className={index % 3 === 0 ? 'la-christmas-bulb la-christmas-bulb--soft' : 'la-christmas-bulb'}
          style={{
            left: `${((index + 0.5) / bulbs.length) * 100}%`,
            '--la-bulb-color': color,
            '--la-bulb-glow': glow,
          }}
        />
      ))}
    </div>
  );
}
