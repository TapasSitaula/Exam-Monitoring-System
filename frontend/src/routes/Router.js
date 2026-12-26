import React, { lazy } from 'react';
import { Navigate, Route, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';

const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const ExamLayout = Loadable(lazy(() => import('../layouts/full/ExamLayout')));
const HelpCenter = Loadable(lazy(() => import('../views/help/HelpCenter')));
const Error = Loadable(lazy(() => import('../views/authentication/Error')));
const Register = Loadable(lazy(() => import('../views/authentication/Register')));
const Login = Loadable(lazy(() => import('../views/authentication/Login')));
const ForgotPassword = Loadable(lazy(() => import('../views/authentication/ForgotPassword')));
const AdminRegister = Loadable(lazy(() => import('../views/authentication/AdminRegister')));
const AdminRoute = Loadable(lazy(() => import('../views/authentication/AdminRoute')));
const PrivateRoute = Loadable(lazy(() => import('../views/authentication/PrivateRoute')));
const TeacherRoute = Loadable(lazy(() => import('../views/authentication/TeacherRoute')));
const StudentRoute = Loadable(lazy(() => import('../views/authentication/StudentRoute')));
const MyAccount = Loadable(lazy(() => import('../views/account/MyAccount')));
const ChangePassword = Loadable(lazy(() => import('../views/account/ChangePassword')));
const CreateExamPage = Loadable(lazy(() => import('../views/teacher/CreateExamPage')));
const ExamLogPage = Loadable(lazy(() => import('../views/teacher/ExamLogPage')));
const RoleDashboard = Loadable(lazy(() => import('../components/RoleDashboard')));
const ExamDetails = Loadable(lazy(() => import('../views/student/ExamDetails')));
const CodeDetails = Loadable(lazy(() => import('../views/student/CodeDetails')));
const TestPage = Loadable(lazy(() => import('../views/student/TestPage')));
const Coder = Loadable(lazy(() => import('../views/student/Coder')));
const ResultPage = Loadable(lazy(() => import('../views/student/ResultPage')));
const TeacherGroupsPage = Loadable(lazy(() => import('../views/groups/TeacherGroupsPage')));
const JoinUniversityPage = Loadable(lazy(() => import('../views/groups/JoinUniversityPage')));
const ResourcesPage = Loadable(lazy(() => import('../views/groups/ResourcesPage')));
const ProfileDirectoryPage = Loadable(lazy(() => import('../views/profiles/ProfileDirectoryPage')));
const AdminDashboard = Loadable(lazy(() => import('../views/admin/AdminDashboard')));

const Router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<PrivateRoute />}>
        <Route path="/" element={<FullLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="help" element={<HelpCenter />} />
          <Route path="dashboard" element={<RoleDashboard />} />
          <Route path="exam" element={<RoleDashboard />} />
          <Route path="join-university" element={<JoinUniversityPage />} />
          <Route path="resources" element={<ResourcesPage />} />
          <Route path="profiles" element={<ProfileDirectoryPage />} />
          <Route element={<TeacherRoute />}>
            <Route path="create-exam" element={<CreateExamPage />} />
            <Route path="exam-log" element={<ExamLogPage />} />
            <Route path="teacher-groups" element={<TeacherGroupsPage />} />
          </Route>
          <Route element={<StudentRoute />}>
            <Route path="result" element={<ResultPage />} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="admin" element={<AdminDashboard />} />
          </Route>
          <Route path="/" element={<ExamLayout />}>
            <Route element={<StudentRoute />}>
              <Route path="exam/:examId" element={<ExamDetails />} />
              <Route path="exam/:examId/codedetails" element={<CodeDetails />} />
              <Route path="exam/:examId/:testId" element={<TestPage />} />
              <Route path="exam/:examId/code" element={<Coder />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="/user" element={<PrivateRoute />}>
        <Route element={<FullLayout />}>
          <Route path="account" element={<MyAccount />} />
          <Route path="change-password" element={<ChangePassword />} />
        </Route>
      </Route>

      <Route path="/auth" element={<BlankLayout />}>
        <Route path="404" element={<Error />} />
        <Route path="register" element={<Register />} />
        <Route path="login" element={<Login />} />
        <Route path="admin-login" element={<Login adminPortal />} />
        <Route path="admin-register" element={<AdminRegister />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </>,
  ),
);

export default Router;
