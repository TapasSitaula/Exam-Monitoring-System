import React from 'react';
import Menuitems from './MenuItems';
import { useLocation } from 'react-router';
import { Box, List } from '@mui/material';
import NavItem from './NavItem';
import NavGroup from './NavGroup/NavGroup';
import { useSelector } from 'react-redux';

const SidebarItems = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const pathDirect = pathname;

  return (
    <Box sx={{ px: 3 }}>
      <List sx={{ pt: 0 }} className="sidebarNav">
        {Menuitems.map((item) => {
          const role = userInfo?.role;
          if (role === 'teacher' && item.title === 'Admin Dashboard') return null;
          if (
            role === 'admin' &&
            ['Dashboard', 'Create Exam', 'Exam Logs', 'Teacher Groups'].includes(item.title)
          ) {
            return null;
          }
          if (role === 'admin' && item.title === 'Profiles & Feedback') return null;
          if (role === 'admin' && item.subheader === 'Community') return null;
          if (item.subheader) {
            if (
              (role === 'admin' && ['Home', 'Teacher'].includes(item.subheader)) ||
              (role === 'teacher' && item.subheader === 'Administration')
            ) {
              return null;
            }

            return <NavGroup item={item} key={item.subheader} />;

            // {/********If Sub Menu**********/}
            /* eslint no-else-return: "off" */
          } else {
            return <NavItem item={item} key={item.id} pathDirect={pathDirect} />;
          }
        })}
      </List>
    </Box>
  );
};
export default SidebarItems;
