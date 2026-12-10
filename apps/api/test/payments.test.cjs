const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { test } = require('node:test');

const day = 24 * 60 * 60 * 1000;

test('a new payment starts now when the student has no Premium', () => {
  const { premiumPeriod } = require('../dist/modules/billing/plans.js');
  const paidAt = new Date('2027-01-10T08:00:00Z');
  const period = premiumPeriod(paidAt, null, 30);
  assert.equal(period.startsAt.getTime(), paidAt.getTime());
  assert.equal(period.expiresAt.getTime(), paidAt.getTime() + 30 * day);
});

test('paying early adds the new period after the current one ends', () => {
  const { premiumPeriod } = require('../dist/modules/billing/plans.js');
  const paidAt = new Date('2027-01-10T08:00:00Z');
  const current = new Date('2027-01-20T08:00:00Z');
  const period = premiumPeriod(paidAt, current, 90);
  assert.equal(period.startsAt.getTime(), current.getTime());
  assert.equal(period.expiresAt.getTime(), current.getTime() + 90 * day);
});

test('an expired period is not extended', () => {
  const { premiumPeriod } = require('../dist/modules/billing/plans.js');
  const paidAt = new Date('2027-01-10T08:00:00Z');
  const period = premiumPeriod(paidAt, new Date('2027-01-01T00:00:00Z'), 30);
  assert.equal(period.startsAt.getTime(), paidAt.getTime());
});

test('Premium unlocks every feature and the free plan none', () => {
  const {
    featuresFor,
    grantPlanId,
  } = require('../dist/modules/billing/plans.js');
  const { premiumFeatures } = require('@exam-prep/shared-types');
  assert.deepEqual(featuresFor(true), [...premiumFeatures]);
  assert.deepEqual(featuresFor(false), []);
  assert.equal(grantPlanId, 'complimentary');
});

test('student codes are readable and survive how people type them', () => {
  const {
    newStudentCode,
    normalizeStudentCode,
  } = require('../dist/modules/billing/student-code.js');
  for (let index = 0; index < 200; index += 1) {
    const code = newStudentCode();
    assert.match(
      code,
      /^[234679ABCDEFGHJKMNPQRTUVWXYZ]{4}-[234679ABCDEFGHJKMNPQRTUVWXYZ]{4}$/,
    );
    assert.equal(normalizeStudentCode(code), code);
    assert.equal(
      normalizeStudentCode(code.toLowerCase().replace('-', ' ')),
      code,
    );
  }
  assert.equal(normalizeStudentCode('K7QM-4X2O'), null, 'O is not used');
  assert.equal(normalizeStudentCode('K7QM'), null);
});

test('masked names confirm the student without showing the full name', () => {
  const { maskedName } = require('../dist/modules/billing/student-code.js');
  assert.equal(maskedName('Ada Okafor'), 'Ada O.');
  assert.equal(maskedName('Ada'), 'Ada');
  assert.equal(maskedName(''), 'Student');
  assert.equal(maskedName(null), 'Student');
});

test('only bodies signed with the Paystack secret key are accepted', () => {
  const { isPaystackSignature } = require('../dist/integrations/paystack.js');
  const secret = 'sk_test_example';
  const body = Buffer.from(
    '{"event":"charge.success","data":{"reference":"ep-x"}}',
  );
  const signature = createHmac('sha512', secret).update(body).digest('hex');
  assert.equal(isPaystackSignature(secret, body, signature), true);
  assert.equal(
    isPaystackSignature(secret, Buffer.from(`${body} `), signature),
    false,
    'a changed body fails',
  );
  assert.equal(isPaystackSignature('sk_test_other', body, signature), false);
  assert.equal(isPaystackSignature(secret, body, undefined), false);
  assert.equal(isPaystackSignature(secret, body, 'abc'), false);
});

test('free trial lasts 14 days from account creation and paid time stacks after it', () => {
  const {
    currentPremiumEnd,
    trialEnd,
    freeTrialDays,
  } = require('../dist/modules/billing/plans.js');
  assert.equal(freeTrialDays, 14);
  const created = new Date('2027-01-01T00:00:00Z');
  assert.equal(trialEnd(created).toISOString(), '2027-01-15T00:00:00.000Z');
  const during = new Date('2027-01-05T00:00:00Z');
  assert.equal(
    currentPremiumEnd(null, created, during)?.toISOString(),
    '2027-01-15T00:00:00.000Z',
  );
  const later = new Date('2027-02-01T00:00:00Z');
  assert.equal(
    currentPremiumEnd(later, created, during)?.toISOString(),
    later.toISOString(),
  );
  assert.equal(
    currentPremiumEnd(null, created, new Date('2027-01-20T00:00:00Z')),
    null,
  );
});

test('taking back a period pulls the stacked ones forward', () => {
  const { pullForward } = require('../dist/modules/billing/plans.js');
  const d = (day) => new Date(`2027-01-${String(day).padStart(2, '0')}T00:00:00Z`);
  const now = d(5);
  const running = { id: 'a', startsAt: d(1), expiresAt: d(11) };
  const next = { id: 'b', startsAt: d(11), expiresAt: d(21) };
  const last = { id: 'c', startsAt: d(21), expiresAt: d(31) };
  // Revoking the running one: 6 days were left, so b and c move 6 days.
  assert.deepEqual(pullForward(running, [running, next, last], now), [
    { id: 'b', startsAt: d(5), expiresAt: d(15) },
    { id: 'c', startsAt: d(15), expiresAt: d(25) },
  ]);
  // Revoking the middle one moves only the one after it, by its full length.
  assert.deepEqual(pullForward(next, [running, last], now), [
    { id: 'c', startsAt: d(11), expiresAt: d(21) },
  ]);
  // An expired period frees no time.
  assert.deepEqual(
    pullForward({ id: 'x', startsAt: d(1), expiresAt: d(3) }, [next], now),
    [],
  );
});

test('a refund Paystack refuses leaves the payment as paid', async () => {
  const { BillingAdminService } = require('../dist/modules/billing/billing-admin.js');
  const statuses = [];
  const payment = { userId: 'u', status: 'SUCCEEDED', reference: 'ep-1', subscriptionId: 's' };
  const database = {
    paymentTransaction: {
      findUnique: async () => payment,
      updateMany: async ({ where, data }) => {
        if (payment.status !== where.status) return { count: 0 };
        payment.status = data.status;
        statuses.push(data.status);
        return { count: 1 };
      },
    },
    $transaction: async () => assert.fail('Premium must not be touched'),
  };
  const gateway = {
    refund: async () => {
      throw new Error('Paystack: Transaction has been fully reversed');
    },
  };
  const service = new BillingAdminService(database, {}, gateway);
  await assert.rejects(service.refund('p', 'Asked for it', 'admin'), /fully reversed/);
  assert.deepEqual(statuses, ['REFUNDED', 'SUCCEEDED']);
  assert.equal(payment.status, 'SUCCEEDED');
});

test('plan history lists only the fields that changed', () => {
  const { planChanges } = require('../dist/modules/billing/plans.service.js');
  const before = { name: 'Monthly', description: 'x', days: 30, amountMinor: 150000, active: true, sortOrder: 1 };
  assert.deepEqual(
    planChanges('plan.update', { before, after: { ...before, amountMinor: 200000, active: false } }),
    [
      { field: 'amountMinor', from: 150000, to: 200000 },
      { field: 'active', from: true, to: false },
    ],
  );
  assert.deepEqual(
    planChanges('plan.create', { id: 'm', name: 'Monthly', days: 30, amountMinor: 150000 }).map((c) => [c.field, c.from, c.to]),
    [['name', null, 'Monthly'], ['days', null, 30], ['amountMinor', null, 150000]],
  );
});
