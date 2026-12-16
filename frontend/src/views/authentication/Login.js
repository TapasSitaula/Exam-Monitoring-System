import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Card, Stack, Typography } from '@mui/material';

import PageContainer from '../../components/container/PageContainer';
import AuthLogin from './auth/AuthLogin';

import { useFormik } from 'formik';
import * as yup from 'yup';

import { useDispatch, useSelector } from 'react-redux';

import {
  useAdminLoginMutation,
  useLoginMutation,
  useLogoutMutation,
} from './../../slices/usersApiSlice';

import { logout, setCredentials } from './../../slices/authSlice';
import { toast } from 'react-toastify';
import Loader from './Loader';

const userValidationSchema = yup.object({
  email: yup.string().required('Email or phone number is required'),
  password: yup
    .string('Enter your password')
    .min(8, 'Password must be at least 8 characters')
    .required('Password is required'),
});
const initialUserValues = {
  email: '',
  password: '',
};

const Login = ({ adminPortal = false }) => {
  const formik = useFormik({
    initialValues: initialUserValues,
    validationSchema: userValidationSchema,
    onSubmit: (values, action) => {
      handleSubmit(values);
    },
  });

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [login, { isLoading }] = useLoginMutation();
  const [adminLogin, { isLoading: isAdminLoading }] = useAdminLoginMutation();
  const [logoutUser] = useLogoutMutation();
  const isSubmitting = isLoading || isAdminLoading;

  const { userInfo } = useSelector((state) => state.auth);

  useEffect(() => {
    if (userInfo?.role === 'student') {
      dispatch(logout());
      toast.info('Student access is not available in this version. Sign in with a teacher account.');
      return;
    }
    if (userInfo) {
      navigate(userInfo.role === 'admin' ? '/admin' : '/dashboard');
    }
  }, [adminPortal, dispatch, navigate, userInfo]);

  const handleSubmit = async ({ email, password }) => {
    try {
      const loginRequest = adminPortal ? adminLogin : login;
      const res = await loginRequest({ identifier: email, password }).unwrap();

      if (!adminPortal && res.role === 'student') {
        await logoutUser().unwrap();
        toast.error('Student access has been removed. Please sign in with a teacher account.');
        return;
      }

      dispatch(setCredentials({ ...res }));
      formik.resetForm();

      if (adminPortal) {
        navigate('/admin');
        return;
      }

      const redirectLocation = JSON.parse(localStorage.getItem('redirectLocation'));
      if (redirectLocation) {
        localStorage.removeItem('redirectLocation');
        navigate(redirectLocation.pathname);
      } else {
        navigate('/');
      }
    } catch (err) {
      toast.error(err?.data?.message || err.error);
    }
  };

  return (
    <PageContainer title="Login" description="this is Login page">
      <Box
        sx={{
          minHeight: '100svh',
          width: '100%',
          boxSizing: 'border-box',
          display: 'grid',
          placeItems: 'center',
          position: 'relative',
          overflow: 'hidden',
          isolation: 'isolate',
          px: { xs: 2, sm: 3 },
          py: 3,
          background:
            'radial-gradient(circle at 18% 12%, rgba(99,102,241,.18), transparent 24%), radial-gradient(circle at 82% 88%, rgba(79,70,229,.12), transparent 28%), #F7F8FC',
          '&::before': {
            content: '""',
            position: 'absolute',
            zIndex: 0,
            pointerEvents: 'none',
            width: { xs: 260, md: 480 },
            height: { xs: 260, md: 480 },
            top: { xs: -100, md: -150 },
            left: { xs: -100, md: '8%' },
            borderRadius: '48% 52% 62% 38% / 42% 38% 62% 58%',
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,.95), rgba(165,180,252,.72) 18%, rgba(99,102,241,.28) 46%, rgba(79,70,229,0) 72%)',
            boxShadow: 'inset -25px -30px 70px rgba(49,46,129,.16), 0 35px 90px rgba(79,70,229,.16)',
            transform: 'perspective(900px) rotateX(24deg) rotateY(-22deg)',
            animation: 'auth-sphere-float 14s ease-in-out infinite',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            zIndex: 0,
            inset: 0,
            pointerEvents: 'none',
            opacity: 0.4,
            backgroundImage:
              'linear-gradient(rgba(79,70,229,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(79,70,229,.045) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
            maskImage: 'linear-gradient(to bottom, black, transparent 92%)',
          },
          '@keyframes auth-sphere-float': {
            '0%, 100%': { transform: 'perspective(900px) translate3d(0, 0, 0) rotateX(24deg) rotateY(-22deg)' },
            '50%': { transform: 'perspective(900px) translate3d(18px, -16px, 0) rotateX(30deg) rotateY(-12deg)' },
          },
        }}
      >
        <Card
          elevation={0}
          sx={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            maxWidth: 980,
            minHeight: { xs: 'auto', md: 620 },
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            overflow: 'hidden',
            border: adminPortal ? '1px solid rgba(217, 168, 76, .25)' : '1px solid rgba(79,70,229,.10)',
            borderRadius: 4,
            boxShadow: adminPortal
              ? '0 26px 78px rgba(18, 30, 48, .24)'
              : '0 24px 70px rgba(30,41,59,.14)',
            transform: 'perspective(1400px) rotateY(-1deg)',
            transition: 'transform 320ms ease, box-shadow 320ms ease',
            '&:hover': { transform: 'perspective(1400px) translateY(-3px) rotateY(0deg)' },
          }}
        >
          <Box
            sx={{
              display: { xs: 'none', md: 'flex' },
              flexDirection: 'column',
              justifyContent: 'center',
              p: 6,
              color: '#fff',
              background: adminPortal
                ? 'linear-gradient(145deg, #16263d, #0d1728 78%), radial-gradient(circle at 20% 20%, rgba(217,168,76,.18), transparent 34%)'
                : 'linear-gradient(145deg, rgba(79,70,229,.98), rgba(67,56,202,.94)), radial-gradient(circle at 20% 20%, rgba(255,255,255,.18), transparent 30%)',
            }}
          >
            <Typography variant="overline" sx={{ letterSpacing: 2, color: adminPortal ? '#e5c27b' : 'rgba(255,255,255,.7)' }}>
              {adminPortal ? 'ADMINISTRATOR PORTAL' : 'EXAM MONITORING'}
            </Typography>
            <Typography variant="h3" sx={{ maxWidth: 390, lineHeight: 1.12, color: '#fff' }}>
            {adminPortal ? 'Secure university administration' : 'Secure AI proctoring for modern assessments'}
            </Typography>
            <Typography sx={{ mt: 2, maxWidth: 390, color: 'rgba(255,255,255,.78)' }}>
              {adminPortal
                ? 'Manage universities, accounts, approvals, and exam activity from a protected workspace.'
                : 'Identity verification, live monitoring, and transparent integrity reports for every exam.'}
            </Typography>
          </Box>
          <Box sx={{ p: { xs: 3, sm: 5 }, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <Box display="flex" alignItems="center" justifyContent="center">
                <Typography
                  variant="h5"
                  component="h1"
                  style={{
                    fontWeight: 'bold',
                    color: adminPortal ? '#9a6b16' : '#3730A3',
                    margin: '0 0 28px',
                    textAlign: 'center',
                  }}
                >
                  Exam Monitoring System
                </Typography>
              </Box>
              <AuthLogin
                formik={formik}
                adminPortal={adminPortal}
                subtext={
                  <Typography variant="subtitle1" textAlign="center" color="textSecondary" mb={1}>
                    {adminPortal ? 'ADMINISTRATOR SIGN IN' : 'CONDUCT SECURE ONLINE EXAMS NOW'}
                  </Typography>
                }
                subtitle={
                  <Stack direction="row" spacing={1} justifyContent="center" mt={3}>
                    {adminPortal ? (
                      <>
                        <Typography color="textSecondary" variant="h6" fontWeight="500">
                          Need initial setup?
                        </Typography>
                        <Typography
                          component={Link}
                          to="/auth/admin-register"
                          fontWeight="500"
                          sx={{ textDecoration: 'none', color: 'primary.main' }}
                        >
                          Register first admin
                        </Typography>
                        <Typography
                          component={Link}
                          to="/auth/login"
                          fontWeight="500"
                          sx={{ textDecoration: 'none', color: 'primary.main', ml: 1 }}
                        >
                          Back to teacher login
                        </Typography>
                      </>
                    ) : (
                      <>
                        <Typography color="textSecondary" variant="h6" fontWeight="500">
                          New to Exam Monitoring System?
                        </Typography>
                        <Typography
                          component={Link}
                          to="/auth/register"
                          fontWeight="500"
                          sx={{ textDecoration: 'none', color: 'primary.main' }}
                        >
                          Create an account
                        </Typography>
                        <Typography
                          component={Link}
                          to="/auth/admin-login"
                          fontWeight="500"
                          sx={{ textDecoration: 'none', color: 'primary.main', ml: 1 }}
                        >
                          Admin login
                        </Typography>
                      </>
                    )}
                    {isSubmitting && <Loader />}
                  </Stack>
                }
              />
          </Box>
        </Card>
      </Box>
    </PageContainer>
  );
};

export default Login;
