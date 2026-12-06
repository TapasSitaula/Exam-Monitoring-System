import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Editor } from '@monaco-editor/react';
import axiosInstance from '../../axios';
import Webcam from '../student/Components/WebCam';
import {
  Button,
  Box,
  Grid,
  Paper,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from '@mui/material';
import {
  useSaveCheatingLogMutation,
  useSaveTabSwitchEventMutation,
} from '../../slices/cheatingLogApiSlice';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useNavigate, useParams } from 'react-router';
import { useCheatingLog } from '../../context/CheatingLogContext';
import swal from 'sweetalert';
import useTabSwitchDetection from '../../hooks/useTabSwitchDetection';
import { useGetProfileQuery } from '../../slices/usersApiSlice';
import ExamEvidenceRecorder from './Components/ExamEvidenceRecorder';
import { useUpdateExamProgressMutation } from '../../slices/examApiSlice';

export default function Coder() {
  const [code, setCode] = useState('// Write your code here...');
  const [language, setLanguage] = useState('javascript');
  const [output, setOutput] = useState('');
  const [questionId, setQuestionId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [runStatus, setRunStatus] = useState('idle');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [question, setQuestion] = useState(null);
  const { examId } = useParams();
  const navigate = useNavigate();
  const { userInfo } = useSelector((state) => state.auth);
  const { cheatingLog, updateCheatingLog } = useCheatingLog();
  const [saveCheatingLogMutation] = useSaveCheatingLogMutation();
  const [saveTabSwitchEventMutation] = useSaveTabSwitchEventMutation();
  const [saveExamProgressMutation] = useUpdateExamProgressMutation();
  const evidenceRecorderRef = useRef(null);
  const evidenceScreenshotsRef = useRef(cheatingLog.screenshots || []);
  const audioActivityEventsRef = useRef(cheatingLog.audioActivityEvents || []);
  const { data: profileData } = useGetProfileQuery();
  const testId = useMemo(() => {
    try {
      const storageKey = `proctor_test_id_${examId}`;
      const existingId = sessionStorage.getItem(storageKey);
      if (existingId) return existingId;
      const newId = crypto.randomUUID();
      sessionStorage.setItem(storageKey, newId);
      return newId;
    } catch (error) {
      console.error('Could not retain the exam attempt ID:', error);
      return `${examId}-${Date.now()}`;
    }
  }, [examId]);
  const consentStorageKey = `exam_proctor_consent_${examId}_${testId}`;
  const [consentVerified, setConsentVerified] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(consentStorageKey) === 'true') {
        setConsentVerified(true);
      } else {
        toast.error('Review and accept the exam monitoring notice before starting.');
        navigate(`/exam/${examId}`, { replace: true });
      }
    } catch (error) {
      console.error('Could not verify the coding exam monitoring consent:', error);
      toast.error('Exam consent could not be verified in this browser.');
      navigate(`/exam/${examId}`, { replace: true });
    }
  }, [consentStorageKey, examId, navigate]);

  useEffect(() => {
    evidenceScreenshotsRef.current = cheatingLog.screenshots || [];
  }, [cheatingLog.screenshots]);

  useEffect(() => {
    audioActivityEventsRef.current = cheatingLog.audioActivityEvents || [];
  }, [cheatingLog.audioActivityEvents]);

  useEffect(() => {
    if (!consentVerified || isLoading || !questionId || isSubmitting) return undefined;
    const reportProgress = () => {
      saveExamProgressMutation({
        examId,
        testId,
        status: 'in_progress',
        answeredCount: 0,
        totalCount: 1,
      })
        .unwrap()
        .catch((error) => console.error('Could not save coding exam progress:', error));
    };
    reportProgress();
    const intervalId = window.setInterval(reportProgress, 15000);
    return () => window.clearInterval(intervalId);
  }, [consentVerified, examId, isLoading, isSubmitting, questionId, saveExamProgressMutation, testId]);

  useEffect(() => {
    if (userInfo) {
      updateCheatingLog((prevLog) => ({
        ...prevLog,
        username: userInfo.name,
        email: userInfo.email,
      }));
    }
  }, [userInfo]);

  // Fetch coding question when component mounts
  useEffect(() => {
    const fetchCodingQuestion = async () => {
      try {
        setIsLoading(true);
        const response = await axiosInstance.get(`/api/coding/questions/exam/${examId}`, {
          withCredentials: true,
        });
        if (response.data.success && response.data.data) {
          setQuestionId(response.data.data._id);
          setQuestion(response.data.data);
          // Set initial code if there's a template or description
          if (response.data.data.description) {
            setCode(`// ${response.data.data.description}\n\n// Write your code here...`);
          }
        } else {
          toast.error('No coding question found for this exam. Please contact your teacher.');
        }
      } catch (error) {
        console.error('Error fetching coding question:', error);
        toast.error(error?.response?.data?.message || 'Failed to load coding question');
      } finally {
        setIsLoading(false);
      }
    };

    if (examId) {
      fetchCodingQuestion();
    }
  }, [examId]);

  const runCode = async () => {
    if (isRunning || isSubmitting) return;
    const apiUrl = '/api/coding/run';

    setIsRunning(true);
    setRunStatus('running');
    try {
      const response = await axiosInstance.post(apiUrl, { code, language }, { withCredentials: true });
      const data = response.data?.data || {};
      const result = String(data.output || '');
      const hasExecutionError = data.status === 'error';
      setOutput(result || 'Code ran successfully with no output.');
      setRunStatus(hasExecutionError ? 'error' : 'success');
      if (hasExecutionError) {
        toast.error('Fix the compiler or runtime errors before submitting.');
      } else {
        toast.success('Run successful. You can submit this code.');
      }
    } catch (error) {
      console.error('Error running code:', error);
      setOutput(error?.response?.data?.message || 'Unable to run code. Check the server and try again.');
      setRunStatus('error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = async ({ autoSubmit = false, latestCheatingLog = cheatingLog } = {}) => {
    if (isSubmitting) return;

    if (!autoSubmit && runStatus !== 'success') {
      toast.info('Run your code successfully before submitting the exam.');
      return;
    }

    if (!questionId) {
      toast.error('Question not loaded properly. Please try again.');
      return;
    }

    setIsSubmitting(true);
    if (!autoSubmit) {
      const confirmed = await swal({
        title: 'Submit your exam?',
        text: 'After you confirm, you cannot change or resubmit your coding answer.',
        icon: 'warning',
        buttons: ['Review answers', 'Submit exam'],
        dangerMode: true,
      });
      if (!confirmed) {
        setIsSubmitting(false);
        return;
      }
    }

    try {
      // First submit the code
      const codeSubmissionData = {
        code,
        language,
        questionId,
      };

      const response = await axiosInstance.post('/api/coding/submit', codeSubmissionData, {
        withCredentials: true,
      });

      if (response.data.success) {
        const evidenceSaved = await evidenceRecorderRef.current?.stopAndSave();
        if (evidenceSaved === false) {
          toast.warning('The exam will submit, but the evidence archive could not be saved.');
        }
        try {
          // Make sure we have the latest user info in the log
          const updatedLog = {
            ...latestCheatingLog,
            username: userInfo.name,
            email: userInfo.email,
            examId: examId,
            testId,
            noFaceCount: parseInt(latestCheatingLog.noFaceCount) || 0,
            multipleFaceCount: parseInt(latestCheatingLog.multipleFaceCount) || 0,
            cellPhoneCount: parseInt(latestCheatingLog.cellPhoneCount) || 0,
            prohibitedObjectCount: parseInt(latestCheatingLog.prohibitedObjectCount) || 0,
            faceMismatchCount: parseInt(latestCheatingLog.faceMismatchCount) || 0,
            audioActivityCount: audioActivityEventsRef.current.length,
            audioActivityEvents: audioActivityEventsRef.current,
            tabSwitchCount: parseInt(latestCheatingLog.tabSwitchCount) || 0,
            tabSwitchEvents: latestCheatingLog.tabSwitchEvents || [],
            autoSubmitted: autoSubmit || latestCheatingLog.autoSubmitted || false,
            screenshots: evidenceScreenshotsRef.current,
          };

          const logResult = await saveCheatingLogMutation(updatedLog).unwrap();
          if (!logResult) toast.warning('The exam submitted, but monitoring logs were not confirmed.');
        } catch (cheatingLogError) {
          console.error('Error saving cheating log:', cheatingLogError);
          toast.warning('The exam submitted, but monitoring logs could not be saved.');
        }
        const finalization = await axiosInstance.post(
          `/api/users/results/${examId}/submit`,
          {},
          { withCredentials: true },
        );
        try {
          await saveExamProgressMutation({
            examId,
            testId,
            status: 'completed',
            answeredCount: 1,
            totalCount: 1,
          }).unwrap();
        } catch (progressError) {
          console.error('Could not mark coding exam progress as completed:', progressError);
          toast.warning('Your exam was submitted, but live progress could not be updated.');
        }
        const fairness = finalization.data.fairness;
        try {
          sessionStorage.removeItem(consentStorageKey);
        } catch (error) {
          console.error('Could not clear the completed coding exam consent:', error);
        }
        try {
          sessionStorage.removeItem(`proctor_test_id_${examId}`);
        } catch (error) {
          console.error('Could not clear the completed exam attempt ID:', error);
        }
        toast.success(
          fairness.examStatus === 'passed'
            ? 'Congratulations! You passed the exam.'
            : 'Exam submitted. Your result is marked as failed.',
        );
        navigate('/Success', { state: fairness });
      } else {
        toast.error('Failed to submit code');
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || error?.data?.message || 'Failed to submit test',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTabSwitch = (event, count, events) => {
    updateCheatingLog({ tabSwitchCount: count, tabSwitchEvents: events });
    saveTabSwitchEventMutation({
      examId,
      testId,
      eventType: event.eventType,
      timestamp: event.timestamp,
    })
      .unwrap()
      .catch((error) => {
        console.error('Could not save coding-phase tab switch:', error);
        toast.warning('The tab switch was detected, but its event could not be saved.');
      });

    if (event.eventType !== 'window_focus' && count < 5) {
      swal(
        'Tab / Window Switch Detected',
        `Leaving the exam tab is not allowed. This is violation ${count} of 5.`,
        'warning',
      );
    }
  };

  useTabSwitchDetection({
    examId,
    testId,
    limit: 5,
    initialCount: cheatingLog.tabSwitchCount,
    initialEvents: cheatingLog.tabSwitchEvents,
    enabled: consentVerified && !isSubmitting,
    onTabSwitch: handleTabSwitch,
    onLimitExceeded: () => handleSubmit({ autoSubmit: true }),
  });

  if (!consentVerified) {
    return <Typography>Verifying exam consent…</Typography>;
  }

  return (
    <Box
      sx={{
        p: { xs: 1, sm: 2, md: 3 },
        minHeight: '100svh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Paper sx={{ mb: 2 }}>
        <ExamEvidenceRecorder
          ref={evidenceRecorderRef}
          examId={examId}
          testId={testId}
          cheatingLog={cheatingLog}
          onAudioActivity={(count, events) => {
            audioActivityEventsRef.current = events;
            updateCheatingLog({
              audioActivityCount: count,
              audioActivityEvents: events,
            });
          }}
        />
      </Paper>
      {isLoading ? (
        <Box sx={{ textAlign: 'center', p: 3 }}>Loading question...</Box>
      ) : !question ? (
        <Box sx={{ textAlign: 'center', p: 3 }}>
          No coding question found for this exam. Please contact your teacher.
        </Box>
      ) : (
        <Grid container spacing={2} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          {/* Question Section */}
          <Grid item xs={12} sx={{ minWidth: 0 }}>
            <Paper sx={{ p: 2, mb: 2 }}>
              <Typography variant="h5" gutterBottom>
                {question.question}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                {question.description}
              </Typography>
            </Paper>
          </Grid>

          {/* Main Content Area */}
          <Grid
            item
            xs={12}
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', lg: 'row' },
              alignItems: 'stretch',
              gap: 2,
              minWidth: 0,
              minHeight: { xs: 'auto', lg: 'calc(100svh - 220px)' },
            }}
          >
            {/* Code Editor Section */}
            <Box
              sx={{
                flex: '1 1 0',
                minWidth: 0,
                minHeight: { xs: 520, lg: 0 },
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Box sx={{ mb: 2 }}>
                <FormControl sx={{ minWidth: 200 }}>
                  <InputLabel>Language</InputLabel>
                  <Select
                    value={language}
                    label="Language"
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      setRunStatus('idle');
                      setOutput('');
                    }}
                  >
                    <MenuItem value="javascript">JavaScript</MenuItem>
                    <MenuItem value="python">Python</MenuItem>
                    <MenuItem value="java">Java</MenuItem>
                  </Select>
                </FormControl>
              </Box>

              <Box sx={{ flex: 1, minHeight: { xs: 240, sm: 300 }, minWidth: 0 }}>
                <Editor
                  height="100%"
                  language={language}
                  value={code}
                  onChange={(value) => {
                    setCode(value || '');
                    setRunStatus('idle');
                    setOutput('');
                  }}
                  theme="vs-dark"
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </Box>

              {/* Output Section */}
              <Paper sx={{ mt: 2, p: 2, height: '120px', overflow: 'auto' }}>
                <Box display="flex" alignItems="center" justifyContent="space-between" gap={1}>
                  <Typography variant="h6" gutterBottom>
                    Output
                  </Typography>
                  <Typography
                    variant="caption"
                    color={runStatus === 'success' ? 'success.main' : runStatus === 'error' ? 'error.main' : 'text.secondary'}
                    role="status"
                  >
                    {runStatus === 'running'
                      ? 'Running…'
                      : runStatus === 'success'
                        ? 'Passed'
                        : runStatus === 'error'
                          ? 'Fix errors to submit'
                          : 'Run code before submitting'}
                  </Typography>
                </Box>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{output}</pre>
              </Paper>

              {/* Action Buttons */}
              <Box sx={{ mt: 2, display: 'flex', gap: 2 }}>
                <Button
                  variant="outlined"
                  onClick={runCode}
                  sx={{ 
                    minWidth: 120, 
                    transition: 'all 0.3s ease',
                    boxShadow: runStatus === 'success' ? '0 0 10px rgba(76, 175, 80, 0.5)' : 'none',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                    }
                  }}
                  disabled={isRunning || isSubmitting}
                >
                  {isRunning ? 'Running…' : 'Run Code'}
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleSubmit}
                  sx={{ 
                    minWidth: 120,
                    transition: 'all 0.3s ease',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: '0 6px 16px rgba(0, 0, 0, 0.2)',
                    }
                  }}
                  disabled={isSubmitting || isRunning || runStatus !== 'success'}
                >
                  {isSubmitting ? 'Submitting…' : 'Submit Test'}
                </Button>
              </Box>
            </Box>

            {/* Webcam Section */}
            <Box
              sx={{
                width: { xs: '100%', lg: 300 },
                maxWidth: '100%',
                height: { xs: 220, sm: 260 },
                flexShrink: 0,
              }}
            >
              <Paper sx={{ height: '100%', overflow: 'hidden' }}>
                <Webcam
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  cheatingLog={cheatingLog}
                  updateCheatingLog={updateCheatingLog}
                  enrolledDescriptor={profileData?.faceDescriptor}
                  examId={examId}
                  testId={testId}
                  onViolationThreshold={(latestLog) =>
                    handleSubmit({ autoSubmit: true, latestCheatingLog: latestLog })
                  }
                />
              </Paper>
            </Box>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
