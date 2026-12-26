import {
  IconLayoutDashboard,
  IconUserPlus,
  IconHelpCircle,
  IconShieldLock,
  IconUsersGroup,
  IconFolder,
  IconSchool,
  IconMoodHappy,
} from '@tabler/icons-react';

import { uniqueId } from 'lodash';

const Menuitems = [
  {
    navlabel: true,
    subheader: 'Home',
    roles: ['teacher', 'student', 'admin'],
  },

  {
    id: uniqueId(),
    title: 'Dashboard',
    icon: IconLayoutDashboard,
    href: '/dashboard',
    roles: ['teacher', 'student'],
  },
  {
    navlabel: true,
    subheader: 'Community',
    roles: ['teacher', 'student'],
  },
  {
    id: uniqueId(),
    title: 'Profiles & Feedback',
    icon: IconUsersGroup,
    href: '/profiles',
    roles: ['teacher', 'student'],
  },
  {
    navlabel: true,
    subheader: 'Teacher',
    roles: ['teacher'],
  },
  {
    id: uniqueId(),
    title: 'Create Exam',
    icon: IconMoodHappy,
    href: '/create-exam',
    roles: ['teacher'],
  },
  {
    id: uniqueId(),
    title: 'Exam Logs',
    icon: IconUserPlus,
    href: '/exam-log',
    roles: ['teacher'],
  },
  {
    id: uniqueId(),
    title: 'Teacher Groups',
    icon: IconUsersGroup,
    href: '/teacher-groups',
    roles: ['teacher'],
  },
  {
    id: uniqueId(),
    title: 'Share Resources',
    icon: IconFolder,
    href: '/resources',
    roles: ['teacher'],
  },
  {
    navlabel: true,
    subheader: 'Student',
    roles: ['student'],
  },
  {
    id: uniqueId(),
    title: 'Exams',
    icon: IconFolder,
    href: '/exam',
    roles: ['student'],
  },
  {
    id: uniqueId(),
    title: 'Result',
    icon: IconUserPlus,
    href: '/result',
    roles: ['student'],
  },
  {
    id: uniqueId(),
    title: 'Join Exam',
    icon: IconSchool,
    href: '/exam',
    roles: ['student'],
  },
  {
    id: uniqueId(),
    title: 'Resources',
    icon: IconFolder,
    href: '/resources',
    roles: ['student'],
  },
  {
    navlabel: true,
    subheader: 'Administration',
    roles: ['admin'],
  },
  {
    id: uniqueId(),
    title: 'Admin Dashboard',
    icon: IconShieldLock,
    href: '/admin',
    roles: ['admin'],
  },
  {
    navlabel: true,
    subheader: 'Support',
    roles: ['teacher', 'student', 'admin'],
  },
  {
    id: uniqueId(),
    title: 'Help Center',
    icon: IconHelpCircle,
    href: '/help',
    roles: ['teacher', 'student', 'admin'],
  },
];

export default Menuitems;
