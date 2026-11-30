/**
 * Custom lesson registry.
 *
 * Maps a stable string key (stored in the database as `component_key`) to a
 * React component + a human-readable label shown in the instructor UI.
 *
 * Every component listed here MUST accept these props:
 *   - student: { id, name, email, avatar, role, ... }
 *   - lesson:  { id, title, order, is_final, component_key, ... }
 *
 * Adding a new custom page over time is a 3-step frontend-only change:
 *   1. Create the component file in this folder
 *   2. Import it below
 *   3. Add an entry to `customLessonRegistry` with a unique key + label
 *
 * No database migration is needed — only the string key is stored server-side.
 */
import HowToStudyGuide from './HowToStudyGuide';
import CourseWelcome   from './CourseWelcome';
import LearningRoadmap from './LearningRoadmap';
import CppWelcomeLesson from './CppWelcomeLesson';
import CppStructureIntroLesson from './CppStructureIntroLesson';
import CppVariablesLesson from './CppVariablesLesson';
import CppDataTypesLesson from './CppDataTypesLesson';
import CppOperatorsLesson from './CppOperatorsLesson';
import CppBasicIOLesson from './CppBasicIOLesson';
import CppCalculatorExerciseLesson from './CppCalculatorExerciseLesson';
import CppConditionalsLesson from './CppConditionalsLesson';
import CppFinalProjectLesson from './CppFinalProjectLesson';
import ProfessionalComputingLesson from './ProfessionalComputingLesson';
import CppTextbookLesson from './CppTextbookLesson';



export const customLessonRegistry = {
  'how-to-study': {
    label: 'How to Get the Most Out of This Course',
    component: HowToStudyGuide,
  },
  'course-welcome': {
    label: 'Course Welcome Page',
    component: CourseWelcome,
  },
  'learning-roadmap': {
    label: 'Learning Roadmap (What\'s Ahead)',
    component: LearningRoadmap,
  },
  'cpp-beginner-welcome': {
  label: 'C++ Beginner: Welcome',
  component: CppWelcomeLesson,
  },
  'cpp-structure-intro': {
    label: 'C++: Anatomy of a Program',
    component: CppStructureIntroLesson,
  },
  'cpp-variables': {
    label: 'C++: Variables',
    component: CppVariablesLesson,
  },
  'cpp-data-types': {
    label: 'C++: Fundamental Data Types',
    component: CppDataTypesLesson,
  },
  'cpp-operators': {
    label: 'C++: Operators',
    component: CppOperatorsLesson,
  },
  'cpp-basic-io': {
    label: 'C++: Basic Input & Output',
    component: CppBasicIOLesson,
  },
  'cpp-calculator-exercise': {
    label: 'C++: Guided Exercise — Calculator',
    component: CppCalculatorExerciseLesson,
  },
  'cpp-conditionals': {
    label: 'C++: Conditionals (if/else/switch)',
    component: CppConditionalsLesson,
  },
  ...Object.fromEntries(Array.from({ length: 11 }, (_, index) => {
    const number = index + 1;
    const suffix = String(number).padStart(2, '0');
    const labels = [
      'An Overview of Ethics', 'Ethics for IT Workers and IT Users', 'Computer and Internet Crime', 'Privacy', 'Freedom of Expression', 'Intellectual Property and Copyright', 'Software Development', 'Impact of Information Technology on Productivity and Quality of Life', 'Social Networking', 'Ethics of IT Organisations', 'Ghana Data Protection Act, 2012 (Act 843)'
    ];
    return ['professional-computing-' + suffix, { label: 'Professional Computing ' + suffix + ': ' + labels[index], component: ProfessionalComputingLesson }];
  })),
  'cpp-lesson-01-introduction-setup': {
    label: 'C++ Textbook · 01 · Introduction and Development Setup',
    component: CppTextbookLesson,
  },
  'cpp-lesson-02-variables-data-types': {
    label: 'C++ Textbook · 02 · Variables and Data Types',
    component: CppTextbookLesson,
  },
  'cpp-lesson-03-strings-math': {
    label: 'C++ Textbook · 03 · Strings and Mathematical Operations',
    component: CppTextbookLesson,
  },
  'cpp-lesson-04-user-input-projects': {
    label: 'C++ Textbook · 04 · User Input and Beginner Projects',
    component: CppTextbookLesson,
  },
  'cpp-lesson-05-arrays': {
    label: 'C++ Textbook · 05 · Introduction to Arrays',
    component: CppTextbookLesson,
  },
  'cpp-lesson-06-functions': {
    label: 'C++ Textbook · 06 · Functions and Return Statements',
    component: CppTextbookLesson,
  },
  'cpp-lesson-07-if-else': {
    label: 'C++ Textbook · 07 · If, Else and Else-if Statements',
    component: CppTextbookLesson,
  },
  'cpp-lesson-08-switch-calculator': {
    label: 'C++ Textbook · 08 · Switch Statements and Calculator',
    component: CppTextbookLesson,
  },
  'cpp-lesson-09-while-loops': {
    label: 'C++ Textbook · 09 · While Loops and Guessing Game',
    component: CppTextbookLesson,
  },
  'cpp-lesson-10-for-loops': {
    label: 'C++ Textbook · 10 · For Loops and Exponent Functions',
    component: CppTextbookLesson,
  },
  'cpp-lesson-11-two-dimensional-arrays': {
    label: 'C++ Textbook · 11 · Two-Dimensional Arrays and Nested Loops',
    component: CppTextbookLesson,
  },
  'cpp-lesson-12-comments-pointers': {
    label: 'C++ Textbook · 12 · Code Comments and Pointers',
    component: CppTextbookLesson,
  },
  'cpp-lesson-13-classes-objects': {
    label: 'C++ Textbook · 13 · Classes and Objects',
    component: CppTextbookLesson,
  },
  'cpp-lesson-14-constructors': {
    label: 'C++ Textbook · 14 · Constructors and Object Functions',
    component: CppTextbookLesson,
  },
  'cpp-lesson-15-getters-setters': {
    label: 'C++ Textbook · 15 · Getters and Setters',
    component: CppTextbookLesson,
  },
  'cpp-lesson-16-inheritance': {
    label: 'C++ Textbook · 16 · Inheritance',
    component: CppTextbookLesson,
  },
  'cpp-final-project-guessing-game': {
    label: 'C++: Final Project — Guessing Game',
    component: CppFinalProjectLesson,
  },
};

/**
 * Look up a component by its key. Returns null if the key is unknown
 * (e.g. the key existed in an older version of the registry).
 */
export function getCustomLesson(key) {
  if (!key) return null;
  return customLessonRegistry[key] || null;
}

/**
 * Array shape convenient for populating a <select> in the instructor UI.
 */
export function listCustomLessons() {
  return Object.entries(customLessonRegistry).map(([key, entry]) => ({
    key,
    label: entry.label,
  }));
}
