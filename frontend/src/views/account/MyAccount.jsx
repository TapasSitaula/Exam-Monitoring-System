import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Grid, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import { useGetProfileQuery, useUpdateUserMutation } from '../../slices/usersApiSlice';
import { setCredentials } from '../../slices/authSlice';
import axiosInstance from '../../axios';
import PersonalInfoCard from './components/PersonalInfoCard';
import ExamInfoCard from './components/ExamInfoCard';
import AdminOverviewCard from './components/AdminOverviewCard';
import AccountSkeleton from './components/AccountSkeleton';
import { normalizeName, validateName } from './utils';

const MyAccount = () => {
  const dispatch = useDispatch();
  const { userInfo } = useSelector((state) => state.auth);

  const {
    data: profile,
    isLoading,
    isError,
    error: profileError,
    refetch: refetchProfile,
  } = useGetProfileQuery();

  const [updateProfile, { isLoading: isSaving }] = useUpdateUserMutation();

  // Edit-mode state (only the full name is editable).
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Pre-fill the name field whenever the profile arrives or is refreshed.
  useEffect(() => {
    if (profile?.name) setName(profile.name);
  }, [profile?.name]);

  const startEditing = () => {
    setEditing(true);
    setName(profile?.name || '');
    setError('');
  };

  const cancelEditing = useCallback(() => {
    setEditing(false);
    setName(profile?.name || '');
    setError('');
  }, [profile?.name]);

  const handleNameChange = (e) => {
    const value = e.target.value;
    setName(value);
    // Re-validate live once an error has already been surfaced.
    if (error) setError(validateName(value));
  };

  const handleNameBlur = () => {
    setError(validateName(name));
  };

  const handleSave = async () => {
    const validationError = validateName(name);
    setError(validationError);
    if (validationError) return;

    try {
      const res = await updateProfile({ name: normalizeName(name) }).unwrap();
      // Keep the user logged in and the stored identity in sync.
      dispatch(setCredentials({ ...userInfo, ...res }));
      toast.success('Profile updated successfully');
      // The mutation invalidates the 'User' tag, so the displayed
      // profile data is automatically refreshed from the server.
      setEditing(false);
    } catch (err) {
      toast.error(err?.data?.message || err.error || 'Failed to update profile');
    }
  };

  const handlePhotoSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!supportedImageTypes.includes(file.type.toLowerCase())) {
      toast.error('Choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile pictures must be 5 MB or smaller.');
      return;
    }

    setIsUploadingPhoto(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const response = await axiosInstance.post('/api/users/profile/photo', formData, {
        withCredentials: true,
        timeout: 30_000,
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      const res = response.data;
      dispatch(setCredentials({ ...userInfo, ...res }));
      toast.success('Profile picture updated');
    } catch (err) {
      console.error('Profile picture upload failed:', err);
      toast.error(
        err?.response?.data?.message ||
          (err.code === 'ECONNABORTED'
            ? 'The upload timed out. Try a smaller image or try again.'
            : err.message) ||
          'Profile picture upload failed. Please try again.',
      );
    } finally {
      setIsUploadingPhoto(false);
      setUploadProgress(0);
    }
  };

  if (isLoading) {
    return (
      <PageContainer title="My Account" description="My Account page">
        <AccountSkeleton />
      </PageContainer>
    );
  }

  if (isError || !profile) {
    return (
      <PageContainer title="My Account" description="My Account page">
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => refetchProfile()}>
              Retry
            </Button>
          }
        >
          {profileError?.data?.message ||
            'Your profile could not be loaded. Check your connection or sign in again.'}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="My Account" description="My Account page">
      <Box sx={{ mt: 2 }}>
        <Typography variant="h3" fontWeight={700} mb={3}>
          My Account
        </Typography>

        <Grid container spacing={3}>
          <Grid item xs={12} lg={7}>
            <PersonalInfoCard
              profile={profile}
              isUploadingPhoto={isUploadingPhoto}
              uploadProgress={uploadProgress}
              onPhotoSelect={handlePhotoSelect}
              editing={editing}
              name={name}
              error={error}
              isSaving={isSaving}
              onNameChange={handleNameChange}
              onNameBlur={handleNameBlur}
              onStartEdit={startEditing}
              onCancelEdit={cancelEditing}
              onSave={handleSave}
            />
          </Grid>
          <Grid item xs={12} lg={5}>
            {userInfo?.role === 'admin' ? <AdminOverviewCard /> : <ExamInfoCard profile={profile} />}
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};

export default MyAccount;
