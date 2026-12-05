import { useAppSelector } from '../../src/state/session';
import { PracticeScreen } from '../../src/ui/practice-screen';

export default function Practice() {
  const exam = useAppSelector((state) => state.student.exam);
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  return (
    <PracticeScreen key={`${ownerId}:${exam}`} exam={exam} ownerId={ownerId} />
  );
}
