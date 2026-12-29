import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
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
  const [isExamFormOpen, setIsExamFormOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState('all');
  const { data: groupsResponse = {} } = useGetMyGroupsQuery();
  const studentGroups = groupsResponse.studentGroups || [];

  const groupNamesById = useMemo(
    () => new Map(studentGroups.map((group) => [String(group._id), group.name])),
    [studentGroups],
  );

  const filteredExams = useMemo(() => (
    selectedSection === 'all'
      ? exams
      : exams.filter((exam) =>
        (exam.studentGroupIds || []).some((groupId) =>
          String(groupId) === String(selectedSection),
        ),
      )
  ), [exams, selectedSection]);

  const formatExamDate = (value) => {
    if (!value) return 'Not scheduled';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Not scheduled'
      : date.toLocaleString([], {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
  };

  const getExamStatus = (exam) => {
    const now = Date.now();
    const live = exam.liveDate ? new Date(exam.liveDate).getTime() : 0;
    const dead = exam.deadDate ? new Date(exam.deadDate).getTime() : 0;
    if (live && now < live) return { label: 'Upcoming', color: 'primary' };
    if (dead && now > dead) return { label: 'Ended', color: 'default' };
    return { label: 'Live', color: 'success' };
  };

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
      setIsExamFormOpen(false);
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
    setIsExamFormOpen(true);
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

  const openCreateExam = () => {
    setEditingExam(null);
    formik.resetForm();
    setIsExamFormOpen(true);
  };

  const closeExamForm = () => {
    setIsExamFormOpen(false);
    setEditingExam(null);
    formik.resetForm();
  };

  return (
    <PageContainer title="Create Exam" description="Create a new exam">
      <Card sx={{ mb: 3, p: { xs: 2, md: 3 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={2}
          mb={3}
        >
          <Box>
            <Typography variant="h4" fontWeight={700}>Exam management</Typography>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              View, filter, and manage exams by student section.
            </Typography>
          </Box>
          <Button
            variant="contained"
            size="large"
            startIcon={<AddIcon />}
            onClick={openCreateExam}
            sx={{ alignSelf: { xs: 'stretch', sm: 'center' } }}
          >
            Add exam
          </Button>
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', md: 'center' }}
          mb={2}
        >
          <FormControl size="small" sx={{ minWidth: { xs: '100%', md: 280 } }}>
            <InputLabel id="exam-section-filter-label">Student section</InputLabel>
            <Select
              labelId="exam-section-filter-label"
              value={selectedSection}
              label="Student section"
              onChange={(event) => setSelectedSection(event.target.value)}
            >
              <MenuItem value="all">All sections</MenuItem>
              {studentGroups.map((group) => (
                <MenuItem key={group._id} value={group._id}>{group.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            {filteredExams.length} {filteredExams.length === 1 ? 'exam' : 'exams'} shown
          </Typography>
        </Stack>

        <Divider sx={{ mb: 2 }} />

        {exams.length === 0 ? (
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            No exams have been created yet. Use Add exam to create the first one.
          </Alert>
        ) : filteredExams.length === 0 ? (
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            No exams are assigned to this student section.
          </Alert>
        ) : (
          <Stack spacing={1.5}>
            {filteredExams.map((exam) => {
              const status = getExamStatus(exam);
              const sectionNames = (exam.studentGroupIds || [])
                .map((groupId) => groupNamesById.get(String(groupId)))
                .filter(Boolean);

              return (
                <Card
                  key={exam.examId || exam._id}
                  variant="outlined"
                  sx={{
                    p: { xs: 2, md: 2.5 },
                    borderRadius: 2,
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      borderColor: 'primary.main',
                      boxShadow: '0 8px 24px rgba(32, 50, 80, 0.08)',
                    },
                  }}
                >
                  <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Typography variant="h6" fontWeight={700}>{exam.examName}</Typography>
                        <Chip label={status.label} color={status.color} size="small" />
                      </Stack>
                      <Stack direction="row" spacing={0.75} alignItems="center" mt={1}>
                        <GroupsOutlinedIcon color="action" fontSize="small" />
                        <Typography variant="body2" color="text.secondary">
                          {sectionNames.length ? sectionNames.join(', ') : 'Assigned sections'}
                        </Typography>
                      </Stack>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Stack spacing={0.5}>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <CalendarMonthOutlinedIcon color="action" fontSize="small" />
                          <Typography variant="body2">{formatExamDate(exam.liveDate)}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <ScheduleOutlinedIcon color="action" fontSize="small" />
                          <Typography variant="body2" color="text.secondary">
                            {exam.duration} minutes · {exam.totalQuestions} questions · {(exam.examType || 'mcq').toUpperCase()}
                          </Typography>
                        </Stack>
                      </Stack>
                    </Grid>
                    <Grid item xs={12} md={2} sx={{ textAlign: { xs: 'left', md: 'right' } }}>
                      <Button
                        variant="outlined"
                        startIcon={<EditOutlinedIcon />}
                        onClick={() => startEditing(exam)}
                      >
                        Edit
                      </Button>
                    </Grid>
                  </Grid>
                </Card>
              );
            })}
          </Stack>
        )}
      </Card>

      <Dialog
        open={isExamFormOpen}
        onClose={closeExamForm}
        fullWidth
        maxWidth="md"
        scroll="paper"
      >
        <DialogTitle sx={{ pr: 7 }}>
          {editingExam ? 'Edit exam' : 'Create exam'}
        </DialogTitle>
        <DialogContent dividers>
          <Box py={1}>
            <ExamForm
              formik={formik}
              studentGroups={studentGroups}
              isEditing={Boolean(editingExam)}
              title={
                <Typography variant="h5" textAlign="center" color="textPrimary" mb={3}>
                  {editingExam ? 'Update exam details' : 'Exam details'}
                </Typography>
              }
            />
          </Box>
        </DialogContent>
      </Dialog>

      <QuestionManager />
    </PageContainer>
  );
};

export default CreateExamPage;
