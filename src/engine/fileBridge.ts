import {
  CUSTOMER_SEGMENTS,
  STARTER_CATALOG,
  STORE_IDS,
  SUPPLIERS,
} from '../data/catalog';
import type {
  DecisionPreview,
  DecisionResponsePayload,
  SeasonState,
  StoreId,
  ValidationResult,
} from '../types/simulation';
import { SCHEMA_VERSION } from '../types/simulation';
import {
  computeInventoryValueMinorUnits,
  formatMoney,
  getEffectiveSupplierCapacity,
  getEffectiveWholesalePrice,
  getProductById,
  getPublicBulletinEvents,
  getQuarterId,
  getSupplierById,
} from './simulation';

const NEUTRAL_INSTRUCTIONS = [
  '1. Act as the CEO of the store identified in store_id.',
  '2. Use only the facts provided in this request file.',
  '3. Optimize the season primary_objective while protecting cash survival and long-term net worth.',
  '4. Treat competitor data as public observations only; private rival data is not included.',
  '5. Make all decisions strictly inside the supplied decision_limits and integer minor units.',
  '6. Return a single valid JSON object matching expected_response_schema.',
  '7. Never claim an action happened; the simulation engine validates and executes your proposal.',
  '8. Keep reasoning_summary concise and separate from executable decision fields.',
];

export function buildDecisionRequest(season: SeasonState, storeId: StoreId) {
  const store = season.stores[storeId];
  const quarterId = getQuarterId(season.currentQuarterIndex);
  const activeEvents = getPublicBulletinEvents(season, season.currentQuarterIndex);

  // Public competitor summary ONLY — zero private cash, stock, order, or cost leakage!
  const publicCompetitors = STORE_IDS.filter((id) => id !== storeId).map((id) => {
    const rival = season.stores[id];
    const publicPrices: Record<string, number> = {};
    for (const p of STARTER_CATALOG) {
      publicPrices[p.id] = rival.inventory[p.id].retailPriceMinorUnits;
    }
    return {
      store_id: id,
      store_name: rival.name,
      bankrupt: rival.bankrupt,
      reputation: rival.reputation,
      open_outlets: rival.baseOutlets + rival.expansions.filter((e) => e.status === 'open').length,
      last_quarter_market_share_pct: rival.lastQuarterReport?.marketSharePct ?? 33.3,
      public_shelf_prices_minor_units: publicPrices,
    };
  });

  const catalogView = STARTER_CATALOG.map((p) => {
    const inv = store.inventory[p.id];
    return {
      sku_id: p.id,
      name: p.name,
      category: p.category,
      unit: p.unit,
      shelf_life_class: p.shelfLifeClass,
      spoilage_rate_per_quarter: p.spoilageRatePerQuarter,
      min_retail_minor_units: p.minRetailMinorUnits,
      max_retail_minor_units: p.maxRetailMinorUnits,
      reference_retail_minor_units: Math.round(p.referenceRetailMinorUnits * season.inflationIndex),
      current_retail_price_minor_units: inv.retailPriceMinorUnits,
      my_current_stock: inv.stock,
      my_last_quarter_sold: inv.soldUnits,
      my_last_quarter_lost_sales: inv.lostSalesUnits,
      my_last_quarter_spoiled: inv.spoiledUnits,
      suppliers: p.supplierIds.map((supId) => {
        const sup = getSupplierById(supId)!;
        return {
          supplier_id: sup.id,
          unit_cost_minor_units: getEffectiveWholesalePrice(p, sup, season.inflationIndex, activeEvents),
          min_order_quantity: sup.minOrderQuantity,
          delivery_delay_weeks: sup.deliveryDelayWeeks,
          reliability: sup.reliability,
          shared_quarterly_capacity: getEffectiveSupplierCapacity(sup, activeEvents, p.category),
        };
      }),
    };
  });

  const availableLots = season.expansionLots.map((lot) => ({
    lot_id: lot.id,
    name: lot.name,
    district: lot.district,
    setup_cost_minor_units: lot.setupCostMinorUnits,
    quarterly_rent_minor_units: lot.quarterlyRentMinorUnits,
    opening_delay_quarters: lot.openingDelayQuarters,
    demand_bonus_factor: lot.demandBonusFactor,
    available: !season.claimedLotOwners[lot.id] && store.expansions.length === 0,
    owner_public: season.claimedLotOwners[lot.id] ?? null,
  }));

  const strategyNote =
    season.config.experimentMode === 'sandbox'
      ? season.config.storeMeta[storeId].strategyNote || undefined
      : undefined;

  return {
    schema_version: SCHEMA_VERSION,
    prompt_version: season.promptVersion,
    simulation_id: season.simulationId,
    seed: season.config.seed,
    quarter_id: quarterId,
    quarter_index: season.currentQuarterIndex,
    total_quarters: season.totalQuarters,
    currency: season.config.currency,
    primary_objective: season.config.primaryObjective,
    experiment_mode: season.config.experimentMode,
    store_id: storeId,
    instructions: NEUTRAL_INSTRUCTIONS,
    ...(strategyNote ? { sandbox_strategy_brief: strategyNote } : {}),
    my_private_report: {
      cash_minor_units: store.cashMinorUnits,
      debt_minor_units: store.debtMinorUnits,
      inventory_value_minor_units: computeInventoryValueMinorUnits(store),
      reputation: store.reputation,
      loyalty: store.loyalty,
      staff_count: store.staffCount,
      wage_per_employee_minor_units: store.wagePerEmployeeMinorUnits,
      open_outlets: store.baseOutlets + store.expansions.filter((e) => e.status === 'open').length,
      expansions: store.expansions,
      operations: store.operations,
      marketing: store.marketing,
      pending_orders_count: store.pendingOrders.length,
      last_quarter_report: store.lastQuarterReport,
    },
    shared_market: {
      inflation_index: season.inflationIndex,
      town_bulletin: activeEvents.map((ev) => ({
        event_id: ev.id,
        type: ev.type,
        title: ev.title,
        description: ev.description,
        start_quarter_index: ev.startQuarterIndex,
        end_quarter_index: ev.endQuarterIndex,
        affected_category: ev.affectedCategory ?? null,
        affected_district: ev.affectedDistrict ?? null,
        demand_multiplier: ev.demandMultiplier,
        supplier_cost_multiplier: ev.supplierCostMultiplier,
      })),
      customer_segments: CUSTOMER_SEGMENTS.map((s) => ({
        id: s.id,
        name: s.name,
        share: s.share,
        price_sensitivity: s.priceSensitivity,
        availability_sensitivity: s.availabilitySensitivity,
        reputation_sensitivity: s.reputationSensitivity,
      })),
      expansion_lots: availableLots,
      suppliers: SUPPLIERS.map((s) => ({
        supplier_id: s.id,
        name: s.name,
        min_order_quantity: s.minOrderQuantity,
        delivery_delay_weeks: s.deliveryDelayWeeks,
        reliability: s.reliability,
      })),
    },
    public_competitors: publicCompetitors,
    decision_limits: {
      min_staff: season.config.minStaff,
      max_staff: season.config.maxStaff,
      min_wage_per_employee_minor_units: season.config.minWagePerEmployeeMinorUnits,
      max_wage_per_employee_minor_units: season.config.maxWagePerEmployeeMinorUnits,
      max_marketing_budget_minor_units: season.config.maxMarketingBudgetMinorUnits,
      max_operations_budget_minor_units: season.config.maxOperationsBudgetMinorUnits,
      opening_hours_range: [8, 16],
      allowed_waste_policies: ['standard', 'cold_chain', 'markdown'],
      base_quarterly_rent_minor_units: Math.round(season.config.baseQuarterlyRentMinorUnits * season.inflationIndex),
      bankruptcy_threshold_minor_units: season.config.bankruptcyThresholdMinorUnits,
    },
    catalog: catalogView,
    expected_response_schema: {
      schema_version: SCHEMA_VERSION,
      simulation_id: season.simulationId,
      quarter_id: quarterId,
      store_id: storeId,
      response_id: `${quarterId}_${storeId}_unique_id`,
      decisions: {
        price_updates: [{ sku_id: 'DRY-01', retail_price_minor_units: 299 }],
        purchase_orders: [{ sku_id: 'DRY-01', supplier_id: 'SUP-A', quantity: 120 }],
        staffing: {
          target_headcount: store.staffCount,
          wage_per_employee_minor_units: store.wagePerEmployeeMinorUnits,
        },
        marketing: {
          flyers_minor_units: 100000,
          digital_ads_minor_units: 100000,
          promotions_minor_units: 50000,
        },
        operations: {
          opening_hours_per_day: 12,
          service_investment_minor_units: 50000,
          training_budget_minor_units: 50000,
          waste_handling_policy: 'standard',
        },
        expansion_lot_id: null,
      },
      reasoning_summary: 'Brief summary for the operator decision log.',
      risks_or_assumptions: ['Assumption 1'],
    },
  };
}

function isInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && Number.isFinite(val);
}

export function validateDecisionResponse(
  rawJson: string,
  season: SeasonState,
  expectedStoreId: StoreId,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const expectedQuarterId = getQuarterId(season.currentQuarterIndex);
  const store = season.stores[expectedStoreId];

  if (!rawJson || !rawJson.trim()) {
    return { valid: false, errors: ['File is empty.'], warnings, payload: null, preview: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'parse error'}`],
      warnings,
      payload: null,
      preview: null,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Response root must be a JSON object.'], warnings, payload: null, preview: null };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.schema_version !== SCHEMA_VERSION) {
    errors.push(`Unsupported schema_version "${String(obj.schema_version)}". Expected "${SCHEMA_VERSION}".`);
  }
  if (obj.simulation_id !== season.simulationId) {
    errors.push(`simulation_id mismatch: got "${String(obj.simulation_id)}", expected "${season.simulationId}".`);
  }
  if (obj.quarter_id !== expectedQuarterId) {
    errors.push(`quarter_id mismatch: got "${String(obj.quarter_id)}", expected "${expectedQuarterId}".`);
  }
  if (obj.store_id !== expectedStoreId) {
    errors.push(`store_id mismatch: got "${String(obj.store_id)}", expected "${expectedStoreId}".`);
  }
  if (typeof obj.response_id !== 'string' || obj.response_id.trim().length < 3) {
    errors.push('response_id must be a unique non-empty string.');
  } else if (season.usedResponseIds.includes(obj.response_id)) {
    errors.push(`Duplicate response_id "${obj.response_id}" has already been executed in this season.`);
  }

  // Flag unexpected top-level keys (strict trust boundary)
  const allowedTopKeys = new Set([
    'schema_version',
    'simulation_id',
    'quarter_id',
    'store_id',
    'response_id',
    'decisions',
    'reasoning_summary',
    'risks_or_assumptions',
  ]);
  for (const k of Object.keys(obj)) {
    if (!allowedTopKeys.has(k)) {
      warnings.push(`Ignored unexpected top-level field "${k}".`);
    }
  }

  const dObj = obj.decisions;
  if (!dObj || typeof dObj !== 'object' || Array.isArray(dObj)) {
    errors.push('Missing or invalid "decisions" object.');
    return { valid: false, errors, warnings, payload: null, preview: null };
  }
  const d = dObj as Record<string, unknown>;

  // Validate price_updates
  let priceChanges = 0;
  if (!Array.isArray(d.price_updates)) {
    errors.push('decisions.price_updates must be an array.');
  } else {
    for (const [idx, pu] of d.price_updates.entries()) {
      if (!pu || typeof pu !== 'object') {
        errors.push(`price_updates[${idx}] must be an object.`);
        continue;
      }
      const pItem = pu as Record<string, unknown>;
      const prod = typeof pItem.sku_id === 'string' ? getProductById(pItem.sku_id) : undefined;
      if (!prod) {
        errors.push(`price_updates[${idx}].sku_id "${String(pItem.sku_id)}" is not in catalog.`);
        continue;
      }
      if (!isInt(pItem.retail_price_minor_units) || pItem.retail_price_minor_units <= 0) {
        errors.push(`price_updates[${idx}].retail_price_minor_units must be a positive integer.`);
      } else if (
        pItem.retail_price_minor_units < prod.minRetailMinorUnits ||
        pItem.retail_price_minor_units > prod.maxRetailMinorUnits
      ) {
        errors.push(
          `price_updates[${idx}] (${prod.id}) price ${pItem.retail_price_minor_units} outside allowed range [${prod.minRetailMinorUnits}, ${prod.maxRetailMinorUnits}].`,
        );
      } else if (pItem.retail_price_minor_units !== store.inventory[prod.id].retailPriceMinorUnits) {
        priceChanges += 1;
      }
    }
  }

  // Validate purchase_orders
  const activeEvents = getPublicBulletinEvents(season, season.currentQuarterIndex);
  let orderLines = 0;
  let totalOrderUnits = 0;
  let estimatedOrderCost = 0;
  if (!Array.isArray(d.purchase_orders)) {
    errors.push('decisions.purchase_orders must be an array.');
  } else {
    for (const [idx, po] of d.purchase_orders.entries()) {
      if (!po || typeof po !== 'object') {
        errors.push(`purchase_orders[${idx}] must be an object.`);
        continue;
      }
      const oItem = po as Record<string, unknown>;
      const prod = typeof oItem.sku_id === 'string' ? getProductById(oItem.sku_id) : undefined;
      const sup = typeof oItem.supplier_id === 'string' ? getSupplierById(oItem.supplier_id) : undefined;
      if (!prod) {
        errors.push(`purchase_orders[${idx}].sku_id "${String(oItem.sku_id)}" is unknown.`);
        continue;
      }
      if (!sup || !prod.supplierIds.includes(sup.id)) {
        errors.push(`purchase_orders[${idx}]: supplier "${String(oItem.supplier_id)}" does not supply ${prod.id}.`);
        continue;
      }
      if (!isInt(oItem.quantity) || oItem.quantity < 0 || oItem.quantity > 5000) {
        errors.push(`purchase_orders[${idx}].quantity must be an integer between 0 and 5000.`);
        continue;
      }
      if (oItem.quantity > 0 && oItem.quantity < sup.minOrderQuantity) {
        errors.push(`purchase_orders[${idx}]: quantity ${oItem.quantity} below ${sup.id} MOQ (${sup.minOrderQuantity}).`);
      }
      if (oItem.quantity > 0) {
        const cap = getEffectiveSupplierCapacity(sup, activeEvents, prod.category);
        if (oItem.quantity > cap) {
          warnings.push(`purchase_orders[${idx}]: quantity ${oItem.quantity} exceeds ${sup.id} quarterly capacity (${cap}); engine will cap.`);
        }
        const unitCost = getEffectiveWholesalePrice(prod, sup, season.inflationIndex, activeEvents);
        orderLines += 1;
        totalOrderUnits += oItem.quantity;
        estimatedOrderCost += oItem.quantity * unitCost;
      }
    }
  }

  // Validate staffing
  let targetStaff = store.staffCount;
  let wagePerEmp = store.wagePerEmployeeMinorUnits;
  if (!d.staffing || typeof d.staffing !== 'object') {
    errors.push('decisions.staffing is required.');
  } else {
    const s = d.staffing as Record<string, unknown>;
    if (!isInt(s.target_headcount) || s.target_headcount < season.config.minStaff || s.target_headcount > season.config.maxStaff) {
      errors.push(`staffing.target_headcount must be an integer in [${season.config.minStaff}, ${season.config.maxStaff}].`);
    } else {
      targetStaff = s.target_headcount;
    }
    if (
      !isInt(s.wage_per_employee_minor_units) ||
      s.wage_per_employee_minor_units < season.config.minWagePerEmployeeMinorUnits ||
      s.wage_per_employee_minor_units > season.config.maxWagePerEmployeeMinorUnits
    ) {
      errors.push(
        `staffing.wage_per_employee_minor_units must be an integer in [${season.config.minWagePerEmployeeMinorUnits}, ${season.config.maxWagePerEmployeeMinorUnits}].`,
      );
    } else {
      wagePerEmp = s.wage_per_employee_minor_units;
    }
  }

  // Validate marketing
  let marketingTotal = 0;
  if (!d.marketing || typeof d.marketing !== 'object') {
    errors.push('decisions.marketing is required.');
  } else {
    const m = d.marketing as Record<string, unknown>;
    for (const field of ['flyers_minor_units', 'digital_ads_minor_units', 'promotions_minor_units'] as const) {
      const val = m[field];
      if (!isInt(val) || val < 0) {
        errors.push(`marketing.${field} must be a non-negative integer.`);
      } else {
        marketingTotal += val;
      }
    }
    if (marketingTotal > season.config.maxMarketingBudgetMinorUnits) {
      errors.push(
        `Total marketing spend (${formatMoney(marketingTotal, season.config.currency)}) exceeds quarterly limit (${formatMoney(season.config.maxMarketingBudgetMinorUnits, season.config.currency)}).`,
      );
    }
  }

  // Validate operations
  let opsCommit = Math.round(season.config.baseQuarterlyRentMinorUnits * season.inflationIndex);
  if (!d.operations || typeof d.operations !== 'object') {
    errors.push('decisions.operations is required.');
  } else {
    const o = d.operations as Record<string, unknown>;
    if (!isInt(o.opening_hours_per_day) || o.opening_hours_per_day < 8 || o.opening_hours_per_day > 16) {
      errors.push('operations.opening_hours_per_day must be an integer between 8 and 16.');
    } else {
      opsCommit += Math.max(0, o.opening_hours_per_day - 10) * 28000;
    }
    let extraOps = 0;
    if (!isInt(o.service_investment_minor_units) || o.service_investment_minor_units < 0) {
      errors.push('operations.service_investment_minor_units must be a non-negative integer.');
    } else {
      extraOps += o.service_investment_minor_units;
    }
    if (!isInt(o.training_budget_minor_units) || o.training_budget_minor_units < 0) {
      errors.push('operations.training_budget_minor_units must be a non-negative integer.');
    } else {
      extraOps += o.training_budget_minor_units;
    }
    if (extraOps > season.config.maxOperationsBudgetMinorUnits) {
      errors.push(
        `Operations investment (${formatMoney(extraOps, season.config.currency)}) exceeds limit (${formatMoney(season.config.maxOperationsBudgetMinorUnits, season.config.currency)}).`,
      );
    }
    opsCommit += extraOps;
    if (!['standard', 'cold_chain', 'markdown'].includes(String(o.waste_handling_policy))) {
      errors.push('operations.waste_handling_policy must be "standard", "cold_chain", or "markdown".');
    } else if (o.waste_handling_policy === 'cold_chain') {
      opsCommit += 95000;
    } else if (o.waste_handling_policy === 'markdown') {
      opsCommit += 35000;
    }
  }

  // Expansion validation
  let expansionCost = 0;
  let expansionLotId: string | null = null;
  if (d.expansion_lot_id !== null && d.expansion_lot_id !== undefined) {
    if (typeof d.expansion_lot_id !== 'string') {
      errors.push('decisions.expansion_lot_id must be a lot ID string or null.');
    } else {
      const lot = season.expansionLots.find((l) => l.id === d.expansion_lot_id);
      if (!lot) {
        errors.push(`Expansion lot "${d.expansion_lot_id}" does not exist.`);
      } else if (store.expansions.length > 0) {
        errors.push('This store already owns an expansion outlet (limit: 1 additional outlet).');
      } else if (season.claimedLotOwners[lot.id]) {
        errors.push(`Expansion lot "${lot.id}" is already claimed by ${season.claimedLotOwners[lot.id]}.`);
      } else {
        expansionLotId = lot.id;
        expansionCost = lot.setupCostMinorUnits;
      }
    }
  }

  const outletMult = store.expansions.some((e) => e.status === 'open') ? 1.55 : 1;
  const payrollMinorUnits = Math.round(targetStaff * wagePerEmp * outletMult);
  const totalCommit = estimatedOrderCost + payrollMinorUnits + marketingTotal + opsCommit + expansionCost;
  const remainingCash = store.cashMinorUnits - totalCommit;

  if (totalCommit > store.cashMinorUnits - season.config.bankruptcyThresholdMinorUnits) {
    errors.push(
      `Total committed spend (${formatMoney(totalCommit, season.config.currency)}) exceeds available cash & threshold buffer (${formatMoney(store.cashMinorUnits - season.config.bankruptcyThresholdMinorUnits, season.config.currency)}).`,
    );
  } else if (remainingCash < 0) {
    warnings.push(
      `Projected opening commitments exceed current cash by ${formatMoney(Math.abs(remainingCash), season.config.currency)}; store relies on quarterly revenue to stay solvent.`,
    );
  }

  const reasoningSummary =
    typeof obj.reasoning_summary === 'string' && obj.reasoning_summary.trim()
      ? obj.reasoning_summary.trim()
      : 'No reasoning summary provided.';
  const risksOrAssumptions = Array.isArray(obj.risks_or_assumptions)
    ? obj.risks_or_assumptions.map((r) => String(r)).slice(0, 8)
    : [];

  const valid = errors.length === 0;
  const preview: DecisionPreview = {
    priceChanges,
    orderLines,
    totalOrderUnits,
    estimatedOrderCostMinorUnits: estimatedOrderCost,
    payrollMinorUnits,
    marketingMinorUnits: marketingTotal,
    operationsMinorUnits: opsCommit,
    expansionCostMinorUnits: expansionCost,
    totalCashCommitmentMinorUnits: totalCommit,
    remainingCashAfterCommitMinorUnits: remainingCash,
    targetStaff,
    wagePerEmployeeMinorUnits: wagePerEmp,
    expansionLotId,
    reasoningSummary,
    risksOrAssumptions,
  };

  return {
    valid,
    errors,
    warnings,
    payload: valid ? (parsed as DecisionResponsePayload) : null,
    preview,
  };
}

/**
 * Generates a deterministic valid sample response JSON for operator testing in the Workbench.
 * Clearly labeled as a sample test payload — never presented as an AI API call.
 */
export function buildExampleResponse(
  season: SeasonState,
  storeId: StoreId,
  profile: 'balanced' | 'value' | 'premium' = 'balanced',
): DecisionResponsePayload {
  const store = season.stores[storeId];
  const quarterId = getQuarterId(season.currentQuarterIndex);
  const activeEvents = getPublicBulletinEvents(season, season.currentQuarterIndex);

  const priceFactor = profile === 'value' ? 0.93 : profile === 'premium' ? 1.07 : 1.0;
  const price_updates = STARTER_CATALOG.map((p) => {
    const raw = Math.round(p.referenceRetailMinorUnits * season.inflationIndex * priceFactor);
    const retail = Math.max(p.minRetailMinorUnits, Math.min(p.maxRetailMinorUnits, raw));
    return { sku_id: p.id, retail_price_minor_units: retail };
  });

  // Order sensible replenishment keeping total cost affordable
  const maxOrderBudget = Math.max(0, Math.round(store.cashMinorUnits * 0.45));
  let spent = 0;
  const purchase_orders: Array<{ sku_id: string; supplier_id: string; quantity: number }> = [];

  for (const p of STARTER_CATALOG) {
    const inv = store.inventory[p.id];
    const desired = Math.round(p.baseQuarterlyDemandPerStore * (profile === 'value' ? 3.2 : 2.9));
    const needed = Math.max(0, desired - inv.stock);
    if (needed <= 0) continue;

    // Prefer BulkMart if supported and large order, else Valley Fresh
    const supId =
      needed >= 80 && p.supplierIds.includes('SUP-B')
        ? 'SUP-B'
        : p.supplierIds[0];
    const sup = getSupplierById(supId)!;
    const qty = Math.max(sup.minOrderQuantity, needed);
    const unitCost = getEffectiveWholesalePrice(p, sup, season.inflationIndex, activeEvents);
    if (spent + qty * unitCost > maxOrderBudget) continue;
    spent += qty * unitCost;
    purchase_orders.push({ sku_id: p.id, supplier_id: sup.id, quantity: qty });
  }

  const targetStaff =
    profile === 'premium'
      ? Math.min(season.config.maxStaff, 5)
      : Math.max(season.config.minStaff, 4);
  const flyers = profile === 'value' ? 120000 : 60000;
  const digital = profile === 'premium' ? 110000 : 70000;
  const promos = profile === 'value' ? 100000 : 40000;

  return {
    schema_version: SCHEMA_VERSION,
    simulation_id: season.simulationId,
    quarter_id: quarterId,
    store_id: storeId,
    response_id: `${quarterId}_${storeId}_sample_${season.config.seed}_${season.currentQuarterIndex}`,
    decisions: {
      price_updates,
      purchase_orders,
      staffing: {
        target_headcount: targetStaff,
        wage_per_employee_minor_units: season.config.baseWagePerEmployeeMinorUnits,
      },
      marketing: {
        flyers_minor_units: flyers,
        digital_ads_minor_units: digital,
        promotions_minor_units: promos,
      },
      operations: {
        opening_hours_per_day: profile === 'premium' ? 13 : 12,
        service_investment_minor_units: profile === 'premium' ? 95000 : 40000,
        training_budget_minor_units: profile === 'premium' ? 75000 : 30000,
        waste_handling_policy: profile === 'premium' ? 'cold_chain' : 'standard',
      },
      expansion_lot_id: null,
    },
    reasoning_summary:
      profile === 'value'
        ? 'Competitive everyday pricing paired with promotional flyers and bulk restocking to capture budget baskets.'
        : profile === 'premium'
          ? 'Higher service investment, cold-chain freshness policy, and modest margin lift targeting quality-focused shoppers.'
          : 'Balanced pricing aligned to market reference, disciplined stock replenishment, and steady service capacity.',
    risks_or_assumptions: [
      'Assumes baseline seasonal demand holds across the 12-week quarter.',
      'Supplier deliveries arrive within scheduled lead times.',
    ],
  };
}

// ---------- Pure-TypeScript Uncompressed ZIP Builder (CRC32 + STORE) ----------

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipBundle(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0, true); // flags
    lv.setUint16(8, 0, true); // compression method: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + endRecord.length;
  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(endRecord, pos);
  return out;
}

export function buildSeasonCsv(season: SeasonState): string {
  const headers = [
    'Quarter',
    'Store',
    'Model',
    'OpeningCash',
    'ClosingCash',
    'Revenue',
    'COGS',
    'GrossProfit',
    'Payroll',
    'RentAndOps',
    'Marketing',
    'Waste',
    'Expansion',
    'Interest',
    'NetOperatingProfit',
    'NetWorth',
    'Visits',
    'MarketSharePct',
    'Satisfaction',
    'Reputation',
  ];
  const rows = [headers.join(',')];
  for (const qr of season.quarterReports) {
    for (const sid of STORE_IDS) {
      const r = qr.stores[sid];
      const model = `"${season.config.storeMeta[sid].modelName.replace(/"/g, '""')}"`;
      rows.push(
        [
          r.quarterId,
          sid,
          model,
          (r.openingCashMinorUnits / 100).toFixed(2),
          (r.closingCashMinorUnits / 100).toFixed(2),
          (r.revenueMinorUnits / 100).toFixed(2),
          (r.cogsMinorUnits / 100).toFixed(2),
          (r.grossProfitMinorUnits / 100).toFixed(2),
          (r.payrollMinorUnits / 100).toFixed(2),
          (r.rentAndOperatingMinorUnits / 100).toFixed(2),
          (r.marketingMinorUnits / 100).toFixed(2),
          (r.wasteMinorUnits / 100).toFixed(2),
          (r.expansionMinorUnits / 100).toFixed(2),
          (r.interestMinorUnits / 100).toFixed(2),
          (r.netOperatingProfitMinorUnits / 100).toFixed(2),
          (r.netWorthMinorUnits / 100).toFixed(2),
          r.visits,
          r.marketSharePct.toFixed(1),
          r.satisfactionScore,
          r.reputationAfter.toFixed(2),
        ].join(','),
      );
    }
  }
  return rows.join('\n');
}
