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
