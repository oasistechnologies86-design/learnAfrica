import { useTheme } from '@/context/ThemeContext';

const copy = {
  home: {
    eyebrow: 'SEASONAL GREETINGS',
    title: 'Merry Christmas from LearnAfrica',
    body: 'Wishing our learners, instructors and community a peaceful Christmas and a new year filled with opportunity.',
  },
  student: {
    eyebrow: 'SEASONAL GREETINGS',
    title: 'Merry Christmas!',
    body: 'Keep learning, keep growing. We wish you a joyful season and continued progress.',
  },
  instructor: {
    eyebrow: 'SEASONAL GREETINGS',
    title: 'Merry Christmas!',
    body: 'Thank you for sharing your knowledge and helping learners move forward.',
  },
  admin: {
    eyebrow: 'SEASONAL GREETINGS',
    title: 'Merry Christmas!',
    body: 'Thank you for supporting the LearnAfrica community and its mission.',
  },
  auth: {
    eyebrow: 'A SEASONAL WELCOME',
    title: 'Warm wishes from LearnAfrica',
    body: 'We are glad you are here. Wishing you a peaceful Christmas season.',
  },
};

export default function ChristmasMessage({ variant = 'student' }) {
  const { christmasMode } = useTheme();
  if (!christmasMode) return null;
  const content = copy[variant] || copy.student;
  return (
    <aside className={`la-christmas-message la-christmas-message--${variant}`} aria-label="LearnAfrica Christmas greeting">
      <span className="la-christmas-message__eyebrow">{content.eyebrow}</span>
      <div className="la-christmas-message__content">
        <h2>{content.title}</h2>
        <p>{content.body}</p>
      </div>
    </aside>
  );
}
