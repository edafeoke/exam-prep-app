import { useMutation } from '@tanstack/react-query';
import { examNames, examSlugs, type ExamSlug } from '@exam-prep/shared-types';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text } from 'react-native';
import { fetchAccountExam, lockAccountExam } from '../src/data/account-exam';
import { saveSelectedExam } from '../src/data/database';
import { availableStudySubject } from '../src/data/exam-catalog';
import { setExam, useAppDispatch, useAppSelector } from '../src/state/session';
import {
  FeatureCard,
  FeaturePage,
  FeatureRow,
  featureText,
  type FeatureIcon,
} from '../src/ui/feature-page';
import { StudyButton } from '../src/ui/study';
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
  jamb: { icon: 'school-outline', description: 'University admission' },
};

export default function ExamSelection() {
  const database = useSQLiteContext();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.student.session);
  const current = useAppSelector((state) => state.student.exam);
  const catalog = useExamCatalog();
  const [choice, setChoice] = useState<ExamSlug | undefined>(
    current ?? undefined,
  );
  const select = useMutation({
    networkMode: 'always',
    mutationFn: async (exam: ExamSlug) => {
      let saved = exam;
      if (session) {
        try {
          saved = await lockAccountExam(session.accessToken, exam);
        } catch (error) {
          // The account may already have an exam from another phone.
          const existing = await fetchAccountExam(session.accessToken).catch(
            () => null,
          );
          if (!existing) throw error;
          saved = existing;
        }
      }
      await saveSelectedExam(database, saved, session?.user.id);
      dispatch(setExam(saved));
      if (current && canGoBack) router.back();
      else router.replace('/home');
    },
  });
  const nameOf = (slug: ExamSlug) =>
    catalog?.find((exam) => exam.slug === slug)?.name ?? examNames[slug];
  const detailsOf = (slug: ExamSlug) => {
    const subject = availableStudySubject[slug];
    return `${examDetails[slug].description}\n${subject ? `${subject} · Practice and mocks` : 'Study materials pending'}`;
  };
  const back = () => (canGoBack ? router.back() : router.replace('/home'));

  // An account's exam is chosen once; after that this screen only shows it.
  // A guest's exam lives on this phone and can change until they sign in.
  if (current && session) {
    return (
      <FeaturePage
        title="Your exam"
        description={`Your account is set to ${nameOf(current)}. You can see the available exams below.`}
        icon="school-outline"
        onBack={back}
        insetBottom
      >
        {examSlugs.map((slug) => (
          <FeatureRow
            key={slug}
            title={slug === current ? `${nameOf(slug)} · Your exam` : nameOf(slug)}
            description={detailsOf(slug)}
            icon={examDetails[slug].icon}
            selected={slug === current}
          />
        ))}
        <StudyButton label="Back" variant="secondary" onPress={back} />
      </FeaturePage>
    );
  }

  return (
    <FeaturePage
      title={current ? 'Your exam' : 'Select your exam'}
      description={
        session
          ? 'Choose the exam you are preparing for. You can’t change it later.'
          : 'Choose the exam you are preparing for. It’s saved on this phone, and you can change it until you sign in.'
      }
      icon="school-outline"
      onBack={canGoBack ? () => router.back() : undefined}
      insetBottom
    >
      {examSlugs.map((slug) => (
        <FeatureRow
          key={slug}
          title={nameOf(slug)}
          icon={examDetails[slug].icon}
          description={detailsOf(slug)}
          selected={choice === slug}
          disabled={select.isPending}
          onPress={() => {
            select.reset();
            setChoice(slug);
          }}
        />
      ))}
      {choice && choice !== current && (
        <FeatureCard>
          <Text style={featureText.body}>
            {session
              ? `Your account will be set to ${nameOf(choice)}. Each student needs their own account, so this can’t be changed later.`
              : `${nameOf(choice)} will be saved on this phone. When you sign in or create an account, it becomes your account’s exam.`}
          </Text>
          {select.isError && (
            <Text accessibilityRole="alert" style={featureText.error}>
              Could not save your exam. Check your connection and try again.
            </Text>
          )}
          <StudyButton
            label={
              select.isPending
                ? 'Saving your exam…'
                : current
                  ? `Switch to ${nameOf(choice)}`
                  : `Confirm ${nameOf(choice)}`
            }
            disabled={select.isPending}
            onPress={() => select.mutate(choice)}
          />
        </FeatureCard>
      )}
    </FeaturePage>
  );
}
