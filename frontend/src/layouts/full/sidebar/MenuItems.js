import { IconHelpCircle, IconShieldLock } from '@tabler/icons-react';

import { uniqueId } from 'lodash';

const Menuitems = [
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
