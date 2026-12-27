import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultConfig, STARTER_CATALOG, STORE_IDS } from '../data/catalog';
import {
  buildDecisionRequest,
  buildExampleResponse,
  buildZipBundle,
  validateDecisionResponse,
} from './fileBridge';
import {
  createInitialSeason,
  getQuarterId,
  resolveQuarter,
} from './simulation';

test('fairness: all three stores start with identical resources and catalog', () => {
  const season = createInitialSeason(createDefaultConfig());
  const a = season.stores.ALPHA;
  const b = season.stores.BETA;
  const c = season.stores.GAMMA;

  assert.equal(a.cashMinorUnits, b.cashMinorUnits);
  assert.equal(b.cashMinorUnits, c.cashMinorUnits);
  assert.equal(a.staffCount, b.staffCount);
  assert.equal(b.staffCount, c.staffCount);
  assert.equal(a.reputation, b.reputation);
  assert.equal(b.reputation, c.reputation);
  assert.equal(Object.keys(a.inventory).length, 30);
  assert.equal(a.inventory['DRY-01'].stock, b.inventory['DRY-01'].stock);
  assert.equal(b.inventory['DRY-01'].stock, c.inventory['DRY-01'].stock);
});

test('fairness: private rival data never leaks into decision request briefs', () => {
  const season = createInitialSeason(createDefaultConfig());
  // Give Beta a unique private cash value and pending order to verify Alpha never sees it
  season.stores.BETA.cashMinorUnits = 7777777;
  season.stores.BETA.inventory['DRY-01'].stock = 987;

  const alphaReq = buildDecisionRequest(season, 'ALPHA');
  const serialized = JSON.stringify(alphaReq);

  assert.equal(serialized.includes('7777777'), false, 'Rival private cash must not appear in Alpha request');
  assert.equal(serialized.includes('"my_current_stock":987'), false, 'Rival private stock must not appear in Alpha request');
  assert.equal(alphaReq.public_competitors.length, 2);
  assert.equal(alphaReq.my_private_report.cash_minor_units, season.stores.ALPHA.cashMinorUnits);
});

test('determinism: identical seed produces identical event schedule and quarter results', () => {
  const cfg = createDefaultConfig();
  const s1 = createInitialSeason(cfg);
  const s2 = createInitialSeason(cfg);

  assert.deepEqual(s1.eventSchedule, s2.eventSchedule);

  const d1 = {
    ALPHA: buildExampleResponse(s1, 'ALPHA', 'balanced'),
    BETA: buildExampleResponse(s1, 'BETA', 'value'),
    GAMMA: buildExampleResponse(s1, 'GAMMA', 'premium'),
  };
  const d2 = {
    ALPHA: buildExampleResponse(s2, 'ALPHA', 'balanced'),
    BETA: buildExampleResponse(s2, 'BETA', 'value'),
    GAMMA: buildExampleResponse(s2, 'GAMMA', 'premium'),
  };

  const r1 = resolveQuarter(s1, d1, '2026-01-01T00:00:00.000Z');
  const r2 = resolveQuarter(s2, d2, '2026-01-01T00:00:00.000Z');

  assert.deepEqual(r1.quarterReports[0], r2.quarterReports[0]);
  assert.equal(r1.stores.ALPHA.cashMinorUnits, r2.stores.ALPHA.cashMinorUnits);
  assert.equal(r1.stores.BETA.cashMinorUnits, r2.stores.BETA.cashMinorUnits);
  assert.equal(r1.stores.GAMMA.cashMinorUnits, r2.stores.GAMMA.cashMinorUnits);
});

test('economy: cash ledger reconciles exactly and inventory never becomes negative', () => {
  let season = createInitialSeason(createDefaultConfig());

  for (let i = 0; i < 4; i += 1) {
    const decisions = {
      ALPHA: buildExampleResponse(season, 'ALPHA', 'balanced'),
      BETA: buildExampleResponse(season, 'BETA', 'value'),
      GAMMA: buildExampleResponse(season, 'GAMMA', 'premium'),
    };
    season = resolveQuarter(season, decisions, `2026-0${i + 1}-01T00:00:00.000Z`);
    const qr = season.quarterReports[season.quarterReports.length - 1];

    for (const sid of STORE_IDS) {
      assert.equal(qr.stores[sid].ledgerReconciled, true, `${sid} ledger must reconcile in ${qr.quarterId}`);
      assert.equal(qr.stores[sid].reconciliationDeltaMinorUnits, 0);
      for (const p of STARTER_CATALOG) {
        const inv = season.stores[sid].inventory[p.id];
        assert.ok(inv.stock >= 0, `${sid} ${p.id} stock cannot be negative`);
      }
    }
  }
});

test('economy: bankruptcy triggers when cash falls below configured threshold', () => {
  const cfg = createDefaultConfig();
  cfg.startingCashMinorUnits = 500000; // $5,000
  cfg.bankruptcyThresholdMinorUnits = -100000; // -$1,000
  let season = createInitialSeason(cfg);

  const costly = buildExampleResponse(season, 'ALPHA', 'balanced');
  costly.decisions.purchase_orders = [];
  costly.decisions.staffing.target_headcount = 6;
  costly.decisions.staffing.wage_per_employee_minor_units = 500000;
  costly.decisions.marketing = { flyers_minor_units: 500000, digital_ads_minor_units: 0, promotions_minor_units: 0 };

  season = resolveQuarter(season, {
    ALPHA: costly,
    BETA: buildExampleResponse(season, 'BETA', 'balanced'),
    GAMMA: buildExampleResponse(season, 'GAMMA', 'balanced'),
  });

  assert.equal(season.stores.ALPHA.bankrupt, true);
  assert.equal(season.stores.ALPHA.bankruptAtQuarterId, getQuarterId(0));
});

test('file bridge: valid response passes and invalid cases are rejected', () => {
  const season = createInitialSeason(createDefaultConfig());
  const valid = buildExampleResponse(season, 'ALPHA', 'balanced');

  const okResult = validateDecisionResponse(JSON.stringify(valid), season, 'ALPHA');
  assert.equal(okResult.valid, true);
  assert.equal(okResult.errors.length, 0);

  // Wrong store ID
  const wrongStore = validateDecisionResponse(JSON.stringify(valid), season, 'BETA');
  assert.equal(wrongStore.valid, false);
  assert.ok(wrongStore.errors.some((e) => e.includes('store_id mismatch')));

  // Wrong quarter ID
  const badQuarter = structuredClone(valid);
  badQuarter.quarter_id = 'Y09_Q4';
  const qRes = validateDecisionResponse(JSON.stringify(badQuarter), season, 'ALPHA');
  assert.equal(qRes.valid, false);
  assert.ok(qRes.errors.some((e) => e.includes('quarter_id mismatch')));

  // Old schema version
  const badSchema = structuredClone(valid);
  badSchema.schema_version = '0.9.0';
  const sRes = validateDecisionResponse(JSON.stringify(badSchema), season, 'ALPHA');
  assert.equal(sRes.valid, false);
  assert.ok(sRes.errors.some((e) => e.includes('schema_version')));

  // Negative retail price
  const negPrice = structuredClone(valid);
  negPrice.decisions.price_updates = [{ sku_id: 'DRY-01', retail_price_minor_units: -100 }];
  const npRes = validateDecisionResponse(JSON.stringify(negPrice), season, 'ALPHA');
  assert.equal(npRes.valid, false);

  // Duplicate response ID
  const dupSeason = structuredClone(season);
  dupSeason.usedResponseIds.push(valid.response_id);
  const dupRes = validateDecisionResponse(JSON.stringify(valid), dupSeason, 'ALPHA');
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.some((e) => e.includes('Duplicate response_id')));

  // Overspending purchase orders (> $115,000 cash + buffer)
  const overspend = structuredClone(valid);
  overspend.decisions.purchase_orders = [
    { sku_id: 'HSH-02', supplier_id: 'SUP-A', quantity: 5000 },
    { sku_id: 'PNT-03', supplier_id: 'SUP-A', quantity: 5000 },
    { sku_id: 'DRK-03', supplier_id: 'SUP-A', quantity: 5000 },
  ];
  overspend.decisions.expansion_lot_id = 'LOT-01';
  const ovRes = validateDecisionResponse(JSON.stringify(overspend), season, 'ALPHA');
  assert.equal(ovRes.valid, false);
  assert.ok(ovRes.errors.some((e) => e.includes('exceeds available cash')));
  assert.ok(ovRes.warnings.some((w) => w.includes('exceeds SUP-A quarterly capacity')));
});

test('zip bundle: outputs valid PK header with all 3 request files', () => {
  const season = createInitialSeason(createDefaultConfig());
  const zip = buildZipBundle([
    { name: 'Y01_Q1_ALPHA_request.json', content: JSON.stringify(buildDecisionRequest(season, 'ALPHA')) },
    { name: 'Y01_Q1_BETA_request.json', content: JSON.stringify(buildDecisionRequest(season, 'BETA')) },
    { name: 'Y01_Q1_GAMMA_request.json', content: JSON.stringify(buildDecisionRequest(season, 'GAMMA')) },
  ]);
  // Check PK\x03\x04 local header magic
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
  assert.ok(zip.length > 1000);
});
