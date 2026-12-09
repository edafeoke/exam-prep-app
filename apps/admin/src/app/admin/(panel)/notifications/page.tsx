import type { Metadata } from 'next';
import type { AdminAnnouncement } from '@exam-prep/shared-types';
import { moment } from '@/components/admin/format';
import { AnnouncementForm } from '@/components/admin/section-forms';
import { Table } from '@/components/admin/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { callApi } from '@/lib/session';

export const metadata: Metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const sent = await callApi<AdminAnnouncement[]>('admin/announcements', {
    auth: true,
  });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Notifications</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Send a message to students’ Notifications screen in the app. Signed-in
          students see it the next time they open Notifications; guests don’t
          get messages. This isn’t a phone push notification.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>New message</CardTitle>
          <CardDescription>
            Keep it short and useful: new questions, exam dates, a change to the
            app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AnnouncementForm />
        </CardContent>
      </Card>
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Sent</h2>
        <Table
          head={['Message', 'To', 'Read', 'Sent']}
          empty={sent.length === 0}
        >
          {sent.map((message) => (
            <tr key={message.id}>
              <td className="max-w-lg">
                <p className="font-medium">{message.title}</p>
                <p className="text-muted-foreground">{message.body}</p>
              </td>
              <td>{message.audience}</td>
              <td className="tabular-nums">
                {message.read} of {message.recipients}
              </td>
              <td>
                {moment(message.sentAt)}
                {message.sentBy && (
                  <div className="text-xs text-muted-foreground">
                    {message.sentBy}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}
