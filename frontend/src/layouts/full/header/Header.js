import React, { useState } from 'react';
import {
  Alert,
  Box,
  AppBar,
  Toolbar,
  styled,
  Stack,
  IconButton,
  Badge,
  Popover,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Button,
  CircularProgress,
  Typography,
} from '@mui/material';
import PropTypes from 'prop-types';
import _ from 'lodash';
import { useNavigate } from 'react-router-dom';

// components
import Profile from './Profile';
import {
  IconBellRinging,
  IconMenu,
  IconClipboardText,
  IconChartBar,
  IconUserCheck,
} from '@tabler/icons-react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../../../slices/notificationApiSlice';

const AppBarStyled = styled(AppBar)(({ theme }) => ({
  boxShadow: 'none',
  background: theme.palette.background.paper,
  justifyContent: 'center',
  backdropFilter: 'blur(4px)',
  [theme.breakpoints.up('lg')]: {
    minHeight: '70px',
  },
}));

const ToolbarStyled = styled(Toolbar)(({ theme }) => ({
  width: '100%',
  color: theme.palette.text.secondary,
}));

const Header = (props) => {
  // const lgUp = useMediaQuery((theme) => theme.breakpoints.up('lg'));
  // const lgDown = useMediaQuery((theme) => theme.breakpoints.down('lg'));
  const { userInfo } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const isStudent = userInfo?.role === 'student';
  const isTeacher = userInfo?.role === 'teacher';
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const {
    data: storedNotifications = [],
    isLoading: notificationsLoading,
    isError: notificationsError,
  } = useGetNotificationsQuery(undefined, {
    pollingInterval: 60000,
    refetchOnFocus: true,
  });
  const [markNotificationRead] = useMarkNotificationReadMutation();
  const [markAllNotificationsRead, { isLoading: markingAllRead }] =
    useMarkAllNotificationsReadMutation();
  const notifications = [...storedNotifications]
    .map((notification) => ({
      id: notification._id,
      type: notification.type,
      title: notification.title,
      detail: notification.message,
      timestamp: notification.createdAt,
      href: notification.href,
      readAt: notification.readAt,
      data: notification.data,
    }))
    .sort((first, second) => new Date(second.timestamp || 0) - new Date(first.timestamp || 0));
  const unreadCount = notifications.filter((item) => !item.readAt).length;

  const handleNotificationOpen = (event) => {
    setNotificationAnchor(event.currentTarget);
  };

  const handleNotificationClick = async (notification) => {
    setNotificationAnchor(null);
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id).unwrap();
      } catch (error) {
        toast.error(error?.data?.message || 'Could not mark the notification as read.');
      }
    }
    if (notification.href) {
      navigate(notification.href, { state: notification.data || {} });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead().unwrap();
    } catch (error) {
      toast.error(error?.data?.message || 'Could not mark all notifications as read.');
    }
  };

  return (
    <AppBarStyled position="sticky" color="default">
      <ToolbarStyled>
        <IconButton
          color="inherit"
          aria-label="menu"
          onClick={props.toggleMobileSidebar}
          sx={{
            display: {
              lg: 'none',
              xs: 'inline',
            },
          }}
        >
          <IconMenu width="20" height="20" />
        </IconButton>

        {(isStudent || isTeacher) && (
          <>
            <IconButton
              size="large"
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
              color="inherit"
              aria-controls={notificationAnchor ? 'notifications-menu' : undefined}
              aria-haspopup="true"
              onClick={handleNotificationOpen}
            >
              <Badge badgeContent={unreadCount} color="primary" max={99}>
                <IconBellRinging size="21" stroke="1.5" />
              </Badge>
            </IconButton>
            <Popover
              id="notifications-menu"
              open={Boolean(notificationAnchor)}
              anchorEl={notificationAnchor}
              onClose={() => setNotificationAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
            >
              <Box sx={{ width: { xs: 300, sm: 360 }, maxHeight: 440, overflowY: 'auto' }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" px={2} py={1}>
                  <Typography variant="h6">Updates</Typography>
                  <Button
                    size="small"
                    onClick={handleMarkAllRead}
                    disabled={unreadCount === 0 || markingAllRead}
                  >
                    {markingAllRead ? 'Saving…' : 'Read all'}
                  </Button>
                </Stack>
                <Divider />
                {notificationsLoading && notifications.length === 0 ? (
                  <Box display="flex" justifyContent="center" p={3}>
                    <CircularProgress size={22} />
                  </Box>
                ) : notificationsError && notifications.length === 0 ? (
                  <Alert severity="error" sx={{ m: 2 }}>
                    Could not load updates. Reopen this menu to try again.
                  </Alert>
                ) : notifications.length === 0 ? (
                  <Typography color="text.secondary" variant="body2" p={2}>
                    No updates yet.
                  </Typography>
                ) : (
                  <List disablePadding>
                    {notifications.map((notification) => (
                      <ListItemButton
                        key={notification.id}
                        onClick={() => handleNotificationClick(notification)}
                        alignItems="flex-start"
                      >
                        <ListItemIcon sx={{ minWidth: 38, mt: 0.5 }}>
                          {notification.type === 'exam' ? (
                            <IconClipboardText size={20} />
                          ) : notification.type === 'student' ? (
                            <IconUserCheck size={20} />
                          ) : (
                            <IconChartBar size={20} />
                          )}
                        </ListItemIcon>
                        <ListItemText
                          primary={notification.title}
                          secondary={notification.detail}
                          primaryTypographyProps={{ fontWeight: 600 }}
                          secondaryTypographyProps={{ noWrap: true }}
                        />
                      </ListItemButton>
                    ))}
                  </List>
                )}
              </Box>
            </Popover>
          </>
        )}
        <Box flexGrow={1} />
        <Stack spacing={1} direction="row" alignItems="center">
          <Typography variant="contained" color="primary">
            Hello, {_.startCase(userInfo.name)}
          </Typography>
          <Profile />
        </Stack>
      </ToolbarStyled>
    </AppBarStyled>
  );
};

Header.propTypes = {
  sx: PropTypes.object,
};

export default Header;
