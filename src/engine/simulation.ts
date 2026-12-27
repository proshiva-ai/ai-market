import {
  CUSTOMER_SEGMENTS,
  EXPANSION_LOTS,
  STARTER_CATALOG,
  STORE_IDENTITY,
  STORE_IDS,
  SUPPLIERS,
} from '../data/catalog';
import type {
  CurrencyCode,
  DecisionResponsePayload,
  InventoryItem,
  LedgerEntry,
  PrimaryObjective,
  Product,
  PurchaseOrder,
  QuarterReport,
  RoundSubmissionSlot,
  SeasonConfig,
  SeasonState,
  SimulationLogEntry,
  StoreId,
  StoreQuarterReport,
  StoreState,
  Supplier,
  TownEvent,
} from '../types/simulation';
import { PROMPT_VERSION, SCHEMA_VERSION } from '../types/simulation';
import { clamp, combineSeed, createRng } from './rng';

export const WEEKS_PER_QUARTER = 12;

export function getQuarterId(quarterIndex: number): string {
  const year = Math.floor(quarterIndex / 4) + 1;
  const q = (quarterIndex % 4) + 1;
  return `Y${String(year).padStart(2, '0')}_Q${q}`;
}

export function getYearAndQuarter(quarterIndex: number): { year: number; quarter: number } {
  return {
    year: Math.floor(quarterIndex / 4) + 1,
    quarter: (quarterIndex % 4) + 1,
  };
}

export function formatMoney(minorUnits: number, currency: CurrencyCode = 'USD', compact = false): string {
  const sign = minorUnits < 0 ? '-' : '';
  const absMajor = Math.abs(minorUnits) / 100;
  const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  if (compact && absMajor >= 1000) {
    if (absMajor >= 1000000) {
      return `${sign}${symbol}${(absMajor / 1000000).toFixed(2)}M`;
    }
    return `${sign}${symbol}${(absMajor / 1000).toFixed(1)}k`;
  }
  return `${sign}${symbol}${absMajor.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getProductById(skuId: string): Product | undefined {
  return STARTER_CATALOG.find((p) => p.id === skuId);
}

export function getSupplierById(supplierId: string): Supplier | undefined {
  return SUPPLIERS.find((s) => s.id === supplierId);
}

export function getSeasonalDemandMultiplier(quarterIndex: number): number {
  const q = quarterIndex % 4;
  // Q1 post-holiday dip, Q2 spring steady, Q3 warm peak, Q4 holiday boost
  if (q === 0) return 0.94;
  if (q === 1) return 1.0;
  if (q === 2) return 1.05;
  return 1.12;
}

export function getActiveEvents(season: SeasonState, quarterIndex: number): TownEvent[] {
  return season.eventSchedule.filter(
    (ev) => quarterIndex >= ev.startQuarterIndex && quarterIndex <= ev.endQuarterIndex,
  );
}

export function getPublicBulletinEvents(season: SeasonState, quarterIndex: number): TownEvent[] {
  return season.eventSchedule.filter(
    (ev) => quarterIndex >= ev.announcedQuarterIndex && quarterIndex <= ev.endQuarterIndex,
  );
}

export function getEffectiveWholesalePrice(
  product: Product,
  supplier: Supplier,
  inflationIndex: number,
  activeEvents: TownEvent[],
): number {
  let mult = supplier.costMultiplier * inflationIndex;
  for (const ev of activeEvents) {
    const appliesCategory = !ev.affectedCategory || ev.affectedCategory === product.category;
    const appliesSku = !ev.affectedSkuIds || ev.affectedSkuIds.includes(product.id);
    if (appliesCategory && appliesSku) {
      mult *= ev.supplierCostMultiplier;
    }
  }
  return Math.max(1, Math.round(product.baseWholesaleMinorUnits * mult));
}

export function getEffectiveSupplierCapacity(
  supplier: Supplier,
  activeEvents: TownEvent[],
  productCategory?: string,
): number {
  let mult = 1.0;
  for (const ev of activeEvents) {
    const applies = !ev.affectedCategory || !productCategory || ev.affectedCategory === productCategory;
    if (applies) {
      mult *= ev.supplierCapacityMultiplier;
    }
  }
  return Math.max(0, Math.round(supplier.baseQuarterlyCapacity * mult));
}

export function generateEventSchedule(seed: number, totalQuarters: number): TownEvent[] {
  const rng = createRng(combineSeed(seed, 'events'));
  const events: TownEvent[] = [];
  let seq = 1;

  const pushEvent = (ev: Omit<TownEvent, 'id'>) => {
    events.push({ ...ev, id: `EVT-${String(seq++).padStart(3, '0')}` });
  };

  // Guarantee readable early events so players experience market dynamics right away
  if (totalQuarters >= 4) {
    pushEvent({
      type: 'neighborhood_festival',
      title: 'Riverbend Harvest Festival',
      description: 'Weekend street market lifts foot traffic and bakery/drinks demand across all stores.',
      startQuarterIndex: 1,
      endQuarterIndex: 1,
      announcedQuarterIndex: 0,
      affectedCategory: 'drinks',
      demandMultiplier: 1.18,
      supplierCostMultiplier: 1.0,
      supplierCapacityMultiplier: 1.0,
      priceSensitivityMultiplier: 0.94,
    });
  }

  for (let q = 2; q < totalQuarters; q += 1) {
    const roll = rng();
    if (roll < 0.14) {
      const cat = ['produce', 'dairy', 'bakery', 'pantry', 'drinks', 'household'][
        Math.floor(rng() * 6)
      ] as TownEvent['affectedCategory'];
      pushEvent({
        type: 'supplier_shortage',
        title: `Regional ${cat} shortage`,
        description: `Wholesale supply tightens for ${cat}; unit costs rise 18% and supplier capacity drops 28%.`,
        startQuarterIndex: q,
        endQuarterIndex: Math.min(totalQuarters - 1, q + (rng() < 0.4 ? 1 : 0)),
        announcedQuarterIndex: q, // revealed when discovered
        affectedCategory: cat,
        demandMultiplier: 1.0,
        supplierCostMultiplier: 1.18,
        supplierCapacityMultiplier: 0.72,
        priceSensitivityMultiplier: 1.0,
      });
    } else if (roll < 0.25) {
      const district = ['residential_west', 'residential_east', 'office_north'][
        Math.floor(rng() * 3)
      ];
      pushEvent({
        type: 'new_apartment_block',
        title: 'New residential block opens',
        description: `Additional households move near ${district.replace('_', ' ')}, permanently expanding local demand.`,
        startQuarterIndex: q,
        endQuarterIndex: totalQuarters - 1,
        announcedQuarterIndex: Math.max(0, q - 1),
        affectedDistrict: district,
        demandMultiplier: 1.06,
        supplierCostMultiplier: 1.0,
        supplierCapacityMultiplier: 1.0,
        priceSensitivityMultiplier: 1.0,
      });
      q += 2; // avoid clustering permanent boosts
    } else if (roll < 0.34) {
      pushEvent({
        type: 'recession',
        title: 'Local economic slowdown',
        description: 'Household budgets tighten; shoppers become more price sensitive for two quarters.',
        startQuarterIndex: q,
        endQuarterIndex: Math.min(totalQuarters - 1, q + 1),
        announcedQuarterIndex: q,
        demandMultiplier: 0.91,
        supplierCostMultiplier: 0.97,
        supplierCapacityMultiplier: 1.0,
        priceSensitivityMultiplier: 1.28,
      });
      q += 1;
    } else if (roll < 0.44) {
      const cat = ['produce', 'drinks', 'bakery', 'pantry'][
        Math.floor(rng() * 4)
      ] as TownEvent['affectedCategory'];
      pushEvent({
        type: 'viral_trend',
        title: `Viral trend: ${cat}`,
        description: `A surge of local interest spikes demand for ${cat} items this quarter.`,
        startQuarterIndex: q,
        endQuarterIndex: q,
        announcedQuarterIndex: q,
        affectedCategory: cat,
        demandMultiplier: 1.14,
        supplierCostMultiplier: 1.06,
        supplierCapacityMultiplier: 0.95,
        priceSensitivityMultiplier: 0.9,
      });
    } else if (roll < 0.5 && q >= 8) {
      pushEvent({
        type: 'national_chain',
        title: 'National discounter opens highway outlet',
        description: 'External competition draws 6% of baseline town spend away from local strip stores.',
        startQuarterIndex: q,
        endQuarterIndex: totalQuarters - 1,
        announcedQuarterIndex: Math.max(0, q - 2),
        demandMultiplier: 1.0,
        supplierCostMultiplier: 1.0,
        supplierCapacityMultiplier: 1.0,
        priceSensitivityMultiplier: 1.1,
        nationalChainShareDrain: 0.06,
      });
      q += 8;
    } else if (roll < 0.6) {
      pushEvent({
        type: 'neighborhood_festival',
        title: 'Town Street Festival',
        description: 'Seasonal community fair increases overall grocery traffic this quarter.',
        startQuarterIndex: q,
        endQuarterIndex: q,
        announcedQuarterIndex: Math.max(0, q - 1),
        demandMultiplier: 1.12,
        supplierCostMultiplier: 1.0,
        supplierCapacityMultiplier: 1.0,
        priceSensitivityMultiplier: 0.96,
      });
    }
  }

  return events.sort((a, b) => a.startQuarterIndex - b.startQuarterIndex);
}

function createEmptySlot(): RoundSubmissionSlot {
  return {
    status: 'not_exported',
    exportedAtIso: null,
    importedFilename: null,
    rawJson: null,
    validation: null,
    confirmed: false,
  };
}

function createInitialInventory(): Record<string, InventoryItem> {
  const inv: Record<string, InventoryItem> = {};
  for (const p of STARTER_CATALOG) {
    // Identical starter opening stock (roughly 65% of a full quarter's demand so ordering stays critical)
    const initialQty = Math.round(p.baseQuarterlyDemandPerStore * 1.9);
    inv[p.id] = {
      skuId: p.id,
      openingStock: initialQty,
      orderedUnits: 0,
      receivedUnits: 0,
      soldUnits: 0,
      spoiledUnits: 0,
      stock: initialQty,
      lostSalesUnits: 0,
      avgUnitCostMinorUnits: p.baseWholesaleMinorUnits,
      retailPriceMinorUnits: p.referenceRetailMinorUnits,
      lastQuarterRevenueMinorUnits: 0,
    };
  }
  return inv;
}

function createInitialStore(id: StoreId, config: SeasonConfig): StoreState {
  const identity = STORE_IDENTITY[id];
  return {
    id,
    name: identity.name,
    color: identity.color,
    cashMinorUnits: config.startingCashMinorUnits,
    debtMinorUnits: 0,
    reputation: config.startingReputation,
    loyalty: 0.4,
    staffCount: config.startingStaff,
    wagePerEmployeeMinorUnits: config.baseWagePerEmployeeMinorUnits,
    baseOutlets: 1,
    expansions: [],
    operations: {
      openingHoursPerDay: 12,
      serviceInvestmentMinorUnits: 0,
      trainingBudgetMinorUnits: 0,
      wasteHandlingPolicy: 'standard',
    },
    marketing: {
      flyersMinorUnits: 0,
      digitalAdsMinorUnits: 0,
      promotionsMinorUnits: 0,
      awarenessScore: 10,
    },
    inventory: createInitialInventory(),
    pendingOrders: [],
    bankrupt: false,
    bankruptAtQuarterId: null,
    cumulativeProfitMinorUnits: 0,
    cumulativeRevenueMinorUnits: 0,
    cumulativeVisits: 0,
    satisfactionSum: 0,
    satisfactionCount: 0,
    lastQuarterReport: null,
    decisionHistory: [],
  };
}

export function createInitialSeason(config: SeasonConfig): SeasonState {
  const totalQuarters = Math.max(1, config.durationYears * 4);
  const simId = `SW-${config.seed}-${totalQuarters}Q`;
  const createdAtIso = new Date().toISOString();

  const state: SeasonState = {
    schemaVersion: SCHEMA_VERSION,
    promptVersion: PROMPT_VERSION,
    simulationId: simId,
    createdAtIso,
    config: structuredClone(config),
    currentQuarterIndex: 0,
    totalQuarters,
    stage: 'waiting_for_ai',
    inflationIndex: 1.0,
    stores: {
      ALPHA: createInitialStore('ALPHA', config),
      BETA: createInitialStore('BETA', config),
      GAMMA: createInitialStore('GAMMA', config),
    },
    eventSchedule: generateEventSchedule(config.seed, totalQuarters),
    expansionLots: structuredClone(EXPANSION_LOTS),
    claimedLotOwners: {},
    quarterReports: [],
    ledger: [],
    usedResponseIds: [],
    currentRoundSlots: {
      ALPHA: createEmptySlot(),
      BETA: createEmptySlot(),
      GAMMA: createEmptySlot(),
    },
    logs: [
      {
        id: 'LOG-0001',
        quarterId: getQuarterId(0),
        timestampIso: createdAtIso,
        level: 'info',
        message: `Season initialized (${config.durationYears} years, ${totalQuarters} quarters, seed ${config.seed}). All 3 stores start with identical resources.`,
      },
    ],
    lastQuarterDeliveries: { ALPHA: 0, BETA: 0, GAMMA: 0 },
  };

  return state;
}

export function computeInventoryValueMinorUnits(store: StoreState): number {
  let total = 0;
  for (const item of Object.values(store.inventory)) {
    total += item.stock * item.avgUnitCostMinorUnits;
  }
  return Math.round(total);
}

export function computeAssetResaleMinorUnits(store: StoreState, season: SeasonState): number {
  // Opened/constructing expansion lots retain 70% resale value
  let resale = 0;
  for (const exp of store.expansions) {
    const lot = season.expansionLots.find((l) => l.id === exp.lotId);
    if (lot) {
      resale += Math.round(lot.setupCostMinorUnits * 0.7);
    }
  }
  return resale;
}

export function computeNetWorthMinorUnits(store: StoreState, season: SeasonState): number {
  return (
    store.cashMinorUnits +
    computeInventoryValueMinorUnits(store) +
    computeAssetResaleMinorUnits(store, season) -
    store.debtMinorUnits
  );
}

export function getAverageSatisfaction(store: StoreState): number {
  if (store.satisfactionCount === 0) return 70;
  return store.satisfactionSum / store.satisfactionCount;
}

export function getStoreStockAvailabilityPct(store: StoreState): number {
  let stocked = 0;
  for (const p of STARTER_CATALOG) {
    if ((store.inventory[p.id]?.stock ?? 0) > 0) stocked += 1;
  }
  return (stocked / STARTER_CATALOG.length) * 100;
}

export function getStoreInventoryBand(store: StoreState, category: Product['category']): 'full' | 'medium' | 'low' | 'empty' {
  const skus = STARTER_CATALOG.filter((p) => p.category === category);
  let totalStock = 0;
  let totalBaseline = 0;
  for (const p of skus) {
    totalStock += store.inventory[p.id]?.stock ?? 0;
    totalBaseline += p.baseQuarterlyDemandPerStore * 0.6;
  }
  const ratio = totalBaseline > 0 ? totalStock / totalBaseline : 0;
  if (totalStock <= 0) return 'empty';
  if (ratio < 0.35) return 'low';
  if (ratio < 0.75) return 'medium';
  return 'full';
}

export function getObjectiveScore(store: StoreState, season: SeasonState, objective: PrimaryObjective): number {
  switch (objective) {
    case 'cash':
      return store.cashMinorUnits;
    case 'net_worth':
      return computeNetWorthMinorUnits(store, season);
    case 'cumulative_profit':
      return store.cumulativeProfitMinorUnits;
    case 'satisfaction':
      return getAverageSatisfaction(store);
    case 'market_share': {
      const totalVisits = STORE_IDS.reduce((acc, id) => acc + season.stores[id].cumulativeVisits, 0);
      if (totalVisits === 0) return 33.3;
      return (store.cumulativeVisits / totalVisits) * 100;
    }
  }
}

export function getLeaderboard(season: SeasonState, objective = season.config.primaryObjective) {
  return STORE_IDS.map((id) => {
    const store = season.stores[id];
    const totalVisits = STORE_IDS.reduce((acc, sid) => acc + season.stores[sid].cumulativeVisits, 0);
    return {
      storeId: id,
      name: store.name,
      color: store.color,
      modelName: season.config.storeMeta[id].modelName,
      provider: season.config.storeMeta[id].provider,
      bankrupt: store.bankrupt,
      score: getObjectiveScore(store, season, objective),
      cashMinorUnits: store.cashMinorUnits,
      netWorthMinorUnits: computeNetWorthMinorUnits(store, season),
      cumulativeProfitMinorUnits: store.cumulativeProfitMinorUnits,
      satisfaction: getAverageSatisfaction(store),
      marketSharePct: totalVisits > 0 ? (store.cumulativeVisits / totalVisits) * 100 : 33.3,
    };
  }).sort((a, b) => {
    if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
    return b.score - a.score;
  });
}

function appendLog(
  logs: SimulationLogEntry[],
  quarterId: string,
  level: SimulationLogEntry['level'],
  message: string,
  timestampIso: string,
) {
  logs.push({
    id: `LOG-${String(logs.length + 1).padStart(4, '0')}`,
    quarterId,
    timestampIso,
    level,
    message,
  });
}

export function resolveQuarter(
  prevSeason: SeasonState,
  decisionsByStore: Partial<Record<StoreId, DecisionResponsePayload>>,
  timestampIso = new Date().toISOString(),
): SeasonState {
  const season = structuredClone(prevSeason);
  const qIdx = season.currentQuarterIndex;
  const quarterId = getQuarterId(qIdx);
  const { year, quarter } = getYearAndQuarter(qIdx);
  const rng = createRng(combineSeed(season.config.seed, `Q_${qIdx}`));
  const activeEvents = getActiveEvents(season, qIdx);
  const startWeek = qIdx * WEEKS_PER_QUARTER;

  // Deterministic gentle inflation (0.6% per quarter after Q1)
  if (qIdx > 0) {
    season.inflationIndex = Number((season.inflationIndex * 1.006).toFixed(4));
  }

  // Ledger helper scoped to this quarter
  const openingCashByStore: Record<StoreId, number> = {
    ALPHA: season.stores.ALPHA.cashMinorUnits,
    BETA: season.stores.BETA.cashMinorUnits,
    GAMMA: season.stores.GAMMA.cashMinorUnits,
  };
  const qInflows: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const qOutflows: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const qLedgerByCat: Record<
    StoreId,
    Record<
      'revenue' | 'purchase_order' | 'payroll' | 'rent_operating' | 'marketing' | 'waste_writeoff' | 'expansion' | 'interest',
      number
    >
  > = {
    ALPHA: { revenue: 0, purchase_order: 0, payroll: 0, rent_operating: 0, marketing: 0, waste_writeoff: 0, expansion: 0, interest: 0 },
    BETA: { revenue: 0, purchase_order: 0, payroll: 0, rent_operating: 0, marketing: 0, waste_writeoff: 0, expansion: 0, interest: 0 },
    GAMMA: { revenue: 0, purchase_order: 0, payroll: 0, rent_operating: 0, marketing: 0, waste_writeoff: 0, expansion: 0, interest: 0 },
  };

  let ledgerSeq = season.ledger.length + 1;
  const recordLedger = (
    storeId: StoreId,
    category: LedgerEntry['category'],
    direction: LedgerEntry['direction'],
    amountMinorUnits: number,
    description: string,
  ) => {
    const cleanAmt = Math.max(0, Math.round(amountMinorUnits));
    if (cleanAmt === 0) return;
    const store = season.stores[storeId];
    if (direction === 'inflow') {
      store.cashMinorUnits += cleanAmt;
      qInflows[storeId] += cleanAmt;
    } else {
      store.cashMinorUnits -= cleanAmt;
      qOutflows[storeId] += cleanAmt;
    }
    if (category !== 'other') {
      qLedgerByCat[storeId][category] += cleanAmt;
    }
    season.ledger.push({
      id: `LED-${String(ledgerSeq++).padStart(6, '0')}`,
      quarterIndex: qIdx,
      quarterId,
      storeId,
      category,
      direction,
      amountMinorUnits: cleanAmt,
      description,
      balanceAfterMinorUnits: store.cashMinorUnits,
    });
  };

  // Track quarterly metrics per store
  const cogsByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const wasteValueByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const visitsByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const lostVisitsQueueByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const lostVisitsPriceStockByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const deliveryCountByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  const driversByStore: Record<StoreId, string[]> = { ALPHA: [], BETA: [], GAMMA: [] };
  const expansionRequestedByStore: Record<StoreId, string | null> = { ALPHA: null, BETA: null, GAMMA: null };
  const priceChangesByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };

  // Track supplier capacity pool fairly across all stores
  const supplierUsage = new Map<string, number>();

  // 1. Reset per-quarter inventory accumulators & open mature expansions
  for (const sid of STORE_IDS) {
    const store = season.stores[sid];
    for (const item of Object.values(store.inventory)) {
      item.openingStock = item.stock;
      item.orderedUnits = 0;
      item.receivedUnits = 0;
      item.soldUnits = 0;
      item.spoiledUnits = 0;
      item.lostSalesUnits = 0;
      item.lastQuarterRevenueMinorUnits = 0;
    }
    for (const exp of store.expansions) {
      if (exp.status === 'constructing' && qIdx >= exp.opensAtQuarterIndex) {
        exp.status = 'open';
        driversByStore[sid].push(`Expansion outlet at ${exp.lotId} opened for trading.`);
        appendLog(season.logs, quarterId, 'event', `${store.name}'s expansion at ${exp.lotId} opened.`, timestampIso);
      }
    }
  }

  // Announce active events in log
  for (const ev of activeEvents) {
    if (ev.startQuarterIndex === qIdx) {
      appendLog(season.logs, quarterId, 'event', `${ev.title}: ${ev.description}`, timestampIso);
    }
  }

  // 2. Apply validated AI decisions (non-bankrupt stores)
  for (const sid of STORE_IDS) {
    const store = season.stores[sid];
    if (store.bankrupt) continue;
    const payload = decisionsByStore[sid];
    if (!payload) continue;

    if (!season.usedResponseIds.includes(payload.response_id)) {
      season.usedResponseIds.push(payload.response_id);
    }

    const d = payload.decisions;

    // Prices
    for (const pu of d.price_updates) {
      const prod = getProductById(pu.sku_id);
      const item = store.inventory[pu.sku_id];
      if (!prod || !item) continue;
      const clampedPrice = clamp(Math.round(pu.retail_price_minor_units), prod.minRetailMinorUnits, prod.maxRetailMinorUnits);
      if (clampedPrice !== item.retailPriceMinorUnits) {
        priceChangesByStore[sid] += 1;
        item.retailPriceMinorUnits = clampedPrice;
      }
    }

    // Staffing
    store.staffCount = clamp(Math.round(d.staffing.target_headcount), season.config.minStaff, season.config.maxStaff);
    store.wagePerEmployeeMinorUnits = clamp(
      Math.round(d.staffing.wage_per_employee_minor_units),
      season.config.minWagePerEmployeeMinorUnits,
      season.config.maxWagePerEmployeeMinorUnits,
    );

    // Marketing
    const flyers = clamp(Math.round(d.marketing.flyers_minor_units), 0, season.config.maxMarketingBudgetMinorUnits);
    const digital = clamp(Math.round(d.marketing.digital_ads_minor_units), 0, season.config.maxMarketingBudgetMinorUnits);
    const promos = clamp(Math.round(d.marketing.promotions_minor_units), 0, season.config.maxMarketingBudgetMinorUnits);
    const totalMarketing = flyers + digital + promos;
    store.marketing.flyersMinorUnits = flyers;
    store.marketing.digitalAdsMinorUnits = digital;
    store.marketing.promotionsMinorUnits = promos;
    const awarenessGain = (flyers * 1.0 + digital * 1.15 + promos * 1.35) / 100000;
    store.marketing.awarenessScore = clamp(store.marketing.awarenessScore * 0.55 + awarenessGain * 22, 0, 100);
    recordLedger(sid, 'marketing', 'outflow', totalMarketing, `Marketing campaigns (${quarterId})`);

    // Operations
    const hours = clamp(Math.round(d.operations.opening_hours_per_day), 8, 16);
    const serviceInv = clamp(Math.round(d.operations.service_investment_minor_units), 0, season.config.maxOperationsBudgetMinorUnits);
    const training = clamp(Math.round(d.operations.training_budget_minor_units), 0, season.config.maxOperationsBudgetMinorUnits);
    store.operations.openingHoursPerDay = hours;
    store.operations.serviceInvestmentMinorUnits = serviceInv;
    store.operations.trainingBudgetMinorUnits = training;
    store.operations.wasteHandlingPolicy = d.operations.waste_handling_policy;

    // Payroll & fixed rent/operating
    const outletCount = store.baseOutlets + store.expansions.filter((e) => e.status === 'open').length;
    const payrollCost = store.staffCount * store.wagePerEmployeeMinorUnits * (outletCount > 1 ? 1.55 : 1);
    recordLedger(sid, 'payroll', 'outflow', Math.round(payrollCost), `Payroll (${store.staffCount} staff, ${quarterId})`);

    const expansionRent = store.expansions
      .filter((e) => e.status === 'open')
      .reduce((acc, exp) => {
        const lot = season.expansionLots.find((l) => l.id === exp.lotId);
        return acc + (lot?.quarterlyRentMinorUnits ?? 0);
      }, 0);
    const hoursCost = Math.max(0, hours - 10) * 28000;
    const wastePolicyCost =
      store.operations.wasteHandlingPolicy === 'cold_chain'
        ? 95000
        : store.operations.wasteHandlingPolicy === 'markdown'
          ? 35000
          : 0;
    const totalRentAndOps =
      Math.round(season.config.baseQuarterlyRentMinorUnits * season.inflationIndex) +
      expansionRent +
      hoursCost +
      serviceInv +
      training +
      wastePolicyCost;
    recordLedger(sid, 'rent_operating', 'outflow', totalRentAndOps, `Rent & store operations (${quarterId})`);

    // Expansion request (max 1 additional outlet per store in MVP)
    if (d.expansion_lot_id && store.expansions.length === 0) {
      const lot = season.expansionLots.find((l) => l.id === d.expansion_lot_id);
      const alreadyOwned = lot ? season.claimedLotOwners[lot.id] : 'TAKEN';
      if (lot && !alreadyOwned && store.cashMinorUnits >= lot.setupCostMinorUnits) {
        season.claimedLotOwners[lot.id] = sid;
        store.expansions.push({
          lotId: lot.id,
          purchasedQuarterId: quarterId,
          opensAtQuarterIndex: qIdx + lot.openingDelayQuarters,
          status: 'constructing',
        });
        expansionRequestedByStore[sid] = lot.id;
        recordLedger(sid, 'expansion', 'outflow', lot.setupCostMinorUnits, `Expansion site setup (${lot.id}: ${lot.name})`);
        driversByStore[sid].push(`Purchased expansion lot ${lot.name} (${lot.id}).`);
      }
    }
  }

  // 3. Process purchase orders fairly across suppliers with shared capacity
  // First gather all requested orders by supplierId
  const allRequests: Array<{ storeId: StoreId; skuId: string; supplierId: string; quantity: number; unitCost: number }> = [];
  for (const sid of STORE_IDS) {
    const store = season.stores[sid];
    if (store.bankrupt) continue;
    const payload = decisionsByStore[sid];
    if (!payload) continue;

    for (const po of payload.decisions.purchase_orders) {
      const prod = getProductById(po.sku_id);
      const sup = getSupplierById(po.supplier_id);
      if (!prod || !sup || !prod.supplierIds.includes(sup.id)) continue;
      const qty = Math.max(0, Math.round(po.quantity));
      if (qty === 0) continue;
      const unitCost = getEffectiveWholesalePrice(prod, sup, season.inflationIndex, activeEvents);
      allRequests.push({ storeId: sid, skuId: prod.id, supplierId: sup.id, quantity: qty, unitCost });
    }
  }

  // Group by supplier:sku to apply fair proportional scaling if over capacity
  const groups = new Map<string, typeof allRequests>();
  for (const req of allRequests) {
    const key = `${req.supplierId}:${req.skuId}`;
    const arr = groups.get(key) ?? [];
    arr.push(req);
    groups.set(key, arr);
  }

  let orderSeq = 1;
  for (const [key, reqs] of groups.entries()) {
    const [supplierId, skuId] = key.split(':');
    const sup = getSupplierById(supplierId)!;
    const prod = getProductById(skuId)!;
    const cap = getEffectiveSupplierCapacity(sup, activeEvents, prod.category);
    const totalReq = reqs.reduce((acc, r) => acc + r.quantity, 0);
    const alreadyUsed = supplierUsage.get(supplierId) ?? 0;
    const availableCap = Math.max(0, cap - Math.floor(alreadyUsed * 0.05));
    const ratio = totalReq > availableCap && totalReq > 0 ? availableCap / totalReq : 1;

    for (const r of reqs) {
      const store = season.stores[r.storeId];
      let allocated = Math.floor(r.quantity * ratio);
      if (allocated <= 0) continue;
      const maxAffordable = Math.floor(
        Math.max(0, store.cashMinorUnits - season.config.bankruptcyThresholdMinorUnits) / r.unitCost,
      );
      allocated = Math.min(allocated, maxAffordable);
      if (allocated <= 0) continue;

      const totalCost = allocated * r.unitCost;
      recordLedger(r.storeId, 'purchase_order', 'outflow', totalCost, `PO ${prod.id} (${allocated}x @ ${sup.id})`);
      const order: PurchaseOrder = {
        id: `PO-${quarterId}-${r.storeId}-${orderSeq++}`,
        quarterId,
        storeId: r.storeId,
        supplierId: sup.id,
        skuId: prod.id,
        quantity: allocated,
        unitCostMinorUnits: r.unitCost,
        totalCostMinorUnits: totalCost,
        arrivalWeek: startWeek + sup.deliveryDelayWeeks,
        delivered: false,
        deliveredUnits: 0,
      };
      store.pendingOrders.push(order);
      store.inventory[prod.id].orderedUnits += allocated;
      supplierUsage.set(supplierId, (supplierUsage.get(supplierId) ?? 0) + allocated);
      if (allocated < r.quantity) {
        driversByStore[r.storeId].push(`Supplier ${sup.name} capped ${prod.name} order to ${allocated}/${r.quantity} units.`);
      }
    }
  }

  // 4. Simulate 12 weekly steps (deliveries + customer basket visits + checkout capacity)
  const seasonalMult = getSeasonalDemandMultiplier(qIdx);
  let eventDemandMult = 1.0;
  let eventPriceSensMult = 1.0;
  let nationalDrain = 0;
  for (const ev of activeEvents) {
    if (!ev.affectedCategory) {
      eventDemandMult *= ev.demandMultiplier;
    }
    eventPriceSensMult *= ev.priceSensitivityMultiplier;
    if (ev.nationalChainShareDrain) {
      nationalDrain += ev.nationalChainShareDrain;
    }
  }
  eventDemandMult *= clamp(1 - nationalDrain, 0.7, 1.2);

  // Build weekly capacity per store based on staff, training, wage morale & opening hours
  const weeklyCapacityByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
  for (const sid of STORE_IDS) {
    const store = season.stores[sid];
    const wageFactor = clamp(store.wagePerEmployeeMinorUnits / season.config.baseWagePerEmployeeMinorUnits, 0.82, 1.2);
    const trainingFactor = 1 + clamp(store.operations.trainingBudgetMinorUnits / 1200000, 0, 0.28);
    const hoursFactor = clamp(store.operations.openingHoursPerDay / 12, 0.72, 1.25);
    const outletMult = store.expansions.some((e) => e.status === 'open') ? 1.35 : 1.0;
    weeklyCapacityByStore[sid] = Math.round(store.staffCount * 16 * wageFactor * trainingFactor * hoursFactor * outletMult);
  }

  for (let weekOffset = 0; weekOffset < WEEKS_PER_QUARTER; weekOffset += 1) {
    const globalWeek = startWeek + weekOffset;

    // 4a. Receive arriving deliveries
    for (const sid of STORE_IDS) {
      const store = season.stores[sid];
      const stillPending: PurchaseOrder[] = [];
      for (const order of store.pendingOrders) {
        if (globalWeek >= order.arrivalWeek && !order.delivered) {
          const sup = getSupplierById(order.supplierId);
          const rel = sup?.reliability ?? 0.96;
          // Slight seeded delivery variance (never exceeds ordered quantity)
          const delivered = rng() < rel ? order.quantity : Math.max(1, Math.round(order.quantity * 0.92));
          const inv = store.inventory[order.skuId];
          if (inv) {
            const oldValue = inv.stock * inv.avgUnitCostMinorUnits;
            const addedValue = delivered * order.unitCostMinorUnits;
            const newStock = inv.stock + delivered;
            inv.avgUnitCostMinorUnits = newStock > 0 ? Math.round((oldValue + addedValue) / newStock) : order.unitCostMinorUnits;
            inv.stock = newStock;
            inv.receivedUnits += delivered;
          }
          order.delivered = true;
          order.deliveredUnits = delivered;
          deliveryCountByStore[sid] += 1;
        } else if (!order.delivered) {
          stillPending.push(order);
        }
      }
      store.pendingOrders = stillPending;
    }

    // 4b. Weekly customer visits by segment using normalized store-choice model
    const weeklyServedCount: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };

    const activeStoreIds = STORE_IDS.filter((id) => !season.stores[id].bankrupt);
    if (activeStoreIds.length === 0) break;

    for (const seg of CUSTOMER_SEGMENTS) {
      const totalVisits = Math.max(
        1,
        Math.round(seg.weeklyHouseholds * seasonalMult * eventDemandMult * (0.94 + rng() * 0.12)),
      );

      // Compute normalized store scores once per segment per week
      const scoreByStore: Record<StoreId, number> = { ALPHA: 0, BETA: 0, GAMMA: 0 };
      let sumScore = 0;

      for (const sid of activeStoreIds) {
        const store = season.stores[sid];
        // Price fit relative to reference catalog weighted by segment category preferences
        let weightedRatio = 0;
        let weightSum = 0;
        let stockedWeight = 0;
        for (const p of STARTER_CATALOG) {
          const w = seg.categoryWeights[p.category];
          const item = store.inventory[p.id];
          const priceRatio = item.retailPriceMinorUnits / (p.referenceRetailMinorUnits * season.inflationIndex);
          weightedRatio += w * priceRatio;
          weightSum += w;
          if (item.stock > 0) stockedWeight += w;
        }
        const avgPriceRatio = weightSum > 0 ? weightedRatio / weightSum : 1;
        const priceFit = clamp(1.35 - (avgPriceRatio - 0.72) * (1.2 * eventPriceSensMult), 0.1, 1.0);
        const availabilityFit = weightSum > 0 ? clamp(stockedWeight / weightSum, 0.05, 1.0) : 0.5;
        const repFit = clamp((store.reputation - 1) / 4, 0.05, 1.0);
        const loyaltyFit = clamp(store.loyalty + store.marketing.awarenessScore / 220, 0.1, 1.0);
        // Symmetric distance baseline across all 3 flagship plots (expansion adds bonus)
        const hasExpansion = store.expansions.some((e) => e.status === 'open');
        const distanceFit = clamp((hasExpansion ? 0.92 : 0.76) + (seg.homeDistrict === 'office_north' && store.expansions.some((e) => e.lotId === 'LOT-03' && e.status === 'open') ? 0.08 : 0), 0.4, 1.0);

        const raw =
          priceFit * seg.priceSensitivity * (season.config.choiceWeights.price / 0.32) +
          availabilityFit * seg.availabilitySensitivity * (season.config.choiceWeights.availability / 0.28) +
          distanceFit * seg.distanceSensitivity * (season.config.choiceWeights.distance / 0.12) +
          repFit * seg.reputationSensitivity * (season.config.choiceWeights.reputation / 0.18) +
          loyaltyFit * seg.loyaltyWeight * (season.config.choiceWeights.loyalty / 0.1);

        // Mild seeded noise for realistic distribution
        const noisy = Math.max(0.05, raw * (0.94 + rng() * 0.12));
        // Softmax-like sharper preference curve so decisions matter visibly
        const weighted = Math.pow(noisy, 2.2);
        scoreByStore[sid] = weighted;
        sumScore += weighted;
      }

      // Distribute segment visits across active stores deterministically
      for (let v = 0; v < totalVisits; v += 1) {
        let pick = rng() * sumScore;
        let chosen: StoreId = activeStoreIds[activeStoreIds.length - 1];
        for (const sid of activeStoreIds) {
          pick -= scoreByStore[sid];
          if (pick <= 0) {
            chosen = sid;
            break;
          }
        }

        const store = season.stores[chosen];
        if (weeklyServedCount[chosen] >= weeklyCapacityByStore[chosen]) {
          lostVisitsQueueByStore[chosen] += 1;
          continue;
        }

        // Generate basket of SKUs weighted by segment preferences
        const basketCount =
          seg.basketSizeMin + Math.floor(rng() * (seg.basketSizeMax - seg.basketSizeMin + 1));
        let basketRevenue = 0;
        let itemsFound = 0;

        for (let b = 0; b < basketCount; b += 1) {
          // Pick a SKU influenced by category weights & viral trend events
          const prod = STARTER_CATALOG[Math.floor(rng() * STARTER_CATALOG.length)];
          const inv = store.inventory[prod.id];
          const maxPriceRatio = 1.48 / eventPriceSensMult;
          const isOverpriced = inv.retailPriceMinorUnits > prod.referenceRetailMinorUnits * season.inflationIndex * maxPriceRatio;

          if (isOverpriced && rng() < 0.45) {
            lostVisitsPriceStockByStore[chosen] += 0.2;
            continue;
          }

          if (inv.stock >= 1) {
            const qtyBought = Math.min(inv.stock, 3);
            // Execute sale (never below 0)
            inv.stock -= qtyBought;
            inv.soldUnits += qtyBought;
            inv.lastQuarterRevenueMinorUnits += inv.retailPriceMinorUnits * qtyBought;
            basketRevenue += inv.retailPriceMinorUnits * qtyBought;
            cogsByStore[chosen] += inv.avgUnitCostMinorUnits * qtyBought;
            itemsFound += qtyBought;
          } else {
            inv.lostSalesUnits += 3;
          }
        }

        if (itemsFound > 0) {
          weeklyServedCount[chosen] += 1;
          visitsByStore[chosen] += 1;
          recordLedger(chosen, 'revenue', 'inflow', basketRevenue, `Weekly sales W${weekOffset + 1} (${quarterId})`);
        } else {
          lostVisitsPriceStockByStore[chosen] += 1;
        }
      }
    }
  }

  // 5. End-of-quarter spoilage, waste write-offs, reputation & reports
  const totalMarketVisits = STORE_IDS.reduce((acc, id) => acc + visitsByStore[id], 0);
  const totalMarketRevenue = STORE_IDS.reduce((acc, id) => acc + qLedgerByCat[id].revenue, 0);

  const storeReports: Record<StoreId, StoreQuarterReport> = {} as Record<StoreId, StoreQuarterReport>;

  for (const sid of STORE_IDS) {
    const store = season.stores[sid];
    const wasteFactor =
      store.operations.wasteHandlingPolicy === 'cold_chain'
        ? 0.48
        : store.operations.wasteHandlingPolicy === 'markdown'
          ? 0.72
          : 1.0;

    let totalUnitsSold = 0;
    let totalUnitsSpoiled = 0;
    let totalUnitsLost = 0;
    let wasteVal = 0;

    for (const p of STARTER_CATALOG) {
      const inv = store.inventory[p.id];
      totalUnitsSold += inv.soldUnits;
      totalUnitsLost += inv.lostSalesUnits;
      if (inv.stock > 0 && p.spoilageRatePerQuarter > 0) {
        const spoiled = Math.floor(inv.stock * p.spoilageRatePerQuarter * wasteFactor);
        if (spoiled > 0) {
          inv.stock -= spoiled;
          inv.spoiledUnits += spoiled;
          totalUnitsSpoiled += spoiled;
          wasteVal += spoiled * inv.avgUnitCostMinorUnits;
        }
      }
    }
    wasteValueByStore[sid] = wasteVal;

    // Financing cost if cash is negative
    const interest =
      store.cashMinorUnits < 0 ? Math.round(Math.abs(store.cashMinorUnits) * 0.03) : 0;
    if (interest > 0) {
      recordLedger(sid, 'interest', 'outflow', interest, `Overdraft financing cost (${quarterId})`);
    }

    const rev = qLedgerByCat[sid].revenue;
    const cogs = cogsByStore[sid];
    const grossProfit = rev - cogs;
    const payroll = qLedgerByCat[sid].payroll;
    const rentOps = qLedgerByCat[sid].rent_operating;
    const mkt = qLedgerByCat[sid].marketing;
    const expCost = qLedgerByCat[sid].expansion;
    const netOperatingProfit = grossProfit - payroll - rentOps - mkt - wasteVal - interest;

    const availPct = getStoreStockAvailabilityPct(store);
    const queuePenalty = visitsByStore[sid] + lostVisitsQueueByStore[sid] > 0
      ? lostVisitsQueueByStore[sid] / (visitsByStore[sid] + lostVisitsQueueByStore[sid])
      : 0;
    const stockoutPenalty = totalUnitsSold + totalUnitsLost > 0
      ? totalUnitsLost / (totalUnitsSold + totalUnitsLost)
      : 0;
    const serviceBonus = clamp(store.operations.serviceInvestmentMinorUnits / 900000, 0, 12);

    const satisfaction = clamp(
      Math.round(78 + serviceBonus - stockoutPenalty * 42 - queuePenalty * 38),
      15,
      100,
    );

    // Update reputation & loyalty smoothly
    if (!store.bankrupt) {
      const targetRep = clamp(1.4 + (satisfaction / 100) * 3.4, 1.0, 5.0);
      store.reputation = Number(clamp(store.reputation * 0.72 + targetRep * 0.28, 1.0, 5.0).toFixed(2));
      store.loyalty = Number(clamp(store.loyalty * 0.75 + (satisfaction / 100) * 0.25, 0.08, 0.95).toFixed(3));
      store.cumulativeProfitMinorUnits += netOperatingProfit;
      store.cumulativeRevenueMinorUnits += rev;
      store.cumulativeVisits += visitsByStore[sid];
      store.satisfactionSum += satisfaction;
      store.satisfactionCount += 1;
    }

    // Drivers explanation
    const drivers = driversByStore[sid];
    if (totalUnitsLost > 120) {
      drivers.push(`High stockouts (${totalUnitsLost} missed units) lowered satisfaction.`);
    } else if (availPct >= 95) {
      drivers.push(`Strong shelf availability (${availPct.toFixed(0)}% SKUs in stock).`);
    }
    if (lostVisitsQueueByStore[sid] > 20) {
      drivers.push(`Checkout queues turned away ${lostVisitsQueueByStore[sid]} shoppers; consider hiring.`);
    }
    if (totalUnitsSpoiled > 45) {
      drivers.push(`${totalUnitsSpoiled} perishable units expired (${formatMoney(wasteVal, season.config.currency)} write-off).`);
    }
    if (drivers.length === 0) {
      drivers.push(
        netOperatingProfit >= 0
          ? 'Steady operating margin and balanced stock levels.'
          : 'Operating expenses exceeded gross profit this quarter.',
      );
    }

    // Check bankruptcy threshold
    if (!store.bankrupt && store.cashMinorUnits < season.config.bankruptcyThresholdMinorUnits) {
      store.bankrupt = true;
      store.bankruptAtQuarterId = quarterId;
      appendLog(
        season.logs,
        quarterId,
        'warning',
        `${store.name} entered bankruptcy (${formatMoney(store.cashMinorUnits, season.config.currency)} cash).`,
        timestampIso,
      );
    }

    const expectedClosing = openingCashByStore[sid] + qInflows[sid] - qOutflows[sid];
    const delta = store.cashMinorUnits - expectedClosing;
    const invVal = computeInventoryValueMinorUnits(store);
    const assetResale = computeAssetResaleMinorUnits(store, season);
    const netWorth = store.cashMinorUnits + invVal + assetResale - store.debtMinorUnits;
    const marketSharePct = totalMarketVisits > 0 ? (visitsByStore[sid] / totalMarketVisits) * 100 : 33.3;

    const report: StoreQuarterReport = {
      quarterId,
      quarterIndex: qIdx,
      storeId: sid,
      openingCashMinorUnits: openingCashByStore[sid],
      closingCashMinorUnits: store.cashMinorUnits,
      revenueMinorUnits: rev,
      cogsMinorUnits: cogs,
      grossProfitMinorUnits: grossProfit,
      inventoryPurchaseCashMinorUnits: qLedgerByCat[sid].purchase_order,
      payrollMinorUnits: payroll,
      rentAndOperatingMinorUnits: rentOps,
      marketingMinorUnits: mkt,
      wasteMinorUnits: wasteVal,
      expansionMinorUnits: expCost,
      interestMinorUnits: interest,
      netOperatingProfitMinorUnits: netOperatingProfit,
      inventoryValueMinorUnits: invVal,
      assetResaleValueMinorUnits: assetResale,
      debtMinorUnits: store.debtMinorUnits,
      netWorthMinorUnits: netWorth,
      visits: visitsByStore[sid],
      lostVisitsQueue: lostVisitsQueueByStore[sid],
      lostVisitsPriceOrStock: Math.round(lostVisitsPriceStockByStore[sid]),
      stockAvailabilityPct: Number(availPct.toFixed(1)),
      marketSharePct: Number(marketSharePct.toFixed(1)),
      satisfactionScore: satisfaction,
      reputationAfter: store.reputation,
      unitsSold: totalUnitsSold,
      unitsSpoiled: totalUnitsSpoiled,
      unitsLostStockout: totalUnitsLost,
      drivers,
      ledgerReconciled: delta === 0,
      reconciliationDeltaMinorUnits: delta,
    };

    store.lastQuarterReport = report;
    storeReports[sid] = report;

    const payload = decisionsByStore[sid];
    if (payload) {
      store.decisionHistory.push({
        quarterId,
        quarterIndex: qIdx,
        responseId: payload.response_id,
        reasoningSummary: payload.reasoning_summary,
        risksOrAssumptions: payload.risks_or_assumptions,
        totalOrderCostMinorUnits: qLedgerByCat[sid].purchase_order,
        totalMarketingMinorUnits: mkt,
        totalOperationsMinorUnits: rentOps,
        targetStaff: store.staffCount,
        wagePerEmployeeMinorUnits: store.wagePerEmployeeMinorUnits,
        priceChangesCount: priceChangesByStore[sid],
        expansionRequestedLotId: expansionRequestedByStore[sid],
        impactSummary: `${visitsByStore[sid]} visits · ${formatMoney(netOperatingProfit, season.config.currency, true)} op. profit · ${marketSharePct.toFixed(1)}% share`,
      });
    }
  }

  const qReport: QuarterReport = {
    quarterId,
    quarterIndex: qIdx,
    year,
    quarter,
    inflationIndex: season.inflationIndex,
    activeEvents,
    totalMarketVisits,
    totalMarketRevenueMinorUnits: totalMarketRevenue,
    stores: storeReports,
    deliveryCountByStore,
    timestampIso,
  };

  season.quarterReports.push(qReport);
  season.lastQuarterDeliveries = { ...deliveryCountByStore };

  appendLog(
    season.logs,
    quarterId,
    'info',
    `${quarterId} resolved — ${totalMarketVisits} customer visits, ${formatMoney(totalMarketRevenue, season.config.currency)} total market sales.`,
    timestampIso,
  );

  // Advance round pointer
  season.currentQuarterIndex = qIdx + 1;
  if (season.currentQuarterIndex >= season.totalQuarters || STORE_IDS.every((id) => season.stores[id].bankrupt)) {
    season.stage = 'season_complete';
    appendLog(season.logs, quarterId, 'event', 'Season completed! Review final standings in Results.', timestampIso);
  } else {
    season.stage = 'report_ready';
  }

  // Prepare fresh round slots (preserving bankrupt state)
  for (const sid of STORE_IDS) {
    season.currentRoundSlots[sid] = season.stores[sid].bankrupt
      ? {
          status: 'bankrupt',
          exportedAtIso: null,
          importedFilename: null,
          rawJson: null,
          validation: null,
          confirmed: true,
        }
      : createEmptySlot();
  }

  return season;
}
