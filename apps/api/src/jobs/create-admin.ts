import 'reflect-metadata';
import { z } from 'zod';
import { PrismaService } from '../database/prisma.service';
import { hashStudentPassword } from '../modules/student-password';

/**
 * Creates an administrator, or resets an existing administrator's password.
 * Run: ADMIN_EMAIL=… ADMIN_PASSWORD=… ADMIN_NAME=… pnpm --filter @exam-prep/api admin:create
 * Values come from the environment so the password stays out of shell history
 * when set with `read -s`.
 */
const input = z
  .object({
    ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    ADMIN_PASSWORD: z.string().min(14, 'Use at least 14 characters'),
    ADMIN_NAME: z.string().trim().min(2).max(40).default('Administrator'),
  })
  .parse(process.env);

async function run() {
  const database = new PrismaService();
  try {
    const existing = await database.user.findUnique({
      where: { email: input.ADMIN_EMAIL },
      select: { id: true, role: true },
    });
    if (existing && existing.role !== 'ADMIN')
      throw new Error('That email belongs to a student account');
    const passwordHash = await hashStudentPassword(input.ADMIN_PASSWORD);
    const admin = await database.user.upsert({
      where: { email: input.ADMIN_EMAIL },
      // Running it again is the recovery path (needs database access): new
      // password, and two-factor is set up again at the next sign-in.
      update: {
        passwordHash,
        deletedAt: null,
        twoFactorSecret: null,
        twoFactorEnabledAt: null,
        twoFactorLastStep: null,
      },
      create: {
        email: input.ADMIN_EMAIL,
        role: 'ADMIN',
        passwordHash,
        emailVerifiedAt: new Date(),
        profile: { create: { nickname: input.ADMIN_NAME } },
      },
      select: { id: true },
    });
    await database.twoFactorBackupCode.deleteMany({ where: { userId: admin.id } });
    // With no owner anyone can sign in as, this admin becomes the owner.
    const owner = await database.user.findFirst({
      where: {
        isOwner: true,
        deletedAt: null,
        role: 'ADMIN',
        OR: [{ passwordHash: { not: null } }, { identities: { some: {} } }],
      },
      select: { id: true },
    });
    if (!owner)
      await database.$transaction([
        database.user.updateMany({ where: { isOwner: true }, data: { isOwner: false } }),
        database.user.update({ where: { id: admin.id }, data: { isOwner: true } }),
      ]);
    await database.auditLog.create({
      data: {
        actorId: admin.id,
        action: existing ? 'admin.password-reset' : 'admin.created',
        target: admin.id,
        metadata: { via: 'command line' },
      },
    });
    // Sign the administrator out everywhere after a password change.
    await database.refreshToken.updateMany({
      where: { userId: admin.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    console.log(
      existing ? 'Administrator password updated' : 'Administrator created',
    );
  } finally {
    await database.$disconnect();
  }
}

void run().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
