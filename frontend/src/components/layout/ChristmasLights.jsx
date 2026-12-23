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
      viewBox="0 0 1408 30"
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
      <path d="M0 3 C175 3 185 17 352 17 S535 3 704 3 S878 17 1056 17 S1234 3 1408 3"
        fill="none" stroke="#8B7548" strokeWidth="1.35" opacity=".92" />
      {bulbs.map(({ x, color, glow }, index) => {
        const y = x < 352 ? 3 + (14 * x / 352) : x < 704 ? 17 - (14 * (x - 352) / 352) : x < 1056 ? 3 + (14 * (x - 704) / 352) : 17 - (14 * (x - 1056) / 352);
        return (
          <g key={x} className={index % 3 === 0 ? 'la-christmas-bulb la-christmas-bulb--soft' : 'la-christmas-bulb'}>
            <path d={`M${x} ${y} v3`} stroke="#8B7548" strokeWidth="1.2" />
            <rect x={x - 2.2} y={y + 2.2} width="4.4" height="3.2" rx="1" fill="#756344" />
            <ellipse cx={x} cy={y + 9.2} rx="4.1" ry="5.3" fill={glow} opacity=".28" filter="url(#la-light-glow)" />
            <path d={`M${x} ${y + 5.1} C${x - 3.1} ${y + 5.1} ${x - 4.2} ${y + 8} ${x - 3.4} ${y + 10.7} C${x - 2.7} ${y + 13.5} ${x + 2.7} ${y + 13.5} ${x + 3.4} ${y + 10.7} C${x + 4.2} ${y + 8} ${x + 3.1} ${y + 5.1} ${x} ${y + 5.1}Z`} fill={color} stroke="#FFF4D4" strokeOpacity=".55" strokeWidth=".55" />
            <path d={`M${x - 1.7} ${y + 7.2} Q${x - 2.2} ${y + 9.1} ${x - 1.4} ${y + 10.2}`} fill="none" stroke="url(#la-bulb-glass)" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
}
