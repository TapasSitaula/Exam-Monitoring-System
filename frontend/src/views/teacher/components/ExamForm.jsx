import React from 'react';
import { useEffect } from 'react';
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Stack,
  Typography,
  IconButton,
  Divider,
  Radio,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';
import CodingQuestionForm from './CodingQuestionForm';

const CreateExam = ({ formik, title, subtitle, subtext, studentGroups = [], isEditing = false }) => {
  const { values, errors, touched, handleBlur, handleChange, handleSubmit } = formik;
  const isMcqExam = values.examType === 'mcq' || values.examType === 'mixed';
  const endDate = (() => {
    const start = new Date(values.liveDate);
    const duration = Number(values.duration);
    if (!values.liveDate || !Number.isFinite(start.getTime()) || !Number.isSafeInteger(duration) || duration < 1) {
      return '';
    }
    const end = new Date(start.getTime() + duration * 60_000);
    const localDate = new Date(end.getTime() - end.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
  })();

  useEffect(() => {
    if (!isMcqExam) return;
    const targetCount = Math.max(0, Number(values.totalQuestions) || 0);
    const current = Array.isArray(values.mcqQuestions) ? values.mcqQuestions : [];
    if (current.length === targetCount) return;

    if (current.length < targetCount) {
      const added = Array.from({ length: targetCount - current.length }, () => ({
        question: '',
        ansmarks: 1,
        options: [
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
          { optionText: '', isCorrect: false },
        ],
      }));
      formik.setFieldValue('mcqQuestions', [...current, ...added]);
    } else {
      formik.setFieldValue('mcqQuestions', current.slice(0, targetCount));
    }
  }, [values.totalQuestions, values.examType]);

  const updateMcqQuestion = (questionIndex, patch) => {
    const next = values.mcqQuestions.map((question, index) =>
      index === questionIndex ? { ...question, ...patch } : question,
    );
    formik.setFieldValue('mcqQuestions', next);
  };

  const updateMcqOption = (questionIndex, optionIndex, patch) => {
    const next = values.mcqQuestions.map((question, index) => {
      if (index !== questionIndex) return question;
      return {
        ...question,
        options: question.options.map((option, currentOptionIndex) =>
          currentOptionIndex === optionIndex ? { ...option, ...patch } : option,
        ),
      };
    });
    formik.setFieldValue('mcqQuestions', next);
  };

  const setCorrectOption = (questionIndex, optionIndex) => {
    const next = values.mcqQuestions.map((question, index) => {
      if (index !== questionIndex) return question;
      return {
        ...question,
        options: question.options.map((option, currentOptionIndex) => ({
          ...option,
          isCorrect: currentOptionIndex === optionIndex,
        })),
      };
    });
    formik.setFieldValue('mcqQuestions', next);
  };

  return (
    <>
      {title}

      {subtext}

      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack mb={3}>
          <FormControl fullWidth error={touched.studentGroupIds && Boolean(errors.studentGroupIds)}>
            <InputLabel id="student-groups-label">Student sections</InputLabel>
            <Select
              labelId="student-groups-label"
              multiple
              value={values.studentGroupIds || []}
              label="Student sections"
              onChange={(event) => formik.setFieldValue('studentGroupIds', event.target.value)}
              onBlur={() => formik.setFieldTouched('studentGroupIds', true)}
              renderValue={(selected) =>
                studentGroups
                  .filter((group) => selected.includes(group._id))
                  .map((group) => group.name)
                  .join(', ')
              }
            >
              {studentGroups.map((group) => (
                <MenuItem key={group._id} value={group._id}>{group.name}</MenuItem>
              ))}
            </Select>
            <FormHelperText>
              {errors.studentGroupIds || (studentGroups.length === 0 ? 'Create a section before creating an exam.' : 'Only approved students in selected sections can access this exam.')}
            </FormHelperText>
          </FormControl>
        </Stack>

        <Stack mb={3}>
          <CustomTextField
            id="examName"
            name="examName"
            label="Exam Name"
            variant="outlined"
            fullWidth
            value={values.examName}
            onChange={handleChange}
            error={touched.examName && Boolean(errors.examName)}
            helperText={touched.examName && errors.examName}
          />
        </Stack>

        <Stack mb={3}>
          <FormControl fullWidth>
            <InputLabel id="examType-label">Exam Type</InputLabel>
            <Select
              labelId="examType-label"
              id="examType"
              name="examType"
              value={values.examType}
              label="Exam Type"
              onChange={handleChange}
              onBlur={handleBlur}
            >
              <MenuItem value="mcq">MCQ Only</MenuItem>
              <MenuItem value="coding">Coding Only</MenuItem>
              <MenuItem value="theory">Theory Only</MenuItem>
              <MenuItem value="mixed">MCQ + Coding</MenuItem>
            </Select>
          </FormControl>
        </Stack>

        <Stack mb={3}>
          <CustomTextField
            id="totalQuestions"
            name="totalQuestions"
            label="Total Number of Questions"
            variant="outlined"
            fullWidth
            value={values.totalQuestions}
            onChange={handleChange}
            error={touched.totalQuestions && Boolean(errors.totalQuestions)}
            helperText={touched.totalQuestions && errors.totalQuestions}
          />
        </Stack>

        <Stack mb={3}>
          <CustomTextField
            id="duration"
            name="duration"
            label="Exam Duration (minutes)"
            variant="outlined"
            fullWidth
            value={values.duration}
            onChange={handleChange}
            error={touched.duration && Boolean(errors.duration)}
            helperText={touched.duration && errors.duration}
          />
        </Stack>

        <Stack mb={3}>
          <CustomTextField
            id="liveDate"
            name="liveDate"
            label="Live Date and Time"
            type="datetime-local"
            variant="outlined"
            fullWidth
            value={values.liveDate}
            onChange={handleChange}
            error={touched.liveDate && Boolean(errors.liveDate)}
            helperText={touched.liveDate && errors.liveDate}
            InputLabelProps={{
              shrink: true,
            }}
          />
        </Stack>

        <Stack mb={3}>
          <CustomTextField
            id="deadDate"
            label="Calculated End Date and Time"
            type="datetime-local"
            variant="outlined"
            fullWidth
            value={endDate}
            InputProps={{ readOnly: true }}
            helperText={endDate ? 'Calculated from the start time and exam duration.' : 'Enter a start time and duration to calculate the end time.'}
            InputLabelProps={{
              shrink: true,
            }}
          />
        </Stack>

        {(values.examType === 'coding' || values.examType === 'mixed') && (
          <CodingQuestionForm formik={formik} />
        )}

        {values.examType === 'theory' && (
          <Stack spacing={2} mb={3}>
            <Divider />
            <Typography variant="h6" fontWeight={700}>Theory Question</Typography>
            <CustomTextField
              name="theoryQuestion.question"
              label="Theory Question"
              multiline
              rows={3}
              fullWidth
              value={values.theoryQuestion.question}
              onChange={handleChange}
            />
            <CustomTextField
              name="theoryQuestion.instructions"
              label="Answer Instructions"
              multiline
              rows={2}
              fullWidth
              value={values.theoryQuestion.instructions}
              onChange={handleChange}
            />
          </Stack>
        )}

        {isMcqExam && (
          <Stack spacing={2} mb={3}>
            <Divider />
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6" fontWeight={700}>MCQ Question Builder</Typography>
              <Typography variant="body2" color="text.secondary">
                {values.mcqQuestions?.length || 0} / {values.totalQuestions || 0} questions
              </Typography>
            </Stack>
            {values.mcqQuestions?.map((mcq, questionIndex) => (
              <Box
                key={questionIndex}
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}
              >
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <Typography variant="subtitle1" fontWeight={700} sx={{ pt: 1 }}>
                    Q{questionIndex + 1}
                  </Typography>
                  <CustomTextField
                    label="Question"
                    multiline
                    rows={2}
                    fullWidth
                    value={mcq.question}
                    onChange={(event) =>
                      updateMcqQuestion(questionIndex, { question: event.target.value })
                    }
                  />
                  <IconButton
                    aria-label="Remove question"
                    disabled={values.mcqQuestions.length <= 1}
                    onClick={() => {
                      formik.setFieldValue(
                        'mcqQuestions',
                        values.mcqQuestions.filter((_, index) => index !== questionIndex),
                      );
                      formik.setFieldValue('totalQuestions', String(values.mcqQuestions.length - 1));
                    }}
                  >
                    <DeleteOutlineIcon />
                  </IconButton>
                </Stack>
                <Stack spacing={1} mt={2}>
                  {mcq.options.map((option, optionIndex) => (
                    <Stack direction="row" spacing={1} alignItems="center" key={optionIndex}>
                      <Radio
                        checked={option.isCorrect}
                        onChange={() => setCorrectOption(questionIndex, optionIndex)}
                        aria-label={`Mark option ${optionIndex + 1} correct`}
                      />
                      <CustomTextField
                        size="small"
                        fullWidth
                        label={`Option ${optionIndex + 1}`}
                        value={option.optionText}
                        onChange={(event) =>
                          updateMcqOption(questionIndex, optionIndex, {
                            optionText: event.target.value,
                          })
                        }
                      />
                    </Stack>
                  ))}
                </Stack>
              </Box>
            ))}
            {Number(values.totalQuestions) > 0 && (
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={() =>
                  formik.setFieldValue('totalQuestions', String((Number(values.totalQuestions) || 0) + 1))
                }
              >
                Add another MCQ
              </Button>
            )}
          </Stack>
        )}

        <Button
          color="primary"
          variant="contained"
          size="large"
          fullWidth
          type="submit"
          disabled={formik.isSubmitting}
        >
          {isEditing ? 'Save Changes' : 'Create Exam'}
        </Button>
      </Box>

      {subtitle}
    </>
  );
};

export default CreateExam;
