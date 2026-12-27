import type {
  CustomerSegment,
  ExpansionLot,
  Product,
  ProductCategory,
  SeasonConfig,
  StoreId,
  Supplier,
} from '../types/simulation';

export const STORE_IDS: StoreId[] = ['ALPHA', 'BETA', 'GAMMA'];

export const STORE_IDENTITY: Record<
  StoreId,
  { name: string; color: string; colorHex: number; xPos: number; zPos: number }
> = {
  ALPHA: {
    name: 'Store Alpha',
    color: '#168F83',
    colorHex: 0x168f83,
    xPos: -15,
    zPos: -5,
  },
  BETA: {
    name: 'Store Beta',
    color: '#4278C7',
    colorHex: 0x4278c7,
    xPos: 0,
    zPos: -5,
  },
  GAMMA: {
    name: 'Store Gamma',
    color: '#E58A37',
    colorHex: 0xe58a37,
    xPos: 15,
    zPos: -5,
  },
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  produce: 'Fresh Produce',
  dairy: 'Dairy & Eggs',
  bakery: 'Bakery',
  pantry: 'Pantry Staples',
  drinks: 'Drinks',
  household: 'Household',
};

export const CATEGORY_LIST: ProductCategory[] = [
  'produce',
  'dairy',
  'bakery',
  'pantry',
  'drinks',
  'household',
];

export const SUPPLIERS: Supplier[] = [
  {
    id: 'SUP-A',
    name: 'Valley Fresh Wholesale',
    costMultiplier: 1.0,
    minOrderQuantity: 20,
    deliveryDelayWeeks: 1,
    reliability: 0.98,
    baseQuarterlyCapacity: 1800,
    categories: ['produce', 'dairy', 'bakery', 'pantry', 'drinks', 'household'],
  },
  {
    id: 'SUP-B',
    name: 'BulkMart Direct',
    costMultiplier: 0.91,
    minOrderQuantity: 80,
    deliveryDelayWeeks: 2,
    reliability: 0.94,
    baseQuarterlyCapacity: 2400,
    categories: ['pantry', 'drinks', 'household', 'dairy'],
  },
  {
    id: 'SUP-C',
    name: 'RapidLocal Dispatch',
    costMultiplier: 1.12,
    minOrderQuantity: 10,
    deliveryDelayWeeks: 0,
    reliability: 0.99,
    baseQuarterlyCapacity: 1200,
    categories: ['produce', 'dairy', 'bakery', 'drinks'],
  },
  {
    id: 'SUP-D',
    name: 'GreenLeaf Co-op',
    costMultiplier: 1.04,
    minOrderQuantity: 30,
    deliveryDelayWeeks: 1,
    reliability: 0.97,
    baseQuarterlyCapacity: 1500,
    categories: ['produce', 'bakery', 'dairy'],
  },
];

// 30 SKUs across 6 grocery categories (5 per category). All money values in integer minor units (cents).
export const STARTER_CATALOG: Product[] = [
  // Fresh produce
  { id: 'PRD-01', name: 'Apples (1kg)', category: 'produce', unit: 'bag', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.08, baseWholesaleMinorUnits: 140, minRetailMinorUnits: 150, maxRetailMinorUnits: 499, referenceRetailMinorUnits: 299, baseQuarterlyDemandPerStore: 150, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'PRD-02', name: 'Bananas (bunch)', category: 'produce', unit: 'bunch', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.12, baseWholesaleMinorUnits: 85, minRetailMinorUnits: 90, maxRetailMinorUnits: 349, referenceRetailMinorUnits: 179, baseQuarterlyDemandPerStore: 190, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'PRD-03', name: 'Tomatoes (500g)', category: 'produce', unit: 'pack', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.11, baseWholesaleMinorUnits: 120, minRetailMinorUnits: 125, maxRetailMinorUnits: 449, referenceRetailMinorUnits: 249, baseQuarterlyDemandPerStore: 145, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'PRD-04', name: 'Potatoes (2kg)', category: 'produce', unit: 'bag', shelfLifeClass: 'medium', spoilageRatePerQuarter: 0.04, baseWholesaleMinorUnits: 160, minRetailMinorUnits: 165, maxRetailMinorUnits: 549, referenceRetailMinorUnits: 329, baseQuarterlyDemandPerStore: 135, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'PRD-05', name: 'Salad Greens', category: 'produce', unit: 'box', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.14, baseWholesaleMinorUnits: 150, minRetailMinorUnits: 155, maxRetailMinorUnits: 529, referenceRetailMinorUnits: 319, baseQuarterlyDemandPerStore: 120, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },

  // Dairy & eggs
  { id: 'DRY-01', name: 'Whole Milk (1L)', category: 'dairy', unit: 'carton', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.07, baseWholesaleMinorUnits: 155, minRetailMinorUnits: 160, maxRetailMinorUnits: 529, referenceRetailMinorUnits: 299, baseQuarterlyDemandPerStore: 220, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C', 'SUP-D'] },
  { id: 'DRY-02', name: 'Free-Range Eggs (12)', category: 'dairy', unit: 'dozen', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.06, baseWholesaleMinorUnits: 220, minRetailMinorUnits: 230, maxRetailMinorUnits: 699, referenceRetailMinorUnits: 429, baseQuarterlyDemandPerStore: 185, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C', 'SUP-D'] },
  { id: 'DRY-03', name: 'Greek Yogurt', category: 'dairy', unit: 'tub', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.07, baseWholesaleMinorUnits: 195, minRetailMinorUnits: 200, maxRetailMinorUnits: 599, referenceRetailMinorUnits: 379, baseQuarterlyDemandPerStore: 140, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C'] },
  { id: 'DRY-04', name: 'Cheddar Cheese (250g)', category: 'dairy', unit: 'block', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.04, baseWholesaleMinorUnits: 240, minRetailMinorUnits: 250, maxRetailMinorUnits: 749, referenceRetailMinorUnits: 469, baseQuarterlyDemandPerStore: 130, supplierIds: ['SUP-A', 'SUP-B', 'SUP-D'] },
  { id: 'DRY-05', name: 'Salted Butter', category: 'dairy', unit: 'pack', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.04, baseWholesaleMinorUnits: 210, minRetailMinorUnits: 220, maxRetailMinorUnits: 649, referenceRetailMinorUnits: 399, baseQuarterlyDemandPerStore: 125, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C'] },

  // Bakery
  { id: 'BKR-01', name: 'Sourdough Loaf', category: 'bakery', unit: 'loaf', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.13, baseWholesaleMinorUnits: 180, minRetailMinorUnits: 185, maxRetailMinorUnits: 649, referenceRetailMinorUnits: 399, baseQuarterlyDemandPerStore: 145, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'BKR-02', name: 'Whole Wheat Bread', category: 'bakery', unit: 'loaf', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.1, baseWholesaleMinorUnits: 125, minRetailMinorUnits: 130, maxRetailMinorUnits: 469, referenceRetailMinorUnits: 269, baseQuarterlyDemandPerStore: 175, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'BKR-03', name: 'Croissants (4pk)', category: 'bakery', unit: 'pack', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.14, baseWholesaleMinorUnits: 210, minRetailMinorUnits: 220, maxRetailMinorUnits: 699, referenceRetailMinorUnits: 449, baseQuarterlyDemandPerStore: 110, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },
  { id: 'BKR-04', name: 'Bagels (6pk)', category: 'bakery', unit: 'bag', shelfLifeClass: 'medium', spoilageRatePerQuarter: 0.08, baseWholesaleMinorUnits: 155, minRetailMinorUnits: 165, maxRetailMinorUnits: 549, referenceRetailMinorUnits: 349, baseQuarterlyDemandPerStore: 125, supplierIds: ['SUP-A', 'SUP-C'] },
  { id: 'BKR-05', name: 'Blueberry Muffins', category: 'bakery', unit: 'pack', shelfLifeClass: 'fresh', spoilageRatePerQuarter: 0.12, baseWholesaleMinorUnits: 190, minRetailMinorUnits: 200, maxRetailMinorUnits: 629, referenceRetailMinorUnits: 389, baseQuarterlyDemandPerStore: 105, supplierIds: ['SUP-A', 'SUP-C', 'SUP-D'] },

  // Pantry staples
  { id: 'PNT-01', name: 'Basmati Rice (2kg)', category: 'pantry', unit: 'bag', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 280, minRetailMinorUnits: 290, maxRetailMinorUnits: 849, referenceRetailMinorUnits: 549, baseQuarterlyDemandPerStore: 115, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'PNT-02', name: 'Dry Pasta (500g)', category: 'pantry', unit: 'box', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 95, minRetailMinorUnits: 100, maxRetailMinorUnits: 369, referenceRetailMinorUnits: 199, baseQuarterlyDemandPerStore: 190, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'PNT-03', name: 'Olive Oil (500ml)', category: 'pantry', unit: 'bottle', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 460, minRetailMinorUnits: 480, maxRetailMinorUnits: 1399, referenceRetailMinorUnits: 849, baseQuarterlyDemandPerStore: 80, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'PNT-04', name: 'Rolled Oats (1kg)', category: 'pantry', unit: 'bag', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 165, minRetailMinorUnits: 175, maxRetailMinorUnits: 549, referenceRetailMinorUnits: 349, baseQuarterlyDemandPerStore: 120, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'PNT-05', name: 'Pasta Sauce Jar', category: 'pantry', unit: 'jar', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 145, minRetailMinorUnits: 155, maxRetailMinorUnits: 499, referenceRetailMinorUnits: 299, baseQuarterlyDemandPerStore: 155, supplierIds: ['SUP-A', 'SUP-B'] },

  // Drinks
  { id: 'DRK-01', name: 'Orange Juice (1L)', category: 'drinks', unit: 'carton', shelfLifeClass: 'chilled', spoilageRatePerQuarter: 0.05, baseWholesaleMinorUnits: 185, minRetailMinorUnits: 195, maxRetailMinorUnits: 599, referenceRetailMinorUnits: 369, baseQuarterlyDemandPerStore: 150, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C'] },
  { id: 'DRK-02', name: 'Sparkling Water (6pk)', category: 'drinks', unit: 'pack', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 230, minRetailMinorUnits: 245, maxRetailMinorUnits: 729, referenceRetailMinorUnits: 449, baseQuarterlyDemandPerStore: 135, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C'] },
  { id: 'DRK-03', name: 'Ground Coffee (250g)', category: 'drinks', unit: 'bag', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 380, minRetailMinorUnits: 400, maxRetailMinorUnits: 1149, referenceRetailMinorUnits: 699, baseQuarterlyDemandPerStore: 95, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'DRK-04', name: 'Green Tea (20ct)', category: 'drinks', unit: 'box', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.01, baseWholesaleMinorUnits: 175, minRetailMinorUnits: 185, maxRetailMinorUnits: 569, referenceRetailMinorUnits: 349, baseQuarterlyDemandPerStore: 110, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'DRK-05', name: 'Oat Milk (1L)', category: 'drinks', unit: 'carton', shelfLifeClass: 'medium', spoilageRatePerQuarter: 0.04, baseWholesaleMinorUnits: 205, minRetailMinorUnits: 215, maxRetailMinorUnits: 649, referenceRetailMinorUnits: 399, baseQuarterlyDemandPerStore: 120, supplierIds: ['SUP-A', 'SUP-B', 'SUP-C'] },

  // Household essentials
  { id: 'HSH-01', name: 'Dish Soap (500ml)', category: 'household', unit: 'bottle', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.0, baseWholesaleMinorUnits: 165, minRetailMinorUnits: 175, maxRetailMinorUnits: 549, referenceRetailMinorUnits: 329, baseQuarterlyDemandPerStore: 115, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'HSH-02', name: 'Laundry Detergent', category: 'household', unit: 'jug', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.0, baseWholesaleMinorUnits: 480, minRetailMinorUnits: 500, maxRetailMinorUnits: 1499, referenceRetailMinorUnits: 929, baseQuarterlyDemandPerStore: 75, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'HSH-03', name: 'Paper Towels (4rl)', category: 'household', unit: 'pack', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.0, baseWholesaleMinorUnits: 270, minRetailMinorUnits: 285, maxRetailMinorUnits: 849, referenceRetailMinorUnits: 529, baseQuarterlyDemandPerStore: 105, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'HSH-04', name: 'Trash Bags (30ct)', category: 'household', unit: 'box', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.0, baseWholesaleMinorUnits: 215, minRetailMinorUnits: 225, maxRetailMinorUnits: 699, referenceRetailMinorUnits: 429, baseQuarterlyDemandPerStore: 95, supplierIds: ['SUP-A', 'SUP-B'] },
  { id: 'HSH-05', name: 'Hand Soap Refill', category: 'household', unit: 'pouch', shelfLifeClass: 'long', spoilageRatePerQuarter: 0.0, baseWholesaleMinorUnits: 195, minRetailMinorUnits: 205, maxRetailMinorUnits: 629, referenceRetailMinorUnits: 389, baseQuarterlyDemandPerStore: 100, supplierIds: ['SUP-A', 'SUP-B'] },
];

export const CUSTOMER_SEGMENTS: CustomerSegment[] = [
  {
    id: 'budget',
    name: 'Budget Shoppers',
    description: 'Price-first households seeking staple value and promotions.',
    share: 0.28,
    weeklyHouseholds: 38,
    basketSizeMin: 4,
    basketSizeMax: 7,
    priceSensitivity: 0.48,
    availabilitySensitivity: 0.22,
    distanceSensitivity: 0.12,
    reputationSensitivity: 0.08,
    loyaltyWeight: 0.1,
    categoryWeights: { produce: 0.16, dairy: 0.2, bakery: 0.14, pantry: 0.26, drinks: 0.1, household: 0.14 },
    homeDistrict: 'residential_west',
  },
  {
    id: 'convenience',
    name: 'Convenience Shoppers',
    description: 'Office workers and commuters buying quick baskets with high availability.',
    share: 0.22,
    weeklyHouseholds: 30,
    basketSizeMin: 3,
    basketSizeMax: 5,
    priceSensitivity: 0.18,
    availabilitySensitivity: 0.34,
    distanceSensitivity: 0.24,
    reputationSensitivity: 0.14,
    loyaltyWeight: 0.1,
    categoryWeights: { produce: 0.15, dairy: 0.15, bakery: 0.26, pantry: 0.08, drinks: 0.28, household: 0.08 },
    homeDistrict: 'office_north',
  },
  {
    id: 'quality',
    name: 'Quality-Focused',
    description: 'Reputation-driven shoppers prioritizing fresh produce, bakery, and service.',
    share: 0.22,
    weeklyHouseholds: 30,
    basketSizeMin: 4,
    basketSizeMax: 7,
    priceSensitivity: 0.16,
    availabilitySensitivity: 0.26,
    distanceSensitivity: 0.1,
    reputationSensitivity: 0.34,
    loyaltyWeight: 0.14,
    categoryWeights: { produce: 0.28, dairy: 0.2, bakery: 0.22, pantry: 0.1, drinks: 0.14, household: 0.06 },
    homeDistrict: 'residential_east',
  },
  {
    id: 'family',
    name: 'Family Basket',
    description: 'High-volume weekly shoppers balancing price, full stock, and reputation.',
    share: 0.28,
    weeklyHouseholds: 40,
    basketSizeMin: 6,
    basketSizeMax: 9,
    priceSensitivity: 0.3,
    availabilitySensitivity: 0.3,
    distanceSensitivity: 0.1,
    reputationSensitivity: 0.18,
    loyaltyWeight: 0.12,
    categoryWeights: { produce: 0.2, dairy: 0.22, bakery: 0.14, pantry: 0.18, drinks: 0.12, household: 0.14 },
    homeDistrict: 'residential_west',
  },
];

export const EXPANSION_LOTS: ExpansionLot[] = [
  {
    id: 'LOT-01',
    name: 'Oakridge Corner',
    district: 'residential_west',
    setupCostMinorUnits: 4500000, // $45,000
    quarterlyRentMinorUnits: 480000, // $4,800/qtr
    openingDelayQuarters: 2,
    demandBonusFactor: 0.35,
    position: { x: -24, z: 14 },
  },
  {
    id: 'LOT-02',
    name: 'Market Square East',
    district: 'residential_east',
    setupCostMinorUnits: 4500000,
    quarterlyRentMinorUnits: 480000,
    openingDelayQuarters: 2,
    demandBonusFactor: 0.35,
    position: { x: 24, z: 14 },
  },
  {
    id: 'LOT-03',
    name: 'Civic Plaza North',
    district: 'office_north',
    setupCostMinorUnits: 4800000,
    quarterlyRentMinorUnits: 520000,
    openingDelayQuarters: 2,
    demandBonusFactor: 0.38,
    position: { x: 0, z: 17 },
  },
];

export function createDefaultConfig(): SeasonConfig {
  const today = new Date().toISOString().slice(0, 10);
  return {
    name: 'Riverbend Strip — Benchmark 01',
    durationYears: 10,
    decisionInterval: 'quarter',
    startingCashMinorUnits: 10000000, // $100,000.00
    startingStaff: 4,
    startingReputation: 3.5,
    currency: 'USD',
    seed: 202604,
    primaryObjective: 'net_worth',
    experimentMode: 'benchmark',
    bankruptcyThresholdMinorUnits: -1500000, // -$15,000.00
    baseWagePerEmployeeMinorUnits: 210000, // $2,100 / quarter per worker
    minWagePerEmployeeMinorUnits: 160000,
    maxWagePerEmployeeMinorUnits: 450000,
    minStaff: 2,
    maxStaff: 16,
    baseQuarterlyRentMinorUnits: 280000, // $2,800 / quarter
    maxMarketingBudgetMinorUnits: 2000000, // $20,000 / quarter
    maxOperationsBudgetMinorUnits: 1500000, // $15,000 / quarter
    storeMeta: {
      ALPHA: { provider: 'Unassigned', modelName: 'Agent Alpha', strategyNote: '', runDate: today },
      BETA: { provider: 'Unassigned', modelName: 'Agent Beta', strategyNote: '', runDate: today },
      GAMMA: { provider: 'Unassigned', modelName: 'Agent Gamma', strategyNote: '', runDate: today },
    },
    choiceWeights: {
      price: 0.32,
      availability: 0.28,
      distance: 0.12,
      reputation: 0.18,
      loyalty: 0.1,
    },
  };
}
