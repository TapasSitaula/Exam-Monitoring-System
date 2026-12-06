import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import SelfieEnrollment from '../authentication/SelfieEnrollment';
import {
  useCreateAdditionalAdminMutation,
  useCreateAdminUserMutation,
  useCreateUniversityMutation,
  useDeleteAdminUserMutation,
  useGetAdminActivityQuery,
  useGetAdminActivityLogsQuery,
  useGetAdminUsersQuery,
  useGetUniversitiesQuery,
  useApproveAdditionalAdminMutation,
  useLazyGetAdminFaceReviewPhotoQuery,
  useTriggerUserPasswordResetMutation,
  useUpdateAdminUserMutation,
  useUpdateUniversityMutation,
} from '../../slices/adminApiSlice';
import AdminTeacherGroupsPanel from './AdminTeacherGroupsPanel';
import AdminFeedbackPanel from './AdminFeedbackPanel';

const EMPTY_USER = {
  name: '',
  email: '',
  phoneNumber: '',
  studentId: '',
  teacherId: '',
  password: '',
  role: 'student',
  status: 'pending',
  universityId: '',
};

const AccountPanel = () => {
  const [roleFilter, setRoleFilter] = useState('all');
  const [universityFilter, setUniversityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const params = roleFilter === 'all' ? {} : { role: roleFilter };
  const { data: users = [], isLoading, isError } = useGetAdminUsersQuery(params);
  const { data: universities = [] } = useGetUniversitiesQuery();
  const [createUser, { isLoading: isCreating }] = useCreateAdminUserMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateAdminUserMutation();
  const [deleteUser] = useDeleteAdminUserMutation();
  const [createAdmin, { isLoading: isCreatingAdmin }] = useCreateAdditionalAdminMutation();
  const [approveAdmin, { isLoading: isApprovingAdmin }] = useApproveAdditionalAdminMutation();
  const [getAdminFaceReviewPhoto, { isLoading: isLoadingFacePhoto }] = useLazyGetAdminFaceReviewPhotoQuery();
  const [triggerPasswordReset, { isLoading: isSendingReset }] = useTriggerUserPasswordResetMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [adminDialogOpen, setAdminDialogOpen] = useState(false);
  const [detailsUser, setDetailsUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [faceEnrollment, setFaceEnrollment] = useState(null);
  const [faceConsent, setFaceConsent] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '' });
  const [adminFaceEnrollment, setAdminFaceEnrollment] = useState(null);
  const [adminFaceConsent, setAdminFaceConsent] = useState(false);
  const [faceReviewAdmin, setFaceReviewAdmin] = useState(null);
  const [faceReviewPhoto, setFaceReviewPhoto] = useState('');
  const saving = isCreating || isUpdating;
  const term = search.trim().toLowerCase();
  const displayedUsers = useMemo(
    () =>
      users.filter((user) => {
        const universityMatches =
          universityFilter === 'all' ||
          (universityFilter === 'unassigned'
            ? !user.universityId
            : user.universityId === universityFilter);
        const searchMatches = [
          user._id,
          user.name,
          user.email,
          user.phoneNumber,
          user.studentId,
          user.teacherId,
          user.role,
          user.universityName,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));
        return universityMatches && searchMatches;
      }),
    [term, universityFilter, users],
  );

  const openCreate = () => {
    setEditingUser(null);
    setForm(EMPTY_USER);
    setFaceEnrollment(null);
    setFaceConsent(false);
    setDialogOpen(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    setForm({
      name: user.name || '',
      email: user.email || '',
      phoneNumber: user.phoneNumber || '',
      studentId: user.studentId || '',
      teacherId: user.teacherId || '',
      password: '',
      role: user.role,
      status: user.status || 'active',
      universityId: user.universityId || '',
    });
    setFaceEnrollment(null);
    setFaceConsent(false);
    setDialogOpen(true);
  };

  const copyId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      toast.success('User ID copied.');
    } catch {
      toast.error('Clipboard access failed. Select and copy the ID from the details view.');
    }
  };

  const saveUser = async (event) => {
    event.preventDefault();
    const data = { ...form };
    if (editingUser && !data.password) delete data.password;
    if (!editingUser) {
      if (!faceEnrollment?.descriptor || !faceConsent) {
        toast.error('The user must complete face enrollment and consent before account creation.');
        return;
      }
      data.faceDescriptor = faceEnrollment.descriptor;
      data.faceEnrollmentConsent = true;
    }
    try {
      if (editingUser) {
        await updateUser({ id: editingUser._id, ...data }).unwrap();
        toast.success('Account updated.');
      } else {
        await createUser(data).unwrap();
        toast.success('Account created.');
      }
      setDialogOpen(false);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not save this account.');
    }
  };

  const removeUser = async (user) => {
    if (!window.confirm(`Delete ${user.name}'s account? Existing exam records will be retained.`)) return;
    try {
      await deleteUser(user._id).unwrap();
      toast.success('Account deleted.');
    } catch (error) {
      toast.error(error?.data?.message || 'Could not delete this account.');
    }
  };

  const saveAdmin = async (event) => {
    event.preventDefault();
    if (!adminFaceEnrollment?.descriptor || !adminFaceEnrollment.photoUrl || !adminFaceConsent) {
      toast.error('Complete the face check, capture a selfie, and provide consent.');
      return;
    }
    try {
      await createAdmin({
        ...adminForm,
        faceDescriptor: adminFaceEnrollment.descriptor,
        faceReviewPhoto: adminFaceEnrollment.photoUrl,
        faceEnrollmentConsent: true,
      }).unwrap();
      toast.success('Admin account created and held for selfie review.');
      setAdminDialogOpen(false);
      setAdminForm({ name: '', email: '', password: '' });
      setAdminFaceEnrollment(null);
      setAdminFaceConsent(false);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not create administrator.');
    }
  };

  const reviewAdminFace = async (user) => {
    setFaceReviewAdmin(user);
    setFaceReviewPhoto('');
    try {
      const response = await getAdminFaceReviewPhoto(user._id).unwrap();
      setFaceReviewPhoto(response.photoData);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not load this selfie.');
      setFaceReviewAdmin(null);
    }
  };

  const approveAdminAccount = async () => {
    if (!faceReviewAdmin) return;
    try {
      await approveAdmin(faceReviewAdmin._id).unwrap();
      toast.success('Admin approved. The retained selfie was deleted.');
      setFaceReviewAdmin(null);
      setFaceReviewPhoto('');
    } catch (error) {
      toast.error(error?.data?.message || 'Could not approve this admin.');
    }
  };

  const sendPasswordReset = async (user) => {
    try {
      const response = await triggerPasswordReset(user._id).unwrap();
      toast.success(response.message);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not send a password reset.');
    }
  };

  return (
    <>
      <DashboardCard
        title="User details"
        subtitle="View all registered accounts and manage teacher and student details. Admin accounts are protected; passwords are never displayed."
        action={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button variant="outlined" onClick={() => setAdminDialogOpen(true)}>
              Create admin
            </Button>
            <Button variant="contained" onClick={openCreate}>
              Add user
            </Button>
          </Stack>
        }
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} mb={2}>
          <TextField
            size="small"
            label="Search users"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            sx={{ minWidth: 220 }}
          />
          <Select
            size="small"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter by role"
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="all">All roles</MenuItem>
            <MenuItem value="student">Students</MenuItem>
            <MenuItem value="teacher">Teachers</MenuItem>
            <MenuItem value="admin">Admins</MenuItem>
          </Select>
          <Select
            size="small"
            value={universityFilter}
            onChange={(event) => setUniversityFilter(event.target.value)}
            aria-label="Filter by university"
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="all">All universities</MenuItem>
            <MenuItem value="unassigned">Unassigned</MenuItem>
            {universities.map((university) => (
              <MenuItem key={university._id} value={university._id}>
                {university.name}
              </MenuItem>
            ))}
          </Select>
        </Stack>
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={4}><CircularProgress /></Box>
        ) : isError ? (
          <Alert severity="error">Could not load user accounts.</Alert>
        ) : displayedUsers.length === 0 ? (
          <Typography>No accounts match these filters.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>User ID</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Student / Teacher ID</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>University</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Face</TableCell>
                  <TableCell>Last login</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {displayedUsers.map((user) => (
                  <TableRow key={user._id}>
                    <TableCell>
                      <Stack direction="row" spacing={0.25} alignItems="center">
                        <Typography variant="caption" sx={{ fontFamily: 'monospace' }} title={user._id}>
                          {`${user._id.slice(0, 7)}...`}
                        </Typography>
                        <IconButton size="small" aria-label="Copy user ID" onClick={() => copyId(user._id)}>
                          <ContentCopyIcon fontSize="inherit" />
                        </IconButton>
                      </Stack>
                    </TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phoneNumber || '-'}</TableCell>
                    <TableCell>{user.role === 'teacher' ? user.teacherId || '-' : user.studentId || '-'}</TableCell>
                    <TableCell>{user.role}</TableCell>
                    <TableCell>{user.universityName}</TableCell>
                    <TableCell>{user.status}</TableCell>
                    <TableCell>{user.hasFaceData ? 'Enrolled' : 'Missing'}</TableCell>
                    <TableCell>{user.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never'}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Button size="small" onClick={() => setDetailsUser(user)}>Details</Button>
                        {user.role !== 'admin' && (
                          <>
                            <Button size="small" disabled={isSendingReset} onClick={() => sendPasswordReset(user)}>
                              Reset password
                            </Button>
                            <Button size="small" onClick={() => openEdit(user)}>Edit</Button>
                            <Button size="small" color="error" onClick={() => removeUser(user)}>Delete</Button>
                          </>
                        )}
                        {user.role === 'admin' && user.status === 'pending' && user.hasFaceReviewPhoto && (
                          <Button size="small" onClick={() => reviewAdminFace(user)}>Review selfie</Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={saveUser}>
          <DialogTitle>{editingUser ? 'Edit account' : 'Create account'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField label="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth />
              <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth />
              <TextField label="Phone (optional)" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} fullWidth />
              <TextField select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} fullWidth>
                <MenuItem value="student">Student</MenuItem>
                <MenuItem value="teacher">Teacher</MenuItem>
              </TextField>
              {form.role === 'student' && (
                <TextField label="Student ID" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required fullWidth />
              )}
              {form.role === 'teacher' && (
                <TextField label="Teacher ID" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} required fullWidth />
              )}
              <TextField select label="University" value={form.universityId} onChange={(e) => setForm({ ...form, universityId: e.target.value })} required={!editingUser} fullWidth>
                {editingUser && <MenuItem value="">Unassigned</MenuItem>}
                {universities.filter((university) => university.isActive).map((university) => (
                  <MenuItem key={university._id} value={university._id}>{university.name}</MenuItem>
                ))}
              </TextField>
              {editingUser && (
                <TextField select label="Account status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} fullWidth>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="blocked">Blocked</MenuItem>
                </TextField>
              )}
              <TextField
                label={editingUser ? 'New password (leave blank to keep current)' : 'Temporary password'}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editingUser}
                inputProps={{ minLength: 8, maxLength: 128 }}
                fullWidth
              />
              {!editingUser && (
                <>
                  <SelfieEnrollment value={faceEnrollment} onChange={setFaceEnrollment} />
                  <FormControlLabel
                    control={<Checkbox checked={faceConsent} onChange={(e) => setFaceConsent(e.target.checked)} />}
                    label="The user is present and consents to this face enrollment."
                  />
                  <Alert severity="info">
                    New students start pending. New teachers can sign in as soon as the account is created.
                  </Alert>
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : editingUser ? 'Save changes' : 'Create account'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={adminDialogOpen} onClose={() => setAdminDialogOpen(false)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={saveAdmin}>
          <DialogTitle>Create additional administrator</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField label="Full name" value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} required fullWidth />
              <TextField label="Email" type="email" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} required fullWidth />
              <TextField label="Password (12+ characters)" type="password" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} inputProps={{ minLength: 12, maxLength: 128 }} required fullWidth />
              <SelfieEnrollment value={adminFaceEnrollment} onChange={setAdminFaceEnrollment} capturePhoto />
              <FormControlLabel
                control={<Checkbox checked={adminFaceConsent} onChange={(event) => setAdminFaceConsent(event.target.checked)} />}
                label="The admin is present and consents to face enrollment and temporary selfie review."
              />
              <Alert severity="info">This account remains pending until another administrator approves the selfie.</Alert>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setAdminDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isCreatingAdmin}>
              {isCreatingAdmin ? 'Creating...' : 'Create admin'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(faceReviewAdmin)} onClose={() => setFaceReviewAdmin(null)} fullWidth maxWidth="sm">
        <DialogTitle>Review administrator selfie</DialogTitle>
        <DialogContent>
          <Stack spacing={2} alignItems="center">
            <Typography>{faceReviewAdmin?.name} · {faceReviewAdmin?.email}</Typography>
            {isLoadingFacePhoto ? <CircularProgress /> : faceReviewPhoto ? (
              <Box
                component="img"
                src={faceReviewPhoto}
                alt={`Selfie submitted by ${faceReviewAdmin?.name}`}
                sx={{ width: '100%', maxWidth: 420, borderRadius: 2 }}
              />
            ) : <Alert severity="warning">No selfie image is available.</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setFaceReviewAdmin(null)}>Close</Button>
          <Button variant="contained" onClick={approveAdminAccount} disabled={!faceReviewPhoto || isApprovingAdmin}>
            {isApprovingAdmin ? 'Approving...' : 'Approve admin'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(detailsUser)} onClose={() => setDetailsUser(null)} fullWidth maxWidth="sm">
        {detailsUser && (
          <>
            <DialogTitle>Account details</DialogTitle>
            <DialogContent>
              <Stack spacing={1.5} divider={<Divider flexItem />}>
                {[
                  ['User ID', detailsUser._id],
                  ['Name', detailsUser.name],
                  ['Email', detailsUser.email],
                  ['Phone', detailsUser.phoneNumber || 'Not set'],
                  [detailsUser.role === 'teacher' ? 'Teacher ID' : 'Student ID', detailsUser.role === 'teacher' ? detailsUser.teacherId || 'Not set' : detailsUser.studentId || 'Not set'],
                  ['Role', detailsUser.role],
                  ['University', detailsUser.universityName],
                  ['Status', detailsUser.status],
                  ['Face enrollment', detailsUser.hasFaceData ? 'Enrolled' : 'Not enrolled'],
                  ['Registered', detailsUser.createdAt ? new Date(detailsUser.createdAt).toLocaleString() : 'Unknown'],
                  ['Last login', detailsUser.lastLogin ? new Date(detailsUser.lastLogin).toLocaleString() : 'Never'],
                ].map(([label, value]) => (
                  <Box key={label}>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                    <Typography sx={label === 'User ID' ? { fontFamily: 'monospace', overflowWrap: 'anywhere' } : undefined}>
                      {value}
                    </Typography>
                  </Box>
                ))}
                <Alert severity="info">Passwords are stored as hashes and cannot be viewed.</Alert>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              {detailsUser.role !== 'admin' && (
                <Button
                  onClick={() => {
                    const user = detailsUser;
                    setDetailsUser(null);
                    openEdit(user);
                  }}
                >
                  Edit account
                </Button>
              )}
              <Button onClick={() => copyId(detailsUser._id)}>Copy ID</Button>
              <Button onClick={() => setDetailsUser(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
};

const UniversityPanel = () => {
  const { data: universities = [], isLoading, isError } = useGetUniversitiesQuery();
  const [createUniversity, { isLoading: isCreating }] = useCreateUniversityMutation();
  const [updateUniversity, { isLoading: isUpdating }] = useUpdateUniversityMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUniversity, setEditingUniversity] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', isActive: true });
  const [createdCode, setCreatedCode] = useState('');

  const openCreate = () => {
    setEditingUniversity(null);
    setForm({ name: '', code: '', isActive: true });
    setDialogOpen(true);
  };

  const openEdit = (university) => {
    setEditingUniversity(university);
    setForm({ name: university.name, code: '', isActive: university.isActive });
    setDialogOpen(true);
  };

  const saveUniversity = async (event) => {
    event.preventDefault();
    try {
      if (editingUniversity) {
        const result = await updateUniversity({ id: editingUniversity._id, ...form }).unwrap();
        if (result.universityCode) setCreatedCode(result.universityCode);
        toast.success('University updated.');
      } else {
        const result = await createUniversity(form).unwrap();
        setCreatedCode(result.universityCode);
        toast.success('University created.');
      }
      setDialogOpen(false);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not save the university.');
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(createdCode);
      toast.success('University code copied.');
    } catch {
      toast.error('Clipboard access failed. Select and copy the displayed code.');
    }
  };

  return (
    <>
      <DashboardCard
        title="Universities"
        subtitle="Create a shared signup code for students and teachers. Codes are shown only when created or rotated."
        action={<Button variant="contained" onClick={openCreate}>Create university</Button>}
      >
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={4}><CircularProgress /></Box>
        ) : isError ? (
          <Alert severity="error">Could not load universities.</Alert>
        ) : universities.length === 0 ? (
          <Typography>No universities created yet.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>University</TableCell>
                  <TableCell>Code hint</TableCell>
                  <TableCell>Users</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {universities.map((university) => (
                  <TableRow key={university._id}>
                    <TableCell>{university.name}</TableCell>
                    <TableCell>••••-{university.codeHint}</TableCell>
                    <TableCell>{university.userCount}</TableCell>
                    <TableCell>{university.isActive ? 'Active' : 'Inactive'}</TableCell>
                    <TableCell>{new Date(university.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell><Button size="small" onClick={() => openEdit(university)}>Edit / rotate code</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={saveUniversity}>
          <DialogTitle>{editingUniversity ? 'Edit university' : 'Create university'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField label="University name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} inputProps={{ minLength: 2, maxLength: 100 }} required fullWidth />
              <TextField
                label={editingUniversity ? 'New code (optional; leave blank to keep current)' : 'University signup code'}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                inputProps={{ minLength: 6, maxLength: 32 }}
                required={!editingUniversity}
                helperText="Use 6-32 letters, numbers, or hyphens."
                fullWidth
              />
              {editingUniversity && (
                <FormControlLabel
                  control={<Checkbox checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />}
                  label="Allow new signups with this code"
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isCreating || isUpdating}>
              {isCreating || isUpdating ? 'Saving...' : 'Save'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(createdCode)} onClose={() => setCreatedCode('')} fullWidth maxWidth="xs">
        <DialogTitle>Save this university code</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This code is shown only once. Share it with the students and teachers who should join this university.
          </Alert>
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField value={createdCode} fullWidth InputProps={{ readOnly: true }} />
            <IconButton aria-label="Copy university code" onClick={copyCode}><ContentCopyIcon /></IconButton>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setCreatedCode('')}>Done</Button></DialogActions>
      </Dialog>
    </>
  );
};

const ActivityPanel = () => {
  const [logType, setLogType] = useState('activity');
  const [logPage, setLogPage] = useState(1);
  const { data, isLoading, isError } = useGetAdminActivityQuery();
  const {
    data: logsData,
    isLoading: isLogsLoading,
    isError: isLogsError,
  } = useGetAdminActivityLogsQuery({ type: logType, page: logPage, pageSize: 25 });
  if (isLoading) return <Box display="flex" justifyContent="center" p={4}><CircularProgress /></Box>;
  if (isError) return <Alert severity="error">Could not load activity overview.</Alert>;

  const counts = data?.counts || {};
  const metrics = [
    ['Universities', counts.universityCount],
    ['Students', counts.studentCount],
    ['Teachers', counts.teacherCount],
    ['Exams', counts.examCount],
    ['Results', counts.resultCount],
    ['Monitoring alerts', counts.alertCount],
  ];

  return (
    <Stack spacing={3}>
      <Grid container spacing={2}>
        {metrics.map(([label, value]) => (
          <Grid item xs={6} md={4} key={label}>
            <Card variant="outlined">
              <CardContent>
                <Typography color="text.secondary" variant="body2">{label}</Typography>
                <Typography variant="h4">{value || 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
      <DashboardCard title="Recent exam results">
        {(data?.recentResults || []).length === 0 ? (
          <Typography>No exam results yet.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead><TableRow><TableCell>Student</TableCell><TableCell>Exam ID</TableCell><TableCell>Score</TableCell><TableCell>Status</TableCell><TableCell>Submitted</TableCell></TableRow></TableHead>
              <TableBody>
                {data.recentResults.map((result) => (
                  <TableRow key={result._id}>
                    <TableCell>{result.userId?.name || 'Deleted user'}</TableCell>
                    <TableCell>{result.examId}</TableCell>
                    <TableCell>{Number(result.percentage || 0).toFixed(1)}%</TableCell>
                    <TableCell>{result.examStatus}</TableCell>
                    <TableCell>{result.submittedAt ? new Date(result.submittedAt).toLocaleString() : 'In progress'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>
      <DashboardCard title="Recent monitoring activity">
        {(data?.recentAlerts || []).length === 0 ? (
          <Typography>No monitoring events yet.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead><TableRow><TableCell>Student</TableCell><TableCell>Exam ID</TableCell><TableCell>Violations</TableCell><TableCell>Updated</TableCell></TableRow></TableHead>
              <TableBody>
                {data.recentAlerts.map((alert) => {
                  const violations = (alert.noFaceCount || 0) +
                    (alert.multipleFaceCount || 0) +
                    (alert.cellPhoneCount || 0) +
                    (alert.prohibitedObjectCount || 0) +
                    (alert.faceMismatchCount || 0) +
                    (alert.tabSwitchCount || 0);
                  return (
                    <TableRow key={alert._id}>
                      <TableCell>{alert.studentId?.name || alert.username || 'Deleted user'}</TableCell>
                      <TableCell>{alert.examId}</TableCell>
                      <TableCell>{violations}</TableCell>
                      <TableCell>{new Date(alert.updatedAt).toLocaleString()}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>
      <DashboardCard
        title="All student and teacher logs"
        subtitle="Browse recorded account activity, exam progress, submissions, and monitoring logs. Passwords and answer content are never included."
      >
        <Stack spacing={2}>
          <Select
            value={logType}
            onChange={(event) => {
              setLogType(event.target.value);
              setLogPage(1);
            }}
            aria-label="Choose log type"
            sx={{ maxWidth: 280 }}
          >
            <MenuItem value="activity">Sign-ins and account activity</MenuItem>
            <MenuItem value="progress">Exam progress</MenuItem>
            <MenuItem value="results">Exam submissions</MenuItem>
            <MenuItem value="monitoring">Monitoring events</MenuItem>
          </Select>
          {isLogsLoading ? <CircularProgress size={24} /> : isLogsError ? (
            <Alert severity="error">Could not load these logs.</Alert>
          ) : !logsData?.records?.length ? (
            <Typography color="text.secondary">No logs recorded in this category.</Typography>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  {logType === 'activity' && (
                    <TableRow><TableCell>User</TableCell><TableCell>Role</TableCell><TableCell>Activity</TableCell><TableCell>Details</TableCell><TableCell>Time</TableCell></TableRow>
                  )}
                  {logType === 'progress' && (
                    <TableRow><TableCell>Student</TableCell><TableCell>Exam ID</TableCell><TableCell>Progress</TableCell><TableCell>Status</TableCell><TableCell>Last update</TableCell></TableRow>
                  )}
                  {logType === 'results' && (
                    <TableRow><TableCell>Student</TableCell><TableCell>Exam ID</TableCell><TableCell>Score</TableCell><TableCell>Status</TableCell><TableCell>Submitted</TableCell></TableRow>
                  )}
                  {logType === 'monitoring' && (
                    <TableRow><TableCell>Student</TableCell><TableCell>Exam ID</TableCell><TableCell>Violations</TableCell><TableCell>Tab switches</TableCell><TableCell>Updated</TableCell></TableRow>
                  )}
                </TableHead>
                <TableBody>
                  {logsData.records.map((record) => {
                    const studentName = record.studentId?.name || record.userId?.name || record.actorId?.name || record.actorName || record.username || 'Deleted user';
                    const timestamp = record.createdAt || record.lastActivityAt || record.updatedAt;
                    if (logType === 'activity') {
                      return (
                        <TableRow key={record._id}>
                          <TableCell>{studentName}</TableCell>
                          <TableCell>{record.actorRole}</TableCell>
                          <TableCell>{record.action}</TableCell>
                          <TableCell>{record.summary}</TableCell>
                          <TableCell>{new Date(timestamp).toLocaleString()}</TableCell>
                        </TableRow>
                      );
                    }
                    if (logType === 'progress') {
                      return (
                        <TableRow key={record._id}>
                          <TableCell>{studentName}</TableCell>
                          <TableCell>{record.examId}</TableCell>
                          <TableCell>{record.answeredCount} / {record.totalCount}</TableCell>
                          <TableCell>{record.status}</TableCell>
                          <TableCell>{new Date(timestamp).toLocaleString()}</TableCell>
                        </TableRow>
                      );
                    }
                    if (logType === 'results') {
                      return (
                        <TableRow key={record._id}>
                          <TableCell>{studentName}</TableCell>
                          <TableCell>{record.examId}</TableCell>
                          <TableCell>{Number(record.percentage || 0).toFixed(1)}%</TableCell>
                          <TableCell>{record.examStatus}</TableCell>
                          <TableCell>{record.submittedAt ? new Date(record.submittedAt).toLocaleString() : 'In progress'}</TableCell>
                        </TableRow>
                      );
                    }
                    const violations = (record.noFaceCount || 0) +
                      (record.multipleFaceCount || 0) +
                      (record.cellPhoneCount || 0) +
                      (record.prohibitedObjectCount || 0) +
                      (record.faceMismatchCount || 0) +
                      (record.tabSwitchCount || 0);
                    return (
                      <TableRow key={record._id}>
                        <TableCell>{studentName}</TableCell>
                        <TableCell>{record.examId}</TableCell>
                        <TableCell>{violations}</TableCell>
                        <TableCell>{record.tabSwitchCount || 0}</TableCell>
                        <TableCell>{new Date(timestamp).toLocaleString()}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
          <Stack direction="row" spacing={2} alignItems="center" justifyContent="flex-end">
            <Button
              onClick={() => setLogPage((current) => Math.max(1, current - 1))}
              disabled={logPage <= 1 || isLogsLoading}
            >
              Previous
            </Button>
            <Typography variant="body2">
              Page {logsData?.page || logPage} of {Math.max(1, Math.ceil((logsData?.total || 0) / (logsData?.pageSize || 25)))}
            </Typography>
            <Button
              onClick={() => setLogPage((current) => current + 1)}
              disabled={isLogsLoading || logPage >= Math.ceil((logsData?.total || 0) / (logsData?.pageSize || 25))}
            >
              Next
            </Button>
          </Stack>
        </Stack>
      </DashboardCard>
    </Stack>
  );
};

const AdminDashboard = () => {
  const [tab, setTab] = useState(0);
  return (
    <PageContainer title="Admin Dashboard" description="Manage universities, accounts, and exam activity">
      <DashboardCard title="Administration" subtitle="Global access to universities, registered users, and activity">
        <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 2 }}>
          <Tab label="User details" />
          <Tab label="Universities" />
          <Tab label="Teacher groups" />
          <Tab label="Activity" />
          <Tab label="Profile feedback" />
        </Tabs>
        {tab === 0 && <AccountPanel />}
        {tab === 1 && <UniversityPanel />}
        {tab === 2 && <AdminTeacherGroupsPanel />}
        {tab === 3 && <ActivityPanel />}
        {tab === 4 && <AdminFeedbackPanel />}
      </DashboardCard>
    </PageContainer>
  );
};

export default AdminDashboard;
