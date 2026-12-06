import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import Paper from '@mui/material/Paper';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import SelfieEnrollment from '../authentication/SelfieEnrollment';
import {
  useCreateManagedAccountMutation,
  useDeleteManagedAccountMutation,
  useGetManagedAccountsQuery,
  useUpdateManagedAccountMutation,
} from '../../slices/usersApiSlice';

const emptyForm = {
  name: '',
  email: '',
  phoneNumber: '',
  studentId: '',
  password: '',
  status: 'pending',
};

const UserAccounts = () => {
  const { data: accounts = [], isLoading, isError } = useGetManagedAccountsQuery();
  const [createAccount, { isLoading: isCreating }] = useCreateManagedAccountMutation();
  const [updateAccount, { isLoading: isUpdating }] = useUpdateManagedAccountMutation();
  const [deleteAccount] = useDeleteManagedAccountMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [faceEnrollment, setFaceEnrollment] = useState(null);
  const [faceConsent, setFaceConsent] = useState(false);
  const [detailsAccount, setDetailsAccount] = useState(null);
  const [search, setSearch] = useState('');
  const isSaving = isCreating || isUpdating;
  const searchValue = search.trim().toLowerCase();
  const visibleAccounts = accounts.filter((account) =>
    [account._id, account.name, account.email, account.studentId, account.phoneNumber, account.role, account.status]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(searchValue)),
  );

  const openCreateDialog = () => {
    setSelectedAccount(null);
    setForm(emptyForm);
    setFaceEnrollment(null);
    setFaceConsent(false);
    setDialogOpen(true);
  };

  const openEditDialog = (account) => {
    setSelectedAccount(account);
    setFaceEnrollment(null);
    setFaceConsent(false);
    setForm({
      name: account.name || '',
      email: account.email || '',
      phoneNumber: account.phoneNumber || '',
      studentId: account.studentId || '',
      password: '',
      status: account.status || 'active',
    });
    setDialogOpen(true);
  };

  const copyAccountId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      toast.success('User ID copied.');
    } catch {
      toast.error('Clipboard access failed. Copy the full ID from the details view.');
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const data = { ...form };
    if (!selectedAccount) {
      if (!faceEnrollment?.descriptor || !faceConsent) {
        toast.error('The student must complete face enrollment and consent before account creation.');
        return;
      }
      data.faceDescriptor = faceEnrollment.descriptor;
      data.faceEnrollmentConsent = faceConsent;
    }
    if (selectedAccount && !data.password) delete data.password;
    try {
      if (selectedAccount) {
        await updateAccount({ id: selectedAccount._id, ...data }).unwrap();
        toast.success('Student account updated.');
      } else {
        await createAccount(data).unwrap();
        toast.success('Student account created and set to pending approval.');
      }
      setDialogOpen(false);
    } catch (error) {
      toast.error(error?.data?.message || 'Failed to save student account.');
    }
  };

  const handleDelete = async (account) => {
    if (
      !window.confirm(
        `Delete the login account for ${account.name}? This cannot be undone. Exam history and monitoring evidence are retained.`,
      )
    ) return;
    try {
      await deleteAccount(account._id).unwrap();
      toast.success('Student account deleted.');
    } catch (error) {
      toast.error(error?.data?.message || 'Failed to delete student account.');
    }
  };

  return (
    <PageContainer title="User Accounts" description="Manage student authentication accounts">
      <DashboardCard
        title="User Accounts"
        subtitle="Manage authentication records. Passwords and face data are never displayed."
        action={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              size="small"
              label="Search users"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button variant="contained" onClick={openCreateDialog}>
              Add Student
            </Button>
          </Stack>
        }
      >
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress />
          </Box>
        ) : isError ? (
          <Alert severity="error">Could not load user accounts. Please try again.</Alert>
        ) : accounts.length === 0 ? (
          <Typography>No user accounts found.</Typography>
        ) : visibleAccounts.length === 0 ? (
          <Typography>No accounts match your search.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>User ID</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Student ID</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Last login</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleAccounts.map((account) => (
                  <TableRow key={account._id}>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Typography
                          variant="caption"
                          sx={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}
                          title={account._id}
                        >
                          {`${account._id.slice(0, 8)}...${account._id.slice(-4)}`}
                        </Typography>
                        <IconButton
                          size="small"
                          aria-label={`Copy user ID for ${account.name}`}
                          onClick={() => copyAccountId(account._id)}
                        >
                          <ContentCopyIcon fontSize="inherit" />
                        </IconButton>
                      </Stack>
                    </TableCell>
                    <TableCell>{account.name}</TableCell>
                    <TableCell>{account.email}</TableCell>
                    <TableCell>{account.studentId || '-'}</TableCell>
                    <TableCell>{account.phoneNumber || '-'}</TableCell>
                    <TableCell>{account.role}</TableCell>
                    <TableCell>{account.status}</TableCell>
                    <TableCell>
                      {account.lastLogin ? new Date(account.lastLogin).toLocaleString() : 'Never'}
                    </TableCell>
                    <TableCell>
                      {account.role === 'student' ? (
                        <Stack direction="row" spacing={1}>
                          <Button size="small" onClick={() => setDetailsAccount(account)}>
                            Details
                          </Button>
                          <Button size="small" onClick={() => openEditDialog(account)}>
                            Edit
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            onClick={() => handleDelete(account)}
                          >
                            Delete
                          </Button>
                        </Stack>
                      ) : (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Button size="small" onClick={() => setDetailsAccount(account)}>
                            Details
                          </Button>
                          <Typography variant="caption" color="text.secondary">
                            Read only
                          </Typography>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>

      <Dialog
        open={Boolean(detailsAccount)}
        onClose={() => setDetailsAccount(null)}
        fullWidth
        maxWidth="sm"
      >
        {detailsAccount && (
          <>
            <DialogTitle>User details</DialogTitle>
            <DialogContent>
              <Stack spacing={1.5} divider={<Divider flexItem />}>
                <Box>
                  <Typography variant="caption" color="text.secondary">User ID</Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
                      {detailsAccount._id}
                    </Typography>
                    <IconButton
                      size="small"
                      aria-label="Copy user ID"
                      onClick={() => copyAccountId(detailsAccount._id)}
                    >
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Name</Typography>
                  <Typography>{detailsAccount.name}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Email</Typography>
                  <Typography>{detailsAccount.email}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Student ID</Typography>
                  <Typography>{detailsAccount.studentId || 'Not set'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Phone</Typography>
                  <Typography>{detailsAccount.phoneNumber || 'Not set'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Role and status</Typography>
                  <Typography>{detailsAccount.role} / {detailsAccount.status}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Face enrollment</Typography>
                  <Typography>{detailsAccount.hasFaceData ? 'Enrolled' : 'Not enrolled'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Registered</Typography>
                  <Typography>
                    {detailsAccount.createdAt
                      ? new Date(detailsAccount.createdAt).toLocaleString()
                      : 'Unknown'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Last login</Typography>
                  <Typography>
                    {detailsAccount.lastLogin
                      ? new Date(detailsAccount.lastLogin).toLocaleString()
                      : 'Never'}
                  </Typography>
                </Box>
                <Alert severity="info">
                  Passwords are stored as secure hashes and cannot be viewed. Use Edit to set a new
                  password.
                </Alert>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              {detailsAccount.role === 'student' && (
                <Button
                  onClick={() => {
                    const account = detailsAccount;
                    setDetailsAccount(null);
                    openEditDialog(account);
                  }}
                >
                  Edit account
                </Button>
              )}
              <Button onClick={() => setDetailsAccount(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={handleSave}>
          <DialogTitle>{selectedAccount ? 'Edit student account' : 'Add student account'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Full name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
                fullWidth
              />
              <TextField
                label="Email"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
                fullWidth
              />
              <TextField
                label="Student ID"
                value={form.studentId}
                onChange={(event) => setForm({ ...form, studentId: event.target.value })}
                required
                fullWidth
              />
              <TextField
                label="Phone number (optional)"
                value={form.phoneNumber}
                onChange={(event) => setForm({ ...form, phoneNumber: event.target.value })}
                fullWidth
              />
              <TextField
                label={selectedAccount ? 'New password (leave blank to keep current)' : 'Password'}
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                required={!selectedAccount}
                inputProps={{ minLength: 8, maxLength: 128 }}
                fullWidth
              />
              {!selectedAccount && (
                <>
                  <SelfieEnrollment value={faceEnrollment} onChange={setFaceEnrollment} />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={faceConsent}
                        onChange={(event) => setFaceConsent(event.target.checked)}
                      />
                    }
                    label="The student is present and consents to this face enrollment."
                  />
                </>
              )}
              {selectedAccount && (
                <TextField
                  select
                  label="Status"
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}
                  fullWidth
                >
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="blocked">Blocked</MenuItem>
                </TextField>
              )}
              {!selectedAccount && (
                <Alert severity="info">
                  New student accounts require face enrollment and start pending. Approve them
                  from Student Approvals after creation.
                </Alert>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? 'Saving...' : selectedAccount ? 'Save changes' : 'Create account'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </PageContainer>
  );
};

export default UserAccounts;
