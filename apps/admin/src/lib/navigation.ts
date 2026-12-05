import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileBarChart,
  FileUp,
  GraduationCap,
  LayoutDashboard,
  ListTree,
  Medal,
  Settings,
  Swords,
  Ticket,
  Users,
  Library,
} from 'lucide-react';

export const navigation = [
  {
    label: 'Workspace',
    pages: [
      { slug: '', title: 'Overview', icon: LayoutDashboard },
      { slug: 'students', title: 'Students', icon: Users },
      { slug: 'reports', title: 'Reports', icon: FileBarChart },
    ],
  },
  {
    label: 'Question bank',
    pages: [
      { slug: 'exams', title: 'Exams', icon: GraduationCap },
      { slug: 'subjects', title: 'Subjects', icon: BookOpen },
      { slug: 'topics', title: 'Topics', icon: ListTree },
      { slug: 'questions', title: 'Questions', icon: Library },
      { slug: 'imports', title: 'Bulk question imports', icon: FileUp },
      { slug: 'mock-exams', title: 'Mock exams', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Competition',
    pages: [
      { slug: 'challenges', title: 'Challenges', icon: Swords },
      { slug: 'weekly-quizzes', title: 'Weekly quizzes', icon: CalendarDays },
      { slug: 'leaderboards', title: 'Leaderboards', icon: Medal },
    ],
  },
  {
    label: 'Operations',
    pages: [
      { slug: 'subscriptions', title: 'Subscriptions', icon: Ticket },
      { slug: 'payments', title: 'Payments', icon: CreditCard },
      { slug: 'notifications', title: 'Notifications', icon: Bell },
      { slug: 'settings', title: 'Settings', icon: Settings },
    ],
  },
];
