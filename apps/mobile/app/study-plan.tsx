import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { useAppSelector } from '../src/state/session';
import { PracticeScreen } from '../src/ui/practice-screen';
import { StudyButton, StudyPage } from '../src/ui/study';
import { color } from '../src/ui/theme';
import { hasStudyContent } from '../src/data/study-content';

export default function PlannedPractice() {
  const { setId, from } = useLocalSearchParams<{
    setId?: string;
    from?: string;
  }>();
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );

  const destination = from === 'notifications' ? 'Notifications' : 'Home';
  const exitLabel = `Back to ${destination}`;

  function goBack() {
    if (router.canGoBack()) router.back();
    else
      router.replace(
        destination === 'Notifications' ? '/notifications' : '/home',
      );
  }

  return (
    <>
      <Stack.Screen options={{ headerBackTitle: destination }} />
      {hasStudyContent(exam) && typeof setId === 'string' && setId ? (
        <PracticeScreen
          key={`${ownerId}:${setId}`}
          exam={exam}
          ownerId={ownerId}
          plannedSetId={setId}
          onExit={goBack}
          exitLabel={exitLabel}
        />
      ) : (
        <StudyPage title="Today’s practice">
          <Text style={{ color: color.muted }}>
            Open your recommended set from {destination}.
          </Text>
          <StudyButton label={exitLabel} onPress={goBack} />
        </StudyPage>
      )}
    </>
  );
}
