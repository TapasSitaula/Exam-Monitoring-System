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
import { toast } from 'react-toastify';
import {
  useAdminRotateStudentGroupCodeMutation,
  useCreateTeacherGroupMutation,
  useGetAdminTeacherGroupsQuery,
  useInviteTeacherToGroupMutation,
} from '../../slices/groupApiSlice';
import { useGetAdminUsersQuery, useGetUniversitiesQuery } from '../../slices/adminApiSlice';

const AdminTeacherGroupsPanel = () => {
  const { data: groups = [], isLoading, isError } = useGetAdminTeacherGroupsQuery();
  const { data: universities = [] } = useGetUniversitiesQuery();
  const { data: teachers = [] } = useGetAdminUsersQuery({ role: 'teacher' });
  const [createGroup, { isLoading: isCreating }] = useCreateTeacherGroupMutation();
  const [inviteTeacher, { isLoading: isInviting }] = useInviteTeacherToGroupMutation();
  const [rotateSectionCode, { isLoading: isRotatingCode }] = useAdminRotateStudentGroupCodeMutation();
  const [form, setForm] = useState({ name: '', universityId: '' });
  const [selectedTeachers, setSelectedTeachers] = useState({});
  const [replacementCodes, setReplacementCodes] = useState({});
  const [newSectionCode, setNewSectionCode] = useState('');
  const activeTeachers = teachers.filter((teacher) => teacher.status !== 'blocked');

  const create = async (event) => {
    event.preventDefault();
    try {
      await createGroup(form).unwrap();
      setForm({ name: '', universityId: '' });
      toast.success('Teacher group created.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to create the teacher group.');
    }
  };

  const approveAndInvite = async (groupId) => {
    const teacherId = selectedTeachers[groupId];
    if (!teacherId) {
      toast.error('Choose a teacher first.');
      return;
    }
    try {
      const result = await inviteTeacher({ groupId, teacherId }).unwrap();
      setSelectedTeachers({ ...selectedTeachers, [groupId]: '' });
      toast.success(result.message);
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to approve and invite this teacher.');
    }
  };

  const changeSectionCode = async (sectionId) => {
    try {
      const result = await rotateSectionCode({
        groupId: sectionId,
        code: replacementCodes[sectionId],
      }).unwrap();
      setNewSectionCode(result.joinCode);
      setReplacementCodes({ ...replacementCodes, [sectionId]: '' });
      toast.success('Section code changed. Share the new code with the student group.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to change this section code.');
    }
  };

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <Stack component="form" spacing={2} onSubmit={create}>
            <Typography variant="h5">Create a teacher group</Typography>
            <Alert severity="info">
              Choose a university, create a group, then approve teachers by sending a personal one-time invitation.
            </Alert>
            <TextField
              label="Teacher group name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              inputProps={{ minLength: 2, maxLength: 100 }}
              required
            />
            <TextField
              select
              label="University"
              value={form.universityId}
              onChange={(event) => setForm({ ...form, universityId: event.target.value })}
              required
            >
              {universities.filter((university) => university.isActive).map((university) => (
                <MenuItem key={university._id} value={university._id}>{university.name}</MenuItem>
              ))}
            </TextField>
            <Button type="submit" variant="contained" disabled={isCreating || !universities.length}>
              Create teacher group
            </Button>
          </Stack>
        </CardContent>
      </Card>

      {isError && <Alert severity="error">Teacher groups could not be loaded.</Alert>}
      {isLoading ? <Typography>Loading teacher groups...</Typography> : groups.map((group) => (
        <Card key={group._id}>
          <CardContent>
            <Stack spacing={2}>
              <Stack>
                <Typography variant="h6">{group.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {group.universityId?.name || 'University'} · {group.isActive ? 'Active' : 'Inactive'}
                </Typography>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <TextField
                  select
                  label="Select teacher to approve"
                  value={selectedTeachers[group._id] || ''}
                  onChange={(event) => setSelectedTeachers({ ...selectedTeachers, [group._id]: event.target.value })}
                  fullWidth
                >
                  {activeTeachers
                    .filter((teacher) =>
                      !teacher.universityId ||
                      String(teacher.universityId) === String(group.universityId?._id),
                    )
                    .filter((teacher) =>
                      !group.teachers?.some(
                        (member) =>
                          String(member._id) === String(teacher._id) &&
                          member.membershipStatus === 'active',
                      ),
                    )
                    .map((teacher) => (
                    <MenuItem key={teacher._id} value={teacher._id}>
                      {teacher.name} · {teacher.email} · {teacher.status}
                    </MenuItem>
                    ))}
                </TextField>
                <Button
                  variant="contained"
                  disabled={isInviting || !selectedTeachers[group._id]}
                  onClick={() => approveAndInvite(group._id)}
                >
                  Approve &amp; invite
                </Button>
              </Stack>
              <Stack spacing={1}>
                <Typography fontWeight={600}>Teachers</Typography>
                {group.teachers?.length ? group.teachers.map((teacher) => (
                  <Typography key={teacher._id} variant="body2">
                    {teacher.name} ({teacher.email}) · {teacher.membershipStatus}
                    {teacher.codeHint ? ` · invite code ends ${teacher.codeHint}` : ''}
                  </Typography>
                )) : <Typography variant="body2" color="text.secondary">No teachers assigned yet.</Typography>}
              </Stack>
              <Stack spacing={1}>
                <Typography fontWeight={600}>Student sections and codes</Typography>
                {group.studentGroups?.length ? group.studentGroups.map((section) => (
                  <Stack
                    key={section._id}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                  >
                    <Typography sx={{ flex: 1 }}>
                      {section.name} · current code ends {section.codeHint}
                    </Typography>
                    <TextField
                      size="small"
                      label="New student code (optional)"
                      value={replacementCodes[section._id] || ''}
                      onChange={(event) =>
                        setReplacementCodes({
                          ...replacementCodes,
                          [section._id]: event.target.value.toUpperCase(),
                        })
                      }
                      inputProps={{ minLength: 6, maxLength: 32 }}
                    />
                    <Button
                      size="small"
                      disabled={isRotatingCode}
                      onClick={() => changeSectionCode(section._id)}
                    >
                      Change code
                    </Button>
                  </Stack>
                )) : <Typography variant="body2" color="text.secondary">No student sections yet.</Typography>}
                {newSectionCode && (
                  <Alert severity="warning">
                    New section code: <strong>{newSectionCode}</strong>. Save and share it; it will not be shown again.
                  </Alert>
                )}
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};

export default AdminTeacherGroupsPanel;
