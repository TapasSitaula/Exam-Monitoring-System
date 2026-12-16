import {
  IconLayoutDashboard,
  IconMoodHappy,
  IconUserPlus,
  IconHelpCircle,
  IconShieldLock,
  IconUsersGroup,
} from '@tabler/icons-react';

import { uniqueId } from 'lodash';

const Menuitems = [
  {
    navlabel: true,
    subheader: 'Home',
  },

  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconLayoutDashboard,
    href: '/dashboard',
  },
  {
    navlabel: true,
    subheader: 'Community',
  },
  {
    id: uniqueId(),
    title: 'Profiles & Feedback',
    icon: IconUsersGroup,
    href: '/profiles',
  },
  {
    navlabel: true,
    subheader: 'Teacher',
  },
  {
    id: uniqueId(),
    title: 'Create Exam',
    icon: IconMoodHappy,
    href: '/create-exam',
  },
  {
    id: uniqueId(),
    title: 'Exam Logs',
    icon: IconUserPlus,
    href: '/exam-log',
  },
  {
    id: uniqueId(),
    title: 'Teacher Groups',
    icon: IconUsersGroup,
    href: '/teacher-groups',
  },
  {
    navlabel: true,
    subheader: 'Administration',
  },
  {
    id: uniqueId(),
    title: 'Admin Dashboard',
    icon: IconShieldLock,
    href: '/admin',
  },
  {
    navlabel: true,
    subheader: 'Support',
  },
  {
    id: uniqueId(),
    title: 'Help Center',
    icon: IconHelpCircle,
    href: '/help',
  },
];

export default Menuitems;
