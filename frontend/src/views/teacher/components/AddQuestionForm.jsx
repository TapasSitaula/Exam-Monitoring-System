import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Alert,
  TextField,
  FormControlLabel,
  Checkbox,
  Stack,
  Select,
  MenuItem,
  Card,
  CardContent,
  Typography,
  Fade,
  Grow,
  Divider,
} from '@mui/material';
import { CheckCircleOutline, RadioButtonUnchecked, AddCircleOutline } from '@mui/icons-material';
import swal from 'sweetalert';
import {
  useCreateQuestionMutation,
  useUpdateQuestionMutation,
  useGetExamsQuery,
  useGetQuestionsQuery,
} from '../../../slices/examApiSlice';
import { toast } from 'react-toastify';

const AddQuestionForm = () => {
  const [newQuestion, setNewQuestion] = useState('');
  const [newOptions, setNewOptions] = useState(['', '', '', '']);
  const [correctOptions, setCorrectOptions] = useState([false, false, false, false]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [editingQuestionId, setEditingQuestionId] = useState(null);

  const handleOptionChange = (index) => {
    const updatedCorrectOptions = [false, false, false, false];
    updatedCorrectOptions[index] = true;
    setCorrectOptions(updatedCorrectOptions);
  };

  const [createQuestion, { isLoading: isCreating }] = useCreateQuestionMutation();
  const [updateQuestion, { isLoading: isUpdating }] = useUpdateQuestionMutation();
  const { data: examsData } = useGetExamsQuery();
  const selectedExam = examsData?.find((exam) => exam.examId === selectedExamId);
  const { data: publishedQuestions = [] } = useGetQuestionsQuery(selectedExamId, {
    skip: !selectedExamId,
  });

  useEffect(() => {
    if (examsData && examsData.length > 0) {
      setSelectedExamId(examsData[0].examId);
    }
  }, [examsData]);

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setNewQuestion('');
    setNewOptions(['', '', '', '']);
    setCorrectOptions([false, false, false, false]);
  };

  const handleEditQuestion = (questionObj) => {
    setEditingQuestionId(questionObj._id || questionObj.id);
    setNewQuestion(questionObj.question);
    setNewOptions(questionObj.options.map((option) => option.optionText));
    setCorrectOptions(questionObj.options.map((option) => option.isCorrect));
  };

  const handleCancelEdit = () => {
    resetQuestionForm();
  };

  const handleAddQuestion = async () => {
    if (!selectedExamId) {
      swal('', 'Create and select an exam before publishing questions.', 'error');
      return;
    }
    if (newQuestion.trim() === '' || newOptions.some((option) => option.trim() === '')) {
      swal('', 'Please fill out the question and every answer option.', 'error');
      return;
    }
    if (correctOptions.filter(Boolean).length !== 1) {
      swal('', 'Mark exactly one answer as correct before publishing.', 'error');
      return;
    }
    if (selectedExam && publishedQuestions.length >= selectedExam.totalQuestions) {
      swal('', `This exam already has all ${selectedExam.totalQuestions} published questions.`, 'error');
      return;
    }

    const newQuestionObj = {
      question: newQuestion,
      options: newOptions.map((option, index) => ({
        optionText: option,
        isCorrect: correctOptions[index],
      })),
      examId: selectedExamId,
    };

    try {
      if (editingQuestionId) {
        const res = await updateQuestion({
          questionId: editingQuestionId,
          ...newQuestionObj,
        }).unwrap();
        if (res) {
          toast.success('Question updated successfully.');
        }
      } else {
        const res = await createQuestion(newQuestionObj).unwrap();
        if (res) {
          toast.success('Question added successfully!!!');
        }
      }
      resetQuestionForm();
    } catch (err) {
      swal('', editingQuestionId ? 'Failed to update the question. Please try again.' : 'Failed to create question. Please try again.', 'error');
    }
  };

  return (
    <Box sx={{ maxWidth: 800, margin: '0 auto', p: 2 }}>
      <Fade in={true} timeout={600}>
        <Box>
          <Typography variant="h5" fontWeight={700} mb={2} color="primary">
            Publish MCQ Questions
          </Typography>
          
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', mb: 4, borderRadius: 2 }}>
            <CardContent>
              <Typography variant="subtitle2" color="textSecondary" mb={1}>
                Select Exam Target
              </Typography>
              <Select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                fullWidth
                sx={{ mb: 2, borderRadius: 1 }}
              >
                {examsData &&
                  examsData.map((exam) => (
                    <MenuItem key={exam.examId} value={exam.examId}>
                      {exam.examName}
                    </MenuItem>
                  ))}
              </Select>

              {selectedExam && (
                <Alert severity="info" sx={{ borderRadius: 1 }}>
                  <strong>{publishedQuestions.length} of {selectedExam.totalQuestions}</strong> MCQ questions published.
                  Each question is published immediately to this exam.
                </Alert>
              )}
            </CardContent>
          </Card>

          <Typography variant="h6" fontWeight={700} mb={2}>
            Existing Questions
          </Typography>
          
          <Box mb={4}>
            {publishedQuestions.map((questionObj, questionIndex) => (
              <Grow in={true} timeout={800 + (questionIndex * 100)} key={questionIndex}>
                <Card 
                  elevation={0}
                  sx={{ 
                    mb: 2, 
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                    background: 'rgba(255, 255, 255, 0.5)',
                    backdropFilter: 'blur(10px)',
                  }}
                >
                  <CardContent>
                    <Typography variant="subtitle1" fontWeight={600} mb={2}>
                      Q{questionIndex + 1}. {questionObj.question}
                    </Typography>
                    <Stack spacing={1}>
                      {questionObj.options.map((option, optionIndex) => (
                        <Box 
                          key={optionIndex}
                          sx={{
                            p: 1.5,
                            borderRadius: 1,
                            bgcolor: option.isCorrect ? 'success.light' : 'background.paper',
                            color: option.isCorrect ? 'success.contrastText' : 'text.primary',
                            display: 'flex',
                            alignItems: 'center',
                            border: '1px solid',
                            borderColor: option.isCorrect ? 'success.main' : 'divider',
                          }}
                        >
                          {option.isCorrect ? <CheckCircleOutline sx={{ mr: 1 }} /> : <RadioButtonUnchecked sx={{ mr: 1, opacity: 0.5 }} />}
                          <Typography variant="body2">{option.optionText}</Typography>
                        </Box>
                      ))}
                      <Box display="flex" justifyContent="flex-end" mt={2}>
                        <Button
                          variant="outlined"
                          color="primary"
                          size="small"
                          onClick={() => handleEditQuestion(questionObj)}
                        >
                          Edit question
                        </Button>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Grow>
            ))}
            {publishedQuestions.length === 0 && (
              <Typography variant="body2" color="textSecondary" fontStyle="italic">
                No questions published yet.
              </Typography>
            )}
          </Box>

          <Divider sx={{ mb: 4 }} />

          <Typography variant="h6" fontWeight={700} mb={2}>
            {editingQuestionId ? 'Update Question' : 'Create New Question'}
          </Typography>

          <Card 
            elevation={2}
            sx={{
              borderRadius: 2,
              borderTop: '4px solid',
              borderColor: 'primary.main',
              boxShadow: '0 8px 24px rgba(0,0,0,0.08)'
            }}
          >
            <CardContent sx={{ p: 3 }}>
              <TextField
                label="Question Title"
                placeholder="Enter your multiple choice question here..."
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                fullWidth
                multiline
                rows={2}
                sx={{ mb: 3 }}
              />

              <Typography variant="subtitle2" color="textSecondary" mb={2}>
                Answer Options (Select the correct one)
              </Typography>

              {newOptions.map((option, index) => (
                <Stack
                  key={index}
                  direction="row"
                  alignItems="center"
                  spacing={2}
                  mb={2}
                  sx={{
                    p: 1,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: correctOptions[index] ? 'success.main' : 'transparent',
                    bgcolor: correctOptions[index] ? 'success.light' : 'transparent',
                    transition: 'all 0.2s',
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={correctOptions[index]}
                        onChange={() => handleOptionChange(index)}
                        color="success"
                        icon={<RadioButtonUnchecked />}
                        checkedIcon={<CheckCircleOutline />}
                      />
                    }
                    label=""
                    sx={{ m: 0 }}
                  />
                  <TextField
                    placeholder={`Option ${index + 1}`}
                    value={newOptions[index]}
                    onChange={(e) => {
                      const updatedOptions = [...newOptions];
                      updatedOptions[index] = e.target.value;
                      setNewOptions(updatedOptions);
                    }}
                    fullWidth
                    size="small"
                    sx={{ 
                      '& .MuiOutlinedInput-root': {
                        bgcolor: 'background.paper'
                      }
                    }}
                  />
                </Stack>
              ))}

              <Box mt={3} display="flex" justifyContent="flex-end">
                <Button
                  variant="contained"
                  onClick={handleAddQuestion}
                  disabled={isCreating || isUpdating || publishedQuestions.length >= (selectedExam?.totalQuestions || Infinity)}
                  startIcon={<AddCircleOutline />}
                  sx={{
                    px: 4,
                    py: 1.5,
                    borderRadius: 2,
                    fontWeight: 700,
                    background: 'linear-gradient(45deg, #1976d2 30%, #42a5f5 90%)',
                    boxShadow: '0 4px 12px rgba(25, 118, 210, 0.3)',
                    transition: 'transform 0.2s',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: '0 6px 16px rgba(25, 118, 210, 0.4)',
                    }
                  }}
                >
                  {isCreating || isUpdating ? (editingQuestionId ? 'Updating…' : 'Publishing…') : (editingQuestionId ? 'Update Question' : 'Publish MCQ Question')}
                </Button>
                {editingQuestionId && (
                  <Button variant="text" onClick={handleCancelEdit} sx={{ ml: 2 }}>
                    Cancel
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Fade>
    </Box>
  );
};

export default AddQuestionForm;
