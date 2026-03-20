/**
 * Capital History Data
 * Tracks capital contributions and development/service charges for properties
 */

export const CAPITAL_CONTRIBUTIONS = [
  {
    id: "cc1",
    propertyId: "p1",
    date: "2024-01-15",
    description: "Initial capital contribution",
    contributor: "Abdulrahman Salem",
    sourceAccount: "CBD ****1234",
    amount: 2500000,
  },
  {
    id: "cc2",
    propertyId: "p1",
    date: "2024-01-15",
    description: "Initial capital contribution",
    contributor: "Salem Abdulrahman",
    sourceAccount: "SIB ****0160",
    amount: 2500000,
  },
  {
    id: "cc3",
    propertyId: "p2",
    date: "2024-02-01",
    description: "Initial capital contribution",
    contributor: "Abdulrahman Salem",
    sourceAccount: "CBD ****5678",
    amount: 1800000,
  },
  {
    id: "cc4",
    propertyId: "p2",
    date: "2024-03-20",
    description: "Top-up investment",
    contributor: "Abdulrahman Salem",
    sourceAccount: "CBD ****5678",
    amount: 1800000,
  },
  {
    id: "cc5",
    propertyId: "p3",
    date: "2023-12-10",
    description: "Initial capital contribution",
    contributor: "Aysha Khaled",
    sourceAccount: "SIB ****9012",
    amount: 3400000,
  },
  {
    id: "cc6",
    propertyId: "p3",
    date: "2024-01-05",
    description: "Secondary contribution",
    contributor: "Aysha Khaled",
    sourceAccount: "SIB ****9012",
    amount: 3400000,
  },
  {
    id: "cc7",
    propertyId: "p4",
    date: "2023-11-15",
    description: "Initial capital contribution",
    contributor: "Salem Abdulrahman",
    sourceAccount: "SIB ****0160",
    amount: 3275000,
  },
  {
    id: "cc8",
    propertyId: "p4",
    date: "2024-02-10",
    description: "Additional investment",
    contributor: "Salem Abdulrahman",
    sourceAccount: "SIB ****0160",
    amount: 3275000,
  },
];

export const DEVELOPMENT_CHARGES = [
  {
    id: "dc1",
    propertyId: "p1",
    date: "2024-02-01",
    description: "Construction - Phase 1",
    type: "Development",
    amount: 500000,
  },
  {
    id: "dc2",
    propertyId: "p1",
    date: "2024-04-15",
    description: "Construction - Phase 2",
    type: "Development",
    amount: 400000,
  },
  {
    id: "dc3",
    propertyId: "p1",
    date: "2024-06-01",
    description: "Annual service charge",
    type: "Service Charge",
    amount: 25000,
  },
  {
    id: "dc4",
    propertyId: "p2",
    date: "2024-02-10",
    description: "Building renovations",
    type: "Development",
    amount: 200000,
  },
  {
    id: "dc5",
    propertyId: "p2",
    date: "2024-05-01",
    description: "Annual service charge",
    type: "Service Charge",
    amount: 15000,
  },
  {
    id: "dc6",
    propertyId: "p3",
    date: "2024-01-20",
    description: "HVAC system upgrade",
    type: "Development",
    amount: 350000,
  },
  {
    id: "dc7",
    propertyId: "p3",
    date: "2024-06-01",
    description: "Annual service charge",
    type: "Service Charge",
    amount: 20000,
  },
  {
    id: "dc8",
    propertyId: "p4",
    date: "2024-03-01",
    description: "Elevator maintenance",
    type: "Development",
    amount: 80000,
  },
  {
    id: "dc9",
    propertyId: "p4",
    date: "2024-06-01",
    description: "Annual service charge",
    type: "Service Charge",
    amount: 18000,
  },
];

// Equity transfers history
// Each entry here must already be reflected in properties.js owners[].pct
export const EQUITY_TRANSFERS = [
  {
    id: "et1",
    propertyId: "p1",
    type: "Gift",
    fromOwner: "Abdulrahman Salem",
    toOwner: "Salem Abdulrahman",
    percentage: 10,
    amount: 0,
    date: "2024-06-15",
    revenueStartDate: "2024-06-15",
    notes: "Intra-family stake adjustment — 10% gifted from Abdulrahman Salem to Salem Abdulrahman"
  }
];
