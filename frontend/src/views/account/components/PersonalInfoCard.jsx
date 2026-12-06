import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Rating,
  Stack,
  Typography,
} from '@mui/material';
import PropTypes from 'prop-types';
import { IconCheck, IconPencil, IconX } from '@tabler/icons-react';
import { IconCamera } from '@tabler/icons-react';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';
import InfoRow from './InfoRow';
import { formatDate, formatRole, getInitials } from '../utils';

// Displays personal details and allows editing the full name only.
const PersonalInfoCard = ({
  profile,
  isUploadingPhoto,
  uploadProgress,
  onPhotoSelect,
  editing,
  name,
  error,
  isSaving,
  onNameChange,
  onNameBlur,
  onStartEdit,
  onCancelEdit,
  onSave,
}) => {
  const {
    name: fullName,
    email,
    phoneNumber,
    studentId,
    teacherId,
    role,
    createdAt,
    profilePic,
  } = profile;

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Personal Information"
        subheader="Your basic profile details"
        action={
          !editing && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<IconPencil width={18} />}
              onClick={onStartEdit}
            >
              Edit Profile
            </Button>
          )
        }
        sx={{ '& .MuiCardHeader-action': { alignSelf: 'center' } }}
      />
      <CardContent>
        {/* Profile picture + quick identity summary */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={3}
          alignItems="center"
          mb={3}
        >
          <Avatar
            src={profilePic || undefined}
            alt={fullName}
            sx={{
              width: 96,
              height: 96,
              fontSize: 34,
              bgcolor: 'primary.main',
            }}
          >
            {getInitials(fullName)}
          </Avatar>
          <Box textAlign={{ xs: 'center', sm: 'left' }}>
            <Typography variant="h5" fontWeight={600}>
              {fullName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {email}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent={{ xs: 'center', sm: 'flex-start' }}>
              <Rating value={profile.averageRating || 0} precision={0.1} readOnly size="small" />
              <Typography variant="caption" color="text.secondary">
                {profile.reviewCount
                  ? `${Number(profile.averageRating).toFixed(1)} (${profile.reviewCount} reviews)`
                  : 'No ratings yet'}
              </Typography>
            </Stack>
            <Button
              component="label"
              variant="outlined"
              size="small"
              startIcon={<IconCamera width={18} />}
              disabled={isUploadingPhoto}
              sx={{ mt: 1 }}
            >
              {isUploadingPhoto
                ? `Uploading ${uploadProgress}%…`
                : profilePic
                  ? 'Change photo'
                  : 'Upload photo'}
              <input
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onPhotoSelect}
              />
            </Button>
          </Box>
        </Stack>

        <Divider sx={{ mb: 3 }} />

        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            {editing ? (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" fontWeight={600} mb="5px">
                  User Name
                </Typography>
                <CustomTextField
                  id="name"
                  name="name"
                  placeholder="Enter your user name"
                  variant="outlined"
                  size="small"
                  value={name}
                  onChange={onNameChange}
                  onBlur={onNameBlur}
                  error={Boolean(error)}
                  helperText={error || ' '}
                  fullWidth
                />
              </Box>
            ) : (
              <InfoRow label="User Name" value={fullName} />
            )}
          </Grid>

          {/* Read-only fields (email / studentId / role cannot be edited) */}
          <Grid item xs={12} sm={6}>
            <InfoRow label="Email Address" value={email} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Phone Number" value={phoneNumber || 'Not set'} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label={role === 'teacher' ? 'Teacher ID' : 'Student ID'} value={role === 'teacher' ? teacherId : studentId} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Role" value={formatRole(role)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Account Created" value={formatDate(createdAt)} />
          </Grid>
        </Grid>

        {/* Edit mode action buttons */}
        {editing && (
          <Stack direction="row" spacing={2} justifyContent="flex-end" mt={4}>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<IconX width={18} />}
              onClick={onCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<IconCheck width={18} />}
              onClick={onSave}
              disabled={isSaving || Boolean(error) || !name.trim()}
            >
              {isSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};

PersonalInfoCard.propTypes = {
  profile: PropTypes.object.isRequired,
  isUploadingPhoto: PropTypes.bool,
  uploadProgress: PropTypes.number,
  onPhotoSelect: PropTypes.func.isRequired,
  editing: PropTypes.bool.isRequired,
  name: PropTypes.string,
  error: PropTypes.string,
  isSaving: PropTypes.bool,
  onNameChange: PropTypes.func.isRequired,
  onNameBlur: PropTypes.func.isRequired,
  onStartEdit: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};

export default PersonalInfoCard;
