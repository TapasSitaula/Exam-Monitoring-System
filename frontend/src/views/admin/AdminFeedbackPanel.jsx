import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  Rating,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import {
  useGetAdminFeedbackProfilesQuery,
  useSubmitAdminFeedbackMutation,
} from '../../slices/profileApiSlice';

const AdminFeedbackPanel = () => {
  const { data: profiles = [], isLoading, isError } = useGetAdminFeedbackProfilesQuery();
  const [submitFeedback, { isLoading: isSaving }] = useSubmitAdminFeedbackMutation();
  const [drafts, setDrafts] = useState({});

  useEffect(() => {
    setDrafts((current) => {
      const next = { ...current };
      profiles.forEach((profile) => {
        if (!next[profile._id]) {
          next[profile._id] = {
            rating: profile.adminRating || 0,
            feedback: profile.adminFeedback || '',
          };
        }
      });
      return next;
    });
  }, [profiles]);

  const save = async (profile) => {
    const draft = drafts[profile._id] || {};
    if (!draft.rating) {
      toast.error('Choose a rating from 1 to 5 stars.');
      return;
    }
    try {
      await submitFeedback({
        userId: profile._id,
        rating: draft.rating,
        feedback: draft.feedback || '',
      }).unwrap();
      toast.success(`Feedback saved for ${profile.name}.`);
    } catch (error) {
      toast.error(error?.data?.message || 'Could not save this feedback.');
    }
  };

  if (isLoading) return <Box display="flex" justifyContent="center" p={4}><CircularProgress /></Box>;
  if (isError) return <Alert severity="error">Student and teacher profiles could not be loaded.</Alert>;

  return (
    <Stack spacing={2}>
      <Typography color="text.secondary">
        Leave private administrator feedback for a student or teacher. Their profile rating reflects all submitted ratings.
      </Typography>
      {profiles.length === 0 ? (
        <Alert severity="info">No student or teacher accounts are available yet.</Alert>
      ) : (
        <Grid container spacing={2}>
          {profiles.map((profile) => {
            const draft = drafts[profile._id] || { rating: 0, feedback: '' };
            return (
              <Grid item xs={12} md={6} key={profile._id}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack spacing={1.5}>
                      <Box>
                        <Typography variant="h6">{profile.name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {profile.role} · {profile.universityName}
                        </Typography>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Rating value={profile.averageRating} precision={0.1} readOnly size="small" />
                          <Typography variant="caption">
                            {profile.reviewCount ? `${profile.averageRating.toFixed(1)} (${profile.reviewCount})` : 'No ratings'}
                          </Typography>
                        </Stack>
                      </Box>
                      <Rating
                        value={draft.rating}
                        onChange={(_, rating) => setDrafts((current) => ({
                          ...current,
                          [profile._id]: { ...draft, rating: rating || 0 },
                        }))}
                      />
                      <TextField
                        label="Administrator feedback"
                        value={draft.feedback}
                        onChange={(event) => setDrafts((current) => ({
                          ...current,
                          [profile._id]: { ...draft, feedback: event.target.value },
                        }))}
                        multiline
                        minRows={2}
                        inputProps={{ maxLength: 1000 }}
                      />
                      <Button
                        variant="contained"
                        onClick={() => save(profile)}
                        disabled={isSaving || draft.rating < 1}
                      >
                        Save feedback
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Stack>
  );
};

export default AdminFeedbackPanel;
