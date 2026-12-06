import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Grid,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { useGetAdminActivityQuery } from '../../../slices/adminApiSlice';

const AdminOverviewCard = () => {
  const { data, isLoading, isError, refetch } = useGetAdminActivityQuery();
  const counts = data?.counts || {};
  const metrics = [
    ['Registered teachers', counts.teacherCount],
    ['Registered students', counts.studentCount],
    ['Universities', counts.universityCount],
  ];

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Administration overview" subheader="Registered users and universities" />
      <CardContent>
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress size={28} />
          </Box>
        ) : isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={refetch}>
                Retry
              </Button>
            }
          >
            Could not load registration counts.
          </Alert>
        ) : (
          <>
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              {metrics.map(([label, value]) => (
                <Grid item xs={12} sm={4} key={label}>
                  <Box
                    sx={{
                      p: 1.5,
                      height: '100%',
                      borderRadius: 2,
                      bgcolor: 'action.hover',
                    }}
                  >
                    <Typography variant="h4" fontWeight={700}>
                      {value ?? 0}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
            <Button component={Link} to="/admin" variant="contained" fullWidth>
              Open user details and management
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminOverviewCard;
