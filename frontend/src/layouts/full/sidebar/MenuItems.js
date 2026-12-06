import {
  IconAperture,
  IconCopy,
  IconLayoutDashboard,
  IconLogin,
  IconMoodHappy,
  IconTypography,
  IconUserPlus,
  IconPlayerPlayFilled,
  IconHelpCircle,
  IconUsers,
  IconShieldLock,
  IconUsersGroup,
  IconBooks,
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
    subheader: 'Student',
  },
  {
    id: uniqueId(),
    title: 'Exams',
    icon: IconTypography,
    href: '/exam',
  },
  {
    id: uniqueId(),
    title: 'Result',
    icon: IconCopy,
    href: '/result',
  },
  {
    id: uniqueId(),
    title: 'Join Section',
    icon: IconUsersGroup,
    href: '/student-groups',
  },
  {
    id: uniqueId(),
    title: 'Resources',
    icon: IconBooks,
    href: '/resources',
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
    title: 'Student Approvals',
    icon: IconMoodHappy,
    href: '/student-approvals',
  },
  {
    id: uniqueId(),
    title: 'User Accounts',
    icon: IconUsers,
    href: '/user-accounts',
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
  // {
  //   id: uniqueId(),
  //   title: 'Exam  Sale comp',
  //   icon: IconPlayerPlayFilled,
  //   href: '/generate-report',
  // },
  // {
  //   id: uniqueId(),
  //   title: 'Sample Page',
  //   icon: IconAperture,
  //   href: '/sample-page',
  // },
];

export default Menuitems;
