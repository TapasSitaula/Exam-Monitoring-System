import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import {
  useApproveGroupStudentMutation,
  useCreateStudentGroupMutation,
  useGetMyGroupsQuery,
  useGetPendingGroupStudentsQuery,
  useRotateStudentGroupCodeMutation,
} from '../../slices/groupApiSlice';

const TeacherGroupsPage = () => {
  const { data = {}, isLoading } = useGetMyGroupsQuery();
  const { data: pendingStudents = [], refetch: refetchPending } = useGetPendingGroupStudentsQuery();
  const [createGroup, { isLoading: isCreating }] = useCreateStudentGroupMutation();
  const [rotateCode, { isLoading: isRotating }] = useRotateStudentGroupCodeMutation();
  const [approveStudent] = useApproveGroupStudentMutation();
  const [teacherGroupId, setTeacherGroupId] = useState('');
  const [name, setName] = useState('');
  const [sectionCode, setSectionCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [replacementCodes, setReplacementCodes] = useState({});
  const teacherGroups = data.teacherGroups || [];
  const studentGroups = data.studentGroups || [];

  const createSection = async (event) => {
    event.preventDefault();
    try {
      const section = await createGroup({ name, teacherGroupId, code: sectionCode }).unwrap();
      setNewCode(section.joinCode);
      setName('');
      setSectionCode('');
      toast.success('Section created. Save or share the code; it is shown only once.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to create the section.');
    }
  };

  const renewCode = async (groupId) => {
    try {
      const result = await rotateCode({ groupId, code: replacementCodes[groupId] }).unwrap();
      setNewCode(result.joinCode);
      setReplacementCodes({ ...replacementCodes, [groupId]: '' });
      toast.success('The old section code has been revoked.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to rotate the section code.');
    }
  };

  const approve = async (membershipId) => {
    try {
      await approveStudent(membershipId).unwrap();
      toast.success('Student approved.');
      refetchPending();
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to approve this student.');
    }
  };

  return (
    <PageContainer title="Teacher groups" description="Manage sections and student approvals">
      <Stack spacing={3} sx={{ maxWidth: 960, mx: 'auto', mt: 3 }}>
        <Card>
          <CardContent>
            <Stack component="form" spacing={2} onSubmit={createSection}>
              <Typography variant="h4">Create a student section</Typography>
              {!isLoading && teacherGroups.length === 0 && (
                <Alert severity="info">Ask an administrator to approve your account and assign you to a teacher group before creating sections.</Alert>
              )}
              <TextField
                select
                label="Assigned teacher group"
                value={teacherGroupId}
                onChange={(event) => setTeacherGroupId(event.target.value)}
                required
                disabled={!teacherGroups.length}
              >
                {teacherGroups.map((group) => (
                  <MenuItem key={group._id} value={group._id}>{group.name}</MenuItem>
                ))}
              </TextField>
              <TextField
                label="Section name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                inputProps={{ maxLength: 100 }}
              />
              <TextField
                label="Section join code (6-32 characters)"
                value={sectionCode}
                onChange={(event) => setSectionCode(event.target.value.toUpperCase())}
                required
                inputProps={{ minLength: 6, maxLength: 32, pattern: '[A-Za-z0-9-]+' }}
                helperText="Choose a hard-to-guess code using letters, numbers, and hyphens."
              />
              <Button type="submit" variant="contained" disabled={isCreating || !teacherGroupId || !sectionCode.trim()}>
                Create section
              </Button>
              {newCode && (
                <Alert severity="success">
                  New section code: <strong>{newCode}</strong> — copy it now; it will not be shown again.
                </Alert>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>Your sections</Typography>
            {studentGroups.length === 0 ? (
              <Typography color="text.secondary">No sections have been created yet.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {studentGroups.map((group) => (
                  <Stack
                    key={group._id}
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                    sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Stack>
                      <Typography fontWeight={600}>{group.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {teacherGroups.find((item) => String(item._id) === String(group.teacherGroupId))?.name}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip label={`Code ends ${group.codeHint}`} variant="outlined" />
                      <TextField
                        size="small"
                        label="New code (optional)"
                        value={replacementCodes[group._id] || ''}
                        onChange={(event) =>
                          setReplacementCodes({ ...replacementCodes, [group._id]: event.target.value.toUpperCase() })
                        }
                        inputProps={{ minLength: 6, maxLength: 32 }}
                      />
                      <Button size="small" disabled={isRotating} onClick={() => renewCode(group._id)}>
                        Change code
                      </Button>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>Pending student requests</Typography>
            {pendingStudents.length === 0 ? (
              <Typography color="text.secondary">There are no pending requests.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {pendingStudents.map((request) => (
                  <Stack
                    key={request._id}
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1}
                    sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Stack>
                      <Typography fontWeight={600}>{request.student?.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {request.student?.email} · {request.group?.name}
                      </Typography>
                    </Stack>
                    <Button variant="contained" size="small" onClick={() => approve(request._id)}>
                      Approve student
                    </Button>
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

export default TeacherGroupsPage;
