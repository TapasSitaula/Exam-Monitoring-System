import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  TextField,
} from '@mui/material';
import PageContainer from '../../components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import CheatingTable from './components/CheatingTable';
import { useGetExamsQuery, useGetExamProgressQuery } from '../../slices/examApiSlice';
import axiosInstance from '../../axios';
import { toast } from 'react-toastify';

const LiveProgressPanel = () => {
  const [examId, setExamId] = useState('');
  const { data: exams = [] } = useGetExamsQuery();
  const {
    data: progress = [],
    isLoading,
    isError,
  } = useGetExamProgressQuery(examId, {
    skip: !examId,
    pollingInterval: 5000,
    refetchOnFocus: true,
  });

  useEffect(() => {
    if (!examId && exams.length) setExamId(exams[0].examId);
  }, [examId, exams]);

  return (
    <DashboardCard
      title="Live exam progress"
      subtitle="Participation and answered-question counts refresh every five seconds. No camera, screen, or answer content is shown here."
    >
      <Stack spacing={2}>
        <Select
          value={examId}
          onChange={(event) => setExamId(event.target.value)}
          displayEmpty
          aria-label="Select exam to monitor"
          sx={{ maxWidth: 480 }}
        >
          {!exams.length && <MenuItem value="">No exams available</MenuItem>}
          {exams.map((exam) => (
            <MenuItem key={exam.examId} value={exam.examId}>{exam.examName}</MenuItem>
          ))}
        </Select>
        {isLoading ? <CircularProgress size={24} /> : isError ? (
          <Alert severity="error">Could not load live progress for this exam.</Alert>
        ) : !progress.length ? (
          <Typography color="text.secondary">No student attempts have been reported yet.</Typography>
        ) : (
          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{
              bgcolor: '#E8F5E9',
              '& .MuiTableCell-root': { color: '#17351D' },
              '& .MuiTableHead-root': { bgcolor: '#C8E6C9' },
              '& .MuiTableRow-root:hover': { bgcolor: '#D8EEDB' },
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell>
                  <TableCell>Progress</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last update</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {progress.map((attempt) => {
                  const stale = Date.now() - new Date(attempt.lastActivityAt).getTime() > 15_000;
                  const status = attempt.status === 'completed'
                    ? 'Completed'
                    : stale ? 'No recent update' : 'In progress';
                  return (
                    <TableRow key={attempt._id}>
                      <TableCell>{attempt.studentName}</TableCell>
                      <TableCell>{attempt.answeredCount} / {attempt.totalCount}</TableCell>
                      <TableCell>{status}</TableCell>
                      <TableCell>{new Date(attempt.lastActivityAt).toLocaleTimeString()}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Stack>
    </DashboardCard>
  );
};

const PublishResultsPanel = () => {
  const { data: exams = [] } = useGetExamsQuery();
  const [examId, setExamId] = useState('');
  const [releaseAt, setReleaseAt] = useState('');
  const [resultCount, setResultCount] = useState(null);
  const [isLoadingResults, setIsLoadingResults] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!examId && exams.length) setExamId(exams[0].examId);
  }, [examId, exams]);

  useEffect(() => {
    let active = true;
    if (!examId) {
      setResultCount(null);
      return () => { active = false; };
    }

    const fetchExamResults = async () => {
      try {
        setIsLoadingResults(true);
        setError('');
        const { data } = await axiosInstance.get(
          `/api/users/results/exam/${encodeURIComponent(examId)}`,
          { withCredentials: true },
        );
        if (active) setResultCount((data.data || []).filter((result) => result.submittedAt).length);
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || 'Could not load submitted results.');
        }
      } finally {
        if (active) setIsLoadingResults(false);
      }
    };

    fetchExamResults();
    return () => { active = false; };
  }, [examId]);

  const publish = async (event) => {
    event.preventDefault();
    if (!examId) return;
    try {
      setIsPublishing(true);
      const payload = releaseAt ? { releaseAt: new Date(releaseAt).toISOString() } : {};
      const { data } = await axiosInstance.post(
        `/api/users/results/exam/${encodeURIComponent(examId)}/publish`,
        payload,
        { withCredentials: true },
      );
      toast.success(data.message || 'Exam results published.');
      setResultCount(data.publishedCount);
      setReleaseAt('');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Could not publish exam results.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <DashboardCard
      title="Publish results"
      subtitle="Release submitted results to students now or schedule when they become visible."
    >
      <Stack component="form" spacing={2} onSubmit={publish}>
        {exams.length === 0 ? (
          <Alert severity="info">Create an exam before publishing results.</Alert>
        ) : (
          <>
            <Select
              value={examId}
              onChange={(event) => setExamId(event.target.value)}
              aria-label="Select exam for result publication"
              sx={{ maxWidth: 480 }}
            >
              {exams.map((exam) => (
                <MenuItem key={exam.examId} value={exam.examId}>{exam.examName}</MenuItem>
              ))}
            </Select>
            <TextField
              type="datetime-local"
              label="Publish at (optional)"
              value={releaseAt}
              onChange={(event) => setReleaseAt(event.target.value)}
              InputLabelProps={{ shrink: true }}
              helperText="Leave blank to publish immediately. Scheduled results remain hidden until this time."
              sx={{ maxWidth: 480 }}
            />
            {isLoadingResults ? (
              <CircularProgress size={24} />
            ) : error ? (
              <Alert severity="error">{error}</Alert>
            ) : (
              <Typography color="text.secondary">
                {resultCount === null ? 'Loading submitted results…' : `${resultCount} submitted result(s) ready to publish.`}
              </Typography>
            )}
            <Box>
              <Button
                type="submit"
                variant="contained"
                disabled={isPublishing || isLoadingResults || Boolean(error) || !resultCount}
              >
                {isPublishing ? 'Publishing…' : releaseAt ? 'Schedule publication' : 'Publish results now'}
              </Button>
            </Box>
          </>
        )}
      </Stack>
    </DashboardCard>
  );
};

const ExamLogPage = () => {
  return (
    <PageContainer title="Exam Logs" description="Review proctoring violations recorded during exams">
      <LiveProgressPanel />
      <PublishResultsPanel />
      <DashboardCard title="Exam Logs" subtitle="Monitor cheating flags and captured screenshots per exam">
        <CheatingTable />
      </DashboardCard>
    </PageContainer>
  );
};

export default ExamLogPage;
