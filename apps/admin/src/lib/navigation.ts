import {
  BellIcon,
  BookOpenIcon,
  BooksIcon,
  CalendarDotsIcon,
  ChartBarIcon,
  ClipboardTextIcon,
  CreditCardIcon,
  FileArrowUpIcon,
  GearIcon,
  GraduationCapIcon,
  ShieldCheckIcon,
  MedalIcon,
  SquaresFourIcon,
  SwordIcon,
  TagIcon,
  TicketIcon,
  TreeStructureIcon,
  UsersIcon,
} from '@phosphor-icons/react/dist/ssr';

export const navigation = [
  {
    label: 'Workspace',
    pages: [
      { slug: '', title: 'Overview', icon: SquaresFourIcon },
      { slug: 'students', title: 'Students', icon: UsersIcon },
      { slug: 'reports', title: 'Reports', icon: ChartBarIcon },
      { slug: 'team', title: 'Admins and security', icon: ShieldCheckIcon },
    ],
  },
  {
    label: 'Question bank',
    pages: [
      { slug: 'exams', title: 'Exams', icon: GraduationCapIcon },
      { slug: 'subjects', title: 'Subjects', icon: BookOpenIcon },
      { slug: 'topics', title: 'Topics', icon: TreeStructureIcon },
      { slug: 'questions', title: 'Questions', icon: BooksIcon },
      {
        slug: 'imports',
        title: 'Bulk question imports',
        icon: FileArrowUpIcon,
      },
      { slug: 'mock-exams', title: 'Mock exams', icon: ClipboardTextIcon },
    ],
  },
  {
    label: 'Competition',
    pages: [
      { slug: 'challenges', title: 'Challenges', icon: SwordIcon },
      {
        slug: 'weekly-quizzes',
        title: 'Weekly quizzes',
        icon: CalendarDotsIcon,
      },
      { slug: 'leaderboards', title: 'Leaderboards', icon: MedalIcon },
    ],
  },
  {
    label: 'Operations',
    pages: [
      { slug: 'plans', title: 'Plans and prices', icon: TagIcon },
      { slug: 'subscriptions', title: 'Subscriptions', icon: TicketIcon },
      { slug: 'payments', title: 'Payments', icon: CreditCardIcon },
      { slug: 'notifications', title: 'Notifications', icon: BellIcon },
      { slug: 'settings', title: 'Settings', icon: GearIcon },
    ],
  },
];
