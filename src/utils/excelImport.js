/**
 * src/utils/excelImport.js
 *
 * Pure parsing / validation / transform logic for Excel → app data import.
 * No React, no side effects — fully testable in isolation.
 *
 * Expected workbook sheets (names are case-insensitive):
 *   Owners | Properties | Units | Tenants | Contracts | Cheques
 *
 * Import order matters for cross-reference resolution:
 *   Owners → Properties → Units → Tenants → Contracts → Cheques
 */
import * as XLSX from "xlsx";

// ─── helpers ────────────────────────────────────────────────────────────────

const uuid = () => crypto.randomUUID();

/** Convert a sheet to array-of-objects, normalising column names to lower-trim. */
function sheetToRows(sheet) {
  const raw = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  return raw.map((row) => {
    const norm = {};
    Object.keys(row).forEach((k) => { norm[k.trim().toLowerCase()] = row[k]; });
    return norm;
  });
}

/** Parse a cell value to a trimmed string (empty → ""). */
const str  = (v) => String(v ?? "").trim();
/** Parse a cell value to a number (NaN → 0). */
const num  = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
/** Parse a date cell to YYYY-MM-DD string. Returns "" if invalid. */
function dateStr(v) {
  if (!v) return "";
  // Excel serial number
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (!d) return "";
    const mm = String(d.m).padStart(2, "0");
    const dd = String(d.d).padStart(2, "0");
    return `${d.y}-${mm}-${dd}`;
  }
  // Already a string — validate format
  const s = str(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // Try parsing natural date strings
  const d = new Date(s);
  if (isNaN(d)) return "";
  return d.toISOString().slice(0, 10);
}

function findSheet(wb, name) {
  const lower = name.toLowerCase();
  const match = wb.SheetNames.find((n) => n.trim().toLowerCase() === lower);
  return match ? wb.Sheets[match] : null;
}

const CHEQUE_STATUSES = new Set([
  "Upcoming", "Collected", "Deposited", "Pending Verification",
  "Verified", "Cleared", "Returned", "Waived", "Write-Off",
  "Replacement Chq", "Given Notice", "Cash Paid",
]);

// ─── sheet parsers ───────────────────────────────────────────────────────────

function parseOwners(sheet, errors) {
  if (!sheet) { errors.push("Sheet 'Owners' not found."); return []; }
  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const name = str(r["name"] ?? r["owner name"]);
    if (!name) errors.push(`Owners row ${row}: 'name' is required.`);
    return {
      id:    uuid(),
      name,
      phone: str(r["phone"] ?? r["mobile"]),
      email: str(r["email"]),
      trn:   str(r["trn"] ?? r["tax registration number"]),
    };
  }).filter((o) => o.name);
}

function parseProperties(sheet, ownerList, errors, warnings) {
  if (!sheet) { errors.push("Sheet 'Properties' not found."); return []; }
  const ownerMap = new Map(ownerList.map((o) => [o.name.toLowerCase(), o]));

  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const name = str(r["name"] ?? r["property name"]);
    if (!name) errors.push(`Properties row ${row}: 'name' is required.`);
    const area = str(r["area"] ?? r["location"]);
    if (!area) errors.push(`Properties row ${row}: 'area' is required.`);
    const govNumber = str(r["govnumber"] ?? r["gov number"] ?? r["gov. number"] ?? r["government number"]);
    if (!govNumber) warnings.push(`Properties row ${row}: 'govNumber' is missing — imported as blank.`);

    // Owners — expect "owner1name|pct;owner2name|pct" or separate columns
    const ownersRaw = str(r["owners"] ?? r["ownership"]);
    const owners = [];
    if (ownersRaw) {
      ownersRaw.split(";").forEach((part) => {
        const [oName, pct] = part.split("|").map((s) => s.trim());
        if (oName && pct) owners.push({ name: oName, pct: parseFloat(pct) || 0 });
      });
    } else {
      // Try owner1, pct1, owner2, pct2 columns
      for (let n = 1; n <= 4; n++) {
        const oName = str(r[`owner${n}`] ?? r[`owner ${n}`]);
        const pct   = num(r[`pct${n}`]   ?? r[`pct ${n}`] ?? r[`stake${n}`]);
        if (oName) owners.push({ name: oName, pct });
      }
    }
    if (owners.length === 0) errors.push(`Properties row ${row}: at least one owner is required.`);
    const totalPct = owners.reduce((s, o) => s + o.pct, 0);
    if (owners.length > 0 && Math.abs(totalPct - 100) > 0.5) {
      warnings.push(`Properties row ${row}: owner stakes sum to ${totalPct.toFixed(1)}%, expected 100% — imported as-is.`);
    }

    // vatTrnOwnerId — look up by owner name
    const vatOwnerName = str(r["vatowner"] ?? r["vat owner"] ?? r["vat trn owner"]);
    const vatOwner = vatOwnerName ? ownerMap.get(vatOwnerName.toLowerCase()) : null;

    const purchaseValue    = num(r["purchasevalue"]    ?? r["purchase value"]    ?? r["purchase"]);
    const capitalInvestment = num(r["capitalinvestment"] ?? r["capital investment"] ?? r["capital"]);

    return {
      id:                        uuid(),
      name,
      companyCode:               str(r["companycode"]   ?? r["company code"]   ?? r["code"]),
      area,
      govNumber,
      deedNumber:                str(r["deednumber"]    ?? r["deed number"]    ?? r["deed"]),
      mapsUrl:                   str(r["mapsurl"]       ?? r["maps url"]       ?? r["maps"]),
      type:                      str(r["type"]          ?? r["property type"]) || "Commercial",
      propertyStatus:            str(r["propertystatus"] ?? r["status"])        || "Built",
      bank:                      str(r["bank"]          ?? r["bank account"]),
      owners,
      value:                     num(r["value"]         ?? r["property value"]),
      purchaseValue,
      capitalInvestment,
      totalInvestment:           purchaseValue + capitalInvestment,
      vatTrnOwnerId:             vatOwner?.id ?? null,
      maintenanceReservePct:     num(r["reservepct"] ?? r["reserve %"]) || 5,
      maintenanceReserveBalance: num(r["reservebalance"] ?? r["reserve balance"]) || 0,
      units:                     0,
      occupied:                  0,
      bankAccountHolder:  { roleId: "manager",    name: "" },
      bankRepresentative: { roleId: "accountant", name: "" },
    };
  }).filter((p) => p.name);
}

function parseUnits(sheet, propList, errors) {
  if (!sheet) { errors.push("Sheet 'Units' not found."); return []; }
  const propMap = new Map(propList.map((p) => [p.name.toLowerCase(), p]));
  const seen = new Set();

  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const propName = str(r["propname"] ?? r["property name"] ?? r["property"]);
    const no       = str(r["no"]       ?? r["unit no"]        ?? r["unit number"]);
    if (!propName) errors.push(`Units row ${row}: 'propName' is required.`);
    if (!no)       errors.push(`Units row ${row}: 'no' (unit number) is required.`);

    const prop = propMap.get(propName.toLowerCase());
    if (propName && !prop) errors.push(`Units row ${row}: property "${propName}" not found in Properties sheet.`);

    const dupKey = `${propName}::${no}`;
    if (seen.has(dupKey)) errors.push(`Units row ${row}: duplicate unit "${no}" in property "${propName}".`);
    seen.add(dupKey);

    return {
      id:           uuid(),
      propId:       prop?.id ?? "",
      prop:         prop?.name ?? propName,
      no,
      type:         str(r["type"] ?? r["unit type"]) || "Shop",
      floor:        r["floor"] !== "" ? (parseInt(r["floor"]) ?? null) : null,
      size:         num(r["size"] ?? r["sqft"] ?? r["sqm"]),
      expectedRent: num(r["expectedrent"] ?? r["expected rent"] ?? r["expected"]),
      actualRent:   null,
      status:       "Vacant",
      tenantId:     null,
      tenant:       null,
    };
  }).filter((u) => u.no && u.propId);
}

function parseTenants(sheet, errors) {
  if (!sheet) { errors.push("Sheet 'Tenants' not found."); return []; }
  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const name = str(r["name"] ?? r["tenant name"]);
    if (!name) errors.push(`Tenants row ${row}: 'name' is required.`);
    return {
      id:             uuid(),
      name,
      type:           str(r["type"] ?? r["tenant type"]) || "Commercial",
      phone:          str(r["phone"] ?? r["mobile"]),
      phone2:         str(r["phone2"] ?? r["mobile2"] ?? r["secondary phone"]),
      companyContact: str(r["companycontact"] ?? r["company contact"] ?? r["contact"]),
      workplace:      str(r["workplace"] ?? r["employer"]),
      email:          str(r["email"]),
      nationality:    str(r["nationality"]),
      activeContractId: null, // backfilled after contracts
    };
  }).filter((t) => t.name);
}

function parseContracts(sheet, tenantList, unitList, propList, errors, warnings) {
  if (!sheet) { errors.push("Sheet 'Contracts' not found."); return []; }
  const tenantMap = new Map(tenantList.map((t) => [t.name.toLowerCase(), t]));
  const unitMap   = new Map(unitList.map((u) => [`${u.propId}::${u.no.toLowerCase()}`, u]));
  const propMap   = new Map(propList.map((p) => [p.name.toLowerCase(), p]));

  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const tenantName = str(r["tenantname"] ?? r["tenant name"] ?? r["tenant"]);
    const unitNo     = str(r["unitno"]     ?? r["unit no"]     ?? r["unit"]);
    const propName   = str(r["propname"]   ?? r["property name"] ?? r["property"]);
    const leaseStart = dateStr(r["leasestart"] ?? r["lease start"] ?? r["start"]);
    const leaseEnd   = dateStr(r["leaseend"]   ?? r["lease end"]   ?? r["end"]);

    if (!tenantName) errors.push(`Contracts row ${row}: 'tenantName' is required.`);
    if (!unitNo)     errors.push(`Contracts row ${row}: 'unitNo' is required.`);
    if (!leaseStart) errors.push(`Contracts row ${row}: 'leaseStart' must be a valid date (YYYY-MM-DD).`);
    if (!leaseEnd)   errors.push(`Contracts row ${row}: 'leaseEnd' must be a valid date (YYYY-MM-DD).`);

    const tenant = tenantMap.get(tenantName.toLowerCase());
    const prop   = propMap.get(propName.toLowerCase());
    const unit   = prop ? unitMap.get(`${prop.id}::${unitNo.toLowerCase()}`) : null;

    if (tenantName && !tenant) errors.push(`Contracts row ${row}: tenant "${tenantName}" not found in Tenants sheet.`);
    if (unitNo && !unit)       errors.push(`Contracts row ${row}: unit "${unitNo}" in property "${propName}" not found in Units sheet.`);

    let vatRate = num(r["vatrate"] ?? r["vat rate"] ?? r["vat %"]);
    if (vatRate !== 0 && vatRate !== 5) {
      warnings.push(`Contracts row ${row}: 'vatRate' was ${vatRate} — substituted with 0.`);
      vatRate = 0;
    }

    let vatMode = str(r["vatmode"] ?? r["vat mode"]) || "included";
    if (!["included", "separate"].includes(vatMode)) {
      warnings.push(`Contracts row ${row}: 'vatMode' was "${vatMode}" — substituted with "included".`);
      vatMode = "included";
    }

    const rent = num(r["rent"] ?? r["annual rent"] ?? r["yearly rent"]);
    const chequeCount = num(r["chequecount"] ?? r["cheque count"] ?? r["cheques"]) || 4;

    return {
      id:               uuid(),
      tenantId:         tenant?.id ?? "",
      tenant:           tenant?.name ?? tenantName,
      unit:             unit?.no ?? unitNo,
      unitId:           unit?.id ?? "",
      prop:             prop?.name ?? propName,
      propId:           prop?.id ?? "",
      leaseStart,
      leaseEnd,
      status:           str(r["status"]) || "Active",
      rent,
      totalRent:        rent,
      chequeCount,
      paymentFrequency: chequeCount === 12 ? "monthly" : chequeCount === 4 ? "quarterly" : "custom",
      gracePeriodDays:  num(r["graceperioddays"] ?? r["grace days"] ?? r["grace"]) || 5,
      securityDeposit:  num(r["securitydeposit"] ?? r["security deposit"] ?? r["deposit"]),
      vatRate,
      vatMode,
      rentFreezeTo:     dateStr(r["rentfreezeto"] ?? r["rent freeze"] ?? r["freeze until"]),
      contractNo:       str(r["contractno"] ?? r["contract no"] ?? r["contract number"]),
      attestedAt:       null,
      subUnits:         [],
      depositStatus:    "Held",
      depositDeductions: [],
      depositRefundedAmount: null,
      depositSettledAt: null,
      history:          [`Lease signed — imported`],
    };
  }).filter((c) => c.tenantId && c.unitId);
}

function parseCheques(sheet, tenantList, unitList, propList, errors, warnings) {
  if (!sheet) { errors.push("Sheet 'Cheques' not found."); return []; }
  const tenantMap = new Map(tenantList.map((t) => [t.name.toLowerCase(), t]));
  const propMap   = new Map(propList.map((p) => [p.name.toLowerCase(), p]));
  const unitMap   = new Map(unitList.map((u) => [`${u.propId}::${u.no.toLowerCase()}`, u]));

  return sheetToRows(sheet).map((r, i) => {
    const row = i + 2;
    const tenantName = str(r["tenantname"] ?? r["tenant name"] ?? r["tenant"]);
    const unitNo     = str(r["unitno"]     ?? r["unit no"]     ?? r["unit"]);
    const propName   = str(r["propname"]   ?? r["property name"] ?? r["property"]);
    const due        = dateStr(r["due"] ?? r["due date"]);
    let status       = str(r["status"]) || "Upcoming";

    if (!tenantName) errors.push(`Cheques row ${row}: 'tenantName' is required.`);
    if (!due)        errors.push(`Cheques row ${row}: 'due' must be a valid date.`);
    if (status && !CHEQUE_STATUSES.has(status)) {
      warnings.push(`Cheques row ${row}: unknown status "${status}" — substituted with "Upcoming".`);
      status = "Upcoming";
    }

    const tenant = tenantMap.get(tenantName.toLowerCase());
    const prop   = propMap.get(propName.toLowerCase());
    const unit   = prop ? unitMap.get(`${prop.id}::${unitNo.toLowerCase()}`) : null;

    if (tenantName && !tenant) errors.push(`Cheques row ${row}: tenant "${tenantName}" not found.`);

    const amount    = num(r["amount"] ?? r["rent amount"]);
    const vatAmount = num(r["vatamount"] ?? r["vat amount"] ?? r["vat"]);

    const clearedAt = status === "Cleared" ? dateStr(r["clearedat"] ?? r["cleared at"] ?? r["cleared date"]) || due : undefined;

    return {
      id:           uuid(),
      tenant:       tenant?.name ?? tenantName,
      unit:         unit?.no ?? unitNo,
      prop:         prop?.name ?? propName,
      amount,
      vatAmount,
      totalWithVat: amount + vatAmount,
      due,
      bank:         str(r["bank"]),
      no:           str(r["no"] ?? r["cheque no"] ?? r["cheque number"]),
      status,
      bounceCount:  num(r["bouncecount"] ?? r["bounce count"] ?? r["bounces"]),
      penalty:      num(r["penalty"]),
      penaltyWaived: false,
      clearedAt,
      history:      [`Imported — ${due}`],
    };
  }).filter((c) => c.tenant);
}

// ─── backfill cross-references ───────────────────────────────────────────────

function backfill(owners, properties, units, tenants, contracts) {
  // 1. Update property unit/occupied counts
  const propUnitCount    = {};
  const propOccupied     = {};
  units.forEach((u) => {
    propUnitCount[u.propId] = (propUnitCount[u.propId] || 0) + 1;
    if (u.status === "Occupied") propOccupied[u.propId] = (propOccupied[u.propId] || 0) + 1;
  });
  properties.forEach((p) => {
    p.units    = propUnitCount[p.id] || 0;
    p.occupied = propOccupied[p.id]  || 0;
  });

  // 2. For each active contract, mark unit as Occupied and backfill tenant info
  const unitById = new Map(units.map((u) => [u.id, u]));
  const tenantById = new Map(tenants.map((t) => [t.id, t]));

  contracts.forEach((c) => {
    if (!["Active", "Pending"].includes(c.status)) return;

    // Update unit
    const unit = unitById.get(c.unitId);
    if (unit) {
      unit.status     = "Occupied";
      unit.tenantId   = c.tenantId;
      unit.tenant     = c.tenant;
      unit.actualRent = c.rent / c.chequeCount; // per-cheque amount
    }

    // Update tenant's activeContractId
    const tenant = tenantById.get(c.tenantId);
    if (tenant) tenant.activeContractId = c.id;
  });

  // 3. Update property occupied counts (now units are updated)
  const propOcc2 = {};
  units.forEach((u) => {
    if (u.status === "Occupied") propOcc2[u.propId] = (propOcc2[u.propId] || 0) + 1;
  });
  properties.forEach((p) => { p.occupied = propOcc2[p.id] || 0; });
}

// ─── public API ──────────────────────────────────────────────────────────────

/**
 * Parse an Excel File object into raw sheet data.
 * Returns { owners, properties, units, tenants, contracts, cheques, errors }
 */
export async function parseWorkbook(file) {
  const buffer = await file.arrayBuffer();
  const wb     = XLSX.read(buffer, { type: "array", cellDates: false });

  const errors   = [];
  const warnings = [];

  const owners     = parseOwners(findSheet(wb, "owners"), errors);
  const properties = parseProperties(findSheet(wb, "properties"), owners, errors, warnings);
  const units      = parseUnits(findSheet(wb, "units"), properties, errors);
  const tenants    = parseTenants(findSheet(wb, "tenants"), errors);
  const contracts  = parseContracts(findSheet(wb, "contracts"), tenants, units, properties, errors, warnings);
  const cheques    = parseCheques(findSheet(wb, "cheques"), tenants, units, properties, errors, warnings);

  // Run backfill whenever there are no hard errors (warnings are OK)
  if (errors.length === 0) {
    backfill(owners, properties, units, tenants, contracts);
  }

  return { owners, properties, units, tenants, contracts, cheques, errors, warnings };
}

/**
 * Write parsed data to localStorage.
 * Clears the 6 collections and replaces with imported data.
 */
export function commitImport({ owners, properties, units, tenants, contracts, cheques }) {
  localStorage.setItem("alwan_owners",     JSON.stringify(owners));
  localStorage.setItem("alwan_properties", JSON.stringify(properties));
  localStorage.setItem("alwan_units",      JSON.stringify(units));
  localStorage.setItem("alwan_tenants",    JSON.stringify(tenants));
  localStorage.setItem("alwan_contracts",  JSON.stringify(contracts));
  localStorage.setItem("alwan_cheques",    JSON.stringify(cheques));
  // Clear derived/operational collections so they start fresh
  localStorage.setItem("alwan_courts",   JSON.stringify([]));
  localStorage.setItem("alwan_notices",  JSON.stringify([]));
  localStorage.setItem("alwan_tasks",    JSON.stringify([]));
  localStorage.setItem("alwan_maint",    JSON.stringify({}));
  localStorage.setItem("alwan_comms",    JSON.stringify({}));
}

/**
 * Generate and download a blank .xlsx template with all 6 sheets.
 * Row 1 = column headers. Row 2 = example row showing expected format.
 */
export function downloadTemplate() {
  const wb = XLSX.utils.book_new();

  const sheets = {
    Owners: {
      cols: ["name", "phone", "email", "trn"],
      example: ["Sample Owner LLC", "+971 50 123 4567", "contact@example.com", "100123456700003"],
    },
    Properties: {
      cols: [
        "name", "companyCode", "area", "govNumber", "deedNumber",
        "type", "propertyStatus", "bank",
        "value", "purchaseValue", "capitalInvestment",
        "owner1", "pct1", "owner2", "pct2",
        "vatOwner", "reservePct",
      ],
      example: [
        "My Property", "PROP-001", "Industrial 3, Sharjah", "G.1234", "DEED-5678",
        "Industrial", "Built", "CBD ****1234",
        2000000, 1500000, 300000,
        "Sample Owner LLC", 100, "", "",
        "Sample Owner LLC", 5,
      ],
    },
    Units: {
      cols: ["propName", "no", "type", "floor", "size", "expectedRent"],
      example: ["My Property", "UNIT-01", "Shop", 1, 120, 25000],
    },
    Tenants: {
      cols: ["name", "type", "phone", "email", "nationality", "companyContact", "workplace"],
      example: ["Acme Trading LLC", "Commercial", "+971 50 987 6543", "info@acme.ae", "UAE", "Mohammed Ali", "Acme Group"],
    },
    Contracts: {
      cols: [
        "tenantName", "unitNo", "propName",
        "leaseStart", "leaseEnd", "rent", "chequeCount",
        "gracePeriodDays", "securityDeposit",
        "vatRate", "vatMode", "rentFreezeTo", "contractNo",
      ],
      example: [
        "Acme Trading LLC", "UNIT-01", "My Property",
        "2023-01-01", "2024-12-31", 100000, 4,
        5, 10000,
        5, "included", "", "EJR-0001",
      ],
    },
    Cheques: {
      cols: [
        "tenantName", "unitNo", "propName",
        "amount", "vatAmount", "due", "bank", "no", "status",
        "bounceCount", "penalty", "clearedAt",
      ],
      example: [
        "Acme Trading LLC", "UNIT-01", "My Property",
        25000, 1250, "2023-01-01", "CBD ****1234", "CH-001", "Cleared",
        0, 0, "2023-01-05",
      ],
    },
  };

  Object.entries(sheets).forEach(([name, { cols, example }]) => {
    const ws = XLSX.utils.aoa_to_sheet([cols, example]);
    XLSX.utils.book_append_sheet(wb, ws, name);
  });

  XLSX.writeFile(wb, "alwan-import-template.xlsx");
}

/**
 * Export current app data from localStorage as a filled .xlsx file.
 * Same format as the import template — can be re-imported directly.
 */
export function downloadCurrentData() {
  const load = (key) => { try { return JSON.parse(localStorage.getItem(key) || "[]") || []; } catch { return []; } };

  const owners     = load("alwan_owners");
  const properties = load("alwan_properties");
  const units      = load("alwan_units");
  const tenants    = load("alwan_tenants");
  const contracts  = load("alwan_contracts");
  const cheques    = load("alwan_cheques");

  const ownerById = new Map(owners.map((o) => [o.id, o]));

  const wb = XLSX.utils.book_new();

  // Owners sheet
  const ownerRows = owners.map((o) => [o.name, o.phone, o.email, o.trn]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([["name","phone","email","trn"], ...ownerRows]),
    "Owners");

  // Properties sheet
  const propRows = properties.map((p) => [
    p.name, p.companyCode, p.area, p.govNumber, p.deedNumber,
    p.type, p.propertyStatus, p.bank,
    p.value, p.purchaseValue, p.capitalInvestment,
    p.owners?.[0]?.name ?? "", p.owners?.[0]?.pct ?? "",
    p.owners?.[1]?.name ?? "", p.owners?.[1]?.pct ?? "",
    ownerById.get(p.vatTrnOwnerId)?.name ?? "",
    p.maintenanceReservePct,
  ]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([
      ["name","companyCode","area","govNumber","deedNumber","type","propertyStatus","bank",
       "value","purchaseValue","capitalInvestment","owner1","pct1","owner2","pct2","vatOwner","reservePct"],
      ...propRows,
    ]),
    "Properties");

  // Units sheet
  const unitRows = units.map((u) => [u.prop, u.no, u.type, u.floor ?? "", u.size, u.expectedRent]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([["propName","no","type","floor","size","expectedRent"], ...unitRows]),
    "Units");

  // Tenants sheet
  const tenantRows = tenants.map((t) => [
    t.name, t.type, t.phone, t.email, t.nationality, t.companyContact, t.workplace,
  ]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([["name","type","phone","email","nationality","companyContact","workplace"], ...tenantRows]),
    "Tenants");

  // Contracts sheet
  const contractRows = contracts.map((c) => [
    c.tenant, c.unit, c.prop,
    c.leaseStart, c.leaseEnd, c.rent, c.chequeCount,
    c.gracePeriodDays, c.securityDeposit,
    c.vatRate, c.vatMode, c.rentFreezeTo ?? "", c.contractNo ?? "",
  ]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([
      ["tenantName","unitNo","propName","leaseStart","leaseEnd","rent","chequeCount",
       "gracePeriodDays","securityDeposit","vatRate","vatMode","rentFreezeTo","contractNo"],
      ...contractRows,
    ]),
    "Contracts");

  // Cheques sheet
  const chequeRows = cheques.map((c) => [
    c.tenant, c.unit, c.prop,
    c.amount, c.vatAmount, c.due, c.bank, c.no, c.status,
    c.bounceCount, c.penalty, c.clearedAt ?? "",
  ]);
  XLSX.utils.book_append_sheet(wb,
    XLSX.utils.aoa_to_sheet([
      ["tenantName","unitNo","propName","amount","vatAmount","due","bank","no","status",
       "bounceCount","penalty","clearedAt"],
      ...chequeRows,
    ]),
    "Cheques");

  XLSX.writeFile(wb, "alwan-data-export.xlsx");
}
