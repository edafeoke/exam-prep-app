'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  AdminOverview,
  ExamCategory,
  HealthStatus,
} from '@exam-prep/shared-types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { readAdminApi } from '@/lib/api';

export function DashboardData() {
  const overview = useQuery({
    queryKey: ['overview'],
    queryFn: () => readAdminApi<AdminOverview>('overview'),
  });
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => readAdminApi<HealthStatus>('health'),
  });

  return (
    <div className="flex flex-col gap-5">
      {overview.isPending && <OverviewLoading />}
      {overview.isError && (
        <Alert variant="destructive">
          <AlertTitle>Overview unavailable</AlertTitle>
          <AlertDescription>{overview.error.message}</AlertDescription>
        </Alert>
      )}
      {overview.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { name: 'Exam categories', value: overview.data.exams },
            { name: 'Published questions', value: overview.data.questions },
            { name: 'Student accounts', value: overview.data.students },
          ].map(({ name, value }) => (
            <Card key={name}>
              <CardHeader>
                <CardDescription>{name}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-display text-4xl tabular-nums">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Service health</CardTitle>
        </CardHeader>
        <CardContent>
          {health.isPending && <Skeleton className="h-5 w-40" />}
          {health.isError && (
            <p role="alert" className="text-destructive">
              {health.error.message}
            </p>
          )}
          {health.data && (
            <dl className="grid gap-3 sm:grid-cols-3">
              {[
                ['PostgreSQL', health.data.postgres],
                ['Redis', health.data.redis],
                ['Object storage', health.data.storage],
              ].map(([name, status]) => (
                <div key={name}>
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="mt-1 font-semibold">
                    {status === 'ok' ? 'Ready' : 'Unavailable'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {health.isError && (
            <Button
              className="mt-4"
              variant="outline"
              onClick={() => void health.refetch()}
            >
              Retry
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function OverviewLoading() {
  return (
    <div aria-label="Loading overview" className="grid gap-4 sm:grid-cols-3">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

export function ExamCatalog() {
  const exams = useQuery({
    queryKey: ['exams'],
    queryFn: () => readAdminApi<ExamCategory[]>('exams'),
  });
  if (exams.isPending) return <Skeleton className="h-24 w-full" />;
  if (exams.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{exams.error.message}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Supported exam categories</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {exams.data.map(({ slug, name }) => (
            <li className="py-3 font-medium" key={slug}>
              {name}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
