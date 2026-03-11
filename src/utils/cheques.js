/**
 * Shared cheque utility functions.
 */

/**
 * Returns { idx, total } position of a cheque within its unit's payment schedule,
 * or null if the cheque is not found or is a sub-payment (replacesId).
 */
export function computePaymentInfo(targetId, allCheques) {
  const c = allCheques.find((x) => x.id === targetId);
  if (!c) return null;
  const group = allCheques
    .filter((x) => x.unit === c.unit && x.tenant === c.tenant && !x.replacesId)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const idx = group.findIndex((x) => x.id === targetId) + 1;
  return idx > 0 ? { idx, total: group.length } : null;
}

/**
 * Builds a sub-payment hierarchy from a flat cheque list.
 * Returns { subsByParent, rootItems }.
 * - subsByParent: { [parentId]: cheque[] } sorted by due date
 * - rootItems: cheques with no parent, or whose parent is not in the list
 */
export function buildChequeHierarchy(cheques) {
  const subsByParent = {};
  cheques.forEach((c) => {
    if (c.replacesId) (subsByParent[c.replacesId] ??= []).push(c);
  });
  Object.values(subsByParent).forEach((arr) => arr.sort((a, b) => (a.due < b.due ? -1 : 1)));
  const ids = new Set(cheques.map((c) => c.id));
  const rootItems = cheques.filter((c) => !c.replacesId || !ids.has(c.replacesId));
  return { subsByParent, rootItems };
}
