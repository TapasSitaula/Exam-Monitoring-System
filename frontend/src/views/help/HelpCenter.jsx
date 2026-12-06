import React from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Stack,
  Typography,
} from '@mui/material';
import { IconChevronDown, IconExternalLink } from '@tabler/icons-react';
import PageContainer from '../../components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';

const helpTopics = [
  {
    title: 'I cannot sign in',
    details:
      'Use the email address or international phone number saved to your account. If you forgot your password, open password recovery and verify your face using the camera.',
  },
  {
    title: 'Face verification is not working',
    details:
      'Allow camera access in your browser, use a well-lit area, and look directly at the camera. Recovery requires the face enrolled on your account. Check your internet connection if face recognition models do not load.',
  },
  {
    title: 'My profile picture did not update',
    details:
      'Use a PNG, JPEG, or WebP image no larger than 5 MB. Keep the account page open until the upload completes. If it fails again, contact your system administrator to check the image upload service configuration.',
  },
  {
    title: 'I need to retake an exam',
    details:
      'A submitted exam is locked to protect the recorded result. Contact your teacher if you believe a new attempt should be allowed.',
  },
  {
    title: 'A published exam or result is missing',
    details:
      'Open the notification bell to review recent teacher updates. If the item is missing, ask your teacher to confirm the exam is published or your result is visible.',
  },
];

const HelpCenter = () => (
  <PageContainer title="Help Center" description="Support and guidance for Exam Monitoring System">
    <Stack spacing={3} sx={{ maxWidth: 900, mx: 'auto', pb: 4 }}>
      <Box>
        <Typography variant="h3" fontWeight={700}>
          Help Center
        </Typography>
        <Typography color="text.secondary" mt={1}>
          Answers for common account and exam questions.
        </Typography>
      </Box>

      <DashboardCard title="Common questions">
        {helpTopics.map((topic) => (
          <Accordion key={topic.title} disableGutters elevation={0}>
            <AccordionSummary expandIcon={<IconChevronDown size={19} />}>
              <Typography fontWeight={600}>{topic.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography color="text.secondary">{topic.details}</Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </DashboardCard>

      <DashboardCard title="Ask an AI assistant" subtitle="Opens ChatGPT in a new tab">
        <Stack spacing={2} alignItems="flex-start">
          <Typography color="text.secondary">
            Describe your issue to get general troubleshooting guidance. Do not share passwords,
            face images, student records, exam questions, or other private information.
          </Typography>
          <Button
            component="a"
            href="https://chatgpt.com/"
            target="_blank"
            rel="noreferrer"
            variant="contained"
            endIcon={<IconExternalLink size={18} />}
          >
            Open ChatGPT
          </Button>
          <Alert severity="info">
            AI responses are general guidance. For account access, grading, or exam-attempt decisions,
            contact your system administrator or teacher.
          </Alert>
        </Stack>
      </DashboardCard>
    </Stack>
  </PageContainer>
);

export default HelpCenter;