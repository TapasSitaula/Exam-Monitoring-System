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

const TheoryAnswersPanel = () => {
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [drafts, setDrafts] = useState({});

  const fetchAnswers = async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await axiosInstance.get('/api/users/results/all', { withCredentials: true });
      const theoryResults = (data.data || []).filter((result) =>
        result.submittedAt &&
        (result.examType === 'theory' || result.examType === 'mixed') &&
        Boolean(result.theoryAnswer?.trim()),
      );
      setAnswers(theoryResults);
      setDrafts((current) => {
        const next = { ...current };
        theoryResults.forEach((result) => {
          if (!next[result._id]) {
            next[result._id] = {
              theoryMarks: result.theoryMarks ?? '',
              examStatus: result.examStatus === 'passed' || result.examStatus === 'failed'
                ? result.examStatus
                : '',
              feedback: result.feedback || '',
            };
          }
        });
        return next;
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load theory answers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnswers();
  }, []);

  const updateDraft = (resultId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [resultId]: { ...(current[resultId] || {}), [field]: value },
    }));
  };

  const gradeAnswer = async (resultId) => {
    const draft = drafts[resultId] || {};
    if (draft.theoryMarks === '' || !['passed', 'failed'].includes(draft.examStatus)) {
      toast.error('Enter theory marks and choose Pass or Fail.');
      return;
    }
    try {
      setSavingId(resultId);
      await axiosInstance.put(
        `/api/users/results/${resultId}/grade-theory`,
        {
          theoryMarks: Number(draft.theoryMarks),
          examStatus: draft.examStatus,
          feedback: draft.feedback || '',
        },
        { withCredentials: true },
      );
      toast.success('Theory answer graded.');
      await fetchAnswers();
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Could not grade this theory answer.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <DashboardCard
      title="Theory answer grading"
      subtitle="Submitted theory answers appear here for marks, remarks, and pass/fail grading."
    >
      {loading ? (
        <CircularProgress size={24} />
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : answers.length === 0 ? (
        <Alert severity="info">No submitted theory answers are waiting for grading.</Alert>
      ) : (
        <Stack spacing={2}>
          {answers.map((result) => {
            const draft = drafts[result._id] || {};
            return (
              <Paper key={result._id} variant="outlined" sx={{ p: 2 }}>
                <Stack spacing={2}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                    <Box>
                      <Typography fontWeight={700}>{result.userId?.name || 'Student'}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {result.examName}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      Submitted {result.submittedAt ? new Date(result.submittedAt).toLocaleString() : '—'}
                    </Typography>
                  </Stack>
                  {result.theoryQuestion?.question && (
                    <Box>
                      <Typography variant="subtitle2">Theory question</Typography>
                      <Typography>{result.theoryQuestion.question}</Typography>
                    </Box>
                  )}
                  <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                    <Typography variant="subtitle2" gutterBottom>Student answer</Typography>
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{result.theoryAnswer}</Typography>
                  </Box>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                    <TextField
                      label="Marks (out of 100)"
                      type="number"
                      value={draft.theoryMarks ?? ''}
                      onChange={(event) => updateDraft(result._id, 'theoryMarks', event.target.value)}
                      inputProps={{ min: 0, max: 100, step: 0.5 }}
                      sx={{ width: { xs: '100%', md: 180 } }}
                    />
                    <Select
                      value={draft.examStatus || ''}
                      displayEmpty
                      onChange={(event) => updateDraft(result._id, 'examStatus', event.target.value)}
                      sx={{ width: { xs: '100%', md: 180 } }}
                    >
                      <MenuItem value="">Choose result</MenuItem>
                      <MenuItem value="passed">Pass</MenuItem>
                      <MenuItem value="failed">Fail</MenuItem>
                    </Select>
                    <TextField
                      label="Teacher remark"
                      value={draft.feedback ?? ''}
                      onChange={(event) => updateDraft(result._id, 'feedback', event.target.value)}
                      multiline
                      minRows={2}
                      inputProps={{ maxLength: 2000 }}
                      fullWidth
                    />
                    <Button
                      variant="contained"
                      onClick={() => gradeAnswer(result._id)}
                      disabled={savingId === result._id}
                      sx={{ alignSelf: 'flex-start', whiteSpace: 'nowrap' }}
                    >
                      {savingId === result._id ? 'Saving...' : 'Save grade'}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      )}
    </DashboardCard>
  );
};

const ExamLogPage = () => {
  return (
    <PageContainer title="Exam Logs" description="Review proctoring violations recorded during exams">
      <LiveProgressPanel />
      <TheoryAnswersPanel />
      <PublishResultsPanel />
      <DashboardCard title="Exam Logs" subtitle="Monitor cheating flags and captured screenshots per exam">
        <CheatingTable />
      </DashboardCard>
    </PageContainer>
  );
};

export default ExamLogPage;
