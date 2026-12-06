import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Fade,
  Grow,
  Card,
  CardContent,
  Grid,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import { Code, CheckCircle } from '@mui/icons-material';
import PageContainer from '../../components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import axiosInstance from '../../axios';
import { useSelector } from 'react-redux';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { docco } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import TeacherResultDashboard from '../teacher/components/TeacherResultDashboard';

const ResultPage = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedResult, setSelectedResult] = useState(null);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        if (userInfo?.role === 'teacher') {
          if (active) setLoading(false);
          return;
        }

        const resultsResponse = await axiosInstance.get('/api/users/results/user', {
          withCredentials: true,
        });
        if (active) {
          setResults(resultsResponse.data.data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Failed to fetch data');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    setLoading(true);
    fetchData();
    const intervalId = userInfo?.role === 'teacher'
      ? null
      : window.setInterval(fetchData, 15000);

    return () => {
      active = false;
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [userInfo]);

  const handleViewCode = (result) => {
    setSelectedResult(result);
    setCodeDialogOpen(true);
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (error && userInfo?.role !== 'teacher') {
    return (
      <Box p={3}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  // Teacher View
  if (userInfo?.role === 'teacher') {
    return <TeacherResultDashboard />;
  }

  // Student View
  return (
    <PageContainer title="My Exam Results" description="View your exam results">
      {results.length > 0 && results[0].examStatus === 'passed' && (
        <Grow in={true} timeout={1000}>
          <Box mb={4} p={3} sx={{ 
            background: 'linear-gradient(45deg, #4CAF50 30%, #81C784 90%)',
            borderRadius: 2,
            color: 'white',
            boxShadow: '0 8px 24px rgba(76, 175, 80, 0.4)',
            textAlign: 'center'
          }}>
            <Typography variant="h3" fontWeight={700} gutterBottom>
              🎉 Congratulations!
            </Typography>
            <Typography variant="h6">
              You passed your latest exam with a score of {results[0].percentage.toFixed(1)}% and {Number(results[0].fairScore ?? 100)} fair points.
            </Typography>
          </Box>
        </Grow>
      )}
      {results.length > 0 && results[0].examStatus === 'failed' && (
        <Fade in={true} timeout={1000}>
          <Box mb={4} p={3} sx={{ 
            background: 'linear-gradient(45deg, #f44336 30%, #e57373 90%)',
            borderRadius: 2,
            color: 'white',
            boxShadow: '0 8px 24px rgba(244, 67, 54, 0.4)',
            textAlign: 'left'
          }}>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              ⚠️ Exam Failed
            </Typography>
            <Typography variant="subtitle1" paragraph>
              {results[0].failureReason}
            </Typography>
            {results[0].fairnessBreakdown?.length > 0 && (
              <Box mt={2}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Rule Violations (-5 points each):
                </Typography>
                <ul style={{ margin: 0, paddingLeft: '20px' }}>
                  {results[0].fairnessBreakdown.map((item, idx) => (
                    <li key={idx}>
                      {item.rule} (x{item.count})
                    </li>
                  ))}
                </ul>
              </Box>
            )}
          </Box>
        </Fade>
      )}
      <Grid container spacing={3}>
        {/* Summary Cards */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Total Exams Taken
              </Typography>
              <Typography variant="h3">{results.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Average Score
              </Typography>
              <Typography variant="h3">
                {results.length > 0
                  ? `${(
                      results.reduce((acc, curr) => acc + curr.percentage, 0) / results.length
                    ).toFixed(1)}%`
                  : '0%'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Total Submissions
              </Typography>
              <Typography variant="h3">
                {results.reduce((acc, curr) => acc + (curr.codingSubmissions?.length || 0), 0)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Results Table */}
        <Grid item xs={12}>
          <DashboardCard title="My Results">
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Exam Name</TableCell>
                    <TableCell>MCQ Score</TableCell>
                    <TableCell>Fair Points</TableCell>
                    <TableCell>Rule Violations</TableCell>
                    <TableCell>Outcome</TableCell>
                    <TableCell>Coding Submissions</TableCell>
                    <TableCell>Total Score</TableCell>
                    <TableCell>Submission Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {results.map((result) => (
                    <TableRow key={result._id}>
                      <TableCell>{result.examName || 'Exam'}</TableCell>
                      <TableCell>
                        <Chip
                          label={`${result.percentage.toFixed(1)}%`}
                          color={result.percentage >= 70 ? 'success' : 'warning'}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={`${Number(result.fairScore ?? 100)}/100`}
                          color={Number(result.fairScore ?? 100) >= 60 ? 'success' : 'error'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        {result.fairnessBreakdown?.length
                          ? result.fairnessBreakdown
                              .filter((item) => item.count > 0)
                              .map((item) => `${item.rule} (${item.count})`)
                              .join(', ')
                          : 'None recorded'}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={
                            result.examStatus === 'passed'
                              ? 'Passed'
                              : result.examStatus === 'failed'
                                ? 'Failed'
                                : 'Pending'
                          }
                          color={
                            result.examStatus === 'passed'
                              ? 'success'
                              : result.examStatus === 'failed'
                                ? 'error'
                                : 'warning'
                          }
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {result.codingSubmissions?.length > 0 ? (
                            <>
                              <CheckCircle color="success" fontSize="small" />
                              <IconButton onClick={() => handleViewCode(result)}>
                                <Code />
                              </IconButton>
                            </>
                          ) : (
                            <Typography variant="body2" color="textSecondary">
                              No submission
                            </Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="textSecondary">
                          Total: {result.totalMarks}
                        </Typography>
                      </TableCell>
                      <TableCell>{new Date(result.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </DashboardCard>
        </Grid>
      </Grid>

      {/* Code View Dialog */}
      <Dialog
        open={codeDialogOpen}
        onClose={() => setCodeDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>My Code Submissions</DialogTitle>
        <DialogContent>
          {selectedResult?.codingSubmissions?.map((submission, index) => (
            <Box key={index} mb={3}>
              <Typography variant="h6" gutterBottom>
                Question {index + 1}
              </Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                Language: {submission.language}
              </Typography>
              <SyntaxHighlighter language={submission.language} style={docco}>
                {submission.code}
              </SyntaxHighlighter>
              <Box mt={1}>
                <Chip icon={<CheckCircle />} label="Success" color="success" />
                {submission.executionTime && (
                  <Chip label={`Execution Time: ${submission.executionTime}ms`} sx={{ ml: 1 }} />
                )}
              </Box>
            </Box>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCodeDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default ResultPage;
