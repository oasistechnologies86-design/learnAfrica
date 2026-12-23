import { useTheme } from '@/context/ThemeContext';

const bulbs = [
  { x: 44, color: '#F8E8B2', glow: '#FFE6A0' },
  { x: 154, color: '#F4D88A', glow: '#FFD978' },
  { x: 264, color: '#F7E9C4', glow: '#FFE7AC' },
  { x: 374, color: '#B94A43', glow: '#E66B5E' },
  { x: 484, color: '#F6E3AE', glow: '#FFE6A0' },
  { x: 594, color: '#E6C36F', glow: '#F5D78E' },
  { x: 704, color: '#F8E8B2', glow: '#FFE6A0' },
  { x: 814, color: '#B94A43', glow: '#E66B5E' },
  { x: 924, color: '#F7E9C4', glow: '#FFE7AC' },
  { x: 1034, color: '#E6C36F', glow: '#F5D78E' },
  { x: 1144, color: '#F8E8B2', glow: '#FFE6A0' },
  { x: 1254, color: '#B94A43', glow: '#E66B5E' },
  { x: 1364, color: '#F7E9C4', glow: '#FFE7AC' },
];

export default function ChristmasLights() {
  const { christmasMode } = useTheme();
  if (!christmasMode) return null;

  return (
    <svg
      className="la-christmas-lights"
      viewBox="0 0 1408 17"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id="la-light-glow" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <linearGradient id="la-bulb-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" />
          <stop offset=".38" stopColor="#FFFFFF" stopOpacity=".18" />
          <stop offset="1" stopColor="#4A3320" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <path d="M0 2 C175 2 185 5 352 5 S535 2 704 2 S878 5 1056 5 S1234 2 1408 2"
        fill="none" stroke="#8B7548" strokeWidth="1.35" opacity=".92" />
      {bulbs.map(({ x, color, glow }, index) => {
        const y = x < 352 ? 2 + (3 * x / 352) : x < 704 ? 5 - (3 * (x - 352) / 352) : x < 1056 ? 2 + (3 * (x - 704) / 352) : 5 - (3 * (x - 1056) / 352);
        return (
          <g key={x} className={index % 3 === 0 ? 'la-christmas-bulb la-christmas-bulb--soft' : 'la-christmas-bulb'}>
            <path d={`M${x} ${y} v2`} stroke="#8B7548" strokeWidth="1.1" />
            <rect x={x - 1.8} y={y + 1.8} width="3.6" height="2.4" rx="1" fill="#756344" />
            <ellipse cx={x} cy={y + 6.5} rx="3.5" ry="4.2" fill={glow} opacity=".28" filter="url(#la-light-glow)" />
            <path d={`M${x} ${y + 4.1} C${x - 2.6} ${y + 4.1} ${x - 3.3} ${y + 6.1} ${x - 2.7} ${y + 8} C${x - 2.1} ${y + 10.2} ${x + 2.1} ${y + 10.2} ${x + 2.7} ${y + 8} C${x + 3.3} ${y + 6.1} ${x + 2.6} ${y + 4.1} ${x} ${y + 4.1}Z`} fill={color} stroke="#FFF4D4" strokeOpacity=".55" strokeWidth=".55" />
            <path d={`M${x - 1.3} ${y + 5.6} Q${x - 1.7} ${y + 7.1} ${x - 1.1} ${y + 8.1}`} fill="none" stroke="url(#la-bulb-glass)" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
}
