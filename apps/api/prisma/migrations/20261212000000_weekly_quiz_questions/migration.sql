-- Weekly quiz questions and timed attempts. Additive only.

-- AlterTable
ALTER TABLE "WeeklyQuiz" ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "questions" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN     "answers" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "deadline" TIMESTAMP(3);
