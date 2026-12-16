
# Exam Monitoring System

The current frontend is limited to administrator and teacher experiences. Student signup, exam-taking, results, and section-joining pages have been removed; the backend and student records remain unchanged.

## Proctoring features

- Face enrollment at registration and face matching during exams. Sign-in uses the account identifier and password; it does not request camera access.
- Webcam object detection for people, phones, books, and laptops, with recorded violation screenshots.
- Exam-tab and window-focus change logging. Tab switches do not trigger screenshots or screen recording.
- Consent-based exam evidence recording. After the student checks the consent box and selects the ExamMonitor browser tab in the browser sharing prompt, the app records that tab and microphone audio. The resulting ZIP contains the WebM recording, monitoring events, and saved screenshots, and is stored in MongoDB GridFS for teacher download.
- Basic audio-activity timestamps based on sound level. This does not identify a speaker, transcribe speech, or detect technical phrases; no voice-identification model is included.
- The camera is visibly on during an exam and camera-based monitoring requires student consent. Recorded monitoring violations deduct 5 fairness points each.
- Existing Python, JavaScript, and Java code execution/compilation support.
- Teacher exam logs, alerts, screenshots, and downloadable evidence ZIPs.

Recording and camera/microphone permissions are controlled by the browser. Evidence capture requires a secure browser context (localhost or HTTPS), a compatible browser, and explicit student consent. The app cannot silently record arbitrary windows.

## Administrator, universities, and groups

1. Set a private, long random `ADMIN_BOOTSTRAP_KEY` in `backend/.env`. Do not commit or share the value.
2. Start the backend and open `/auth/admin-register` to create the first administrator. Admin signup requires face enrollment, selfie capture, and consent. The first admin is activated using the protected bootstrap key; additional admins remain pending until an existing admin approves them. Use `/auth/admin-login` for administrator sign-ins.
3. In Admin > Universities, create each university and its signup code. Codes are stored as hashes and are only shown when created or rotated.
4. Teachers select the Teacher role at signup and enter the shared university code created by an administrator. Their accounts remain pending until an administrator assigns them to a university-scoped teacher group in Admin > Teacher groups. Assignment activates the account; no separate teacher invitation code is generated.
5. After approval, teachers sign in with their email and password, create student sections, and choose each section's join code. Student onboarding and exam access remain backend capabilities; their frontend is currently removed.
6. Teachers assign exams, resources, and MCQ questions to their sections. Exam end times are calculated from the start time plus duration. Existing exam records without a section assignment stay inaccessible until an administrator assigns them from Admin > Legacy exams.
7. Exam, result, monitoring, evidence, and resource access is restricted to assigned sections. An inactive university's members cannot access its data.

Administrators can manage teacher and student accounts and universities, create and approve additional administrators, and browse paginated sign-in/activity, exam-progress, submission, and monitoring logs. Admins can trigger a one-time password reset that is sent to the user's notifications; they cannot view existing passwords. Passwords are stored as hashes and face descriptors are never displayed. Teachers can monitor exam progress and use the profile directory to view and give feedback to peers who share an approved section.

## MongoDB Atlas collections

The application defines its fields with Mongoose models. MongoDB is schemaless, so an empty collection has no fixed columns; Atlas infers visible fields as documents are inserted. The primary collections are:

- `users`: identity, hashed password, role/status, face enrollment, and `universityId`.
- `universities`: name, hashed signup code, code hint, active status, and creator.
- `teachergroups`: university-scoped teacher groups and their administrator creator.
- `teachergroupmemberships`: teacher/group/university references and approval status.
- `studentgroups`: teacher-group/university references, section name, and hashed reusable join code.
- `studentgroupmemberships`: student/section references and pending/approved/blocked membership status.
- `exams`: exam settings, dates, `examId`, `createdBy`, `universityId`, and assigned `studentGroupIds`.
- `questions`: question/options and `examId`.
- `results`: answers, scores, submission state, user/exam references, and `universityId`.
- `examprogresses`: per-attempt answered-question counts and status used for live teacher monitoring.
- `useractivities`: teacher/student account and exam activity history shown in the admin dashboard.
- `profilefeedbacks`: section-peer ratings and written feedback.
- `cheatinglogs`: monitoring counts/events, attempt identifiers, and `universityId`.
- `evidencefiles`: GridFS file reference, exam/attempt/student metadata, and `universityId`.
- `codingquestions`: coding prompt, submissions, teacher/exam references, and `universityId`.
- `notifications`: user-scoped invitation, approval, exam, submission, and resource updates.
- `resources`: section-scoped links and file metadata. Uploaded files are stored in the `learningResources` GridFS bucket.

To create any missing collections and add the indexes declared by those models, set `MONGO_URL` to the Atlas URI for the `exammonitor` database and `USE_IN_MEMORY_DB=false` in `backend/.env`, then run `npm run db:setup` from the project root. The script inserts no documents and does not drop collections. It replaces only the legacy non-sparse teacher invitation-code index with a sparse unique index so approved teacher-group memberships no longer require a generated invitation code; no membership data is removed. It creates unique indexes for account emails, university code hashes, exam IDs, and evidence file IDs, plus tenant/query indexes. Unique-index creation can fail if existing data contains duplicates; resolve those duplicates before retrying. Evidence GridFS storage collections are created by MongoDB on the first evidence upload.

## Teacher and student onboarding

Teachers use their administrator-provided university code during signup. An administrator approves and assigns each teacher to a teacher group; approval appears in Notifications. Teachers then use **Teacher Groups** to create sections, set or rotate section codes, and approve join requests. Each student can join only one section. Students use **Join Section** to request membership and **Resources** to access materials shared with their approved section. Teachers can add or edit an exam's MCQ questions before its start time from **Create Exam**. The Activity panel in Admin includes paginated logs; teacher exam logs show active progress.

## Running locally

Install Node.js and npm, then open a terminal in the project root (the directory containing this README and the root `package.json`):

```powershell
npm install
npm install --prefix frontend
```

### Run both services together

From the project root, run:

```powershell
npm run dev
```

### Run the backend and frontend separately

Open two terminals:

1. In the first terminal, stay in the project root and start the backend:

   ```powershell
   npm run server
   ```

2. In the second terminal, switch to the `frontend` directory and start the frontend:

   ```powershell
   cd frontend
   npm start
   ```

Open the frontend at [http://localhost:3000](http://localhost:3000); the backend listens at [http://localhost:5000](http://localhost:5000). Press Ctrl+C in each terminal to stop its service.

The development server uses temporary in-memory MongoDB when `MONGO_URL` is unset, and data is lost when the server stops. For persistent data, configure a reachable `MONGO_URL` in `backend/.env` and set `USE_IN_MEMORY_DB=false`.
