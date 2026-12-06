import React, { lazy } from 'react';
import { Navigate, Route, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import { useSelector } from 'react-redux';

/* ***Layouts**** */
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const ExamLayout = Loadable(lazy(() => import('../layouts/full/ExamLayout')));

/* ****Pages***** */
// const Dashboard = Loadable(lazy(() => import('../views/dashboard/Dashboard')));
const SamplePage = Loadable(lazy(() => import('../views/sample-page/SamplePage')));
const Success = Loadable(lazy(() => import('../views/Success')));
const HelpCenter = Loadable(lazy(() => import('../views/help/HelpCenter')));

// const Icons = Loadable(lazy(() => import('../views/icons/Icons')));
// const TypographyPage = Loadable(lazy(() => import('../views/utilities/TypographyPage')));
// const Shadow = Loadable(lazy(() => import('../views/utilities/Shadow')));
//Student Routes

const TestPage = Loadable(lazy(() => import('./../views/student/TestPage')));
const ExamPage = Loadable(lazy(() => import('./../views/student/ExamPage')));
const ExamDetails = Loadable(lazy(() => import('./../views/student/ExamDetails')));
const CodeDetails = Loadable(lazy(() => import('../views/student/CodeDetails')));
const ResultPage = Loadable(lazy(() => import('./../views/student/ResultPage')));
const Coder = Loadable(lazy(() => import('../views/student/Coder')));
//Auth Routes
const Error = Loadable(lazy(() => import('../views/authentication/Error')));
const Register = Loadable(lazy(() => import('../views/authentication/Register')));
const Login = Loadable(lazy(() => import('../views/authentication/Login')));
const ForgotPassword = Loadable(lazy(() => import('../views/authentication/ForgotPassword')));
const AdminRegister = Loadable(lazy(() => import('../views/authentication/AdminRegister')));
const AdminRoute = Loadable(lazy(() => import('../views/authentication/AdminRoute')));

// Account Routes
const MyAccount = Loadable(lazy(() => import('../views/account/MyAccount')));
const ChangePassword = Loadable(lazy(() => import('../views/account/ChangePassword')));

// Teacher Routes
const CreateExamPage = Loadable(lazy(() => import('./../views/teacher/CreateExamPage')));
const ExamLogPage = Loadable(lazy(() => import('./../views/teacher/ExamLogPage')));
const AdminDashboard = Loadable(lazy(() => import('./../views/admin/AdminDashboard')));
const PrivateRoute = Loadable(lazy(() => import('../views/authentication/PrivateRoute')));
const TeacherRoute = Loadable(lazy(() => import('../views/authentication/TeacherRoute')));
const JoinUniversityPage = Loadable(lazy(() => import('../views/groups/JoinUniversityPage')));
const StudentGroupsPage = Loadable(lazy(() => import('../views/groups/StudentGroupsPage')));
const TeacherGroupsPage = Loadable(lazy(() => import('../views/groups/TeacherGroupsPage')));
const ResourcesPage = Loadable(lazy(() => import('../views/groups/ResourcesPage')));
const ProfileDirectoryPage = Loadable(lazy(() => import('../views/profiles/ProfileDirectoryPage')));

const Router = createBrowserRouter(
  createRoutesFromElements(
    // Every router we create will now go in here as
    // they going to be child of our main App component
    <>
      {/* // Private Routes */}
      <Route path="" element={<PrivateRoute />}>
        {/* // Main layout */}
        <Route path="/" element={<FullLayout />}>
          <Route index={true} path="/" element={<Navigate to="/dashboard" />} />
          <Route path="/dashboard" exact={true} element={<ExamPage />} />
          <Route path="/sample-page" exact={true} element={<SamplePage />} />
          <Route path="/Success" exact={true} element={<Success />} />
          <Route path="/exam" exact={true} element={<ExamPage />} />
          <Route path="/result" exact={true} element={<ResultPage />} />
          <Route path="/help" element={<HelpCenter />} />
          <Route path="/join-university" element={<JoinUniversityPage />} />
          <Route path="/student-groups" element={<StudentGroupsPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/profiles" element={<ProfileDirectoryPage />} />
          <Route path="" element={<TeacherRoute />}>
            <Route path="/create-exam" exact={true} element={<CreateExamPage />} />
            <Route path="/exam-log" exact={true} element={<ExamLogPage />} />
            <Route path="/student-approvals" element={<Navigate to="/teacher-groups" replace />} />
            <Route path="/user-accounts" element={<Navigate to="/teacher-groups" replace />} />
            <Route path="/teacher-groups" exact={true} element={<TeacherGroupsPage />} />
          </Route>
          <Route path="" element={<AdminRoute />}>
            <Route path="/admin" exact={true} element={<AdminDashboard />} />
          </Route>
        </Route>
        <Route path="/" element={<ExamLayout />}>
          <Route path="exam/:examId" exact={true} element={<ExamDetails />} />
          <Route path="exam/:examId/codedetails" exact={true} element={<CodeDetails />} />
          <Route path="exam/:examId/:testId" exact={true} element={<TestPage />} />
          <Route path="exam/:examId/code" exact={true} element={<Coder />} />
        </Route>
      </Route>
      {/* User account routes (protected) */}
      <Route path="/user" element={<PrivateRoute />}>
        <Route path="" element={<FullLayout />}>
          <Route path="account" exact={true} element={<MyAccount />} />
          <Route path="change-password" exact={true} element={<ChangePassword />} />
        </Route>
      </Route>

      {/* Authentication layout */}
      <Route path="/auth" element={<BlankLayout />}>
        <Route path="404" element={<Error />} />
        <Route path="/auth/register" element={<Register />} />
        <Route path="/auth/login" element={<Login />} />
        <Route path="/auth/admin-login" element={<Login adminPortal />} />
        <Route path="/auth/admin-register" element={<AdminRegister />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        {/* <Route path="*" element={<Navigate to="/auth/404" />} /> */}
      </Route>
    </>,
  ),
);

export default Router;
