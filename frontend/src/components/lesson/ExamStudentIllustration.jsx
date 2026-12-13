import React from 'react';

/**
 * Exam adaptation of the LearnAfrica sign-in StudentIllustration.
 * Keeps the same compact vector language, student character, palette and
 * desk proportions while changing the activity to writing an examination.
 */
export default function ExamStudentIllustration({ className = 'h-auto w-full max-w-[210px]' }) {
  return (
    <svg className={className} viewBox="0 0 260 165" fill="none" role="img" aria-label="Student writing an examination">
      <ellipse cx="130" cy="148" rx="95" ry="7" fill="var(--auth-illustration-shadow, #e2e8f0)" />
      <rect x="44" y="42" width="76" height="94" rx="10" fill="var(--auth-card-outer, #16A34A)" />
      <rect x="48" y="46" width="68" height="86" rx="8" fill="var(--auth-card-inner, #22C55E)" />
      <rect x="58" y="57" width="48" height="62" rx="5" fill="#F0FDF4" />
      <path d="M67 70H96M67 79H96M67 88H90" stroke="#86A98D" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M67 101L73 107L84 94" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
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
      <path d="M148 79L161 85L169 95" stroke="#7C4A32" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M166 94L180 104" stroke="#7C4A32" strokeWidth="4" strokeLinecap="round" />
      <path d="M177 102L188 91" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M169 98L187 111L180 119L162 105Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M173 104L182 111M170 108L179 115" stroke="#86A98D" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
