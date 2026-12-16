import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';
import {
  useCreateQuestionMutation,
  useGetExamsQuery,
  useGetQuestionsQuery,
  useUpdateQuestionMutation,
} from '../../../slices/examApiSlice';

const emptyQuestion = () => ({
  question: '',
  ansmarks: 1,
  options: Array.from({ length: 4 }, () => ({ optionText: '', isCorrect: false })),
});

const QuestionManager = () => {
  const userInfo = useSelector((state) => state.auth.userInfo);
  const { data: exams = [] } = useGetExamsQuery();
  const [examId, setExamId] = useState('');
  const selectedExam = useMemo(
    () => exams.find((exam) => String(exam.examId || exam._id) === String(examId)),
    [examId, exams],
  );
  const { data: questions = [], isLoading, isError } = useGetQuestionsQuery(examId, {
    skip: !examId,
  });
  const [createQuestion, { isLoading: isCreating }] = useCreateQuestionMutation();
  const [updateQuestion, { isLoading: isUpdating }] = useUpdateQuestionMutation();
  const [form, setForm] = useState(emptyQuestion);
  const [editingId, setEditingId] = useState('');
  const unavailable = selectedExam && new Date(selectedExam.liveDate).getTime() <= Date.now();

  useEffect(() => {
    setForm(emptyQuestion());
    setEditingId('');
  }, [examId]);

  const save = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      examId,
      question: form.question.trim(),
      options: form.options.map((option) => ({ ...option, optionText: option.optionText.trim() })),
    };
    try {
      if (editingId) {
        await updateQuestion({ questionId: editingId, ...payload }).unwrap();
        toast.success('Question updated.');
      } else {
        await createQuestion(payload).unwrap();
        toast.success('Question added to the exam.');
      }
      setForm(emptyQuestion());
      setEditingId('');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to save this question.');
    }
  };

  const edit = (question) => {
    setEditingId(question._id);
    setForm({
      question: question.question || '',
      ansmarks: question.ansmarks || 1,
      options: question.options.map((option) => ({
        optionText: option.optionText || '',
        isCorrect: option.isCorrect === true,
      })),
    });
  };

  const updateOption = (index, optionText) => {
    setForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, optionText } : option,
      ),
    }));
  };

  const setCorrect = (index) => {
    setForm((current) => ({
      ...current,
      options: current.options.map((option, optionIndex) => ({
        ...option,
        isCorrect: optionIndex === index,
      })),
    }));
  };

  return (
    <Card sx={{ maxWidth: 800, mx: 'auto', mt: 3, mb: 4 }}>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h5">Manage questions on an upcoming exam</Typography>
          <Alert severity="info">
            Select an exam to add or edit MCQ questions. Changes are disabled once the exam becomes available.
          </Alert>
          <FormControl fullWidth>
            <InputLabel id="edit-exam-label">Exam</InputLabel>
            <Select
              labelId="edit-exam-label"
              value={examId}
              label="Exam"
              onChange={(event) => setExamId(event.target.value)}
            >
              {exams
                .filter((exam) =>
                  ['mcq', 'mixed'].includes(exam.examType) &&
                  String(exam.createdBy) === String(userInfo?._id),
                )
                .map((exam) => (
                <MenuItem key={exam.examId || exam._id} value={exam.examId || exam._id}>
                  {exam.examName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {isError && <Alert severity="error">Questions could not be loaded for this exam.</Alert>}
          {selectedExam && !unavailable && (
            <Stack spacing={1}>
              <Typography variant="subtitle1">Existing questions ({questions.length})</Typography>
              {isLoading ? <Typography>Loading questions...</Typography> : questions.map((question, index) => (
                <Stack
                  key={question._id}
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1}
                  sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                >
                  <Typography>Q{index + 1}. {question.question}</Typography>
                  <Button size="small" onClick={() => edit(question)}>Edit</Button>
                </Stack>
              ))}
            </Stack>
          )}
          {selectedExam && unavailable && (
            <Alert severity="warning">This exam is live or past its start time. Its questions can no longer be changed.</Alert>
          )}
          {selectedExam && !unavailable && (
            <Stack component="form" spacing={2} onSubmit={save}>
              <Typography variant="subtitle1">{editingId ? 'Edit question' : 'Add a question'}</Typography>
              <TextField
                label="Question text"
                value={form.question}
                onChange={(event) => setForm({ ...form, question: event.target.value })}
                multiline
                minRows={2}
                inputProps={{ maxLength: 5000 }}
                required
              />
              {form.options.map((option, index) => (
                <Stack key={index} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center">
                  <TextField
                    label={`Option ${index + 1}`}
                    value={option.optionText}
                    onChange={(event) => updateOption(index, event.target.value)}
                    required
                    fullWidth
                  />
                  <RadioGroup
                    value={option.isCorrect ? String(index) : ''}
                    onChange={() => setCorrect(index)}
                  >
                    <FormControlLabel value={String(index)} control={<Radio />} label="Correct" />
                  </RadioGroup>
                </Stack>
              ))}
              <Stack direction="row" spacing={1}>
                <Button type="submit" variant="contained" disabled={isCreating || isUpdating}>
                  {editingId ? 'Save question' : 'Add question'}
                </Button>
                {editingId && (
                  <Button onClick={() => { setEditingId(''); setForm(emptyQuestion()); }}>
                    Cancel edit
                  </Button>
                )}
              </Stack>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};

export default QuestionManager;
