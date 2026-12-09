import type { StudentMessage } from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../data/api';
import { useAppSelector } from '../state/session';

export const teamMessagesKey = (ownerId: string) =>
  ['team-messages', ownerId] as const;

/** Messages the Exam Noble team sent to this signed-in student. */
export function useTeamMessages() {
  const session = useAppSelector((state) => state.student.session);
  const queryClient = useQueryClient();
  const ownerId = session?.user.id ?? 'guest';
  const token = session?.accessToken;
  const headers = { Authorization: `Bearer ${token}` };
  const messages = useQuery({
    queryKey: teamMessagesKey(ownerId),
    enabled: Boolean(token),
    queryFn: () => apiRequest<StudentMessage[]>('notifications', { headers }),
  });
  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`notifications/${id}/read`, { method: 'POST', headers }),
    onSuccess: (_, id) =>
      queryClient.setQueryData<StudentMessage[]>(
        teamMessagesKey(ownerId),
        (list) =>
          list?.map((message) =>
            message.id === id ? { ...message, read: true } : message,
          ),
      ),
  });
  return { signedIn: Boolean(token), messages, markRead };
}
