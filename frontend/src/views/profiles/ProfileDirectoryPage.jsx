import React, { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Rating,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import PageContainer from '../../components/container/PageContainer';
import {
  useGetPeerProfileQuery,
  useGetProfilePeersQuery,
  useSubmitProfileFeedbackMutation,
} from '../../slices/profileApiSlice';

const ProfileDirectoryPage = () => {
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [rating, setRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const { data: peers = [], isLoading, isError } = useGetProfilePeersQuery();
  const {
    data: peerProfile,
    isLoading: isProfileLoading,
    isError: isProfileError,
  } = useGetPeerProfileQuery(selectedPeer?._id, { skip: !selectedPeer });
  const [submitFeedback, { isLoading: isSubmitting }] = useSubmitProfileFeedbackMutation();

  useEffect(() => {
    const ownReview = peerProfile?.feedback?.find((item) => item.isOwnReview);
    setRating(ownReview?.rating || 0);
    setFeedbackText(ownReview?.feedback || '');
  }, [peerProfile]);

  const saveFeedback = async (event) => {
    event.preventDefault();
    if (!selectedPeer || rating < 1) {
      toast.error('Choose a rating from 1 to 5 stars.');
      return;
    }
    try {
      await submitFeedback({
        userId: selectedPeer._id,
        rating,
        feedback: feedbackText,
      }).unwrap();
      toast.success('Your profile feedback is now visible to this section community.');
    } catch (error) {
      toast.error(error?.data?.message || 'Could not save your feedback.');
    }
  };

  return (
    <PageContainer title="Profiles and feedback" description="View teachers and students in your approved sections">
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Section community</Typography>
          <Typography color="text.secondary">
            View profiles and share public ratings with people in your approved sections.
          </Typography>
        </Box>
        {isLoading ? <Box display="flex" justifyContent="center" p={4}><CircularProgress /></Box> : null}
        {isError ? <Alert severity="error">Could not load your section community.</Alert> : null}
        {!isLoading && !isError && peers.length === 0 && (
          <Alert severity="info">No teacher or student profiles are available in your approved sections yet.</Alert>
        )}
        <Grid container spacing={2}>
          {peers.map((peer) => (
            <Grid item xs={12} sm={6} md={4} key={peer._id}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Stack spacing={1.5} alignItems="center" textAlign="center">
                    <Avatar src={peer.profilePic || undefined} alt={peer.name} sx={{ width: 68, height: 68 }}>
                      {peer.name?.[0]?.toUpperCase()}
                    </Avatar>
                    <Typography variant="h6">{peer.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {peer.role} · {peer.universityName}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Rating value={peer.averageRating} precision={0.1} readOnly size="small" />
                      <Typography variant="caption">
                        {peer.reviewCount ? `${peer.averageRating.toFixed(1)} (${peer.reviewCount})` : 'No ratings'}
                      </Typography>
                    </Stack>
                    <Button variant="outlined" onClick={() => setSelectedPeer(peer)}>
                      View profile and feedback
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Dialog
          open={Boolean(selectedPeer)}
          onClose={() => setSelectedPeer(null)}
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle>Profile and feedback</DialogTitle>
          {isProfileLoading ? (
            <DialogContent><CircularProgress /></DialogContent>
          ) : isProfileError ? (
            <DialogContent><Alert severity="error">Could not load this profile.</Alert></DialogContent>
          ) : peerProfile ? (
            <>
              <DialogContent>
                <Stack spacing={2}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Avatar src={peerProfile.profilePic || undefined} alt={peerProfile.name} sx={{ width: 64, height: 64 }}>
                      {peerProfile.name?.[0]?.toUpperCase()}
                    </Avatar>
                    <Box>
                      <Typography variant="h5">{peerProfile.name}</Typography>
                      <Typography color="text.secondary">
                        {peerProfile.role} · {peerProfile.universityName}
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Rating value={peerProfile.averageRating} precision={0.1} readOnly size="small" />
                        <Typography variant="caption">
                          {peerProfile.reviewCount} public {peerProfile.reviewCount === 1 ? 'review' : 'reviews'}
                        </Typography>
                      </Stack>
                    </Box>
                  </Stack>
                  <Box component="form" onSubmit={saveFeedback}>
                    <Stack spacing={1.5}>
                      <Typography fontWeight={600}>Your rating</Typography>
                      <Rating value={rating} onChange={(_, value) => setRating(value || 0)} />
                      <TextField
                        label="Public feedback (optional)"
                        value={feedbackText}
                        onChange={(event) => setFeedbackText(event.target.value)}
                        multiline
                        minRows={2}
                        inputProps={{ maxLength: 1000 }}
                        helperText={`${feedbackText.length}/1000`}
                      />
                      <Button type="submit" variant="contained" disabled={isSubmitting || rating < 1}>
                        {isSubmitting ? 'Saving...' : 'Save rating and feedback'}
                      </Button>
                    </Stack>
                  </Box>
                  <Typography variant="h6">Public feedback</Typography>
                  {peerProfile.feedback.length === 0 ? (
                    <Typography color="text.secondary">No feedback yet.</Typography>
                  ) : peerProfile.feedback.map((review) => (
                    <Card key={review._id} variant="outlined">
                      <CardContent sx={{ '&:last-child': { pb: 2 } }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography fontWeight={600}>{review.reviewerName} · {review.reviewerRole}</Typography>
                          <Rating value={review.rating} readOnly size="small" />
                        </Stack>
                        {review.feedback && <Typography mt={1}>{review.feedback}</Typography>}
                        <Typography variant="caption" color="text.secondary">
                          Updated {new Date(review.updatedAt).toLocaleDateString()}
                        </Typography>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={() => setSelectedPeer(null)}>Close</Button>
              </DialogActions>
            </>
          ) : null}
        </Dialog>
      </Stack>
    </PageContainer>
  );
};

export default ProfileDirectoryPage;
