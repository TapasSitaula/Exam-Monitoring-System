import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import { setCredentials } from '../../slices/authSlice';
import {
  useGetMyGroupsQuery,
  useJoinStudentGroupMutation,
} from '../../slices/groupApiSlice';

const StudentGroupsPage = () => {
  const [code, setCode] = useState('');
  const userInfo = useSelector((state) => state.auth.userInfo);
  const dispatch = useDispatch();
  const { data = {}, isLoading, refetch } = useGetMyGroupsQuery(undefined, {
    pollingInterval: 20000,
    refetchOnFocus: true,
  });
  const [joinGroup, { isLoading: isJoining }] = useJoinStudentGroupMutation();
  const memberships = data.memberships || [];

  useEffect(() => {
    if (memberships.some((membership) => membership.status === 'approved') && userInfo?.status === 'pending') {
      dispatch(setCredentials({ ...userInfo, status: 'active' }));
    }
  }, [dispatch, memberships, userInfo]);

  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await joinGroup({ code }).unwrap();
      if (result.universityId) {
        dispatch(setCredentials({ ...userInfo, universityId: result.universityId }));
      }
      setCode('');
      toast.success(result.message);
      refetch();
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to join this section.');
    }
  };

  return (
    <PageContainer title="Student sections" description="Join a teacher's section">
      <Stack spacing={3} sx={{ maxWidth: 820, mx: 'auto', mt: 3 }}>
        <Card>
          <CardContent>
            <Stack component="form" spacing={2} onSubmit={submit}>
              <Typography variant="h4">Join a student section</Typography>
              <Alert severity="info">
                Enter the section code from your teacher. Your access starts after the teacher approves your request.
              </Alert>
              <TextField
                label="Section code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                required
                autoComplete="off"
              />
              <Button type="submit" variant="contained" disabled={isJoining || !code.trim()}>
                {isJoining ? 'Sending request...' : 'Request to join'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>My sections</Typography>
            {isLoading ? <Typography>Loading sections...</Typography> : memberships.length === 0 ? (
              <Typography color="text.secondary">You have not requested to join a section yet.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {memberships.map((membership) => (
                  <Stack
                    key={membership._id}
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                    sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Stack>
                      <Typography fontWeight={600}>{membership.group?.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {membership.group?.teacherGroupName}
                      </Typography>
                    </Stack>
                    <Chip
                      label={membership.status === 'approved' ? 'Approved' : 'Awaiting teacher approval'}
                      color={membership.status === 'approved' ? 'success' : 'warning'}
                    />
                  </Stack>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Stack>
    </PageContainer>
  );
};

export default StudentGroupsPage;
