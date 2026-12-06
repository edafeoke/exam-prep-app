import { notFound } from 'next/navigation';
import { QuestionBank } from '@/components/question-bank';
import { ExamCatalog } from '@/components/dashboard-data';
import { Card, CardContent } from '@/components/ui/card';
import { navigation } from '@/lib/navigation';

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const page = navigation
    .flatMap((group) => group.pages)
    .find(({ slug }) => slug === section);
  if (!page) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl sm:text-5xl">{page.title}</h1>
      {section === 'exams' ? (
        <ExamCatalog />
      ) : section === 'questions' ? (
        <QuestionBank />
      ) : (
        <Card>
          <CardContent>
            <p className="text-muted-foreground">
              Management for this section is still in development.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
