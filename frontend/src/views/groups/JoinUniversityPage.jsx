import React from 'react';
import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import PageContainer from '../../components/container/PageContainer';

const JoinUniversityPage = () => {
  const userInfo = useSelector((state) => state.auth.userInfo);
  const isTeacher = userInfo?.role === 'teacher';

  return (
    <PageContainer title="Teacher university access" description="Use your university signup code">
      <Card sx={{ maxWidth: 620, mx: 'auto', mt: 4 }}>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h4">Teacher university access</Typography>
            <Alert severity="info">
              Enter the shared university code provided by your administrator when you sign up as a teacher.
              A separate invitation code is not generated.
            </Alert>
            {isTeacher ? (
              <>
                <Alert severity="warning">
                  Your administrator must approve your account and assign you to a teacher group before you can
                  manage sections.
                </Alert>
                <Button component={Link} to="/teacher-groups" variant="contained">
                  Go to teacher groups
                </Button>
              </>
            ) : (
              <Button component={Link} to="/auth/register" variant="contained">
                Create a teacher account
              </Button>
            )}
          </Stack>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default JoinUniversityPage;
