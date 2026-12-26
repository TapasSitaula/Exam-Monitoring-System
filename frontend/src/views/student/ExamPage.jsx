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
import ExamCard from './Components/ExamCard';

const DashboardMetric = ({ label, value, detail }) => (
  <Card sx={{ height: '100%' }}>
    <CardContent>
      <Typography color="text.secondary">{label}</Typography>
      <Typography variant="h3" fontWeight={700} sx={{ my: 1 }}>{value}</Typography>
      <Typography variant="body2" color="text.secondary">{detail}</Typography>
    </CardContent>
  </Card>
);

const ExamPage = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const isTeacher = userInfo?.role === 'teacher';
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
    skip: isTeacher && userInfo?.status === 'pending',
  });
  const [results, setResults] = useState([]);
  const [resultsError, setResultsError] = useState('');
  const [resultsLoading, setResultsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!hasAccess) {
      setResults([]);
      return () => { active = false; };
    }

    const fetchResults = async () => {
      try {
        setResultsLoading(true);
        setResultsError('');
        const endpoint = isTeacher ? '/api/users/results/all' : '/api/users/results/user';
        const { data } = await axiosInstance.get(endpoint, { withCredentials: true });
        if (active) setResults(data.data || []);
      } catch (error) {
        if (active) {
          setResultsError(error.response?.data?.message || 'Performance highlights could not be loaded.');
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
  }, [hasAccess, isTeacher]);

  const now = Date.now();
  const upcomingExams = useMemo(
    () => exams.filter((exam) => exam.liveDate && new Date(exam.liveDate).getTime() > now)
      .sort((a, b) => new Date(a.liveDate) - new Date(b.liveDate)),
    [exams, now],
  );
  const activeExams = useMemo(
    () => exams.filter((exam) => exam.liveDate && exam.deadDate &&
      now >= new Date(exam.liveDate).getTime() && now <= new Date(exam.deadDate).getTime()),
    [exams, now],
  );
  const completedResults = results.filter((result) => result.submittedAt);
  const averageScore = completedResults.length
    ? (completedResults.reduce((sum, result) => sum + Number(result.percentage || 0), 0) /
      completedResults.length).toFixed(1)
    : '—';
  const topPerformers = [...completedResults]
    .sort((a, b) => Number(b.percentage || 0) - Number(a.percentage || 0))
    .slice(0, 5);

  return (
    <PageContainer title={isTeacher ? 'Teacher Dashboard' : 'Student Dashboard'} description="Exam and learning highlights">
      {!userInfo?.universityId && (
        <Alert
          severity={userInfo?.status === 'pending' && isTeacher ? 'info' : 'warning'}
          sx={{ mb: 3 }}
          action={userInfo?.status === 'pending' && isTeacher ? null : (
            <Button component={Link} to={isTeacher ? '/join-university' : '/exam'}>
              {isTeacher ? 'Join university' : 'Join Exam'}
            </Button>
          )}
        >
          {isTeacher
            ? userInfo?.status === 'pending'
              ? 'Your teacher account is awaiting administrator approval. The university invitation will arrive in Notifications.'
              : 'Join your assigned university to see exams, resources, and student performance.'
            : 'Join a teacher section with its join code to access exams and shared resources.'}
        </Alert>
      )}
      {!hasAccess ? null : (
        <Stack spacing={3}>
          {isTeacher ? (
            <>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="All exams" value={exams.length} detail="Exams assigned to your sections" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Shared resources" value={resources.length} detail="Available to your sections" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Submissions" value={completedResults.length} detail="Submitted student attempts" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Average score" value={`${averageScore}${averageScore === '—' ? '' : '%'}`} detail="Across submitted attempts" />
                </Grid>
              </Grid>
              <Card>
                <CardContent>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} mb={2}>
                    <Box>
                      <Typography variant="h5" fontWeight={700}>Exam highlights</Typography>
                      <Typography color="text.secondary">Every exam assigned to your student sections.</Typography>
                    </Box>
                    <Button component={Link} to="/create-exam" variant="contained">Create exam</Button>
                  </Stack>
                  {examsLoading ? <CircularProgress size={24} /> : examsError ? (
                    <Alert severity="error">Exams could not be loaded.</Alert>
                  ) : exams.length === 0 ? (
                    <Typography color="text.secondary">No exams have been created for your sections yet.</Typography>
                  ) : (
                    <Grid container spacing={2}>
                      {exams.map((exam) => (
                        <Grid item xs={12} sm={6} md={4} key={exam._id}>
                          <ExamCard exam={exam} />
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </CardContent>
              </Card>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Card sx={{ height: '100%' }}>
                    <CardContent>
                      <Typography variant="h5" fontWeight={700} mb={2}>Student performance highlights</Typography>
                      {resultsLoading ? <CircularProgress size={24} /> : resultsError ? (
                        <Alert severity="error">{resultsError}</Alert>
                      ) : topPerformers.length === 0 ? (
                        <Typography color="text.secondary">Submitted results will appear here.</Typography>
                      ) : (
                        <Stack spacing={1.5}>
                          {topPerformers.map((result) => (
                            <Stack key={result._id} direction="row" justifyContent="space-between" spacing={2}
                              sx={{ p: 1.5, bgcolor: '#E8F5E9', borderRadius: 1 }}>
                              <Box minWidth={0}>
                                <Typography fontWeight={600} noWrap>{result.userId?.name || 'Student'}</Typography>
                                <Typography variant="body2" color="text.secondary" noWrap>{result.examName}</Typography>
                              </Box>
                              <Chip label={`${Number(result.percentage || 0).toFixed(1)}%`} color="success" />
                            </Stack>
                          ))}
                        </Stack>
                      )}
                      <Button component={Link} to="/result" sx={{ mt: 2 }}>View all results</Button>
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
                                {resource.studentGroupName || 'Section'}{resource.description ? ` · ${resource.description}` : ''}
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
                    {groups.teacherGroups?.length || 0} assigned teacher group(s), {groups.studentGroups?.length || 0} student section(s).
                  </Typography>
                  <Button component={Link} to="/teacher-groups">Manage sections</Button>
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Available exams" value={exams.length} detail="Assigned to your section" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Upcoming exams" value={upcomingExams.length} detail="Scheduled to start later" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Active now" value={activeExams.length} detail="Open for participation" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <DashboardMetric label="Published results" value={results.length} detail="Visible to you" />
                </Grid>
              </Grid>
              <Card>
                <CardContent>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} mb={2}>
                    <Box>
                      <Typography variant="h5" fontWeight={700}>Exam highlights</Typography>
                      <Typography color="text.secondary">Upcoming exams are listed first; select an open exam to begin.</Typography>
                    </Box>
                    <Button component={Link} to="/exam" variant="outlined">Join Exam</Button>
                  </Stack>
                  {examsLoading ? <CircularProgress size={24} /> : examsError ? (
                    <Alert severity="error">Exams could not be loaded.</Alert>
                  ) : exams.length === 0 ? (
                    <Typography color="text.secondary">Your teacher has not assigned any exams yet.</Typography>
                  ) : (
                    <Grid container spacing={2}>
                      {[...upcomingExams, ...exams.filter((exam) => !upcomingExams.includes(exam))].map((exam) => (
                        <Grid item xs={12} sm={6} md={4} key={exam._id}>
                          <ExamCard exam={exam} />
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </CardContent>
              </Card>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                  width: '100%',
                  alignItems: 'stretch',
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Card sx={{ height: '100%' }}>
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" mb={2}>
                        <Typography variant="h5" fontWeight={700}>Shared resources</Typography>
                        <Button component={Link} to="/resources">View all</Button>
                      </Stack>
                      {resourcesLoading ? <CircularProgress size={24} /> : resources.length === 0 ? (
                        <Typography color="text.secondary">Resources shared with your section will appear here.</Typography>
                      ) : (
                        <Stack spacing={1.5}>
                          {resources.slice(0, 5).map((resource) => (
                            <Box key={resource._id} sx={{ p: 1.5, bgcolor: '#E8F5E9', borderRadius: 1 }}>
                              <Typography fontWeight={600}>{resource.title}</Typography>
                              <Typography variant="body2" color="text.secondary">
                                {resource.studentGroupName || 'Your section'}{resource.description ? ` · ${resource.description}` : ''}
                              </Typography>
                            </Box>
                          ))}
                        </Stack>
                      )}
                    </CardContent>
                  </Card>
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Card sx={{ height: '100%' }}>
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" mb={2}>
                        <Typography variant="h5" fontWeight={700}>Result highlights</Typography>
                        <Button component={Link} to="/result">View results</Button>
                      </Stack>
                      {resultsLoading ? <CircularProgress size={24} /> : resultsError ? (
                        <Alert severity="error">{resultsError}</Alert>
                      ) : results.length === 0 ? (
                        <Typography color="text.secondary">Published results will appear here.</Typography>
                      ) : (
                        <Stack spacing={1.5}>
                          {results.slice(0, 5).map((result) => (
                            <Stack key={result._id} direction="row" justifyContent="space-between" spacing={2}
                              sx={{ p: 1.5, bgcolor: '#E8F5E9', borderRadius: 1 }}>
                              <Typography fontWeight={600}>{result.examName || 'Exam'}</Typography>
                              <Chip label={`${Number(result.percentage || 0).toFixed(1)}%`} color="success" />
                            </Stack>
                          ))}
                        </Stack>
                      )}
                    </CardContent>
                  </Card>
                </Box>
              </Box>
            </>
          )}
        </Stack>
      )}
    </PageContainer>
  );
};

export default ExamPage;
