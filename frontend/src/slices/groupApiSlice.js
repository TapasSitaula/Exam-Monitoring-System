import { apiSlice } from './apiSlice';

const GROUPS_URL = '/api/groups';
const ADMIN_URL = '/api/admin';

export const groupApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getMyGroups: builder.query({
      query: () => `${GROUPS_URL}/mine`,
      providesTags: ['Groups'],
    }),
    joinUniversity: builder.mutation({
      query: (data) => ({
        url: `${GROUPS_URL}/join-university`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Groups', 'Notifications'],
    }),
    joinStudentGroup: builder.mutation({
      query: (data) => ({
        url: `${GROUPS_URL}/join`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Groups', 'Notifications'],
    }),
    createStudentGroup: builder.mutation({
      query: (data) => ({
        url: GROUPS_URL,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Groups'],
    }),
    rotateStudentGroupCode: builder.mutation({
      query: ({ groupId, code }) => ({
        url: `${GROUPS_URL}/${groupId}/code`,
        method: 'PUT',
        body: code ? { code } : {},
      }),
      invalidatesTags: ['Groups'],
    }),
    getPendingGroupStudents: builder.query({
      query: (groupId) =>
        groupId
          ? `${GROUPS_URL}/${groupId}/pending-students`
          : `${GROUPS_URL}/pending-students`,
      providesTags: ['GroupApprovals'],
    }),
    approveGroupStudent: builder.mutation({
      query: (membershipId) => ({
        url: `${GROUPS_URL}/memberships/${membershipId}/approve`,
        method: 'PUT',
      }),
      invalidatesTags: ['GroupApprovals', 'Groups', 'Notifications'],
    }),
    getAdminTeacherGroups: builder.query({
      query: () => `${ADMIN_URL}/teacher-groups`,
      providesTags: ['AdminTeacherGroups'],
    }),
    createTeacherGroup: builder.mutation({
      query: (data) => ({
        url: `${ADMIN_URL}/teacher-groups`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['AdminTeacherGroups'],
    }),
    inviteTeacherToGroup: builder.mutation({
      query: ({ groupId, teacherId }) => ({
        url: `${ADMIN_URL}/teacher-groups/${groupId}/invitations`,
        method: 'POST',
        body: { teacherId },
      }),
      invalidatesTags: ['AdminTeacherGroups', 'AdminUsers'],
    }),
    adminRotateStudentGroupCode: builder.mutation({
      query: ({ groupId, code }) => ({
        url: `${ADMIN_URL}/sections/${groupId}/code`,
        method: 'PUT',
        body: code ? { code } : {},
      }),
      invalidatesTags: ['AdminTeacherGroups', 'Groups'],
    }),
  }),
});

export const {
  useGetMyGroupsQuery,
  useJoinUniversityMutation,
  useJoinStudentGroupMutation,
  useCreateStudentGroupMutation,
  useRotateStudentGroupCodeMutation,
  useGetPendingGroupStudentsQuery,
  useApproveGroupStudentMutation,
  useGetAdminTeacherGroupsQuery,
  useCreateTeacherGroupMutation,
  useInviteTeacherToGroupMutation,
  useAdminRotateStudentGroupCodeMutation,
} = groupApiSlice;
