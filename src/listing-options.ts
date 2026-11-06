export const categories = ["RETAIL", "SERVICES", "MANUFACTURING", "FOOD", "OTHER"] as const;
export const regions = ["NORTH", "SOUTH", "EAST", "WEST", "CENTRAL", "NORTHEAST"] as const;
export const revenuePeriods = ["ANNUAL", "MONTHLY", "PARTIAL"] as const;
export const revenuePeriodLabels = {
  ANNUAL: "Full year",
  MONTHLY: "One month",
  PARTIAL: "Other partial period",
  LEGACY_UNCLASSIFIED: "Unclassified legacy period",
} as const;
