import { apiSlice } from './apiSlice';

const ADMIN_URL = '/api/admin';

export const adminApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    adminBootstrap: builder.mutation({
      query: (data) => ({
        url: `${ADMIN_URL}/bootstrap`,
        method: 'POST',
        body: data,
      }),
    }),
    getAdminUsers: builder.query({
      query: (params = {}) => ({
        url: `${ADMIN_URL}/users`,
        params,
      }),
      providesTags: ['AdminUsers'],
    }),
    createAdminUser: builder.mutation({
      query: (data) => ({
        url: `${ADMIN_URL}/users`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['AdminUsers', 'AdminActivity'],
    }),
    updateAdminUser: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `${ADMIN_URL}/users/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['AdminUsers', 'AdminActivity'],
    }),
    deleteAdminUser: builder.mutation({
      query: (id) => ({
        url: `${ADMIN_URL}/users/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['AdminUsers', 'AdminActivity'],
    }),
    getUniversities: builder.query({
      query: () => `${ADMIN_URL}/universities`,
      providesTags: ['Universities'],
    }),
    createUniversity: builder.mutation({
      query: (data) => ({
        url: `${ADMIN_URL}/universities`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Universities', 'AdminUsers', 'AdminActivity'],
    }),
    updateUniversity: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `${ADMIN_URL}/universities/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Universities', 'AdminUsers'],
    }),
    createAdditionalAdmin: builder.mutation({
      query: (data) => ({
        url: `${ADMIN_URL}/admins`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['AdminUsers', 'AdminActivity'],
    }),
    getAdminFaceReviewPhoto: builder.query({
      query: (id) => `${ADMIN_URL}/admins/${id}/face-review-photo`,
    }),
    approveAdditionalAdmin: builder.mutation({
      query: (id) => ({
        url: `${ADMIN_URL}/admins/${id}/approve`,
        method: 'PUT',
      }),
      invalidatesTags: ['AdminUsers', 'AdminActivity'],
    }),
    triggerUserPasswordReset: builder.mutation({
      query: (id) => ({
        url: `${ADMIN_URL}/users/${id}/password-reset`,
        method: 'POST',
      }),
      invalidatesTags: ['AdminActivity'],
    }),
    getAdminActivity: builder.query({
      query: () => `${ADMIN_URL}/activity`,
      providesTags: ['AdminActivity'],
    }),
    getAdminActivityLogs: builder.query({
      query: (params) => ({
        url: `${ADMIN_URL}/activity/logs`,
        params,
      }),
    }),
  }),
});

export const {
  useAdminBootstrapMutation,
  useGetAdminUsersQuery,
  useCreateAdminUserMutation,
  useUpdateAdminUserMutation,
  useDeleteAdminUserMutation,
  useGetUniversitiesQuery,
  useCreateUniversityMutation,
  useUpdateUniversityMutation,
  useCreateAdditionalAdminMutation,
  useLazyGetAdminFaceReviewPhotoQuery,
  useApproveAdditionalAdminMutation,
  useTriggerUserPasswordResetMutation,
  useGetAdminActivityQuery,
  useGetAdminActivityLogsQuery,
} = adminApiSlice;
