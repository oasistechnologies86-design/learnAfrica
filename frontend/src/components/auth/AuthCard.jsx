import { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { cn } from '@/lib/utils';
import './auth-experience.css';

const stars = Array.from({ length: 46 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  top: (index * 61 + 7) % 100,
  delay: (index % 9) * 0.43,
  duration: 2.8 + (index % 6) * 0.55,
  size: index % 7 === 0 ? 3 : 2,
}));

export function AuthCard({ children, view = 'login' }) {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => setReduce(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return (
    <main className="la-auth-shell relative isolate flex min-h-screen flex-col overflow-x-clip">
      <div aria-hidden="true" className="la-auth-overlay la-auth-overlay--horizontal" />
      <div aria-hidden="true" className="la-auth-overlay la-auth-overlay--vertical" />
      <div aria-hidden="true" className="la-auth-sky">
        {stars.map((star, index) => (
          <span
            key={index}
            className={cn('la-auth-star', !reduce && 'la-auth-star--twinkle')}
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              animationDelay: `${star.delay}s`,
              animationDuration: `${star.duration}s`,
            }}
          />
        ))}
      </div>

      <Navbar authMode />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-1 flex-col px-3 py-4 sm:px-6 sm:py-6">
        <div className="flex flex-1 items-start justify-center pb-4 lg:items-center">
          <section
            aria-label="LearnAfrica account access"
            className={cn(
              'la-auth-card mx-auto w-full min-w-0 overflow-hidden rounded-3xl border p-5 shadow-2xl backdrop-blur-2xl sm:p-7 lg:p-8',
              view === 'instructor-signup' ? 'max-w-4xl' : view === 'choose' ? 'max-w-3xl' : view === 'signup' ? 'max-w-lg' : 'max-w-md',
              !reduce && 'animate-in fade-in slide-in-from-bottom-2 duration-500'
            )}
          >
            {children}
          </section>
        </div>

        <footer className="py-2 text-center text-xs font-medium text-white/75">
          Secure learning. Real progress. Built for Africa.
        </footer>
      </div>
    </main>
  );
}

export default AuthCard;
