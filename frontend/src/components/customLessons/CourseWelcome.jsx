import { Compass, Target, MessageCircle, Rocket, Clock, ExternalLink, ArrowRight, Megaphone } from 'lucide-react';

export default function CourseWelcome({ student, lesson, layoutVariant = 'default' }) {
  const firstName = (student?.name || 'there').split(' ')[0];

  // The ZIP's React lesson layout is applied only to the Web Development
  // welcome page. Other courses that use this registry component retain
  // their existing welcome-page presentation.
  if (layoutVariant === 'zip-welcome') {
    return (
      <div className="la-zip-welcome-content">
        <header className="la-zip-welcome-heading">
          <h1 data-kind="heading" className="la-zip-welcome-title">{lesson?.title || 'Welcome'}</h1>
          <p className="la-zip-welcome-lead">
            You've just taken the first step in something new. Whether this course is a
            career move, a side interest, or something in between, you've shown up, and
            that already puts you ahead of most people who thought about doing this and
            didn't. This page walks you through what to expect and how to get the most
            out of what's ahead.
          </p>
        </header>

        <div className="la-zip-welcome-notice" data-kind="notice" role="note">
          <div className="la-zip-welcome-notice-icon"><Megaphone aria-hidden="true" /></div>
          <p>
            <strong>Reading Completion Requirement:</strong> Scroll to the very bottom of this lesson and click the{' '}
            <a href="#completion-module" onClick={(event) => {
              event.preventDefault();
              document.getElementById('completion-module')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}>“Mark as Complete”</a>{' '}
            button to record your progress.
          </p>
        </div>

        <article className="la-zip-welcome-reading">
          <section className="la-zip-welcome-section">
            <h2 data-kind="heading">What This Course Is</h2>
            <p>
              This is a self-paced learning experience. That means you set the tempo, but
              the material is structured so that following it in order will get you to a
              real, usable skill by the end. Every lesson builds on the one before it.
            </p>
            <p>
              Some lessons are videos, some are readings, some are quizzes to check your
              understanding. All of them matter. Don't skip the quizzes, they exist
              because writing something down or picking an answer is the moment your brain
              decides whether a concept was actually understood or just watched.
            </p>
          </section>

          <section className="la-zip-welcome-section">
            <h2 data-kind="heading">What We Expect From You</h2>
            <p>
              Show up regularly. Even 20 minutes three times a week is enough, but
              spaced-out attention beats an occasional five-hour session every time.
              Consistency is what turns "I watched a course" into "I know this."
            </p>
            <p>
              Come with questions. If something doesn't make sense, that's a signal, not a
              failure. The instructor and the community are here to help, asking is what
              moves you forward. Silence is what keeps you stuck.
            </p>
            <p>
              Bring what you learn out of the browser. Practice by hand. Explain a concept
              to someone else, the moments you fumble are the exact places you need to
              revisit. Learning is not a spectator sport.
            </p>
          </section>

          <section className="la-zip-welcome-section">
            <h2 data-kind="heading">How to Get Help</h2>
            <p>
              Every lesson has a discussion thread underneath it. If you're stuck for more
              than 20 minutes on a single problem, that's your cue to post there. Chances
              are someone else has hit the same wall, and if not, an instructor or peer
              will help you through it.
            </p>
            <p>
              When you post, tell us what you tried, not just what's broken. "I tried X
              and expected Y but got Z" gets a useful answer in minutes. "It doesn't work"
              usually just gets more questions.
            </p>
            <blockquote className="la-zip-welcome-callout" data-kind="callout">
              <p className="la-zip-welcome-callout-label">A SMALL HABIT THAT HELPS</p>
              <p>
                When something works, a demo runs, a concept clicks, pause for 30 seconds
                and write down what you just did. Future-you will thank present-you when
                you need to remember how something works two weeks from now.
              </p>
            </blockquote>
          </section>

          <section className="la-zip-welcome-section">
            <h2 data-kind="heading">What Comes Next</h2>
            <p>
              The rest of this course walks you through the material step by step. Take
              notes. Do the exercises. When you finish, there's a final quiz, pass it,
              and you earn a certificate you can share on{' '}
              <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer">
                LinkedIn <ExternalLink aria-hidden="true" />
              </a>{' '}
              or add to your CV.
            </p>
            <p>
              But honestly, the certificate is not the point. The skill is the point.
              If a piece of knowledge from this course helps you get a job, build
              something you're proud of, or teach someone else, that's the real prize.
              The paper is just a bonus.
            </p>
          </section>

          <section className="la-zip-welcome-section la-zip-welcome-finish">
            <p className="la-zip-welcome-eyebrow">READY WHEN YOU ARE</p>
            <h2>{firstName}, let's get started.</h2>
            <p>Take a breath, then use the Next control when you're ready to begin.</p>
          </section>
        </article>
      </div>
    );
  }

  return (
    <article className="la-editorial-welcome">
      <header className="la-editorial-welcome__header">
        <p className="la-editorial-eyebrow">YOUR LEARNING JOURNEY · INTRODUCTION</p>
        <h1>{lesson?.title || 'Welcome'}</h1>
        <p className="la-editorial-welcome__intro">
          You've just taken the first step in something new. Whether this course is a
          career move, a side interest, or something in between, you've shown up, and
          that already puts you ahead of most people who thought about doing this and
          didn't. This page walks you through what to expect and how to get the most
          out of what's ahead.
        </p>
      </header>

      <div className="la-editorial-welcome__body">
        <section className="la-editorial-section">
          <p className="la-editorial-section__number">01 / THE COURSE</p>
          <h2><Compass aria-hidden="true" /> What This Course Is</h2>
          <p>
            This is a self-paced learning experience. That means you set the tempo, but
            the material is structured so that following it in order will get you to a
            real, usable skill by the end. Every lesson builds on the one before it.
          </p>
          <p>
            Some lessons are videos, some are readings, some are quizzes to check your
            understanding. All of them matter. Don't skip the quizzes, they exist
            because writing something down or picking an answer is the moment your brain
            decides whether a concept was actually understood or just watched.
          </p>
        </section>

        <section className="la-editorial-section">
          <p className="la-editorial-section__number">02 / YOUR APPROACH</p>
          <h2><Target aria-hidden="true" /> What We Expect From You</h2>
          <p>
            Show up regularly. Even 20 minutes three times a week is enough, but
            spaced-out attention beats an occasional five-hour session every time.
            Consistency is what turns "I watched a course" into "I know this."
          </p>
          <p>
            Come with questions. If something doesn't make sense, that's a signal, not a
            failure. The instructor and the community are here to help, asking is what
            moves you forward. Silence is what keeps you stuck.
          </p>
          <p>
            Bring what you learn out of the browser. Practice by hand. Explain a concept
            to someone else, the moments you fumble are the exact places you need to
            revisit. Learning is not a spectator sport.
          </p>
        </section>

        <section className="la-editorial-section">
          <p className="la-editorial-section__number">03 / SUPPORT</p>
          <h2><MessageCircle aria-hidden="true" /> How to Get Help</h2>
          <p>
            Every lesson has a discussion thread underneath it. If you're stuck for more
            than 20 minutes on a single problem, that's your cue to post there. Chances
            are someone else has hit the same wall, and if not, an instructor or peer
            will help you through it.
          </p>
          <p>
            When you post, tell us what you tried, not just what's broken. "I tried X
            and expected Y but got Z" gets a useful answer in minutes. "It doesn't work"
            usually just gets more questions.
          </p>
          <aside className="la-editorial-tip">
            <span className="la-editorial-tip__icon"><Rocket aria-hidden="true" /></span>
            <div>
              <p className="la-editorial-tip__label">A SMALL HABIT THAT HELPS</p>
              <p>
                When something works, a demo runs, a concept clicks, pause for 30 seconds
                and write down what you just did. Future-you will thank present-you when
                you need to remember how something works two weeks from now.
              </p>
            </div>
          </aside>
        </section>

        <section className="la-editorial-section">
          <p className="la-editorial-section__number">04 / THE ROAD AHEAD</p>
          <h2><Clock aria-hidden="true" /> What Comes Next</h2>
          <p>
            The rest of this course walks you through the material step by step. Take
            notes. Do the exercises. When you finish, there's a final quiz, pass it,
            and you earn a certificate you can share on{' '}
            <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer">
              LinkedIn <ExternalLink aria-hidden="true" />
            </a>{' '}
            or add to your CV.
          </p>
          <p>
            But honestly, the certificate is not the point. The skill is the point.
            If a piece of knowledge from this course helps you get a job, build
            something you're proud of, or teach someone else, that's the real prize.
            The paper is just a bonus.
          </p>
        </section>

        <section className="la-editorial-welcome__closing">
          <p className="la-editorial-eyebrow">READY WHEN YOU ARE</p>
          <h2>{firstName}, let's get started.</h2>
          <p>Take a breath, then use the Next control when you're ready to begin.</p>
          <span aria-hidden="true"><ArrowRight /></span>
        </section>
      </div>
    </article>
  );
}
