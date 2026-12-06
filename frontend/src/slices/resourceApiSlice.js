import { apiSlice } from './apiSlice';

const RESOURCES_URL = '/api/resources';

export const resourceApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getResources: builder.query({
      query: () => RESOURCES_URL,
      providesTags: ['Resources'],
    }),
    createResource: builder.mutation({
      query: (body) => ({
        url: RESOURCES_URL,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Resources', 'Notifications'],
    }),
    deleteResource: builder.mutation({
      query: (id) => ({
        url: `${RESOURCES_URL}/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Resources'],
    }),
  }),
});

export const {
  useGetResourcesQuery,
  useCreateResourceMutation,
  useDeleteResourceMutation,
} = resourceApiSlice;
