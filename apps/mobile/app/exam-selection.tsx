import { useMutation } from '@tanstack/react-query';
import { examNames, examSlugs, type ExamSlug } from '@exam-prep/shared-types';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text } from 'react-native';
import { saveSelectedExam } from '../src/data/database';
import { availableStudySubject } from '../src/data/exam-catalog';
import { setExam, useAppDispatch, useAppSelector } from '../src/state/session';
import {
  FeaturePage,
  FeatureRow,
  featureText,
  type FeatureIcon,
} from '../src/ui/feature-page';
import { useExamCatalog } from '../src/ui/use-exam-catalog';

const examDetails: Record<
  ExamSlug,
  { icon: FeatureIcon; description: string }
> = {
  'common-entrance': {
    icon: 'school-outline',
    description: 'Secondary school entrance',
  },
  'junior-waec': { icon: 'book-outline', description: 'Junior secondary' },
  'senior-waec': { icon: 'ribbon-outline', description: 'Senior secondary' },
};

export default function ExamSelection() {
  const database = useSQLiteContext();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.student.session?.user.id);
  const current = useAppSelector((state) => state.student.exam);
  const catalog = useExamCatalog();
  const select = useMutation({
    networkMode: 'always',
    mutationFn: async (exam: ExamSlug) => {
      await saveSelectedExam(database, exam, userId);
      dispatch(setExam(exam));
      router.replace('/home');
    },
  });

  return (
    <FeaturePage
      title="Select your exam"
      description="Choose the exam you are preparing for. You can change it from Home or Profile."
      icon="school-outline"
      onBack={canGoBack ? () => router.back() : undefined}
      insetBottom
    >
      {examSlugs.map((slug) => (
        <FeatureRow
          key={slug}
          title={
            catalog?.find((exam) => exam.slug === slug)?.name ?? examNames[slug]
          }
          icon={examDetails[slug].icon}
          description={`${examDetails[slug].description}\n${availableStudySubject[slug] ? `${availableStudySubject[slug]} · Practice and mocks` : 'Study materials pending'}`}
          selected={current === slug}
          disabled={select.isPending}
          onPress={() => select.mutate(slug)}
        />
      ))}
      {select.isPending && (
        <Text accessibilityLiveRegion="polite" style={featureText.body}>
          Saving your exam…
        </Text>
      )}
      {select.isError && (
        <Text accessibilityRole="alert" style={featureText.error}>
          Could not save the selected exam. Try again.
        </Text>
      )}
    </FeaturePage>
  );
}
