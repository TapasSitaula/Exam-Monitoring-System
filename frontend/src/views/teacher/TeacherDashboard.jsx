import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import axiosInstance from '../../axios';
import PageContainer from '../../components/container/PageContainer';
import { useGetExamsQuery } from '../../slices/examApiSlice';
import { useGetMyGroupsQuery } from '../../slices/groupApiSlice';
import { useGetResourcesQuery } from '../../slices/resourceApiSlice';

const DashboardMetric = ({ label, value, detail }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Typography color="text.secondary">{label}</Typography>
      <Typography variant="h3" fontWeight={700} sx={{ my: 1 }}>{value}</Typography>
      <Typography variant="body2" color="text.secondary">{detail}</Typography>
    </CardContent>
  </Card>
);

const TeacherDashboard = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const hasAccess = Boolean(userInfo?.universityId) && userInfo?.status === 'active';
  const { data: exams = [], isLoading: examsLoading, isError: examsError } = useGetExamsQuery(
    undefined,
    { skip: !hasAccess },
  );
  const { data: resources = [], isLoading: resourcesLoading } = useGetResourcesQuery(
    undefined,
    { skip: !hasAccess },
  );
  const { data: groups = {} } = useGetMyGroupsQuery(undefined, {
    skip: !hasAccess,
  });
  const [results, setResults] = useState([]);
  const [resultsError, setResultsError] = useState('');
  const [resultsLoading, setResultsLoading] = useState(false);

  useEffect(() => {
    if (!hasAccess) {
      setResults([]);
      return undefined;
    }

    let active = true;
    const fetchResults = async () => {
      try {
        setResultsLoading(true);
        setResultsError('');
        const { data } = await axiosInstance.get('/api/users/results/all', {
          withCredentials: true,
        });
        if (active) setResults(data.data || []);
      } catch (error) {
        if (active) {
          setResultsError(
            error.response?.data?.message || 'Performance highlights could not be loaded.',
          );
        }
      } finally {
        if (active) setResultsLoading(false);
      }
    };

    fetchResults();
    const intervalId = window.setInterval(fetchResults, 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [hasAccess]);

  const completedResults = results.filter((result) => result.submittedAt);
  const averageScore = completedResults.length
    ? (
      completedResults.reduce((sum, result) => sum + Number(result.percentage || 0), 0) /
      completedResults.length
    ).toFixed(1)
    : '—';
  const topPerformers = useMemo(
    () => [...completedResults]
      .sort((first, second) => Number(second.percentage || 0) - Number(first.percentage || 0))
      .slice(0, 5),
    [completedResults],
  );

  return (
    <PageContainer title="Teacher Dashboard" description="Your teaching overview">
      {!userInfo?.universityId && (
        <Alert
          severity={userInfo?.status === 'pending' ? 'info' : 'warning'}
          sx={{ mb: 3 }}
          action={userInfo?.status === 'pending' ? null : (
            <Button component={Link} to="/join-university">Teacher groups</Button>
          )}
        >
          {userInfo?.status === 'pending'
            ? 'Your teacher account is awaiting administrator approval and teacher-group assignment.'
            : 'Ask an administrator to assign your account to a teacher group.'}
        </Alert>
      )}
      {!hasAccess ? null : (
        <Stack spacing={3}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <DashboardMetric label="Exams" value={exams.length} detail="Assigned to your sections" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <DashboardMetric label="Resources" value={resources.length} detail="Shared with your sections" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <DashboardMetric label="Submissions" value={completedResults.length} detail="Student attempts submitted" />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <DashboardMetric
                label="Average score"
                value={`${averageScore}${averageScore === '—' ? '' : '%'}`}
                detail="Across submitted attempts"
              />
            </Grid>
          </Grid>

          <Card>
            <CardContent>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} mb={2}>
                <Box>
                  <Typography variant="h5" fontWeight={700}>Exam overview</Typography>
                  <Typography color="text.secondary">Exams assigned to your teaching sections.</Typography>
                </Box>
                <Button component={Link} to="/create-exam" variant="contained">Create exam</Button>
              </Stack>
              {examsLoading ? <CircularProgress size={24} /> : examsError ? (
                <Alert severity="error">Exams could not be loaded.</Alert>
              ) : exams.length === 0 ? (
                <Typography color="text.secondary">No exams have been created for your sections yet.</Typography>
              ) : (
                <Stack spacing={1.5}>
                  {exams.slice(0, 5).map((exam) => (
                    <Stack
                      key={exam._id}
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      spacing={1}
                      sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                    >
                      <Box>
                        <Typography fontWeight={600}>{exam.examName}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {exam.examType || 'Exam'} · {exam.studentGroupNames?.join(', ') || 'Assigned sections'}
                        </Typography>
                      </Box>
                      <Button component={Link} to="/exam-log" size="small">View exam logs</Button>
                    </Stack>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" mb={2}>
                    <Typography variant="h5" fontWeight={700}>Performance highlights</Typography>
                    <Button component={Link} to="/exam-log">View results</Button>
                  </Stack>
                  {resultsLoading ? <CircularProgress size={24} /> : resultsError ? (
                    <Alert severity="error">{resultsError}</Alert>
                  ) : topPerformers.length === 0 ? (
                    <Typography color="text.secondary">Submitted results will appear here.</Typography>
                  ) : (
                    <Stack spacing={1.5}>
                      {topPerformers.map((result) => (
                        <Stack
                          key={result._id}
                          direction="row"
                          justifyContent="space-between"
                          spacing={2}
                          sx={{ p: 1.5, bgcolor: '#E8F5E9', borderRadius: 1 }}
                        >
                          <Box minWidth={0}>
                            <Typography fontWeight={600} noWrap>{result.userId?.name || 'Student'}</Typography>
                            <Typography variant="body2" color="text.secondary" noWrap>
                              {result.examName}
                            </Typography>
                          </Box>
                          <Chip
                            label={`${Number(result.percentage || 0).toFixed(1)}%`}
                            color="success"
                          />
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" mb={2}>
                    <Typography variant="h5" fontWeight={700}>Shared resources</Typography>
                    <Button component={Link} to="/resources">Manage resources</Button>
                  </Stack>
                  {resourcesLoading ? <CircularProgress size={24} /> : resources.length === 0 ? (
                    <Typography color="text.secondary">No resources are shared with your sections yet.</Typography>
                  ) : (
                    <Stack spacing={1.5}>
                      {resources.slice(0, 5).map((resource) => (
                        <Box key={resource._id} sx={{ p: 1.5, bgcolor: '#E8F5E9', borderRadius: 1 }}>
                          <Typography fontWeight={600}>{resource.title}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {resource.studentGroupName || 'Section'}
                            {resource.description ? ` · ${resource.description}` : ''}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <Card>
            <CardContent>
              <Typography variant="h5" fontWeight={700}>Your teaching groups</Typography>
              <Typography color="text.secondary" mb={1}>
                {groups.teacherGroups?.length || 0} assigned teacher group(s),{' '}
                {groups.studentGroups?.length || 0} section(s).
              </Typography>
              <Button component={Link} to="/teacher-groups">Manage groups</Button>
            </CardContent>
          </Card>
        </Stack>
      )}
    </PageContainer>
  );
};

export default TeacherDashboard;
