import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import { setCredentials } from '../../slices/authSlice';
import { useJoinUniversityMutation } from '../../slices/groupApiSlice';

const JoinUniversityPage = () => {
  const [code, setCode] = useState('');
  const [joinUniversity, { isLoading }] = useJoinUniversityMutation();
  const userInfo = useSelector((state) => state.auth.userInfo);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.code) setCode(location.state.code);
  }, [location.state]);

  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await joinUniversity({ code }).unwrap();
      dispatch(setCredentials({ ...userInfo, ...result }));
      toast.success(result.message);
      navigate('/teacher-groups');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to join the university.');
    }
  };

  return (
    <PageContainer title="Join university" description="Join your assigned university">
      <Card sx={{ maxWidth: 620, mx: 'auto', mt: 4 }}>
        <CardContent>
          <Stack component="form" spacing={2} onSubmit={submit}>
            <Typography variant="h4">Join your university</Typography>
            <Alert severity="info">
              Your administrator sends a personal, one-time invitation code in Notifications.
            </Alert>
            <TextField
              label="University invitation code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              autoComplete="off"
            />
            <Button type="submit" variant="contained" disabled={isLoading || !code.trim()}>
              {isLoading ? 'Joining...' : 'Join university'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default JoinUniversityPage;
