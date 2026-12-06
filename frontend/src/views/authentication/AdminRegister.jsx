import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { Alert, Box, Button, Card, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import { useAdminBootstrapMutation } from '../../slices/adminApiSlice';
import SelfieEnrollment from './SelfieEnrollment';

const validationSchema = yup.object({
  name: yup.string().min(2).max(50).required('Name is required'),
  email: yup.string().trim().email('Enter a valid email address').required('Email is required'),
  password: yup.string().min(12, 'Use at least 12 characters').max(128).required('Password is required'),
  bootstrapKey: yup.string().required('Protected admin setup key is required'),
});

const AdminRegister = () => {
  const navigate = useNavigate();
  const [faceEnrollment, setFaceEnrollment] = useState(null);
  const [faceConsent, setFaceConsent] = useState(false);
  const [bootstrapAdmin, { isLoading }] = useAdminBootstrapMutation();
  const formik = useFormik({
    initialValues: { name: '', email: '', password: '', bootstrapKey: '' },
    validationSchema,
    onSubmit: async (values) => {
      if (!faceEnrollment?.descriptor || !faceEnrollment.photoUrl || !faceConsent) {
        toast.error('Complete the face check, capture a selfie, and provide consent.');
        return;
      }
      try {
        await bootstrapAdmin({
          ...values,
          faceDescriptor: faceEnrollment.descriptor,
          faceReviewPhoto: faceEnrollment.photoUrl,
          faceEnrollmentConsent: true,
        }).unwrap();
        toast.success('Initial admin created. Sign in to continue.');
        navigate('/auth/admin-login');
      } catch (error) {
        toast.error(error?.data?.message || 'Admin setup failed.');
      }
    },
  });

  return (
    <PageContainer title="Admin Setup" description="Create the first protected administrator">
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: '#F7F8FC' }}>
        <Card sx={{ width: '100%', maxWidth: 520, p: { xs: 3, sm: 5 } }} elevation={2}>
          <Stack component="form" spacing={2} onSubmit={formik.handleSubmit}>
            <Typography variant="h4" fontWeight={700}>Initial admin setup</Typography>
            <Alert severity="warning">
              This form works only before the first admin is created and requires the secret
              ADMIN_BOOTSTRAP_KEY configured in backend/.env.
            </Alert>
            <Alert severity="info">
              The protected bootstrap key activates the first administrator because no reviewer exists yet.
              Later admin accounts require another administrator's selfie review.
            </Alert>
            {['name', 'email', 'password', 'bootstrapKey'].map((field) => (
              <TextField
                key={field}
                name={field}
                label={{
                  name: 'Full name',
                  email: 'Email',
                  password: 'Admin password (12+ characters)',
                  bootstrapKey: 'Protected setup key',
                }[field]}
                type={field === 'password' || field === 'bootstrapKey' ? 'password' : 'text'}
                value={formik.values[field]}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={Boolean(formik.touched[field] && formik.errors[field])}
                helperText={formik.touched[field] && formik.errors[field]}
                required
                fullWidth
              />
            ))}
            <SelfieEnrollment value={faceEnrollment} onChange={setFaceEnrollment} capturePhoto />
            <FormControlLabel
              control={<Checkbox checked={faceConsent} onChange={(event) => setFaceConsent(event.target.checked)} />}
              label="I consent to face enrollment and temporary selfie review for administrator setup."
            />
            <Button type="submit" variant="contained" disabled={isLoading}>
              {isLoading ? 'Creating admin...' : 'Create first admin'}
            </Button>
            <Typography component={Link} to="/auth/admin-login" textAlign="center">
              Back to admin sign in
            </Typography>
          </Stack>
        </Card>
      </Box>
    </PageContainer>
  );
};

export default AdminRegister;
