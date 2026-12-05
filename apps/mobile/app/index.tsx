import { Redirect } from 'expo-router';
import { studentLaunchRoute } from '../src/state/launch-route';
import { useAppSelector } from '../src/state/session';

export default function Splash() {
  const { exam, session } = useAppSelector((state) => state.student);
  return <Redirect href={studentLaunchRoute(exam, Boolean(session))} />;
}
