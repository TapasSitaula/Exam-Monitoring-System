import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Grid, CircularProgress, Typography, TextField, Button, Stack } from '@mui/material';
import PageContainer from '../../components/container/PageContainer';
import BlankCard from '../../components/shared/BlankCard';
import MultipleChoiceQuestion from './Components/MultipleChoiceQuestion';
import NumberOfQuestions from './Components/NumberOfQuestions';
import WebCam from './Components/WebCam';
import {
  useGetExamsQuery,
  useGetQuestionsQuery,
  useUpdateExamProgressMutation,
} from '../../slices/examApiSlice';
import { useGetProfileQuery } from '../../slices/usersApiSlice';
import {
  useSaveCheatingLogMutation,
  useSaveTabSwitchEventMutation,
} from '../../slices/cheatingLogApiSlice';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useCheatingLog } from '../../context/CheatingLogContext';
import useTabSwitchDetection from '../../hooks/useTabSwitchDetection';
import axiosInstance from '../../axios';
import swal from 'sweetalert';
import ExamEvidenceRecorder from './Components/ExamEvidenceRecorder';

// Configurable limit: the exam is auto-submitted after this many tab/window switches.
const TAB_SWITCH_LIMIT = 5;

const TestPage = () => {
  const { examId, testId } = useParams();
  const navigate = useNavigate();
  const consentStorageKey = `exam_proctor_consent_${examId}_${testId}`;
  const [consentVerified, setConsentVerified] = useState(false);
  const [examDurationInSeconds, setExamDurationInSeconds] = useState(0);
  const { data: userExamdata, isLoading: isExamsLoading } = useGetExamsQuery();
  const activeExam = userExamdata?.find((item) => item.examId === examId);
  // Enrolled face descriptor used to verify the person sitting the exam.
  const { data: profileData } = useGetProfileQuery();
  const { userInfo } = useSelector((state) => state.auth);
  const { cheatingLog, updateCheatingLog, resetCheatingLog } = useCheatingLog();
  const [saveCheatingLogMutation] = useSaveCheatingLogMutation();
  const [saveTabSwitchEventMutation] = useSaveTabSwitchEventMutation();
  const [saveExamProgressMutation] = useUpdateExamProgressMutation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);
  const completedRedirectRef = useRef(false);
  // Guards the MCQ result POST so it is only ever sent once per attempt.
  const answersSubmittedRef = useRef(false);
  const didResetLogRef = useRef(false);
  const evidenceRecorderRef = useRef(null);
  const evidenceScreenshotsRef = useRef(cheatingLog.screenshots || []);
  const audioActivityEventsRef = useRef(cheatingLog.audioActivityEvents || []);

  const [questions, setQuestions] = useState([]);
  const { data, isLoading } = useGetQuestionsQuery(examId);

  const storageKey = `proctor_answers_${testId}`;

  // Restore an in-progress attempt after a page refresh.
  const loadPersistedAttempt = () => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const persistedAttempt = useRef(loadPersistedAttempt()).current;

  const [answers, setAnswers] = useState(() => new Map(persistedAttempt?.answers || []));
  const [currentQuestion, setCurrentQuestion] = useState(
    () => persistedAttempt?.currentQuestion || 0,
  );
  const [theoryAnswer, setTheoryAnswer] = useState(persistedAttempt?.theoryAnswer || '');

  // Persist answers/position so a refresh mid-exam does not lose progress.
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          answers: Array.from(answers.entries()),
          currentQuestion,
          theoryAnswer,
        }),
      );
    } catch {
      /* sessionStorage unavailable - progress will not survive a refresh */
    }
  }, [storageKey, answers, currentQuestion, theoryAnswer]);

  const clearPersistedAttempt = () => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    try {
      if (sessionStorage.getItem(consentStorageKey) === 'true') {
        setConsentVerified(true);
      } else {
        toast.error('Review and accept the exam monitoring notice before starting.');
        navigate(`/exam/${examId}`, { replace: true });
      }
    } catch (error) {
      console.error('Could not verify the exam monitoring consent:', error);
      toast.error('Exam consent could not be verified in this browser.');
      navigate(`/exam/${examId}`, { replace: true });
    }
  }, [consentStorageKey, examId, navigate]);

  useEffect(() => {
    if (userExamdata) {
      const exam = userExamdata.find((exam) => exam.examId === examId);
      if (exam) {
        // exam.duration is stored in minutes and consumed as minutes.
        setExamDurationInSeconds(exam.duration);
      }
    }
  }, [userExamdata, examId]);

  useEffect(() => {
    if (data) {
      setQuestions(data);
    }
  }, [data]);

  // Start this attempt's proctoring log from zero on first mount so violation
  // counts from a previous exam do not leak into the new attempt.
  useEffect(() => {
    if (!didResetLogRef.current) {
      didResetLogRef.current = true;
      resetCheatingLog(examId);
    }
    try {
      sessionStorage.setItem(`proctor_test_id_${examId}`, testId);
    } catch (error) {
      console.error('Could not retain the exam attempt ID for evidence capture:', error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    evidenceScreenshotsRef.current = cheatingLog.screenshots || [];
  }, [cheatingLog.screenshots]);

  useEffect(() => {
    audioActivityEventsRef.current = cheatingLog.audioActivityEvents || [];
  }, [cheatingLog.audioActivityEvents]);

  useEffect(() => {
    if (
      userInfo?.role !== 'student' ||
      isExamsLoading ||
      !userExamdata ||
      completedRedirectRef.current
    ) {
      return;
    }

    const exam = userExamdata.find((item) => item.examId === examId);
    if (exam?.isSubmitted) {
      completedRedirectRef.current = true;
      toast.info('This exam has already been submitted.');
      navigate('/exam', { replace: true });
    }
  }, [examId, isExamsLoading, navigate, userExamdata, userInfo?.role]);

  const answeredSet = useMemo(() => {
    const set = new Set(answers.keys());
    if (theoryAnswer.trim()) set.add('theory-answer');
    return set;
  }, [answers, theoryAnswer]);

  useEffect(() => {
    if (!consentVerified || userInfo?.role !== 'student' || !activeExam) return undefined;
    const reportProgress = () => {
      saveExamProgressMutation({
        examId,
        testId,
        status: 'in_progress',
        answeredCount: Math.min(answeredSet.size, activeExam.totalQuestions),
        totalCount: activeExam.totalQuestions,
      })
        .unwrap()
        .catch((error) => {
          console.error('Could not update live exam progress:', error);
        });
    };
    reportProgress();
    const intervalId = setInterval(reportProgress, 5000);
    return () => clearInterval(intervalId);
  }, [
    activeExam,
    answeredSet.size,
    consentVerified,
    examId,
    saveExamProgressMutation,
    testId,
    userInfo?.role,
  ]);

  const submitMcqAnswers = async (submittedTheoryAnswer = theoryAnswer) => {
    if (answersSubmittedRef.current) return true;
    // Set the guard before awaiting so duplicate in-flight requests are prevented.
    answersSubmittedRef.current = true;
    try {
      const answersObject = Object.fromEntries(answers);
      await axiosInstance.post(
        '/api/users/results',
        { examId, answers: answersObject, theoryAnswer: submittedTheoryAnswer },
        { withCredentials: true },
      );
      return true;
    } catch (error) {
      answersSubmittedRef.current = false; // allow a retry on failure
      console.error('Error saving answers:', error);
      toast.error(
        error?.response?.data?.message || 'Failed to save your answers. Please try again.',
      );
      return false;
    }
  };

  // Persist MCQ answers once; mixed exams continue to coding, MCQ exams finalize.
  const handleFinishMcq = async () => {
    if (isSubmitting) return;
    const exam = userExamdata?.find((item) => item.examId === examId);
    if (exam?.examType !== 'mixed') {
      await handleTestSubmission();
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await submitMcqAnswers();
      if (!saved) return;
      const evidenceSaved = await evidenceRecorderRef.current?.stopAndSave();
      if (evidenceSaved === false) {
        toast.warning('The MCQ phase ended, but its evidence archive could not be saved.');
      }
      clearPersistedAttempt();
      navigate(`/exam/${examId}/codedetails`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Full exam submission triggered by the tab-switch auto-submit limit.
  const handleTestSubmission = async (latestCheatingLog = cheatingLog) => {
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);

      // Make sure MCQ answers (if any) are persisted before finalizing.
      const saved = await submitMcqAnswers();
      if (!saved) return;

      const evidenceSaved = await evidenceRecorderRef.current?.stopAndSave();
      if (evidenceSaved === false) {
        toast.warning('The exam will submit, but the evidence archive could not be saved.');
      }
      const updatedLog = {
        ...latestCheatingLog,
        username: userInfo.name,
        email: userInfo.email,
        examId: examId,
        testId: testId,
        noFaceCount: parseInt(latestCheatingLog.noFaceCount) || 0,
        multipleFaceCount: parseInt(latestCheatingLog.multipleFaceCount) || 0,
        cellPhoneCount: parseInt(latestCheatingLog.cellPhoneCount) || 0,
        prohibitedObjectCount: parseInt(latestCheatingLog.prohibitedObjectCount) || 0,
        faceMismatchCount: parseInt(latestCheatingLog.faceMismatchCount) || 0,
        audioActivityCount: audioActivityEventsRef.current.length,
        audioActivityEvents: audioActivityEventsRef.current,
        tabSwitchCount: parseInt(latestCheatingLog.tabSwitchCount) || 0,
        tabSwitchEvents: latestCheatingLog.tabSwitchEvents || [],
        screenshots: evidenceScreenshotsRef.current,
        tabSwitchLimit: TAB_SWITCH_LIMIT,
        autoSubmitted: autoSubmittedRef.current,
      };

      try {
        await saveCheatingLogMutation(updatedLog).unwrap();
      } catch (error) {
        console.error('Failed to save monitoring logs:', error);
        toast.warning('The exam will submit, but monitoring logs could not be saved.');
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
          answeredCount: Math.min(answeredSet.size, activeExam?.totalQuestions || answeredSet.size),
          totalCount: activeExam?.totalQuestions || answeredSet.size,
        }).unwrap();
      } catch (progressError) {
        console.error('Exam submitted, but live progress could not be marked complete:', progressError);
      }
      clearPersistedAttempt();
      try {
        sessionStorage.removeItem(`proctor_test_id_${examId}`);
      } catch (error) {
        console.error('Could not clear the completed exam attempt ID:', error);
      }
      const fairness = finalization.data.fairness;
      toast.success(
        fairness.examStatus === 'passed'
          ? 'Congratulations! You passed the exam.'
          : 'Exam submitted. Your result is marked as failed.',
      );
      try {
        sessionStorage.removeItem(consentStorageKey);
      } catch (error) {
        console.error('Could not clear the completed exam consent:', error);
      }
      navigate('/Success', { state: fairness });
    } catch (error) {
      console.error('Error saving cheating log:', error);
      toast.error(
        error?.data?.message || error?.message || 'Failed to save test logs. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnswerSelect = (questionId, optionId) => {
    setAnswers((prev) => {
      const next = new Map(prev);
      next.set(questionId, optionId);
      return next;
    });
  };

  const handleNext = () => {
    setCurrentQuestion((prev) => Math.min(prev + 1, questions.length - 1));
  };

  const handleSelectQuestion = (index) => {
    setCurrentQuestion(index);
  };

  // Called on every recorded tab/window switch event.
  const handleTabSwitch = (event, count, events) => {
    // Keep the shared cheating log in sync so it is included at submission.
    updateCheatingLog({
      tabSwitchCount: count,
      tabSwitchEvents: events,
    });

    // Save each event incrementally to the backend.
    saveTabSwitchEventMutation({
      examId,
      testId,
      eventType: event.eventType,
      timestamp: event.timestamp,
    })
      .unwrap()
      .catch((error) => {
        console.error('Error saving tab switch event:', error);
      });

    // Warn the student on leaving events (not on return/focus).
    if (event.eventType !== 'window_focus' && count < TAB_SWITCH_LIMIT) {
      const otherViolations = [
        cheatingLog.noFaceCount,
        cheatingLog.multipleFaceCount,
        cheatingLog.cellPhoneCount,
        cheatingLog.prohibitedObjectCount,
        cheatingLog.faceMismatchCount,
      ].reduce((total, value) => total + (Number(value) || 0), 0);
      const totalViolations = otherViolations + count;
      const fairScore = Math.max(0, 100 - totalViolations * 5);
      swal(
        'Tab / Window Switch Detected',
        `Leaving the exam tab is recorded. Each recorded violation deducts 5 fair points.\n\nTotal recorded violations: ${totalViolations}. Current fairness score: ${fairScore}/100. Five tab/window switches submit the exam automatically.`,
        'warning',
      );
    }
  };

  // Called when tabSwitchCount reaches the configurable limit.
  const handleLimitExceeded = (count) => {
    autoSubmittedRef.current = true;
    swal({
      title: 'Exam Auto-Submitted',
      text: `You have switched tabs or windows ${count} times. The exam has been submitted automatically.`,
      icon: 'warning',
      buttons: true,
      dangerMode: true,
    }).then(() => {
      handleTestSubmission();
    });
  };

  const handleViolationThreshold = (latestCheatingLog) => {
    autoSubmittedRef.current = true;
    swal(
      'Exam failed: fairness limit reached',
      'Nine proctoring violations reduce your fairness score below the required 60 points. Your exam is being submitted.',
      'error',
    ).then(() => handleTestSubmission(latestCheatingLog));
  };

  // Start tab/window switch detection for this exam attempt.
  useTabSwitchDetection({
    examId,
    testId,
    limit: TAB_SWITCH_LIMIT,
    enabled: consentVerified && !isSubmitting,
    onTabSwitch: handleTabSwitch,
    onLimitExceeded: handleLimitExceeded,
  });

  if (!consentVerified || isExamsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  const isTheoryExam = activeExam?.examType === 'theory';

  return (
    <PageContainer title="TestPage" description="This is TestPage">
      <Box pt="3rem">
        <Grid container spacing={2} mb={2}>
          <Grid item xs={12}>
            <BlankCard>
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
            </BlankCard>
          </Grid>
        </Grid>
        <Grid container spacing={3}>
          <Grid item xs={12} md={7} lg={7}>
            <BlankCard>
              <Box
                width="100%"
                minHeight="400px"
                boxShadow={3}
                display="flex"
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
              >
                {isLoading ? (
                  <CircularProgress />
                ) : isTheoryExam ? (
                  <Box sx={{ width: 'min(90%, 760px)', p: 3 }}>
                    <Typography variant="h5" mb={1}>
                      Theory Question
                    </Typography>
                    <Typography variant="body1" mb={1}>
                      {activeExam?.theoryQuestion?.question}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mb={3}>
                      {activeExam?.theoryQuestion?.instructions}
                    </Typography>
                    <TextField
                      fullWidth
                      multiline
                      minRows={10}
                      label="Your answer"
                      value={theoryAnswer}
                      onChange={(event) => setTheoryAnswer(event.target.value)}
                    />
                    <Stack direction="row" justifyContent="flex-end" mt={3}>
                      <Button
                        variant="contained"
                        color="primary"
                        disabled={!theoryAnswer.trim() || isSubmitting}
                        onClick={handleTestSubmission}
                      >
                        Submit Theory Exam
                      </Button>
                    </Stack>
                  </Box>
                ) : data && data.length > 0 ? (
                  <MultipleChoiceQuestion
                    questions={data}
                    currentQuestion={currentQuestion}
                    answers={answers}
                    onSelect={handleAnswerSelect}
                    onNext={handleNext}
                    onComplete={handleFinishMcq}
                    completionLabel={activeExam?.examType === 'mixed' ? 'Continue to Coding' : 'Submit Exam'}
                  />
                ) : (
                  <Typography>No questions available for this exam.</Typography>
                )}
              </Box>
            </BlankCard>
          </Grid>
          <Grid item xs={12} md={5} lg={5}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <BlankCard>
                  <Box
                    maxHeight="300px"
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'start',
                      justifyContent: 'center',
                      overflowY: 'auto',
                      height: '100%',
                    }}
                  >
                    <NumberOfQuestions
                      questionLength={isTheoryExam ? 1 : questions.length}
                      questions={isTheoryExam ? [{ _id: 'theory-answer' }] : questions}
                      answeredSet={answeredSet}
                      currentQuestion={currentQuestion}
                      onSelectQuestion={handleSelectQuestion}
                      submitTest={handleFinishMcq}
                      examDurationInSeconds={examDurationInSeconds}
                    />
                  </Box>
                </BlankCard>
              </Grid>
              <Grid item xs={12}>
                <BlankCard>
                  <Box
                    width="300px"
                    maxHeight="180px"
                    boxShadow={3}
                    display="flex"
                    flexDirection="column"
                    alignItems="start"
                    justifyContent="center"
                  >
                    <WebCam
                      cheatingLog={cheatingLog}
                      updateCheatingLog={updateCheatingLog}
                      enrolledDescriptor={profileData?.faceDescriptor}
                      examId={examId}
                      testId={testId}
                      onViolationThreshold={handleViolationThreshold}
                    />
                  </Box>
                </BlankCard>
              </Grid>
            </Grid>
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};

export default TestPage;
