// Floor utilities for Alwan Property Management System

// Valid floor patterns
export const FLOOR_PATTERNS = {
  BASEMENT: /^B[1-9]$/,        // B1-B9
  PARKING: /^P[1-5]$/,         // P1-P5
  GROUND: /^G$/,               // G
  MEZZANINE: /^M$/,            // M
  REGULAR: /^[1-9][0-9]?$/     // 1-99
};

// All valid floors for dropdown (in display order)
export const VALID_FLOORS = [
  ...Array.from({length: 9}, (_, i) => `B${i+1}`),  // B1-B9
  ...Array.from({length: 5}, (_, i) => `P${i+1}`),  // P1-P5
  "G",
  "M",
  ...Array.from({length: 99}, (_, i) => String(i+1)) // 1-99
];

// Floor categories for grouping
export const FLOOR_CATEGORIES = {
  BASEMENT: { prefix: 'B', label: 'Basement', order: 0 },
  PARKING: { prefix: 'P', label: 'Parking', order: 100 },
  GROUND: { prefix: 'G', label: 'Ground', order: 200 },
  MEZZANINE: { prefix: 'M', label: 'Mezzanine', order: 300 },
  REGULAR: { prefix: '', label: 'Floor', order: 400 }
};

/**
 * Sort floors in logical order (B9, B8...B1, P5, P4...P1, G, M, 1, 2, 3...)
 * @param {string[]} floors - Array of floor designations
 * @returns {string[]} Sorted array
 */
export function sortFloors(floors) {
  const order = { B: 0, P: 100, G: 200, M: 300 };
  
  return [...floors].sort((a, b) => {
    const getSortKey = (f) => {
      if (f.startsWith('B')) return order.B + parseInt(f.slice(1));
      if (f.startsWith('P')) return order.P + parseInt(f.slice(1));
      if (f === 'G') return order.G;
      if (f === 'M') return order.M;
      return order.M + 100 + parseInt(f);
    };
    return getSortKey(a) - getSortKey(b);
  });
}

/**
 * Validate floor designation
 * @param {string} floor - Floor designation to validate
 * @returns {boolean} True if valid
 */
export function isValidFloor(floor) {
  if (!floor || typeof floor !== 'string') return false;
  return Object.values(FLOOR_PATTERNS).some(pattern => pattern.test(floor));
}

/**
 * Get floor category
 * @param {string} floor - Floor designation
 * @returns {string} Category key
 */
export function getFloorCategory(floor) {
  if (!floor) return null;
  if (floor.startsWith('B')) return 'BASEMENT';
  if (floor.startsWith('P')) return 'PARKING';
  if (floor === 'G') return 'GROUND';
  if (floor === 'M') return 'MEZZANINE';
  return 'REGULAR';
}

/**
 * Get floor label for display
 * @param {string} floor - Floor designation
 * @param {boolean} includeDesignation - Include the original designation
 * @returns {string} Human-readable label
 */
export function getFloorLabel(floor, includeDesignation = false) {
  if (!floor) return 'Unknown';
  
  let label;
  if (floor.startsWith('B')) {
    label = `Basement ${floor.slice(1)}`;
  } else if (floor.startsWith('P')) {
    label = `Parking ${floor.slice(1)}`;
  } else if (floor === 'G') {
    label = 'Ground Floor';
  } else if (floor === 'M') {
    label = 'Mezzanine / Service';
  } else if (floor === '1') {
    label = '1st Floor';
  } else if (floor === '2') {
    label = '2nd Floor';
  } else if (floor === '3') {
    label = '3rd Floor';
  } else {
    label = `${floor}th Floor`;
  }
  
  return includeDesignation ? `${floor} (${label})` : label;
}

/**
 * Get short floor label for display in tables/lists
 * @param {string} floor - Floor designation
 * @returns {string} Short label
 */
export function getFloorShortLabel(floor) {
  if (!floor) return '-';
  if (floor === 'G') return 'G';
  if (floor === 'M') return 'M';
  return floor;
}

/**
 * Generate floor options for a property
 * @param {string[]} floorsArray - Array of floor designations
 * @returns {string[]} Sorted floor options
 */
export function generateFloorOptions(floorsArray) {
  if (!Array.isArray(floorsArray)) return [];
  return sortFloors(floorsArray.filter(isValidFloor));
}

/**
 * Generate unit number with floor prefix
 * @param {string} floor - Floor designation
 * @param {number} unitNumber - Unit number
 * @param {number} padding - Number padding (default 2)
 * @returns {string} Formatted unit number (e.g., "G-01", "1-05", "B1-03")
 */
export function generateUnitNumber(floor, unitNumber, padding = 2) {
  if (!floor || !isValidFloor(floor)) return null;
  const paddedNum = String(unitNumber).padStart(padding, '0');
  return `${floor}-${paddedNum}`;
}

/**
 * Parse unit number to extract floor
 * @param {string} unitNo - Unit number string
 * @returns {string|null} Floor designation or null
 */
export function parseFloorFromUnitNo(unitNo) {
  if (!unitNo || typeof unitNo !== 'string') return null;
  const match = unitNo.match(/^([BPMG]|\d+)-/);
  return match ? match[1] : null;
}

/**
 * Group units by floor
 * @param {Array} units - Array of unit objects
 * @returns {Object} Object with floor keys and unit arrays
 */
export function groupUnitsByFloor(units) {
  if (!Array.isArray(units)) return {};
  
  const grouped = {};
  units.forEach(unit => {
    const floor = unit.floor || 'Unknown';
    if (!grouped[floor]) grouped[floor] = [];
    grouped[floor].push(unit);
  });
  
  // Sort floors
  const sortedFloors = sortFloors(Object.keys(grouped));
  const sortedGrouped = {};
  sortedFloors.forEach(floor => {
    sortedGrouped[floor] = grouped[floor];
  });
  
  return sortedGrouped;
}

/**
 * Get units count per floor
 * @param {Array} units - Array of unit objects
 * @param {string} floor - Floor designation
 * @returns {number} Count of units on floor
 */
export function getUnitCountOnFloor(units, floor) {
  if (!Array.isArray(units) || !floor) return 0;
  return units.filter(u => u.floor === floor).length;
}

/**
 * Check if floor can be removed from property
 * @param {Array} units - All units
 * @param {string} propId - Property ID
 * @param {string} floor - Floor designation
 * @returns {boolean} True if floor can be removed
 */
export function canRemoveFloor(units, propId, floor) {
  if (!Array.isArray(units) || !propId || !floor) return true;
  const unitsOnFloor = units.filter(u => u.propId === propId && u.floor === floor);
  return unitsOnFloor.length === 0;
}

/**
 * Get floors that cannot be removed (have units)
 * @param {Array} units - All units
 * @param {string} propId - Property ID
 * @param {string[]} floors - Floor designations to check
 * @returns {string[]} Array of floor designations that have units
 */
export function getFloorsWithUnits(units, propId, floors) {
  if (!Array.isArray(units) || !propId || !Array.isArray(floors)) return [];
  return floors.filter(floor => !canRemoveFloor(units, propId, floor));
}

/**
 * Default floors for new property
 * @returns {string[]} Default floors array
 */
export function getDefaultFloors() {
  return ['G', '1'];
}

/**
 * Suggest floors based on property type
 * @param {string} propertyType - Property type
 * @returns {string[]} Suggested floors
 */
export function suggestFloorsForPropertyType(propertyType) {
  const suggestions = {
    'Residential': ['G', '1', '2', '3', '4', '5'],
    'Commercial': ['G', '1', '2', '3'],
    'Industrial': ['G', '1'],
    'Mixed-Use': ['G', '1', '2', '3', '4', '5'],
    'Investment': ['G', '1', '2', '3', '4', '5'],
    'Petrol Station': ['G'],
    'School': ['G', '1', '2'],
    'Farm': ['G']
  };
  return suggestions[propertyType] || ['G', '1'];
}
