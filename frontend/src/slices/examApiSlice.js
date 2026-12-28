import { apiSlice } from './apiSlice';

// Define the base URL for the exams API
const EXAMS_URL = '/api/users';

// Inject endpoints for the exam slice
export const examApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Get all exams
    getExams: builder.query({
      query: () => ({
        url: `${EXAMS_URL}/exam`,
        method: 'GET',
      }),
      providesTags: ['Exam'],
    }),
    // Create a new exam
    createExam: builder.mutation({
      query: (data) => ({
        url: `${EXAMS_URL}/exam`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Exam'],
    }),
    updateExam: builder.mutation({
      query: ({ examId, ...data }) => ({
        url: `${EXAMS_URL}/exam/${examId}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Exam'],
    }),
    updateExamProgress: builder.mutation({
      query: ({ examId, ...body }) => ({
        url: `${EXAMS_URL}/exam/${examId}/progress`,
        method: 'POST',
        body,
      }),
    }),
    getExamProgress: builder.query({
      query: (examId) => `${EXAMS_URL}/exam/${examId}/progress`,
      providesTags: (_result, _error, examId) => [{ type: 'ExamProgress', id: examId }],
    }),
    // Get questions for a specific exam
    getQuestions: builder.query({
      query: (examId) => ({
        url: `${EXAMS_URL}/exam/questions/${examId}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, examId) => [{ type: 'ExamQuestions', id: examId }],
    }),
    // Create a new question for an exam
    createQuestion: builder.mutation({
      query: (data) => ({
        url: `${EXAMS_URL}/exam/questions`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_result, _error, data) => [
        { type: 'ExamQuestions', id: data.examId },
        'Exam',
      ],
    }),
    updateQuestion: builder.mutation({
      query: ({ questionId, ...data }) => ({
        url: `${EXAMS_URL}/exam/questions/${questionId}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (_result, _error, data) => [{ type: 'ExamQuestions', id: data.examId }],
    }),

    //Delete an exam
    deleteExam: builder.mutation({
      query: (examId) => ({
        url: `${EXAMS_URL}/exam/${examId}`,
        method: 'POST',
        credentials: 'include',
      }),
      invalidatesTags: ['Exam'],
    }),
  }),
});

// Export the generated hooks for each endpoint
export const {
  useGetExamsQuery,
  useCreateExamMutation,
  useUpdateExamMutation,
  useUpdateExamProgressMutation,
  useGetExamProgressQuery,
  useGetQuestionsQuery,
  useCreateQuestionMutation,
  useUpdateQuestionMutation,
  useDeleteExamMutation,
} = examApiSlice;
