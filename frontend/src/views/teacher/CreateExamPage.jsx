import React, { useState } from 'react';
import { Grid, Box, Card, Typography, Button, Stack } from '@mui/material';
import PageContainer from '../../components/container/PageContainer';
import ExamForm from './components/ExamForm';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { toast } from 'react-toastify';
import { useCreateExamMutation, useGetExamsQuery, useUpdateExamMutation } from '../../slices/examApiSlice.js';
import { useGetMyGroupsQuery } from '../../slices/groupApiSlice.js';
import QuestionManager from './components/QuestionManager';

const examValidationSchema = yup.object({
  examName: yup.string().required('Exam Name is required'),
  examType: yup.string().oneOf(['mcq', 'coding', 'theory', 'mixed']).required('Exam Type is required'),
  totalQuestions: yup
    .number()
    .typeError('Total Number of Questions must be a number')
    .integer('Total Number of Questions must be an integer')
    .positive('Total Number of Questions must be positive')
    .required('Total Number of Questions is required'),
  duration: yup
    .number()
    .typeError('Exam Duration must be a number')
    .integer('Exam Duration must be an integer')
    .min(1, 'Exam Duration must be at least 1 minute')
    .required('Exam Duration is required'),
  liveDate: yup.date().required('Live Date and Time is required'),
  codingQuestion: yup.object(),
  theoryQuestion: yup.object(),
  mcqQuestions: yup.array(),
  studentGroupIds: yup.array().of(yup.string()).min(1, 'Select at least one student section').required(),
})
  .test(
    'coding-question-required',
    'Coding Question is required for coding/mixed exams',
    function (values) {
      if (values?.examType === 'mcq') return true;
      return Boolean(values?.codingQuestion?.question?.trim()) ||
        this.createError({
          path: 'codingQuestion.question',
          message: 'Coding Question is required for coding/mixed exams',
        });
    },
  )
  .test(
    'theory-question-required',
    'Theory Question and instructions are required',
    function (values) {
      if (values?.examType !== 'theory') return true;
      return Boolean(values?.theoryQuestion?.question?.trim()) &&
        Boolean(values?.theoryQuestion?.instructions?.trim()) ||
        this.createError({
          path: 'theoryQuestion.question',
          message: 'Theory Question and instructions are required',
        });
    },
  )
  .test(
    'mcq-questions-required',
    'MCQ questions must exactly match the total question count',
    function (values) {
      if (!['mcq', 'mixed'].includes(values?.examType)) return true;
      const count = Number(values?.totalQuestions);
      if (values?.mcqQuestions?.length !== count) {
        return this.createError({
          path: 'mcqQuestions',
          message: `Create exactly ${count || 0} MCQ questions`,
        });
      }
      for (let index = 0; index < values.mcqQuestions.length; index += 1) {
        const mcq = values.mcqQuestions[index];
        if (!mcq.question?.trim() || mcq.options?.some((option) => !option.optionText?.trim())) {
          return this.createError({
            path: `mcqQuestions.${index}`,
            message: `Complete question ${index + 1} and all answer options`,
          });
        }
        if (mcq.options.filter((option) => option.isCorrect).length !== 1) {
          return this.createError({
            path: `mcqQuestions.${index}`,
            message: `Mark exactly one correct answer for question ${index + 1}`,
          });
        }
      }
      return true;
    },
  )
  .test(
    'coding-description-required',
    'Question Description is required for coding/mixed exams',
    function (values) {
      if (values?.examType === 'mcq') return true;
      return Boolean(values?.codingQuestion?.description?.trim()) ||
        this.createError({
          path: 'codingQuestion.description',
          message: 'Question Description is required for coding/mixed exams',
        });
    },
  );

const CreateExamPage = () => {
  const [createExam] = useCreateExamMutation();
  const [updateExam] = useUpdateExamMutation();
  const { data: exams = [] } = useGetExamsQuery();
  const [editingExam, setEditingExam] = useState(null);
  const { data: groupsResponse = {} } = useGetMyGroupsQuery();

  const initialExamValues = {
    examName: '',
    examType: 'mcq',
    totalQuestions: '',
    duration: '',
    liveDate: '',
    deadDate: '',
    codingQuestion: {
      question: '',
      description: '',
    },
    theoryQuestion: {
      question: '',
      instructions: '',
    },
    mcqQuestions: [],
    studentGroupIds: [],
  };

  const handleSubmit = async (values) => {
    try {
      const payload = {
        ...values,
        examName: values.examName.trim(),
        deadDate: new Date(
          new Date(values.liveDate).getTime() + Number(values.duration) * 60_000,
        ).toISOString(),
        codingQuestion:
          values.examType === 'coding' || values.examType === 'mixed'
            ? {
                question: values.codingQuestion.question.trim(),
                description: values.codingQuestion.description.trim(),
              }
            : undefined,
        theoryQuestion:
          values.examType === 'theory'
            ? {
                question: values.theoryQuestion.question.trim(),
                instructions: values.theoryQuestion.instructions.trim(),
              }
            : undefined,
        mcqQuestions:
          values.examType === 'mcq' || values.examType === 'mixed'
            ? values.mcqQuestions
            : [],
      };
      if (editingExam) {
        await updateExam({
          examId: editingExam.examId,
          basicOnly: true,
          examName: payload.examName,
          duration: payload.duration,
          liveDate: payload.liveDate,
          studentGroupIds: payload.studentGroupIds,
        }).unwrap();
        toast.success('Exam schedule updated successfully');
      } else {
        await createExam(payload).unwrap();
        toast.success('Exam created successfully');
      }
      formik.resetForm();
      setEditingExam(null);
    } catch (err) {
      toast.error(err?.data?.message || err.error || 'Failed to create exam');
    }
  };

  const formik = useFormik({
    initialValues: initialExamValues,
    validationSchema: (values) => editingExam
      ? yup.object({
          examName: yup.string().required('Exam Name is required'),
          duration: yup.number().min(1).required('Exam Duration is required'),
          liveDate: yup.date().required('Live Date and Time is required'),
          studentGroupIds: yup.array().min(1, 'Select at least one student section').required(),
          examType: yup.string(),
          totalQuestions: yup.number(),
        })
      : examValidationSchema,
    onSubmit: handleSubmit,
  });

  const startEditing = (exam) => {
    setEditingExam(exam);
    formik.setValues({
      ...initialExamValues,
      examName: exam.examName || '',
      examType: exam.examType || 'mcq',
      totalQuestions: exam.totalQuestions || '',
      duration: exam.duration || '',
      liveDate: exam.liveDate ? new Date(exam.liveDate).toISOString().slice(0, 16) : '',
      deadDate: exam.deadDate || '',
      studentGroupIds: (exam.studentGroupIds || []).map((id) => id.toString()),
    });
  };

  return (
    <PageContainer title="Create Exam" description="Create a new exam">
      <Card sx={{ mb: 3, p: 3, maxWidth: 800, mx: 'auto' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Edit scheduled exam</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose an existing exam to edit its name, schedule, duration, and sections.
            </Typography>
          </Box>
          {editingExam && (
            <Button
              color="inherit"
              onClick={() => {
                setEditingExam(null);
                formik.resetForm();
              }}
            >
              Cancel edit
            </Button>
          )}
        </Stack>
        <Stack spacing={1} sx={{ mt: 2 }}>
          {exams.map((exam) => (
            <Stack
              key={exam.examId || exam._id}
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={1}
            >
              <Typography>{exam.examName}</Typography>
              <Button size="small" variant="outlined" onClick={() => startEditing(exam)}>Edit exam</Button>
            </Stack>
          ))}
        </Stack>
      </Card>
      <Box
        sx={{
          position: 'relative',
          '&:before': {
            content: '""',
            background: 'radial-gradient(#d2f1df, #d3d7fa, #bad8f4)',
            backgroundSize: '400% 400%',
            animation: 'gradient 15s ease infinite',
            position: 'absolute',
            height: '100%',
            width: '100%',
            opacity: '0.3',
          },
        }}
      >
        <Grid container spacing={0} justifyContent="center" sx={{ height: '100vh' }}>
          <Grid
            item
            xs={12}
            sm={12}
            lg={12}
            xl={6}
            display="flex"
            justifyContent="center"
            alignItems="center"
          >
            <Card elevation={9} sx={{ p: 4, zIndex: 1, width: '100%', maxWidth: '800px' }}>
              <ExamForm
                formik={formik}
                studentGroups={groupsResponse.studentGroups || []}
                title={
                  <Typography variant="h3" textAlign="center" color="textPrimary" mb={1}>
                    {editingExam ? 'Edit Exam' : 'Create Exam'}
                  </Typography>
                }
              />
            </Card>
          </Grid>
        </Grid>
      </Box>
      <QuestionManager />
    </PageContainer>
  );
};

export default CreateExamPage;
