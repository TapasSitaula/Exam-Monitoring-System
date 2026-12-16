import React, { useEffect, useState } from 'react';
import { Grid, Box, Card, Typography, Stack } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import PageContainer from '../../components/container/PageContainer';
import AuthRegister from './auth/AuthRegister';
import { useFormik } from 'formik';
import * as yup from 'yup';

import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useRegisterMutation } from './../../slices/usersApiSlice';
import { Fade } from '@mui/material';
import { setCredentials } from './../../slices/authSlice';
import Loader from './Loader';
import { getCountryCallingCode } from 'react-phone-number-input';
import { IconShieldCheck } from '@tabler/icons-react';

const userValidationSchema = yup.object({
  name: yup.string().min(2).max(25).required('Please enter your name'),
  email: yup.string('Enter your email').email('Enter a valid email').required('Email is required'),
  country: yup.string().notRequired(),
  phoneNumber: yup
    .string()
    .test('valid-phone-number', 'Enter a valid phone number (min 8 digits)', (value) =>
      Boolean(value && value.replace(/[\s().-]/g, '').length >= 8),
    )
    .required('Phone number is required'),
  password: yup
    .string('Enter your password')
    .min(8, 'Password must be at least 8 characters')
    .required('Password is required'),
  confirm_password: yup
    .string()
    .required('Confirm Password is required')
    .oneOf([yup.ref('password'), null], 'Password must match'),
  role: yup.string().oneOf(['teacher'], 'Invalid role').required('Role is required'),
  universityCode: yup.string().trim().required('University signup code is required'),
  teacherId: yup.string().trim().required('Teacher ID is required'),
});
const initialUserValues = {
  name: '',
  email: '',
  country: '',
  phoneNumber: '',
  password: '',
  confirm_password: '',
  role: 'teacher',
  universityCode: '',
  teacherId: '',
};

const Register = () => {
  const formik = useFormik({
    initialValues: initialUserValues,
    validationSchema: userValidationSchema,
    onSubmit: (values, action) => {
      handleSubmit(values);
    },
  });

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [register, { isLoading }] = useRegisterMutation();
  const [faceEnrollment, setFaceEnrollment] = useState(null);

  const { userInfo } = useSelector((state) => state.auth);

  useEffect(() => {
    if (userInfo) {
      navigate('/');
    }
  }, [navigate, userInfo]);

  const handleSubmit = async ({
    name,
    email,
    country,
    phoneNumber,
    password,
    confirm_password,
    role,
    universityCode,
    teacherId,
  }) => {
    if (!Array.isArray(faceEnrollment?.descriptor) || faceEnrollment.descriptor.length !== 128) {
      toast.error('Complete face enrollment before creating your account.');
      return;
    }
    if (password !== confirm_password) {
      toast.error('Passwords do not match');
      return;
    }

    const countryCode = country ? `+${getCountryCallingCode(country)}` : '';
    const normalizedPhoneNumber = (() => {
      const rawDigits = String(phoneNumber || '').replace(/[^\d+]/g, '');
      if (!rawDigits) return phoneNumber;
      const callingCodeDigits = countryCode.replace(/\D/g, '');
      if (
        countryCode &&
        !rawDigits.startsWith('+') &&
        !rawDigits.startsWith(callingCodeDigits)
      ) {
        return `${countryCode}${rawDigits.replace(/^\+/, '')}`;
      }
      return rawDigits;
    })();

    try {
      const payload = {
        name,
        email,
        phoneNumber: normalizedPhoneNumber,
        countryCode,
        password,
        role,
        universityCode: universityCode.trim(),
        teacherId,
        faceDescriptor: faceEnrollment.descriptor,
        facePhotoUrl: faceEnrollment.photoUrl || '',
      };
      const res = await register(payload).unwrap();
      formik.resetForm();
      setFaceEnrollment(null);

      if (res.status === 'pending') {
        toast.success(
          'Registration submitted. An administrator must approve your account and assign you to a teacher group.',
        );
        navigate('/auth/login');
        return;
      }

      dispatch(setCredentials({ ...res }));
      navigate('/auth/login');
    } catch (err) {
      const message =
        err?.data?.message ||
        (err?.status === 'PARSING_ERROR'
          ? 'The backend returned an invalid response. Check that the backend is running and connected to MongoDB.'
          : err?.status === 'FETCH_ERROR'
            ? 'Cannot reach the backend. Check that the backend is running.'
            : err?.error || 'Account registration failed.');
      toast.error(message);
    }
  };

  return (
    <PageContainer title="Register" description="this is Register page">
      <Box
        sx={{
          minHeight: '100vh',
          position: 'relative',
          isolation: 'isolate',
          p: { xs: 0, md: 3 },
          bgcolor: '#F7F8FC',
          background:
            'radial-gradient(circle at 8% 18%, rgba(59,130,246,.16), transparent 28%), radial-gradient(circle at 92% 78%, rgba(99,102,241,.14), transparent 30%), #F7F8FC',
          '&::before': {
            content: '""',
            position: 'absolute',
            zIndex: 0,
            pointerEvents: 'none',
            width: { xs: 260, md: 520 },
            height: { xs: 260, md: 520 },
            right: { xs: -130, md: '5%' },
            top: { xs: 40, md: '12%' },
            borderRadius: '50%',
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,.92), rgba(129,140,248,.58) 19%, rgba(79,70,229,.2) 48%, rgba(79,70,229,0) 72%)',
            boxShadow: 'inset -28px -34px 72px rgba(49,46,129,.17), 0 38px 100px rgba(79,70,229,.15)',
            transform: 'perspective(900px) rotateX(22deg) rotateY(24deg)',
            animation: 'register-orb-float 16s ease-in-out infinite',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            zIndex: 0,
            inset: 0,
            pointerEvents: 'none',
            opacity: 0.32,
            backgroundImage:
              'linear-gradient(rgba(49,46,129,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(49,46,129,.05) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'linear-gradient(135deg, black, transparent 78%)',
          },
          '@keyframes register-orb-float': {
            '0%, 100%': { transform: 'perspective(900px) translate3d(0, 0, 0) rotateX(22deg) rotateY(24deg)' },
            '50%': { transform: 'perspective(900px) translate3d(-18px, 16px, 0) rotateX(30deg) rotateY(14deg)' },
          },
        }}
      >
        <Grid
          container
          sx={{
            position: 'relative',
            zIndex: 1,
            minHeight: '100vh',
            maxWidth: 1440,
            mx: 'auto',
            overflow: 'hidden',
            borderRadius: { xs: 0, md: 2 },
            boxShadow: { xs: 'none', md: '0 24px 80px rgba(30,41,59,.14)' },
            bgcolor: 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Grid
            item
            xs={12}
            md={5}
            sx={{
              minHeight: { xs: 180, md: '100vh' },
              display: 'flex',
              alignItems: 'flex-end',
              position: 'relative',
              overflow: 'hidden',
              p: { xs: 3, sm: 5, md: 6 },
              color: '#ffffff',
              backgroundColor: '#071a52',
              backgroundImage:
                'radial-gradient(ellipse at 50% 35%, rgba(12,104,224,.44), transparent 58%), linear-gradient(145deg, #102d91, #07184e 75%)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              '&:after': {
                content: '""',
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage:
                  'linear-gradient(rgba(93,187,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(93,187,255,.09) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              },
            }}
          >
            <Box
              sx={{
                position: 'absolute',
                top: { xs: 24, md: 48 },
                left: { xs: 24, sm: 40, md: 48 },
                zIndex: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
              }}
            >
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'rgba(255,255,255,.14)',
                  border: '1px solid rgba(255,255,255,.22)',
                  backdropFilter: 'blur(8px)',
                }}
              >
                <IconShieldCheck size={24} stroke={1.8} />
              </Box>
              <Typography sx={{ fontWeight: 700, letterSpacing: '0.02em' }}>
                EXAMMONITOR
              </Typography>
            </Box>

            <Box
              sx={{
                position: 'static',
                width: '100%',
                maxWidth: 470,
                pb: { xs: 0, md: 2 },
              }}
            >
              <Box
                sx={{
                  display: { xs: 'none', md: 'block' },
                  position: 'absolute',
                  left: '50%',
                  top: '34%',
                  transform: 'translate(-50%, -50%)',
                  width: { md: 330, lg: 370 },
                  height: { md: 290, lg: 325 },
                  filter: 'drop-shadow(0 18px 30px rgba(0,8,40,.35))',
                }}
              >
                <svg
                  viewBox="0 0 380 330"
                  width="100%"
                  height="100%"
                  fill="none"
                  aria-hidden="true"
                  style={{ position: 'absolute', inset: 0 }}
                >
                  <defs>
                    <linearGradient id="screenGlass" x1="112" y1="75" x2="264" y2="222">
                      <stop stopColor="#E8FCFF" />
                      <stop offset="1" stopColor="#82D9FF" />
                    </linearGradient>
                    <linearGradient id="laptopBody" x1="95" y1="195" x2="280" y2="275">
                      <stop stopColor="#E7FAFF" />
                      <stop offset="1" stopColor="#69BDF6" />
                    </linearGradient>
                    <linearGradient id="shieldFill" x1="35" y1="100" x2="120" y2="220">
                      <stop stopColor="#8DEAFF" />
                      <stop offset="1" stopColor="#3279E8" />
                    </linearGradient>
                    <filter id="blueGlow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="7" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path d="M36 55V20H55" stroke="#35C9FF" strokeWidth="2" opacity=".8" />
                  <path d="M305 38V70H333V95" stroke="#35C9FF" strokeWidth="2" opacity=".7" />
                  <path d="M35 250H67V275" stroke="#35C9FF" strokeWidth="2" opacity=".65" />
                  <circle cx="55" cy="20" r="4" fill="#6DEBFF" filter="url(#blueGlow)" />
                  <circle cx="333" cy="95" r="4" fill="#6DEBFF" filter="url(#blueGlow)" />

                  <path d="M31 112L71 88L113 101L106 155C102 184 84 204 68 214C50 204 34 184 30 155L25 118Z" fill="#062E88" stroke="#9AF3FF" strokeWidth="4" />
                  <path d="M39 119L70 101L101 111L96 153C93 174 80 190 68 198C55 190 44 175 41 153L39 119Z" fill="url(#shieldFill)" />
                  <path d="M52 149L65 162L88 133" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />

                  <path d="M119 69L275 91L264 207L106 185L119 69Z" fill="#0C367F" stroke="#B8F4FF" strokeWidth="5" />
                  <path d="M128 81L263 100L254 190L117 171L128 81Z" fill="url(#screenGlass)" />
                  <path d="M128 81L263 100L260 122L125 103L128 81Z" fill="#174B9A" />
                  <circle cx="138" cy="92" r="3" fill="#6FE9FF" />
                  <circle cx="148" cy="94" r="3" fill="#6FE9FF" opacity=".7" />
                  <rect x="137" y="116" width="66" height="8" rx="4" fill="#3780C2" opacity=".8" />
                  <rect x="137" y="132" width="91" height="5" rx="2.5" fill="#5EA6D2" opacity=".7" />
                  <rect x="137" y="143" width="76" height="5" rx="2.5" fill="#5EA6D2" opacity=".7" />
                  <rect x="137" y="154" width="51" height="5" rx="2.5" fill="#5EA6D2" opacity=".7" />
                  <circle cx="237" cy="143" r="18" fill="#A9E9FF" />
                  <circle cx="237" cy="137" r="7" fill="#4B8BC2" />
                  <path d="M223 157C226 147 248 147 251 157" fill="#4B8BC2" />

                  <path d="M106 185L264 207L299 229L144 259L65 222L106 185Z" fill="url(#laptopBody)" stroke="#D8FAFF" strokeWidth="4" strokeLinejoin="round" />
                  <path d="M106 185L264 207L299 229L144 259L65 222L106 185Z" fill="url(#laptopBody)" opacity=".75" />
                  <path d="M130 198L236 213L204 235L98 219L130 198Z" fill="#85CFFF" stroke="#D8FAFF" strokeWidth="2" />
                  <path d="M155 225L201 232" stroke="#E8FCFF" strokeWidth="3" strokeLinecap="round" />

                  <path d="M286 76L309 67L332 79L330 98L307 107L284 95Z" fill="#1C559F" stroke="#A9EDFF" strokeWidth="3" />
                  <circle cx="308" cy="87" r="8" fill="#071C55" stroke="#8BEAFF" strokeWidth="3" />
                  <path d="M292 74L287 63L304 68" stroke="#A9EDFF" strokeWidth="3" strokeLinejoin="round" />

                  <circle cx="80" cy="265" r="24" fill="#1262AC" stroke="#A8F0FF" strokeWidth="4" />
                  <circle cx="80" cy="265" r="14" stroke="#D5FAFF" strokeWidth="3" />
                  <path d="M98 282L120 300" stroke="#A8F0FF" strokeWidth="8" strokeLinecap="round" />
                  <circle cx="33" cy="73" r="3" fill="#68E7FF" filter="url(#blueGlow)" />
                  <circle cx="334" cy="245" r="4" fill="#68E7FF" filter="url(#blueGlow)" />
                </svg>
              </Box>

              <Box
                sx={{
                  position: 'absolute',
                  left: { xs: 24, sm: 40, md: 34 },
                  top: '63%',
                  zIndex: 2,
                  maxWidth: 360,
                  transform: 'translateY(-50%)',
                }}
              >
                <Typography
                  component="h2"
                  sx={{
                    fontSize: { xs: 22, md: 28 },
                    lineHeight: 1.15,
                    fontWeight: 700,
                    textShadow: '0 2px 14px rgba(0,10,50,.25)',
                  }}
                >
                  Securing integrity,
                  <br />
                  ensuring excellence.
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 2 }}>
                  {['AI-Proctored', 'Face Verification', 'Secure & Fair'].map((feature) => (
                    <Box
                      key={feature}
                      sx={{
                        px: 1.1,
                        py: 0.65,
                        borderRadius: 1.25,
                        bgcolor: 'rgba(213,240,255,.13)',
                        border: '1px solid rgba(213,240,255,.22)',
                        color: 'rgba(255,255,255,.92)',
                        fontSize: 12,
                        fontWeight: 500,
                        backdropFilter: 'blur(8px)',
                      }}
                    >
                      {feature}
                    </Box>
                  ))}
                </Stack>
              </Box>

              <Typography
                component="h1"
                sx={{
                  fontSize: { xs: 28, md: 42 },
                  lineHeight: 1.08,
                  fontWeight: 700,
                  maxWidth: 440,
                  textShadow: '0 2px 14px rgba(0,10,50,.25)',
                }}
              >
                Exam Monitoring System
              </Typography>
              <Typography variant="body1" sx={{ mt: 2, color: 'rgba(255,255,255,0.78)' }}>
                Assessment begins with confidence.
              </Typography>
              <Box
                sx={{
                  width: 54,
                  height: 4,
                  mt: 3,
                  borderRadius: 1,
                  bgcolor: '#A5B4FC',
                }}
              />
            </Box>
          </Grid>
          <Grid
            item
            xs={12}
            md={7}
            display="flex"
            justifyContent="center"
            alignItems="flex-start"
            sx={{
              px: { xs: 2, sm: 5, md: 6, lg: 8 },
              py: { xs: 3, sm: 5, md: 7 },
              bgcolor: '#f7f9fa',
            }}
          >
            <Card
              elevation={0}
              sx={{
                p: { xs: 2.5, sm: 4 },
                width: '100%',
                maxWidth: 620,
                border: '1px solid rgba(18, 59, 69, 0.10)',
                borderRadius: 2,
                boxShadow: '0 12px 40px rgba(18, 59, 69, 0.07)',
                animation: 'register-enter 500ms ease-out both',
                '@keyframes register-enter': {
                  from: { opacity: 0, transform: 'translateY(12px)' },
                  to: { opacity: 1, transform: 'translateY(0)' },
                },
                transform: 'perspective(1400px) rotateY(1deg)',
                transition: 'transform 320ms ease, box-shadow 320ms ease',
                '&:hover': {
                  transform: 'perspective(1400px) translateY(-3px) rotateY(0deg)',
                  boxShadow: '0 20px 55px rgba(18, 59, 69, 0.12)',
                },
              }}
            >
              <Typography variant="h4" component="h2" fontWeight={700} mb={0.5}>
                Create your account
              </Typography>
              <Fade in>
                <Box>
                  <AuthRegister
                    formik={formik}
                    faceEnrollment={faceEnrollment}
                    onEnrollmentChange={setFaceEnrollment}
                    isSubmitting={isLoading}
                    subtext={
                      <Typography variant="subtitle1" textAlign="center" color="textSecondary" mb={1}>
                        Enter your teacher account details.
                      </Typography>
                    }
                    subtitle={
                      <Stack direction="row" justifyContent="center" spacing={1} mt={3}>
                        <Typography color="textSecondary" variant="h6" fontWeight="400">
                          Already have an Account?
                        </Typography>
                        <Typography
                          component={Link}
                          to="/auth/login"
                          fontWeight="500"
                          sx={{
                            textDecoration: 'none',
                            color: 'primary.main',
                          }}
                        >
                          Sign In
                        </Typography>
                        {isLoading && <Loader />}
                      </Stack>
                    }
                  />
                </Box>
              </Fade>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};
export default Register;
