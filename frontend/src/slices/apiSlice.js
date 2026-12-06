import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { logout } from './authSlice';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: process.env.REACT_APP_BACKEND_URL,
  credentials: 'include',
});

export const apiSlice = createApi({
  baseQuery: async (args, api, extraOptions) => {
    const result = await rawBaseQuery(args, api, extraOptions);
    if (result.error?.status === 401 && api.getState().auth?.userInfo) {
      api.dispatch(logout());
      api.dispatch(apiSlice.util.resetApiState());
    }
    return result;
  },

  tagTypes: [
    'User',
    'UserAccounts',
    'AdminUsers',
    'Universities',
    'AdminActivity',
    'AdminTeacherGroups',
    'Groups',
    'GroupApprovals',
    'Notifications',
    'Resources',
    'Exam',
    'ExamQuestions',
    'ExamProgress',
    'ProfilePeers',
    'PeerProfile',
    'AdminFeedback',
  ],
  // it like a prent to other api
  // it a build in builder
  endpoints: (builder) => ({}),
});
