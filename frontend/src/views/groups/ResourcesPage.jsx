import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import { useGetMyGroupsQuery } from '../../slices/groupApiSlice';
import {
  useCreateResourceMutation,
  useDeleteResourceMutation,
  useGetResourcesQuery,
} from '../../slices/resourceApiSlice';

const ResourcesPage = () => {
  const userInfo = useSelector((state) => state.auth.userInfo);
  const isTeacher = userInfo?.role === 'teacher';
  const { data: groupsResponse = {} } = useGetMyGroupsQuery();
  const { data: resources = [], isLoading, isError } = useGetResourcesQuery();
  const [createResource, { isLoading: isCreating }] = useCreateResourceMutation();
  const [deleteResource] = useDeleteResourceMutation();
  const [form, setForm] = useState({ title: '', description: '', url: '', studentGroupId: '' });
  const [file, setFile] = useState(null);
  const groups = groupsResponse.studentGroups || [];

  const submit = async (event) => {
    event.preventDefault();
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    if (file) body.append('file', file);
    try {
      await createResource(body).unwrap();
      setForm({ title: '', description: '', url: '', studentGroupId: '' });
      setFile(null);
      event.target.reset();
      toast.success('Resource shared with the selected section.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to share this resource.');
    }
  };

  const remove = async (resourceId) => {
    try {
      await deleteResource(resourceId).unwrap();
      toast.success('Resource deleted.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to delete this resource.');
    }
  };

  return (
    <PageContainer title="Learning resources" description="Share and access section resources">
      <Stack spacing={3} sx={{ maxWidth: 960, mx: 'auto', mt: 3 }}>
        {isTeacher && (
          <Card>
            <CardContent>
              <Stack component="form" spacing={2} onSubmit={submit}>
                <Typography variant="h4">Share a resource</Typography>
                {groups.length === 0 && (
                  <Alert severity="info">Create a section first; only students in the selected section can access its resources.</Alert>
                )}
                <TextField
                  label="Resource title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  inputProps={{ maxLength: 150 }}
                  required
                />
                <TextField
                  select
                  label="Student section"
                  value={form.studentGroupId}
                  onChange={(event) => setForm({ ...form, studentGroupId: event.target.value })}
                  required
                  disabled={!groups.length}
                >
                  {groups.map((group) => (
                    <MenuItem key={group._id} value={group._id}>{group.name}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Description"
                  multiline
                  minRows={2}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  inputProps={{ maxLength: 2000 }}
                />
                <TextField
                  label="Resource link (optional)"
                  type="url"
                  value={form.url}
                  onChange={(event) => setForm({ ...form, url: event.target.value })}
                  placeholder="https://..."
                />
                <Button component="label" variant="outlined">
                  {file?.name || 'Choose a file (optional)'}
                  <input
                    type="file"
                    hidden
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
                    onChange={(event) => setFile(event.target.files?.[0] || null)}
                  />
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Add a link, a file up to 25 MB, or both. Files are limited to common document and image types.
                </Typography>
                <Button type="submit" variant="contained" disabled={isCreating || groups.length === 0}>
                  Share resource
                </Button>
              </Stack>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>Resources for your sections</Typography>
            {isLoading ? <Typography>Loading resources...</Typography> : isError ? (
              <Alert severity="error">Resources could not be loaded.</Alert>
            ) : resources.length === 0 ? (
              <Typography color="text.secondary">No resources are available for your approved sections.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {resources.map((resource) => (
                  <Stack
                    key={resource._id}
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                    sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Stack>
                      <Typography fontWeight={600}>{resource.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {resource.studentGroupName}{resource.description ? ` · ${resource.description}` : ''}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      {resource.url && (
                        <Button size="small" href={resource.url} target="_blank" rel="noreferrer">
                          Open link
                        </Button>
                      )}
                      {resource.downloadUrl && (
                        <Button
                          size="small"
                          component="a"
                          href={`${process.env.REACT_APP_BACKEND_URL}${resource.downloadUrl}`}
                          download={resource.fileName || true}
                        >
                          Download {resource.fileName ? `(${resource.fileName})` : 'file'}
                        </Button>
                      )}
                      {isTeacher && (
                        <Button color="error" size="small" onClick={() => remove(resource._id)}>
                          Delete
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Stack>
    </PageContainer>
  );
};

export default ResourcesPage;
