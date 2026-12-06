import * as React from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import Typography from '@mui/material/Typography';
import { Box, CardActionArea, Chip, Stack } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DeleteIcon from '../../teacher/components/DeleteIcon';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';

const imgUrl =
  'https://images.unsplash.com/photo-1555949963-aa79dcee981c?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MjB8fGNvbXB1dGVyJTIwc2NpZW5jZXxlbnwwfHwwfHx8MA%3D%3D&w=1000&q=80';

export default function ExamCard({ exam }) {
  const { examName, duration, totalQuestions, examId } = exam;
  const { userInfo } = useSelector((state) => state.auth);
  const isTeacher = userInfo?.role === 'teacher';
  const isSubmitted = !isTeacher && Boolean(exam.isSubmitted);

  const navigate = useNavigate();
  const now = Date.now();
  const isExamActive =
    exam.liveDate && exam.deadDate
      ? now >= new Date(exam.liveDate).getTime() && now <= new Date(exam.deadDate).getTime()
      : true;

  const handleCardClick = () => {
    if (isSubmitted) {
      toast.info('You have already submitted this exam.');
      return;
    }
    if (isTeacher) {
      toast.error('You are a teacher, you cannot take this exam');
    }
    if (isExamActive && !isTeacher) {
      navigate(`/exam/${examId}`);
    }
    if (!isExamActive && !isTeacher) {
      const notStarted = now < new Date(exam.liveDate).getTime();
      toast.error(notStarted ? 'This test has not started yet.' : 'This test has expired.');
    }
  };

  return (
    <Card>
      <CardActionArea onClick={handleCardClick} aria-disabled={isSubmitted}>
        <CardMedia component="img" height="140" image={imgUrl} alt="Exam" />
        <CardContent>
          <Stack direction="row" alignItems="center" spacing={1} minWidth={0}>
            <Typography gutterBottom variant="h5" component="div" noWrap>
              {examName}
            </Typography>
            {isSubmitted && <Chip label="Completed" size="small" color="success" />}
          </Stack>

          <Typography variant="body2" color="text.secondary">
            {exam.examType === 'coding'
              ? 'Coding'
              : exam.examType === 'mixed'
                ? 'MCQ + Coding'
                : exam.examType === 'theory'
                  ? 'Theory'
                  : 'MCQ'}
          </Typography>

          <Stack direction="row" alignItems="center" justifyContent="space-between" mt={1}>
            <Typography variant="h6">{totalQuestions} ques</Typography>
            <Typography color="textSecondary">{duration}</Typography>
          </Stack>
        </CardContent>
      </CardActionArea>
      {isTeacher && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1 }}>
          <DeleteIcon examId={examId} />
        </Box>
      )}
    </Card>
  );
}
