import { apiSlice } from './apiSlice';
const USERS_URL = '/api/users';

// inject endpoint we can create our enpoint here
// and the got injected in api slice endpoints part
// now in form we just have to hit this login action
export const userApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    //Login Api
    login: builder.mutation({
      //data contain email,password

      query: (data) => ({
        // backend url
        url: `${USERS_URL}/auth`,
        method: 'POST',
        body: data,
      }),
    }),
    adminLogin: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}/auth/admin`,
        method: 'POST',
        body: data,
      }),
    }),
    verifyFaceForPasswordReset: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}/password/verify-face`,
        method: 'POST',
        body: data,
      }),
    }),
    resetPassword: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}/password/reset`,
        method: 'POST',
        body: data,
      }),
    }),
    //Register Mutation Api
    register: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}`,
        method: 'POST',
        body: data,
      }),
    }),
    // LogOut Api
    logout: builder.mutation({
      query: () => ({
        url: `${USERS_URL}/logout`,
        method: 'POST',
      }),
    }),
    // Get the logged-in user's profile
    getProfile: builder.query({
      query: () => ({
        url: `${USERS_URL}/profile`,
        method: 'GET',
      }),
      providesTags: ['User'],
    }),
    getUserResults: builder.query({
      query: () => ({
        url: `${USERS_URL}/results/user`,
        method: 'GET',
      }),
    }),
    getAllResults: builder.query({
      query: () => ({
        url: `${USERS_URL}/results/all`,
        method: 'GET',
      }),
    }),
    // Update the logged-in user's profile (name / password only)
    updateUser: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}/profile`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['User'],
    }),
    // Teacher-only student approval endpoints
    getPendingStudents: builder.query({
      query: () => ({
        url: `${USERS_URL}/students/pending`,
        method: 'GET',
      }),
    }),
    approveStudent: builder.mutation({
      query: (id) => ({
        url: `${USERS_URL}/students/${id}/approve`,
        method: 'PUT',
      }),
    }),
    blockStudent: builder.mutation({
      query: (id) => ({
        url: `${USERS_URL}/students/${id}/block`,
        method: 'PUT',
      }),
    }),
    getManagedAccounts: builder.query({
      query: () => `${USERS_URL}/accounts`,
      providesTags: ['UserAccounts'],
    }),
    createManagedAccount: builder.mutation({
      query: (data) => ({
        url: `${USERS_URL}/accounts`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['UserAccounts'],
    }),
    updateManagedAccount: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `${USERS_URL}/accounts/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['UserAccounts'],
    }),
    deleteManagedAccount: builder.mutation({
      query: (id) => ({
        url: `${USERS_URL}/accounts/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['UserAccounts'],
    }),
  }),
});

// it specify convention to export them
// like for mutation we have to add use + name + Mutation
// like for query we have to add use + name + query
export const {
  useLoginMutation,
  useAdminLoginMutation,
  useVerifyFaceForPasswordResetMutation,
  useResetPasswordMutation,
  useLogoutMutation,
  useRegisterMutation,
  useGetProfileQuery,
  useGetUserResultsQuery,
  useGetAllResultsQuery,
  useUpdateUserMutation,
  useGetPendingStudentsQuery,
  useApproveStudentMutation,
  useBlockStudentMutation,
  useGetManagedAccountsQuery,
  useCreateManagedAccountMutation,
  useUpdateManagedAccountMutation,
  useDeleteManagedAccountMutation,
} = userApiSlice;
