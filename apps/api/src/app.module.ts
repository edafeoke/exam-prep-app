import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { AdminModule } from './modules/admin.module';
import { AiTutorModule } from './modules/ai-tutor.module';
import { AuthModule } from './modules/auth.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { ChallengesModule } from './modules/challenges.module';
import { ExamsModule } from './modules/exams.module';
import { HealthModule } from './modules/health.module';
import { LeaderboardsModule } from './modules/leaderboards.module';
import { MockExamsModule } from './modules/mock-exams.module';
import { NotificationsModule } from './modules/notifications.module';
import { PaymentsModule } from './modules/payments.module';
import { PracticeModule } from './modules/practice.module';
import { QuestionsModule } from './modules/questions.module';
import { SubjectsModule } from './modules/subjects.module';
import { SubscriptionsModule } from './modules/subscriptions.module';
import { SynchronizationModule } from './modules/synchronization.module';
import { UsersModule } from './modules/users.module';
import { WeeklyQuizModule } from './modules/weekly-quiz.module';

@Module({
  imports: [
    DatabaseModule,
    IntegrationsModule,
    AuthModule,
    UsersModule,
    ExamsModule,
    SubjectsModule,
    QuestionsModule,
    PracticeModule,
    MockExamsModule,
    AccountsModule,
    ChallengesModule,
    LeaderboardsModule,
    WeeklyQuizModule,
    SubscriptionsModule,
    PaymentsModule,
    NotificationsModule,
    AiTutorModule,
    SynchronizationModule,
    AdminModule,
    HealthModule,
  ],
})
export class AppModule {}
