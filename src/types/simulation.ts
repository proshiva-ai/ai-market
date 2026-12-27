export const SCHEMA_VERSION = '1.0.0';
export const PROMPT_VERSION = 'benchmark-neutral-v1';

export type StoreId = 'ALPHA' | 'BETA' | 'GAMMA';

export type ProductCategory =
  | 'produce'
  | 'dairy'
  | 'bakery'
  | 'pantry'
  | 'drinks'
  | 'household';

export type ShelfLifeClass = 'fresh' | 'chilled' | 'medium' | 'long';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export type PrimaryObjective =
  | 'net_worth'
  | 'cash'
  | 'cumulative_profit'
  | 'satisfaction'
  | 'market_share';

export type ExperimentMode = 'benchmark' | 'sandbox';

export type RoundStage =
  | 'preparing'
  | 'waiting_for_ai'
  | 'validating'
  | 'ready_to_run'
  | 'simulating'
  | 'report_ready'
  | 'season_complete';

export type StoreFileStatus =
  | 'not_exported'
  | 'request_exported'
  | 'response_invalid'
  | 'response_valid'
  | 'decision_confirmed'
  | 'bankrupt';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  unit: string;
  shelfLifeClass: ShelfLifeClass;
  spoilageRatePerQuarter: number;
  baseWholesaleMinorUnits: number;
  minRetailMinorUnits: number;
  maxRetailMinorUnits: number;
  referenceRetailMinorUnits: number;
  baseQuarterlyDemandPerStore: number;
  supplierIds: string[];
}

export interface Supplier {
  id: string;
  name: string;
  costMultiplier: number;
  minOrderQuantity: number;
  deliveryDelayWeeks: number;
  reliability: number; // 0..1
  baseQuarterlyCapacity: number; // max units across all stores per SKU
  categories: ProductCategory[];
}

export interface CustomerSegment {
  id: string;
  name: string;
  description: string;
  share: number;
  weeklyHouseholds: number;
  basketSizeMin: number;
  basketSizeMax: number;
  priceSensitivity: number;
  availabilitySensitivity: number;
  distanceSensitivity: number;
  reputationSensitivity: number;
  loyaltyWeight: number;
  categoryWeights: Record<ProductCategory, number>;
  homeDistrict: 'residential_west' | 'residential_east' | 'office_north';
}

export interface ExpansionLot {
  id: string;
  name: string;
  district: string;
  setupCostMinorUnits: number;
  quarterlyRentMinorUnits: number;
  openingDelayQuarters: number;
  demandBonusFactor: number;
  position: { x: number; z: number };
}

export interface StoreAgentMeta {
  provider: string;
  modelName: string;
  strategyNote: string;
  runDate: string;
}

export interface SeasonConfig {
  name: string;
  durationYears: number;
  decisionInterval: 'quarter';
  startingCashMinorUnits: number;
  startingStaff: number;
  startingReputation: number;
  currency: CurrencyCode;
  seed: number;
  primaryObjective: PrimaryObjective;
  experimentMode: ExperimentMode;
  bankruptcyThresholdMinorUnits: number;
  baseWagePerEmployeeMinorUnits: number;
  minWagePerEmployeeMinorUnits: number;
  maxWagePerEmployeeMinorUnits: number;
  minStaff: number;
  maxStaff: number;
  baseQuarterlyRentMinorUnits: number;
  maxMarketingBudgetMinorUnits: number;
  maxOperationsBudgetMinorUnits: number;
  storeMeta: Record<StoreId, StoreAgentMeta>;
  choiceWeights: {
    price: number;
    availability: number;
    distance: number;
    reputation: number;
    loyalty: number;
  };
}

export interface InventoryItem {
  skuId: string;
  openingStock: number;
  orderedUnits: number;
  receivedUnits: number;
  soldUnits: number;
  spoiledUnits: number;
  stock: number;
  lostSalesUnits: number;
  avgUnitCostMinorUnits: number;
  retailPriceMinorUnits: number;
  lastQuarterRevenueMinorUnits: number;
}

export interface PurchaseOrder {
  id: string;
  quarterId: string;
  storeId: StoreId;
  supplierId: string;
  skuId: string;
  quantity: number;
  unitCostMinorUnits: number;
  totalCostMinorUnits: number;
  arrivalWeek: number; // global week index
  delivered: boolean;
  deliveredUnits: number;
}

export interface ExpansionState {
  lotId: string;
  purchasedQuarterId: string;
  opensAtQuarterIndex: number;
  status: 'constructing' | 'open';
}

export interface OperationsState {
  openingHoursPerDay: number; // 8..16
  serviceInvestmentMinorUnits: number;
  trainingBudgetMinorUnits: number;
  wasteHandlingPolicy: 'standard' | 'cold_chain' | 'markdown';
}

export interface MarketingState {
  flyersMinorUnits: number;
  digitalAdsMinorUnits: number;
  promotionsMinorUnits: number;
  awarenessScore: number; // 0..100 decaying bonus
}

export interface StoreDecisionHistoryItem {
  quarterId: string;
  quarterIndex: number;
  responseId: string;
  reasoningSummary: string;
  risksOrAssumptions: string[];
  totalOrderCostMinorUnits: number;
  totalMarketingMinorUnits: number;
  totalOperationsMinorUnits: number;
  targetStaff: number;
  wagePerEmployeeMinorUnits: number;
  priceChangesCount: number;
  expansionRequestedLotId: string | null;
  impactSummary: string;
}

export interface StoreState {
  id: StoreId;
  name: string;
  color: string;
  cashMinorUnits: number;
  debtMinorUnits: number;
  reputation: number; // 1.0 .. 5.0
  loyalty: number; // 0 .. 1
  staffCount: number;
  wagePerEmployeeMinorUnits: number;
  baseOutlets: number;
  expansions: ExpansionState[];
  operations: OperationsState;
  marketing: MarketingState;
  inventory: Record<string, InventoryItem>;
  pendingOrders: PurchaseOrder[];
  bankrupt: boolean;
  bankruptAtQuarterId: string | null;
  cumulativeProfitMinorUnits: number;
  cumulativeRevenueMinorUnits: number;
  cumulativeVisits: number;
  satisfactionSum: number;
  satisfactionCount: number;
  lastQuarterReport: StoreQuarterReport | null;
  decisionHistory: StoreDecisionHistoryItem[];
}

export type TownEventType =
  | 'neighborhood_festival'
  | 'supplier_shortage'
  | 'new_apartment_block'
  | 'recession'
  | 'national_chain'
  | 'viral_trend';

export interface TownEvent {
  id: string;
  type: TownEventType;
  title: string;
  description: string;
  startQuarterIndex: number; // 0-based
  endQuarterIndex: number; // inclusive
  announcedQuarterIndex: number;
  affectedDistrict?: string;
  affectedCategory?: ProductCategory;
  affectedSkuIds?: string[];
  demandMultiplier: number;
  supplierCostMultiplier: number;
  supplierCapacityMultiplier: number;
  priceSensitivityMultiplier: number;
  reputationDelta?: number;
  nationalChainShareDrain?: number;
}

export interface LedgerEntry {
  id: string;
  quarterIndex: number;
  quarterId: string;
  storeId: StoreId;
  category:
    | 'revenue'
    | 'purchase_order'
    | 'payroll'
    | 'rent_operating'
    | 'marketing'
    | 'waste_writeoff'
    | 'expansion'
    | 'interest'
    | 'other';
  direction: 'inflow' | 'outflow';
  amountMinorUnits: number; // positive integer
  description: string;
  balanceAfterMinorUnits: number;
}

export interface StoreQuarterReport {
  quarterId: string;
  quarterIndex: number;
  storeId: StoreId;
  openingCashMinorUnits: number;
  closingCashMinorUnits: number;
  revenueMinorUnits: number;
  cogsMinorUnits: number;
  grossProfitMinorUnits: number;
  inventoryPurchaseCashMinorUnits: number;
  payrollMinorUnits: number;
  rentAndOperatingMinorUnits: number;
  marketingMinorUnits: number;
  wasteMinorUnits: number;
  expansionMinorUnits: number;
  interestMinorUnits: number;
  netOperatingProfitMinorUnits: number;
  inventoryValueMinorUnits: number;
  assetResaleValueMinorUnits: number;
  debtMinorUnits: number;
  netWorthMinorUnits: number;
  visits: number;
  lostVisitsQueue: number;
  lostVisitsPriceOrStock: number;
  stockAvailabilityPct: number;
  marketSharePct: number;
  satisfactionScore: number; // 0..100
  reputationAfter: number;
  unitsSold: number;
  unitsSpoiled: number;
  unitsLostStockout: number;
  drivers: string[];
  ledgerReconciled: boolean;
  reconciliationDeltaMinorUnits: number;
}

export interface QuarterReport {
  quarterId: string;
  quarterIndex: number;
  year: number;
  quarter: number;
  inflationIndex: number;
  activeEvents: TownEvent[];
  totalMarketVisits: number;
  totalMarketRevenueMinorUnits: number;
  stores: Record<StoreId, StoreQuarterReport>;
  deliveryCountByStore: Record<StoreId, number>;
  timestampIso: string;
}

export interface SimulationLogEntry {
  id: string;
  quarterId: string;
  timestampIso: string;
  level: 'info' | 'event' | 'warning' | 'error';
  message: string;
}

export interface DecisionPriceUpdate {
  sku_id: string;
  retail_price_minor_units: number;
}

export interface DecisionPurchaseOrder {
  sku_id: string;
  supplier_id: string;
  quantity: number;
}

export interface DecisionResponsePayload {
  schema_version: string;
  simulation_id: string;
  quarter_id: string;
  store_id: StoreId;
  response_id: string;
  decisions: {
    price_updates: DecisionPriceUpdate[];
    purchase_orders: DecisionPurchaseOrder[];
    staffing: {
      target_headcount: number;
      wage_per_employee_minor_units: number;
    };
    marketing: {
      flyers_minor_units: number;
      digital_ads_minor_units: number;
      promotions_minor_units: number;
    };
    operations: {
      opening_hours_per_day: number;
      service_investment_minor_units: number;
      training_budget_minor_units: number;
      waste_handling_policy: 'standard' | 'cold_chain' | 'markdown';
    };
    expansion_lot_id: string | null;
  };
  reasoning_summary: string;
  risks_or_assumptions: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  payload: DecisionResponsePayload | null;
  preview: DecisionPreview | null;
}

export interface DecisionPreview {
  priceChanges: number;
  orderLines: number;
  totalOrderUnits: number;
  estimatedOrderCostMinorUnits: number;
  payrollMinorUnits: number;
  marketingMinorUnits: number;
  operationsMinorUnits: number;
  expansionCostMinorUnits: number;
  totalCashCommitmentMinorUnits: number;
  remainingCashAfterCommitMinorUnits: number;
  targetStaff: number;
  wagePerEmployeeMinorUnits: number;
  expansionLotId: string | null;
  reasoningSummary: string;
  risksOrAssumptions: string[];
}

export interface RoundSubmissionSlot {
  status: StoreFileStatus;
  exportedAtIso: string | null;
  importedFilename: string | null;
  rawJson: string | null;
  validation: ValidationResult | null;
  confirmed: boolean;
}

export interface ActiveDeliveryAnimation {
  storeId: StoreId;
  orderCount: number;
}

export interface SeasonState {
  schemaVersion: string;
  promptVersion: string;
  simulationId: string;
  createdAtIso: string;
  config: SeasonConfig;
  currentQuarterIndex: number; // 0-based (0 => Y01_Q1)
  totalQuarters: number;
  stage: RoundStage;
  inflationIndex: number; // starts at 1.0
  stores: Record<StoreId, StoreState>;
  eventSchedule: TownEvent[];
  expansionLots: ExpansionLot[];
  claimedLotOwners: Record<string, StoreId>;
  quarterReports: QuarterReport[];
  ledger: LedgerEntry[];
  usedResponseIds: string[];
  currentRoundSlots: Record<StoreId, RoundSubmissionSlot>;
  logs: SimulationLogEntry[];
  lastQuarterDeliveries: Record<StoreId, number>;
}
