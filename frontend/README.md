# LearnAfrica — Frontend

React + Vite application. The website that students, instructors, and admins see.

## File Structure

```
frontend/
├── src/
│   ├── main.jsx                    ← App entry point
│   ├── App.jsx                     ← Routes
│   ├── index.css                   ← Global styles
│   ├── context/
│   │   ├── AuthContext.jsx         ← Login state, JWT, WebSocket
│   │   └── ThemeContext.jsx        ← Dark/light mode
│   ├── layouts/                    ← Page wrapper components
│   ├── components/                 ← Reusable UI components
│   └── pages/                      ← One folder per page
│       ├── Auth/                   ← Login, Signup, Onboarding
│       ├── Courses/                ← Course list, Course detail
│       ├── Dashboard/              ← Student dashboard
│       ├── Instructor/             ← Instructor pages
│       ├── Admin/                  ← Admin panel
│       ├── Lessons/                ← Lesson viewer
│       ├── Quiz/                   ← Quiz pages
│       └── Landing/                ← Homepage
├── index.html
├── package.json
├── vite.config.js                  ← Build config + dev proxy
├── vercel.json                     ← Vercel SPA routing
└── .env.example                    ← Environment variable template
```

## Local Development

**Step 1 — Install Node.js dependencies**
```bash
cd frontend
npm install
```

**Step 2 — Create your .env.local file**
```bash
cp .env.example .env.local
```
For local development, set:
```
VITE_API_URL=
```
Leave `VITE_API_URL` empty — Vite will proxy API calls to `localhost:5000` automatically.

**Step 3 — Start the dev server**
```bash
npm run dev
```
The app is now running at `http://localhost:5173`

Make sure the backend is also running (`python run.py`) before using the app.

## Build for Production

```bash
npm run build
```
This creates a `dist/` folder with the compiled app. Vercel runs this automatically.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| VITE_API_URL | Production only | Your Render backend URL |
| VITE_SITE_URL | Recommended | Public frontend URL used for generated site links and metadata |
| VITE_GOOGLE_CLIENT_ID | Optional | Public Google OAuth client ID for the frontend sign-in button |

Supabase is accessed by the backend. Do not add Supabase service credentials or database keys to the frontend.


## Education-aware student experience

The signup flow distinguishes tertiary/university, SHS and independent learners.
University learners provide their institution, academic year, programme, level and
index number. SHS learners provide their school, academic year, form and class.
University/SHS learners must review their details and explicitly confirm their
accuracy before signup. This is a learner acknowledgement, not a third-party
school database verification. Independent learners are exempt.

After signup, academic records are presented in the student Profile. Institution,
programme, level/form, class and academic year are admin-managed; the university
index number has its own permitted update flow. The registration year is an
account-creation date used for administrative context, not the current academic
year displayed as the student's academic period.

## Admin education management

- `pages/Admin/EducationManagement.jsx` manages institutions and their academic
  structures.
- `pages/Admin/AcademicProgression.jsx` supports academic-year setup, progression
  configuration, eligible-student preview and individual include/exclude choices.
- Progression is an explicit admin-reviewed action; it does not reset course
  enrolments, lesson progress, payments or certificates.

## Instructor course audiences and transfers

Course creation and editing default to **all learners**. Instructors may optionally
restrict a course to selected institutions and academic groups (forms, classes,
programmes or levels). The backend remains authoritative for audience eligibility.

`pages/Instructor/CourseTransfersPage.jsx` handles course ownership transfer
requests. Approved transfers preserve course identity, academic audience settings,
student enrolments and progress, while retaining original-owner and transfer
history.

## Shared form controls

Common branded controls live in `src/components/common/`:

- `BrandedSelect.jsx` for themed selection menus.
- `SearchableMultiSelect.jsx` for multi-value selection.
- `BrandedDatePicker.jsx` for date selection.
- `TimePicker.jsx` for time selection.

Use these shared components rather than introducing unstyled native dropdowns
for app-specific selection fields. Keep menus usable within the mobile viewport.

For backend schema, API, backup and restore details, see
[`backend/README.md`](../backend/README.md) and the root
[`README.md`](../README.md).
