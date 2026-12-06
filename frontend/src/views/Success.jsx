import React from 'react';
import { Alert, Box, Button, Chip, Container, Stack, Typography } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';

const Success = () => {
  const { state: fairness } = useLocation();
  const hasFairnessResult = Number.isFinite(fairness?.fairScore);
  const passed = fairness?.examStatus === 'passed';

  return (
    <Box
      display="flex"
      flexDirection="column"
      minHeight="100svh"
      px={2}
      py={4}
      textAlign="center"
      justifyContent="center"
    >
      <Container maxWidth="sm">
        <Stack spacing={2.5} alignItems="center">
          <Typography component="h1" variant="h3">
            {passed ? 'Congratulations! You passed.' : hasFairnessResult ? 'Exam submitted' : 'Submission complete'}
          </Typography>
          {hasFairnessResult ? (
            <>
              <Chip
                label={`Fairness points: ${fairness.fairScore}/100`}
                color={passed ? 'success' : 'error'}
              />
              <Alert severity={passed ? 'success' : 'error'} sx={{ width: '100%', textAlign: 'left' }}>
                {passed
                  ? 'Your exam met the academic and fairness requirements.'
                  : fairness.failureReason || 'Your exam did not meet the required pass score.'}
              </Alert>
              {fairness.fairnessBreakdown?.length > 0 && (
                <Box sx={{ width: '100%', textAlign: 'left' }}>
                  <Typography variant="subtitle1" fontWeight={700} mb={1}>
                    Recorded rule violations
                  </Typography>
                  {fairness.fairnessBreakdown.map((item) => (
                    <Typography key={item.key} variant="body2" color="text.secondary">
                      {item.rule}: {item.count} × -10 ({item.pointsLost} points)
                    </Typography>
                  ))}
                </Box>
              )}
            </>
          ) : (
            <Typography variant="body1" color="text.secondary">
              Your submission has been recorded.
            </Typography>
          )}
          <Button color="primary" variant="contained" component={Link} to="/exam" disableElevation>
            Return to exams
          </Button>
        </Stack>
      </Container>
    </Box>
  );
};

export default Success;
