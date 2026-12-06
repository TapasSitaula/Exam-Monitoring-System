import { apiSlice } from './apiSlice';

const PROFILE_URL = '/api/profiles';

export const profileApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAdminFeedbackProfiles: builder.query({
      query: () => `${PROFILE_URL}/admin`,
      providesTags: ['AdminFeedback'],
    }),
    submitAdminFeedback: builder.mutation({
      query: ({ userId, ...body }) => ({
        url: `${PROFILE_URL}/${userId}/admin-feedback`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['AdminFeedback', 'ProfilePeers', 'PeerProfile'],
    }),
    getProfilePeers: builder.query({
      query: () => PROFILE_URL,
      providesTags: ['ProfilePeers'],
    }),
    getPeerProfile: builder.query({
      query: (userId) => `${PROFILE_URL}/${userId}`,
      providesTags: (_result, _error, userId) => [{ type: 'PeerProfile', id: userId }],
    }),
    submitProfileFeedback: builder.mutation({
      query: ({ userId, ...body }) => ({
        url: `${PROFILE_URL}/${userId}/feedback`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, data) => [
        { type: 'PeerProfile', id: data.userId },
        'ProfilePeers',
      ],
    }),
  }),
});

export const {
  useGetAdminFeedbackProfilesQuery,
  useSubmitAdminFeedbackMutation,
  useGetProfilePeersQuery,
  useGetPeerProfileQuery,
  useSubmitProfileFeedbackMutation,
} = profileApiSlice;
