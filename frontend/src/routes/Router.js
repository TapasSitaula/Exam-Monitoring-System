import React, { lazy } from 'react';
import { Navigate, Route, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';

/* ***Layouts**** */
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));

/* ****Pages***** */
const HelpCenter = Loadable(lazy(() => import('../views/help/HelpCenter')));
//Auth Routes
const Error = Loadable(lazy(() => import('../views/authentication/Error')));
const Login = Loadable(lazy(() => import('../views/authentication/Login')));
const Register = Loadable(lazy(() => import('../views/authentication/Register')));
const AdminRegister = Loadable(lazy(() => import('../views/authentication/AdminRegister')));
const AdminRoute = Loadable(lazy(() => import('../views/authentication/AdminRoute')));

// Account Routes
const MyAccount = Loadable(lazy(() => import('../views/account/MyAccount')));
const ChangePassword = Loadable(lazy(() => import('../views/account/ChangePassword')));

const AdminDashboard = Loadable(lazy(() => import('./../views/admin/AdminDashboard')));
const PrivateRoute = Loadable(lazy(() => import('../views/authentication/PrivateRoute')));

const Router = createBrowserRouter(
  createRoutesFromElements(
    // Every router we create will now go in here as
    // they going to be child of our main App component
    <>
      {/* // Private Routes */}
      <Route path="" element={<PrivateRoute />}>
        {/* // Main layout */}
        <Route path="/" element={<FullLayout />}>
          <Route index={true} path="/" element={<Navigate to="/admin" />} />
          <Route path="/help" element={<HelpCenter />} />
          <Route path="" element={<AdminRoute />}>
            <Route path="/admin" exact={true} element={<AdminDashboard />} />
          </Route>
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
        <Route path="*" element={<Navigate to="/auth/admin-login" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </>,
  ),
);

export default Router;
