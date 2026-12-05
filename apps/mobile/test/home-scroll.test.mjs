import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getHomeScrollMetrics } from '../src/ui/home-scroll.ts';

test('a tall viewport can scroll far enough to park the first card below the compact header', () => {
  assert.deepEqual(getHomeScrollMetrics(700, 180), {
    collapseDistance: 148,
    minContentHeight: 848,
  });
});

test('a short or unmeasured hero does not introduce an artificial scroll range', () => {
  assert.deepEqual(getHomeScrollMetrics(700, 24), {
    collapseDistance: 0,
    minContentHeight: 700,
  });
});
