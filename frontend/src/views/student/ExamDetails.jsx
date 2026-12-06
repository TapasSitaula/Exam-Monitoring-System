import {
  Alert,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  List,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import * as React from 'react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useGetExamsQuery, useGetQuestionsQuery } from '../../slices/examApiSlice';

const DescriptionAndInstructions = () => {
  const navigate = useNavigate();

  const { examId } = useParams();
  const { data: questions } = useGetQuestionsQuery(examId);
  const { data: exams } = useGetExamsQuery(); // Fetch exam data for schedule validation
  const exam = exams?.find((e) => e.examId === examId);

  // Pass a unique test id on start button. Stable across re-renders so that a
  // refresh of the test page keeps the same attempt id.
  const testId = useMemo(
    () =>
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    []
  );
  // accetp
  const [certify, setCertify] = useState(false);
  const [monitoringConsent, setMonitoringConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const handleCertifyChange = () => {
    setCertify(!certify);
  };
  const handleTest = async () => {
    if (!exam) {
      toast.error('Exam information is still loading. Please try again.');
      return;
    }

    // Check that the current time is within the exam's live window
    const now = Date.now();
    const liveDate = exam?.liveDate ? new Date(exam.liveDate).getTime() : null;
    const deadDate = exam?.deadDate ? new Date(exam.deadDate).getTime() : null;
    const isValid =
      liveDate !== null && deadDate !== null ? now >= liveDate && now <= deadDate : true;
    if (isValid) {
      if (!monitoringConsent) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        toast.error('This browser does not support camera access required for this exam.');
        return;
      }

      setStarting(true);
      let cameraStream;
      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
        cameraStream.getTracks().forEach((track) => track.stop());
        const testIdStorageKey = `proctor_test_id_${examId}`;
        const consentStorageKey = `exam_proctor_consent_${examId}_${testId}`;
        sessionStorage.setItem(testIdStorageKey, testId);
        sessionStorage.setItem(consentStorageKey, 'true');
        navigate(
          exam.examType === 'coding' ? `/exam/${examId}/code` : `/exam/${examId}/${testId}`,
        );
      } catch (error) {
        sessionStorage.removeItem(`exam_proctor_consent_${examId}_${testId}`);
        toast.error(
          error?.name === 'NotAllowedError'
            ? 'Allow camera permission to start this proctored exam.'
            : 'A working camera is required to start this exam.',
        );
      } finally {
        cameraStream?.getTracks().forEach((track) => track.stop());
        setStarting(false);
      }
    } else {
      // Display an error message or handle invalid date
      toast.error(
        now < liveDate ? 'Test date is not valid: the test has not started yet.' : 'Test date is not valid: the test has expired.'
      );
    }
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h2" mb={3}>
          Description
        </Typography>
        <Typography>
          This practice test will allow you to measure your Python skills at the beginner level by
          the way of various multiple choice questions. We recommend you to score at least 75% in
          this test before moving to the next level questionnaire. It will help you in identifying
          your strength and development areas. Based on the same you can plan your next steps in
          learning Python and preparing for job placements.
        </Typography>

        <Typography>#Python #Coding #Software #MCQ #Beginner #Programming Language</Typography>

        <>
          <Typography variant="h3" mb={3} mt={3}>
            Test Instructions
          </Typography>
          <List>
            <ol>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    This Practice Test consists of only <strong>MCQ questions.</strong>
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    There are a total of{' '}
                    <strong>{exam?.totalQuestions ?? questions?.length ?? '—'} questions.</strong>{' '}
                    Test duration is{' '}
                    <strong>
                      {exam?.duration ?? '—'} {exam?.duration === 1 ? 'minute.' : 'minutes.'}
                    </strong>
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    There is <strong>Negative Marking</strong> for wrong answers.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    Leaving the exam tab is recorded. Five tab or window switches will submit the
                    exam automatically.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    The camera is visibly on for face and object checks. Incident snapshots and
                    tab-switch counts may be reviewed by your teacher.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    You may need to use blank sheets for rough work. Please arrange for blank sheets
                    before starting.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    Clicking on Back or Next will save the answer.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    Questions can be reattempted till the time test is running.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    Click on the finish test once you are done with the test.
                  </Typography>
                </ListItemText>
              </li>
              <li>
                <ListItemText>
                  <Typography variant="body1">
                    You will be able to view the scores once your test is complete.
                  </Typography>
                </ListItemText>
              </li>
            </ol>
          </List>
        </>
        <Typography variant="h3" mb={3} mt={3}>
          Confirmation
        </Typography>
        <Typography mb={3}>
          Proctoring uses the camera feed visibly during the exam for face and object checks. The
          teacher may review incident snapshots and tab-switch counts. No hidden screen capture is
          performed. Optional screen and microphone recording requires separate consent and
          browser permission after the exam begins.
        </Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          Your camera will be visibly on while taking the exam. The browser will ask you to allow
          camera access before the exam starts.
        </Alert>
        <Stack direction="column" alignItems="center" spacing={3}>
          <FormControlLabel
            control={<Checkbox checked={certify} onChange={handleCertifyChange} color="primary" />}
            label="I certify that I have carefully read and agree to all of the instructions mentioned above"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={monitoringConsent}
                onChange={(event) => setMonitoringConsent(event.target.checked)}
                color="primary"
              />
            }
            label="I consent to visible camera-based proctoring and incident snapshots for this exam."
          />
          <div style={{ display: 'flex', padding: '2px', margin: '10px' }}>
            <Button
              variant="contained"
              color="primary"
              disabled={!certify || !monitoringConsent || starting}
              onClick={handleTest}
            >
              {starting ? 'Checking camera…' : 'Start Test'}
            </Button>
          </div>
        </Stack>
      </CardContent>
    </Card>
  );
};

const imgUrl =
  'https://images.unsplash.com/photo-1542831371-29b0f74f9713?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80';

export default function ExamDetails() {
  return (
    <>
      <Grid container sx={{ minHeight: '100svh', height: 'auto' }}>
        <Grid
          item
          xs={false}
          sm={4}
          md={7}
          sx={{
            backgroundImage: `url(${imgUrl})`, // 'url(https://source.unsplash.com/random?wallpapers)',
            backgroundRepeat: 'no-repeat',
            backgroundColor: (t) =>
              t.palette.mode === 'light' ? t.palette.grey[50] : t.palette.grey[900],
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        <Grid
          item
          xs={12}
          sm={8}
          md={5}
          component={Paper}
          elevation={6}
          square
          sx={{ minHeight: '100svh', height: '100%' }}
        >
          <DescriptionAndInstructions />
        </Grid>
      </Grid>
    </>
  );
}
