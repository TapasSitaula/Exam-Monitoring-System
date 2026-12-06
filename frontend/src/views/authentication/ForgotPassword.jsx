import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import FaceVerificationCapture from './FaceVerificationCapture';
import {
  useResetPasswordMutation,
  useVerifyFaceForPasswordResetMutation,
} from '../../slices/usersApiSlice';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verifyFace, { isLoading: isVerifyingFace }] = useVerifyFaceForPasswordResetMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();

  useEffect(() => {
    if (location.state?.resetToken) setResetToken(location.state.resetToken);
  }, [location.state]);

  const handleVerifyFace = async () => {
    if (!faceDescriptor) {
      toast.error('Capture your enrolled face to continue.');
      return;
    }
    try {
      const response = await verifyFace({ faceDescriptor }).unwrap();
      setResetToken(response.resetToken);
      toast.success(response.message);
    } catch (error) {
      toast.error(error?.data?.message || error.error || 'Face verification failed.');
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      toast.error('Use at least 8 characters for your new password.');
      return;
    }
    try {
      const response = await resetPassword({ resetToken, password }).unwrap();
      toast.success(response.message);
      navigate('/auth/login');
    } catch (error) {
      toast.error(error?.data?.message || error.error || 'Could not reset your password.');
    }
  };

  return (
    <PageContainer title="Reset Password" description="Recover your Exam Monitoring System account">
      <Box
        sx={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          p: { xs: 2, sm: 4 },
          background: 'linear-gradient(145deg, rgba(12, 116, 106, 0.08), transparent 55%), #F4F7F6',
        }}
      >
        <Card sx={{ width: '100%', maxWidth: 480, animation: 'app-surface-enter 360ms ease-out both' }}>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h4" component="h1" mb={1}>
              Reset your password
            </Typography>
            <Typography color="text.secondary" mb={3}>
              {resetToken
                ? 'Your administrator sent a one-time reset authorization. Choose a new password.'
                : 'Verify your identity using the face enrolled on your account.'}
            </Typography>

            {!resetToken ? (
              <Stack spacing={2}>
                <FaceVerificationCapture onCapture={setFaceDescriptor} disabled={isVerifyingFace} />
                {faceDescriptor && <Alert severity="success">Face captured. Verify to continue.</Alert>}
                <Button
                  variant="contained"
                  onClick={handleVerifyFace}
                  disabled={isVerifyingFace || !faceDescriptor}
                >
                  {isVerifyingFace ? 'Verifying…' : 'Verify face'}
                </Button>
              </Stack>
            ) : (
              <Stack component="form" spacing={2} onSubmit={handleReset}>
                <Alert severity="success">
                  This password reset authorization expires shortly and can only be used once.
                </Alert>
                <TextField
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  inputProps={{ minLength: 8, maxLength: 128 }}
                  required
                  fullWidth
                />
                <TextField
                  label="Confirm new password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  inputProps={{ minLength: 8, maxLength: 128 }}
                  required
                  fullWidth
                />
                <Button type="submit" variant="contained" disabled={isResetting}>
                  {isResetting ? 'Resetting…' : 'Reset password'}
                </Button>
                <Button type="button" variant="text" onClick={() => setResetToken('')}>
                  Verify face again
                </Button>
              </Stack>
            )}

            <Typography component={Link} to="/auth/login" display="block" mt={3} textAlign="center">
              Back to sign in
            </Typography>
          </CardContent>
        </Card>
      </Box>
    </PageContainer>
  );
};

export default ForgotPassword;