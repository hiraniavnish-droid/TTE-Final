import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingTotals, refundPreview } from '../lib/bookingAdjustments.ts';

test('full cancellation settles the customer without changing vendor costs', () => {
  const plan = refundPreview(16600,16600,16600,'0');
  assert.deepEqual(plan,{change:-16600,net:0,due:0,pending:0});
  const totals = bookingTotals(16600,12200,16600,0,[
    {kind:'customer_refund',amount:16600},{kind:'customer_price',amount:plan.change}
  ]);
  assert.equal(totals.balanceDue,0);
  assert.equal(totals.cost,12200);
  assert.equal(totals.margin,-12200);
});
test('partial payouts keep the fee and allow a second instalment', () => {
  assert.deepEqual(refundPreview(10000,8000,3500.25,'1500'),{change:-8500,net:4499.75,due:0,pending:2999.75});
  assert.deepEqual(refundPreview(1500,4499.75,2999.75,null),{change:0,net:1500,due:0,pending:0});
});
test('refund only leaves price intact and missing values unknown', () => {
  assert.equal(refundPreview(300,300,50,null).due,50);
  assert.deepEqual(refundPreview(null,null,20,null),{change:0,net:null,due:null,pending:null});
});
test('reject invalid payouts and charges', () => {
  for(const value of [0,-1,501,NaN]) assert.equal(refundPreview(600,500,value,null),null);
  for(const value of ['','-1','10.111','601']) assert.equal(refundPreview(600,500,50,value),null);
});
