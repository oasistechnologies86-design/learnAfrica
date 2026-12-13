import React from 'react';

/**
 * Exam version of the exact LearnAfrica sign-in StudentIllustration.
 * The student, desk, proportions, palette and drawing style are preserved;
 * only the screen content is changed to an examination paper.
 */
export default function ExamStudentIllustration({ className = 'h-auto w-full max-w-[210px]' }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Student preparing for an examination">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow, #e2e8f0)" />
      <rect x="44" y="42" width="76" height="94" rx="10" fill="var(--auth-card-outer, #16A34A)" />
      <rect x="48" y="46" width="68" height="86" rx="8" fill="var(--auth-card-inner, #22C55E)" />
      <rect x="70" y="55" width="24" height="22" rx="3" fill="var(--auth-avatar-bg, #DCFCE7)" />
      <path d="M75 61H89M75 66H84M75 71L78 74L84 68" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="60" y="84" width="44" height="6" rx="3" fill="#F0FDF4" />
      <rect x="66" y="94" width="32" height="5" rx="2.5" fill="#BBF7D0" />
      <rect x="62" y="109" width="40" height="12" rx="6" fill="var(--auth-dark-accent, #0F172A)" />
      <circle cx="138" cy="40" r="10" fill="#F59E0B" />
      <path d="M134 40L137 43L143 37" stroke="var(--auth-dark-accent, #0F172A)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="115" y="102" width="74" height="5" rx="2.5" fill="#64748B" />
      <rect x="115" y="112" width="74" height="6" rx="3" fill="#475569" />
      <rect x="122" y="118" width="4" height="28" fill="#334155" />
      <rect x="178" y="118" width="4" height="28" fill="#334155" />
      <path d="M136 98H158L161 114H138L136 98Z" fill="var(--auth-dark-accent, #0F172A)" />
      <path d="M155 113L168 128L162 132L148 115" fill="var(--auth-dark-accent, #0F172A)" />
      <path d="M135 76C135 72 151 72 152 76L156 99H135L135 76Z" fill="#F59E0B" />
      <circle cx="143" cy="64" r="7.5" fill="#7C4A32" />
      <path d="M136 62C136 57 149 57 150 62" fill="#1E293B" />
      <path d="M148 79L161 85L168 80" stroke="#7C4A32" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="166" y="71" width="7" height="12" rx="1.5" fill="#1E293B" transform="rotate(-12 166 71)" />
    </svg>
  );
}
