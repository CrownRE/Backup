import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useApp }                               from "../../context/AppContext";
import { fmt, fmtDate }                         from "../../utils/format";
import { addDays, addYears, addMonths, nextChequeNo } from "../../utils/dates";
import { Drawer }       from "../layout/Drawer";
import { VatBlock }     from "./VatBlock";
import { WizardTable, WizardTotals } from "./ChequeWizard";
import "./ChequeWizard/WizardStyles.css";

const CHEQUE_COUNTS = [1, 2, 4, 6, 12];
const TODAY = new Date().toISOString().split('T')[0];
const DRAFT_KEY     = "alwan_new_lease_draft";
const DRAFT_VERSION = 1;

const TENANT_TYPES  = ["Commercial", "Residential", "Industrial"];
const NATIONALITIES = [
  "UAE","Saudi Arabia","Kuwait","Bahrain","Qatar","Oman","Jordan","Egypt","Lebanon","Syria",
  "Iraq","Yemen","Libya","Morocco","Tunisia","Algeria","Sudan","India","Pakistan","Bangladesh",
  "Sri Lanka","Nepal","Philippines","Indonesia","Malaysia","China","Japan","South Korea",
  "United Kingdom","United States","Canada","Australia","France","Germany","Italy","Spain",
  "Netherlands","Switzerland","Sweden","Norway","Denmark","Russia","Turkey","Iran","Afghanistan",
  "South Africa","Nigeria","Kenya","Ethiopia","Ghana","Other",
];

// ── Input Sanitization Utilities ──────────────────────────────────────────────
const sanitizeText = (input, maxLength = 200) => {
  if (!input || typeof input !== 'string') return '';
  // Remove control characters and normalize whitespace
  return input
    .replace(/[\x00-\x1F\x7F-\x9F]/g, '') // Remove control chars
    .replace(/\s+/g, ' ')                  // Normalize whitespace
    .trim()
    .slice(0, maxLength);
};

const sanitizePhone = (input) => {
  if (!input || typeof input !== 'string') return '';
  // Allow only digits, spaces, +, -, (, )
  return input
    .replace(/[^\d\s+\-()]/g, '')
    .trim()
    .slice(0, 20);
};

const sanitizeEmail = (input) => {
  if (!input || typeof input !== 'string') return '';
  // Basic email sanitization - remove whitespace and control chars
  return input
    .replace(/[\x00-\x1F\x7F-\x9F\s]/g, '') // Remove control chars and whitespace
    .trim()
    .slice(0, 254);
};

const sanitizeEmiratesId = (input) => {
  if (!input || typeof input !== 'string') return '';
  // Allow digits and hyphens only
  return input
    .replace(/[^\d-]/g, '')
    .trim()
    .slice(0, 18);
};

const sanitizeChequeNo = (input) => {
  if (!input || typeof input !== 'string') return '';
  // Allow alphanumeric, hyphens, underscores
  return input
    .replace(/[^\w\-]/g, '')
    .trim()
    .slice(0, 50);
};

const sanitizeNumber = (input, min = 0, max = 999999999) => {
  const num = parseInt(input);
  if (isNaN(num)) return 0;
  return Math.max(min, Math.min(max, num));
};


function Row({ label, children, hint }) {
  return (
    <div className="form-row">
      <div className="form-lb">{label}</div>
      {children}
      {hint && <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 3 }}>{hint}</div>}
    </div>
  );
}

export function NewLeaseDrawer({ onClose }) {
  const { properties, units, cheques, contracts, tenants, owners, addTenant, addContract, setUnits, setCheques, addExpense } = useApp();

  const [step,        setStep]        = useState(1);
  const [error,       setError]       = useState("");
  const [draftBanner, setDraftBanner] = useState(false);

  // ── Step 1: Tenant mode ──────────────────────────────────────────────────────
  const [tenantMode,       setTenantMode]       = useState("new"); // "new" | "existing"
  const [existingTenantId, setExistingTenantId] = useState("");
  const [tenantSearch,     setTenantSearch]     = useState("");

  // ── Step 1: Tenant info ──────────────────────────────────────────────────────
  const [name,           setName]           = useState("");
  const [tenantType,     setTenantType]     = useState("Residential");
  const [phone,          setPhone]          = useState("+9715");
  const [phone2,         setPhone2]         = useState("");
  const [companyContact, setCompanyContact] = useState("");
  const [workplace,      setWorkplace]      = useState("");
  const [email,          setEmail]          = useState("");
  const [nationality,    setNationality]    = useState("UAE");

  // ── Step 2: Contract terms ───────────────────────────────────────────────────
  const [propId,          setPropId]          = useState("");
  const [propSearch,      setPropSearch]      = useState("");
  const [unitId,          setUnitId]          = useState("");
  const [unitSearch,      setUnitSearch]      = useState("");
  const [additionalUnits, setAdditionalUnits] = useState([]); // [{ unitId, unit }]
  const [addUnitSearch,   setAddUnitSearch]   = useState("");
  const [showAddUnit,     setShowAddUnit]     = useState(false);
  const [subUnits,        setSubUnits]        = useState([]); // [{ unitId, unit, fee, separatePayment, excludeFromVat }]
  const [chequeOwner,     setChequeOwner]     = useState("");
  const [leaseStart,      setLeaseStart]      = useState("");
  const [leaseEnd,        setLeaseEnd]        = useState("");
  const [leaseEndEdited,  setLeaseEndEdited]  = useState(false);
  const [rent,            setRent]            = useState("");
  const [rentEdited,      setRentEdited]      = useState(false);
  const [chequeCount,     setChequeCount]     = useState(4);
  const [graceDays,       setGraceDays]       = useState(5);
  const [securityDeposit, setSecurityDeposit] = useState("5000");
  const [depositTouched,  setDepositTouched]  = useState(false);
  const [vatEnabled,      setVatEnabled]      = useState(true);
  const [vatMode,         setVatMode]         = useState("included"); // "included" | "separate"
  const [rentFreezeTo,    setRentFreezeTo]    = useState("");
  const [companyCharges,  setCompanyCharges]  = useState([]); // [{ type: "commission", amount: 0, vatAmount: 0 }]
  const [customAmounts,   setCustomAmounts]   = useState([]);
  const [amountsEdited,   setAmountsEdited]   = useState(false);
  
  // ── Cheque Wizard State ──────────────────────────────────────────────────────
  const [wizardRows, setWizardRows] = useState([]);
  const [useWizard, setUseWizard]   = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  // ── Step 3: Attestation ──────────────────────────────────────────────────────
  const [contractNo,      setContractNo]      = useState("");
  const [attestFee,       setAttestFee]       = useState("");
  const [attestDesc,      setAttestDesc]      = useState("Attestation fee");

  // ── Derived ──────────────────────────────────────────────────────────────────
  const selectedProp     = properties.find((p) => p.id === propId);
  const allVacantInProp  = units.filter((u) => u.propId === propId && u.status === "Vacant");
  const primaryVacant    = allVacantInProp; // for primary selector (no exclusion needed)
  const selectedUnit     = units.find((u) => u.id === unitId);
  const selectedSubUnitIds = new Set([unitId, ...additionalUnits.map(u => u.unitId), ...subUnits.map((s) => s.unitId)]);

  const depositBankOptions = useMemo(() => {
    const banks = new Set(['Company Account']);
    if (selectedProp?.bank) banks.add(selectedProp.bank);
    owners.filter(o => o.bankName).forEach(o => banks.add(o.bankName));
    return [...banks];
  }, [selectedProp, owners]);

  const totalRent      = (parseInt(rent) || 0) + subUnits.filter(u => !u.separatePayment).reduce((s, u) => s + (parseInt(u.fee) || 0), 0);
  const vatBase        = (parseInt(rent) || 0) + subUnits.filter(u => !u.separatePayment && !u.excludeFromVat).reduce((s, u) => s + (parseInt(u.fee) || 0), 0);
  const vatAmt         = vatEnabled ? Math.round(vatBase * 0.05) : 0;

  // ── Effects ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    setVatEnabled(tenantType === "Commercial" || tenantType === "Industrial");
  }, [tenantType]);

  useEffect(() => {
    if (!depositTouched) {
      setSecurityDeposit(tenantType === "Residential" ? "2000" : "5000");
    }
  }, [tenantType, depositTouched]);

  useEffect(() => {
    if (leaseStart) {
      if (!leaseEndEdited) setLeaseEnd(addYears(leaseStart, 1));
      setRentFreezeTo(addYears(leaseStart, 3));
    }
  }, [leaseStart, leaseEndEdited, addYears]);

  useEffect(() => {
    if (selectedUnit && !rentEdited && selectedUnit.expectedRent) {
      setRent(String(selectedUnit.expectedRent));
    }
  }, [selectedUnit, rentEdited]);

  useEffect(() => {
    if (totalRent > 0 && chequeCount > 0 && !amountsEdited) {
      const base  = Math.floor(totalRent / chequeCount);
      const extra = totalRent - base * chequeCount;
      setCustomAmounts(Array.from({ length: chequeCount }, (_, i) => (i === 0 ? base + extra : base)));
    }
  }, [chequeCount, totalRent, amountsEdited]);

  // ── Schedule ──────────────────────────────────────────────────────────────────
  const schedule = useMemo(() => {
    if (!leaseStart || totalRent <= 0) return [];
    return Array.from({ length: chequeCount }, (_, i) => ({
      index:  i + 1,
      // Use integer month calculation to avoid fractional month rounding issues
      // Formula: round(i * 12 / chequeCount) for even distribution
      due:    addMonths(leaseStart, Math.round(i * 12 / chequeCount)),
      amount: customAmounts[i] ?? Math.round(totalRent / chequeCount),
    }));
  }, [leaseStart, totalRent, chequeCount, customAmounts]);

  const scheduleTotal = customAmounts.reduce((s, a) => s + (parseInt(a) || 0), 0);
  const scheduleValid = totalRent > 0 && scheduleTotal === totalRent;
  
  // Sync company charges with wizard when modal opens
  useEffect(() => {
    if (wizardOpen && useWizard) {
      // Remove existing company charge rows
      const nonCompanyRows = wizardRows.filter(r => !r.isCompanyCharge);
      
      // Add current company charges
      const companyRows = companyCharges.map((charge, idx) => ({
        id: `row_cc_${charge.id}`,
        seq: nonCompanyRows.length + idx + 1,
        type: charge.type,
        label: charge.type === "commission" ? "Commission" 
          : charge.type === "renewal" ? "Renewal Fee" 
          : "Other Charge",
        due: leaseStart || TODAY,
        amount: charge.amount,
        vatAmount: charge.vatAmount,
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        collected: false,
        depositBank: "Company Account",
        isCompanyCharge: true,
      }));
      
      // Resequence all rows
      const combined = nonCompanyRows.concat(companyRows).map((row, idx) => ({ ...row, seq: idx + 1 }));
      setWizardRows(combined);
    }
  }, [wizardOpen, useWizard, companyCharges]);
  
  // Note: Wizard regeneration is now manual only (click "Regenerate" button)
  // This prevents infinite loops and gives users control over when to regenerate

  // Draft: check for saved draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.version === DRAFT_VERSION) setDraftBanner(true);
      }
    } catch {}
  }, []);

  // Draft: auto-save on any field change (debounced 800ms)
  useEffect(() => {
    const t = setTimeout(() => {
      const draft = {
        version: DRAFT_VERSION, savedAt: new Date().toISOString(),
        step, tenantMode, existingTenantId, tenantSearch,
        name, tenantType, phone, phone2, companyContact, workplace, email, nationality,
        propId, propSearch, unitId, unitSearch, additionalUnits, subUnits,
        chequeOwner, leaseStart, leaseEnd, rentFreezeTo, graceDays,
        rent, chequeCount, vatEnabled, vatMode, securityDeposit, companyCharges,
        useWizard, wizardRows, contractNo, attestFee, attestDesc,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }, 800);
    return () => clearTimeout(t);
  }, [step, tenantMode, existingTenantId, name, tenantType, phone, phone2,
      companyContact, workplace, email, nationality,
      propId, unitId, additionalUnits, subUnits, chequeOwner,
      leaseStart, leaseEnd, rentFreezeTo, graceDays, rent, chequeCount,
      vatEnabled, vatMode, securityDeposit, companyCharges,
      useWizard, wizardRows, contractNo, attestFee, attestDesc]);

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.version !== DRAFT_VERSION) return;
      setStep(d.step || 1);
      setTenantMode(d.tenantMode || "new");
      setExistingTenantId(d.existingTenantId || "");
      setTenantSearch(d.tenantSearch || "");
      setName(d.name || ""); setTenantType(d.tenantType || "Residential");
      setPhone(d.phone || "+9715"); setPhone2(d.phone2 || "");
      setCompanyContact(d.companyContact || ""); setWorkplace(d.workplace || "");
      setEmail(d.email || ""); setNationality(d.nationality || "UAE");
      setPropId(d.propId || ""); setPropSearch(d.propSearch || "");
      setUnitId(d.unitId || ""); setUnitSearch(d.unitSearch || "");
      setAdditionalUnits(d.additionalUnits || []);
      setSubUnits(d.subUnits || []);
      setChequeOwner(d.chequeOwner || "");
      setLeaseStart(d.leaseStart || ""); setLeaseEnd(d.leaseEnd || "");
      setRentFreezeTo(d.rentFreezeTo || ""); setGraceDays(d.graceDays ?? 5);
      setRent(d.rent || ""); setChequeCount(d.chequeCount || 4);
      setVatEnabled(d.vatEnabled ?? true); setVatMode(d.vatMode || "included");
      setSecurityDeposit(d.securityDeposit || "5000");
      setCompanyCharges(d.companyCharges || []);
      setUseWizard(d.useWizard || false);
      setWizardRows(d.wizardRows || []);
      setContractNo(d.contractNo || "");
      setAttestFee(d.attestFee || "");
      setAttestDesc(d.attestDesc || "Attestation fee");
      setDraftBanner(false);
    } catch {}
  };

  const discardDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    onClose();
  };

  // ── Cheque Wizard Helpers ────────────────────────────────────────────────────
  const generateWizardRows = () => {
    if (!leaseStart || totalRent <= 0) return;
    
    const rows = [];
    const baseAmount = Math.floor(totalRent / chequeCount);
    const extra = totalRent - baseAmount * chequeCount;
    const defaultDepositBank = selectedProp?.bank || "";
    
    // Calculate VAT per the drawer's VAT settings
    const getVatAmount = (amount, isCompanyCharge = false) => {
      if (!vatEnabled) return 0;
      // Company charges always have VAT if enabled
      // Unit charges depend on vatMode
      if (!isCompanyCharge && vatMode === "separate") return 0;
      return Math.round(amount * 0.05);
    };
    
    // Calculate total VAT to distribute (use vatBase which excludes sub-units with excludeFromVat)
    const totalVatAmount = vatEnabled && vatMode === "included" ? Math.round(vatBase * 0.05) : 0;
    let vatDistributed = 0;

    // Generate rent cheques
    for (let i = 0; i < chequeCount; i++) {
      const amount = i === 0 ? baseAmount + extra : baseAmount;

      // Calculate VAT for this row — distribute totalVatAmount evenly, last row gets remainder
      let vatAmt = 0;
      if (vatEnabled && vatMode === "included") {
        if (i === chequeCount - 1) {
          vatAmt = totalVatAmount - vatDistributed;
        } else {
          vatAmt = Math.round(totalVatAmount / chequeCount);
          vatDistributed += vatAmt;
        }
      }
      
      rows.push({
        id: `row_${i}`,
        seq: i + 1,
        type: vatEnabled && vatMode === "included" ? "installment+vat" : "installment",
        label: vatEnabled && vatMode === "included" ? `Installment ${i + 1} + VAT` : `Installment ${i + 1}`,
        // Use integer month calculation: round(i * 12 / chequeCount)
        due: addMonths(leaseStart, Math.round(i * 12 / chequeCount)),
        amount: amount,
        vatAmount: vatAmt,
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        depositBank: defaultDepositBank,
        collected: false,
        isCompanyCharge: false,
      });
    }

    // Add security deposit row if applicable
    const depositAmt = parseInt(securityDeposit) || 0;
    if (depositAmt > 0) {
      rows.push({
        id: `row_deposit`,
        seq: rows.length + 1,
        type: "securityDeposit",
        label: "Security Deposit",
        due: leaseStart,
        amount: depositAmt,
        vatAmount: 0,
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        depositBank: defaultDepositBank,
        collected: false,
        isCompanyCharge: false,
      });
    }

    // Add separate payment sub-units as their own rows
    subUnits.filter(su => su.separatePayment && su.unitId && parseInt(su.fee) > 0).forEach((su) => {
      rows.push({
        id: `row_su_${su.unitId}`,
        seq: rows.length + 1,
        type: "parking",
        label: `${su.unit} Fee`,
        due: leaseStart,
        amount: parseInt(su.fee) || 0,
        vatAmount: su.excludeFromVat ? 0 : (vatEnabled ? Math.round((parseInt(su.fee) || 0) * 0.05) : 0),
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        depositBank: defaultDepositBank,
        collected: false,
        isCompanyCharge: false,
      });
    });

    // Add company charges from Step 2
    companyCharges.forEach((charge, idx) => {
      const label = charge.type === "commission" ? "Commission"
        : charge.type === "renewal" ? "Renewal Fee"
        : "Other Charge";
      rows.push({
        id: `row_cc_${charge.id}`,
        seq: rows.length + 1,
        type: charge.type,
        label: label,
        due: leaseStart,
        amount: charge.amount,
        vatAmount: charge.vatAmount,
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        depositBank: "Company Account",
        collected: false,
        isCompanyCharge: true,
      });
    });

    // Add separate VAT row (when VAT is not included in installments)
    // Note: Base is 0, VAT column contains the VAT amount for this separate VAT cheque
    if (vatEnabled && vatMode === "separate" && vatAmt > 0) {
      rows.push({
        id: `row_vat_separate`,
        seq: rows.length + 1,
        type: "vat",
        label: "VAT 5%",
        due: leaseStart,
        amount: 0,           // Base is 0 - this is a pure VAT cheque
        vatAmount: vatAmt,   // VAT amount shown in VAT column
        method: "cheque",
        chequeNo: "",
        chqBank: "",
        chequeOwner,
        depositBank: defaultDepositBank,
        collected: false,
        isVatRow: true,
      });
    }
    
    setWizardRows(rows);
    setUseWizard(true);
  };
  
  const recalculateRemainingRows = (rows, changedIdx) => {
    // Only recalculate for installment rows (rent-related)
    const rentRows = rows.filter(r => r.type === "installment" || r.type === "installment+vat");
    if (rentRows.length === 0) return rows;
    
    // Calculate remaining rent to distribute
    const currentRentTotal = rentRows.reduce((s, r) => s + r.amount, 0);
    const remainingRent = totalRent - currentRentTotal;
    
    // If totals don't match, adjust remaining rows proportionally
    if (remainingRent !== 0 && changedIdx < rentRows.length - 1) {
      const remainingRowCount = rentRows.length - changedIdx - 1;
      // Use proper division and track remainder
      const baseAdjustment = Math.floor(remainingRent / remainingRowCount);
      const remainder = remainingRent - (baseAdjustment * remainingRowCount);
      
      let rowsAdjusted = [...rows];
      let adjustmentApplied = 0;
      
      // Calculate total VAT to maintain (extract from gross for included mode)
      const totalVatToDistribute = vatEnabled && vatMode === "included" 
        ? Math.round(totalRent - totalRent / 1.05) 
        : 0;
      
      for (let i = changedIdx + 1; i < rows.length && adjustmentApplied < remainingRowCount; i++) {
        if (rowsAdjusted[i].type === "installment" || rowsAdjusted[i].type === "installment+vat") {
          // Distribute remainder: first 'remainder' rows get 1 extra
          const extra = adjustmentApplied < Math.abs(remainder) ? Math.sign(remainder) : 0;
          const newAmount = Math.max(0, rowsAdjusted[i].amount + baseAdjustment + extra);
          rowsAdjusted[i] = { 
            ...rowsAdjusted[i], 
            amount: newAmount,
            vatAmount: 0 // Will be recalculated after all adjustments
          };
          adjustmentApplied++;
        }
      }
      
      // Redistribute VAT to ensure total matches expected
      if (totalVatToDistribute > 0) {
        const rentRowIndices = [];
        for (let i = 0; i < rowsAdjusted.length; i++) {
          if (rowsAdjusted[i].type === "installment" || rowsAdjusted[i].type === "installment+vat") {
            rentRowIndices.push(i);
          }
        }
        
        let vatDistributed = 0;
        for (let i = 0; i < rentRowIndices.length; i++) {
          const idx = rentRowIndices[i];
          if (i === rentRowIndices.length - 1) {
            // Last row gets remainder to ensure exact total
            rowsAdjusted[idx].vatAmount = totalVatToDistribute - vatDistributed;
          } else {
            // Extract VAT from gross amount for included mode
            const amount = rowsAdjusted[idx].amount;
            const rowVat = Math.round(amount - amount / 1.05);
            rowsAdjusted[idx].vatAmount = rowVat;
            vatDistributed += rowVat;
          }
        }
      }
      
      return rowsAdjusted;
    }
    return rows;
  };

  const applyRowUpdatesAndRecalculate = (row, updates) => {
    const updatedRow = { ...row, ...updates };
    
    // Recalculate VAT based on payment type
    if (updates.amount !== undefined || updates.type !== undefined) {
      const isCompanyCharge = ["commission", "renewal", "other"].includes(updatedRow.type);
      const isVatExempt = ["securityDeposit", "vat"].includes(updatedRow.type);
      const isInstallmentWithVat = updatedRow.type === "installment+vat";
      const shouldApplyVat = vatEnabled && !isVatExempt && (isCompanyCharge || isInstallmentWithVat);
      
      if (shouldApplyVat) {
        const amount = parseInt(updatedRow.amount) || 0;
        if (isInstallmentWithVat && vatMode === "included") {
          updatedRow.vatAmount = Math.round(amount - amount / 1.05);
        } else {
          updatedRow.vatAmount = Math.round(amount * 0.05);
        }
      } else {
        updatedRow.vatAmount = 0;
      }
      updatedRow.isCompanyCharge = isCompanyCharge;
    }
    
    return updatedRow;
  };

  const updateWizardRow = (id, field, value) => {
    setWizardRows(prev => {
      const changedIdx = prev.findIndex(r => r.id === id);
      let updated = prev.map(row => {
        if (row.id !== id) return row;
        return applyRowUpdatesAndRecalculate(row, { [field]: value });
      });
      
      // Recalculate remaining rows if amount changed for an installment
      if (field === "amount" && (prev[changedIdx]?.type === "installment" || prev[changedIdx]?.type === "installment+vat")) {
        updated = recalculateRemainingRows(updated, changedIdx);
      }
      
      // Redistribute VAT across all installment rows to ensure total matches expected
      if (vatEnabled && vatMode === "included") {
        const totalVatToDistribute = Math.round(totalRent * 0.05);
        const rentRowIndices = [];
        for (let i = 0; i < updated.length; i++) {
          if (updated[i].type === "installment" || updated[i].type === "installment+vat") {
            rentRowIndices.push(i);
          }
        }
        
        if (rentRowIndices.length > 0) {
          let vatDistributed = 0;
          for (let i = 0; i < rentRowIndices.length; i++) {
            const idx = rentRowIndices[i];
            if (i === rentRowIndices.length - 1) {
              updated[idx].vatAmount = totalVatToDistribute - vatDistributed;
            } else {
              const rowVat = Math.round(updated[idx].amount * 0.05);
              updated[idx].vatAmount = rowVat;
              vatDistributed += rowVat;
            }
          }
        }
      }
      
      return updated;
    });
  };
  
  // Batch update multiple fields in a single state update (prevents multiple re-renders)
  const updateWizardRowBatch = (id, updates) => {
    setWizardRows(prev => {
      const changedIdx = prev.findIndex(r => r.id === id);
      let updated = prev.map(row => {
        if (row.id !== id) return row;
        return applyRowUpdatesAndRecalculate(row, updates);
      });
      
      // Recalculate remaining rows if amount changed for an installment
      if (updates.amount !== undefined && (prev[changedIdx]?.type === "installment" || prev[changedIdx]?.type === "installment+vat")) {
        updated = recalculateRemainingRows(updated, changedIdx);
      }
      
      // Redistribute VAT across all installment rows to ensure total matches expected
      if (vatEnabled && vatMode === "included") {
        const totalVatToDistribute = Math.round(totalRent * 0.05);
        const rentRowIndices = [];
        for (let i = 0; i < updated.length; i++) {
          if (updated[i].type === "installment" || updated[i].type === "installment+vat") {
            rentRowIndices.push(i);
          }
        }
        
        if (rentRowIndices.length > 0) {
          let vatDistributed = 0;
          for (let i = 0; i < rentRowIndices.length; i++) {
            const idx = rentRowIndices[i];
            if (i === rentRowIndices.length - 1) {
              updated[idx].vatAmount = totalVatToDistribute - vatDistributed;
            } else {
              const rowVat = Math.round(updated[idx].amount * 0.05);
              updated[idx].vatAmount = rowVat;
              vatDistributed += rowVat;
            }
          }
        }
      }
      
      return updated;
    });
  };
  
  const addWizardRow = () => {
    const defaultDepositBank = selectedProp?.bank || "";
    setWizardRows(prev => [...prev, {
      id: `row_custom_${Date.now()}`,
      seq: prev.length + 1,
      type: "custom",
      label: "Custom Payment",
      due: leaseStart || TODAY,
      amount: 0,
      vatAmount: 0,
      method: "cheque",
      chequeNo: "",
      chqBank: "",
      chequeOwner,
      depositBank: defaultDepositBank,
      collected: false,
      isCompanyCharge: false,
    }]);
  };
  
  const removeWizardRow = (id) => {
    setWizardRows(prev => resequenceRows(prev.filter(row => row.id !== id)));
  };
  
  const toggleVatForRow = (id) => {
    setWizardRows(prev => prev.map(row => {
      if (row.id !== id) return row;
      const isCompanyCharge = row.isCompanyCharge || ["commission", "renewal", "other"].includes(row.type);
      const currentlyHasVat = row.vatAmount > 0;
      const newVatAmount = !currentlyHasVat && vatEnabled ? Math.round(row.amount * 0.05) : 0;
      return {
        ...row,
        vatAmount: newVatAmount,
      };
    }));
  };
  
  const wizardTotals = useMemo(() => {
    // Unit-related totals (for owners/bank reps)
    const rentTotal = wizardRows
      .filter(r => r.type === "installment" || r.type === "installment+vat")
      .reduce((s, r) => s + r.amount, 0);
    const unitIncomeTotal = wizardRows
      .filter(r => r.type === "parking")
      .reduce((s, r) => s + r.amount, 0);
    const unitVatTotal = wizardRows
      .filter(r => ["installment","installment+vat","securityDeposit","vat","parking"].includes(r.type))
      .reduce((s, r) => s + r.vatAmount + (r.type === "vat" ? r.amount : 0), 0);
    const depositTotal = wizardRows
      .filter(r => r.type === "securityDeposit")
      .reduce((s, r) => s + r.amount, 0);

    // Company totals (separate from unit)
    const companyIncomeTotal = wizardRows
      .filter(r => r.type === "commission" || r.type === "renewal" || r.type === "other")
      .reduce((s, r) => s + r.amount, 0);
    const companyVatTotal = wizardRows
      .filter(r => r.type === "commission" || r.type === "renewal" || r.type === "other")
      .reduce((s, r) => s + r.vatAmount, 0);

    // VAT is always tracked in r.vatAmount (never baked into r.amount), so always add it
    const unitTotal = rentTotal + unitIncomeTotal + unitVatTotal + depositTotal;
    const companyTotal = companyIncomeTotal + companyVatTotal;

    // Grand total (everything)
    const grandTotal = unitTotal + companyTotal;

    return {
      rentTotal,
      unitVatTotal,
      unitIncomeTotal,
      depositTotal,
      companyIncomeTotal,
      companyVatTotal,
      unitTotal,
      companyTotal,
      grandTotal,
    };
  }, [wizardRows]);
  
  const wizardBalanced = wizardTotals.rentTotal === totalRent;
  
  // Comprehensive wizard validation - all fields must be balanced
  const getWizardValidationErrors = () => {
    const errors = [];
    
    // 1. Rent installments must equal annual rent
    if (wizardTotals.rentTotal !== totalRent) {
      errors.push(`Rent payments (${fmt(wizardTotals.rentTotal)}) ≠ Annual rent (${fmt(totalRent)})`);
    }
    
    // 2. Security deposit must match the settings
    const depositFromSettings = parseInt(securityDeposit) || 0;
    if (depositFromSettings > 0 && wizardTotals.depositTotal !== depositFromSettings) {
      errors.push(`Deposit amount (${fmt(wizardTotals.depositTotal)}) ≠ Security deposit setting (${fmt(depositFromSettings)})`);
    }
    
    // 3. All rows must have valid amounts (> 0)
    // VAT rows are exempt - they have amount:0 with vatAmount containing the value
    const invalidAmountRows = wizardRows.filter(r => r.amount <= 0 && r.type !== "vat");
    if (invalidAmountRows.length > 0) {
      errors.push(`${invalidAmountRows.length} payment(s) have zero or negative amounts`);
    }
    
    // 4. All rows must have due dates
    const missingDateRows = wizardRows.filter(r => !r.due);
    if (missingDateRows.length > 0) {
      errors.push(`${missingDateRows.length} payment(s) missing due dates`);
    }
    
    // 5. VAT on installments must be consistent with type
    // Note: We only check that VAT is reasonable (within ±5 of expected 5%)
    // Small variations are expected due to rounding distribution across installments
    const inconsistentVatRows = wizardRows.filter(r => {
      // Only check installment rows with VAT
      if (!["installment+vat"].includes(r.type)) return false;
      if (r.vatAmount === 0) return false;
      
      const expectedVat = Math.round(r.amount * 0.05);
      const vatDiff = Math.abs(r.vatAmount - expectedVat);
      
      // Allow larger tolerance (±5) for rounding distribution
      // The total VAT validation (check #6) ensures overall accuracy
      return vatDiff > 5;
    });
    if (inconsistentVatRows.length > 0) {
      errors.push(`${inconsistentVatRows.length} installment(s) have inconsistent VAT`);
    }
    
    // 6. Total VAT across installments must equal expected VAT
    if (vatEnabled && vatMode === "included") {
      // For included mode: VAT is 5% of the net rent amount
      // The wizard generates VAT as 5% of base amount, so expected = 5% of totalRent
      const expectedTotalVat = Math.round(totalRent * 0.05);
      const actualTotalVat = wizardRows
        .filter(r => r.type === "installment+vat")
        .reduce((s, r) => s + r.vatAmount, 0);
      
      // Allow small rounding differences (±1 per cheque)
      const vatDiff = Math.abs(actualTotalVat - expectedTotalVat);
      const chequeCount = wizardRows.filter(r => r.type === "installment+vat").length;
      if (vatDiff > chequeCount) {
        errors.push(`Total VAT (${fmt(actualTotalVat)}) ≠ Expected (${fmt(expectedTotalVat)}) — adjust last installment VAT`);
      }
    }
    
    return errors;
  };
  
  const wizardValid = getWizardValidationErrors().length === 0;
  
  // Get unique chq banks for autocomplete (renamed from tenantBank to chqBank)
  const tenantBankOptions = useMemo(() => {
    const banks = new Set();
    cheques.forEach(c => { if (c.chqBank) banks.add(c.chqBank); if (c.tenantBank) banks.add(c.tenantBank); });
    wizardRows.forEach(r => { if (r.chqBank) banks.add(r.chqBank); });
    return Array.from(banks).sort();
  }, [cheques, wizardRows]);
  
  // Resequence rows after reordering
  const resequenceRows = (rows) => {
    return rows.map((row, idx) => ({ ...row, seq: idx + 1 }));
  };

  // ── Validation ────────────────────────────────────────────────────────────────
  const validateStep1 = () => {
    if (tenantMode === "existing") {
      if (!existingTenantId) { setError("Please select an existing tenant."); return false; }
      return true;
    }
    if (!name.trim()) { setError("Tenant name is required."); return false; }
    return true;
  };

  const validateStep2 = () => {
    if (!propId)                      { setError("Please select a property."); return false; }
    if (!unitId)                      { setError("Please select a unit."); return false; }
    const chosenUnit = units.find((u) => u.id === unitId);
    if (chosenUnit && chosenUnit.status !== "Vacant") {
      setError(`Unit ${chosenUnit.label || chosenUnit.id} is currently ${chosenUnit.status} and cannot be leased.`);
      return false;
    }
    if (!leaseStart)                  { setError("Lease start date is required."); return false; }
    if (!leaseEnd)                    { setError("Lease end date is required."); return false; }
    if (leaseEnd <= leaseStart)       { setError("Lease end must be after start."); return false; }
    if (!rent || parseInt(rent) <= 0) { setError("Annual rent is required."); return false; }
    if (!scheduleValid)               { setError(`Cheque total (${fmt(scheduleTotal)}) must equal total rent (${fmt(totalRent)}).`); return false; }

    // Check for overlapping contracts on this unit
    const overlapping = contracts.find((c) =>
      c.unitId === unitId &&
      ["Active", "Pending"].includes(c.status) &&
      !(c.leaseEnd < leaseStart || c.leaseStart > leaseEnd)
    );
    if (overlapping) {
      setError(`Unit has an existing ${overlapping.status.toLowerCase()} contract (${overlapping.contractNo || overlapping.tenant}) from ${overlapping.leaseStart} to ${overlapping.leaseEnd}.`);
      return false;
    }

    // Check for overlapping contracts on sub-units
    for (const su of subUnits) {
      if (!su.unitId) continue;
      const subOverlap = contracts.find((c) =>
        c.unitId === su.unitId &&
        ["Active", "Pending"].includes(c.status) &&
        !(c.leaseEnd < leaseStart || c.leaseStart > leaseEnd)
      );
      if (subOverlap) {
        setError(`Sub-unit ${su.unit} has an existing ${subOverlap.status.toLowerCase()} contract (${subOverlap.contractNo || subOverlap.tenant}) from ${subOverlap.leaseStart} to ${subOverlap.leaseEnd}.`);
        return false;
      }
    }

    return true;
  };

  // ── Navigate step 2 → 3 (validate only, no writes) ───────────────────────────
  const handleNext2to3 = () => {
    setError("");
    if (!validateStep2()) return;
    setStep(3);
  };

  // ── Final submit: all creation happens here ───────────────────────────────────
  const handleSubmit = () => {
    setError("");
    if (!validateStep1()) { setStep(1); return; }
    if (!validateStep2()) { setStep(2); return; }
    if (!contractNo.trim()) { setError("Municipality contract number is required."); return; }
    const dupContract = contracts.find((c) => c.contractNo?.trim() === contractNo.trim());
    if (dupContract) {
      setError(`Contract number "${contractNo.trim()}" is already used by ${dupContract.tenant || dupContract.unit}.`);
      return;
    }

    const today     = new Date();
    const dateLabel = today.toLocaleDateString("en-AE", { day: "numeric", month: "short", year: "numeric" });
    const contractId = `ct_${crypto.randomUUID()}`;
    const freqLabel  = chequeCount === 12 ? "monthly" : chequeCount === 4 ? "quarterly"
                     : chequeCount === 2  ? "biannual" : "annual";

    let tenantId;
    let tenantName;
    if (tenantMode === "existing") {
      const existing = tenants.find((t) => t.id === existingTenantId);
      tenantId   = existingTenantId;
      tenantName = existing?.name ?? "";
    } else {
      tenantId   = `t_${crypto.randomUUID()}`;
      tenantName = name.trim();
      addTenant({
        id: tenantId, name: tenantName, type: tenantType, phone,
        phone2: phone2.trim() || null,
        companyContact: tenantType !== "Residential" ? companyContact.trim() || null : null,
        workplace: tenantType === "Residential" ? workplace.trim() || null : null,
        email, nationality, activeContractId: contractId,
      });
    }

    addContract({
      id: contractId, tenantId, tenant: tenantName,
      unit: selectedUnit.no, unitId, prop: selectedProp.name, propId,
      subUnits, additionalUnitIds: additionalUnits.map(u => u.unitId),
      additionalUnitNames: additionalUnits.map(u => u.unit),
      originalLeaseStart: leaseStart, leaseStart, leaseEnd,
      status: "Active", rent: parseInt(rent), totalRent, chequeCount,
      paymentFrequency: freqLabel, gracePeriodDays: graceDays,
      securityDeposit: parseInt(securityDeposit) || 0,
      vatRate: vatEnabled ? 5 : 0, vatMode, rentFreezeTo: rentFreezeTo || null,
      contractNo: contractNo.trim(), attestedAt: today.toISOString().split("T")[0],
      depositStatus: "Held", depositDeductions: [],
      depositRefundedAmount: null, depositSettledAt: null,
      history: [`Lease created — ${dateLabel}`, `Attested (Municipality #${contractNo.trim()}) — ${dateLabel}`],
    });

    // Build cheques from wizard or schedule
    let chNo = nextChequeNo(cheques);
    const chequeSource = useWizard && wizardRows.length > 0 ? wizardRows : schedule.map((s, i) => ({
      type: vatEnabled && vatMode === "included" ? "installment+vat" : "installment",
      due: s.due, amount: customAmounts[i] ?? s.amount,
      vatAmount: vatEnabled && vatMode === "included" ? Math.round((customAmounts[i] ?? s.amount) * 0.05) : 0,
    }));

    const rentCheques = chequeSource
      .filter((s) => s.type !== "securityDeposit")
      .map((s) => ({
        id: `c_${crypto.randomUUID()}`, contractId,
        tenant: tenantName, unit: selectedUnit.no, prop: selectedProp.name,
        amount: s.amount, vatAmount: s.vatAmount || 0,
        totalWithVat: s.amount + (s.vatAmount || 0),
        due: s.due, bank: useWizard ? (s.depositBank || selectedProp.bank) : selectedProp.bank,
        no: s.chequeNo?.trim() || `CH-${chNo++}`,
        status: s.collected ? "Collected" : "Upcoming",
        bounceCount: 0, penalty: 0, penaltyWaived: false,
        chequeNo: s.chequeNo || "", chqBank: s.chqBank || "", chequeOwner: s.chequeOwner || "",
        history: s.collected ? [`Lease created — collected at signing`] : [`Lease created — due ${s.due}`],
        paymentMethod: useWizard ? s.method : "cheque",
        isCompanyCharge: s.isCompanyCharge || false,
        isVatCheque: s.type === "vat", type: s.type, label: s.label,
      }));

    const allNewCheques = [...rentCheques];
    if (!useWizard && vatEnabled && vatMode === "separate" && vatAmt > 0) {
      allNewCheques.push({
        id: `c_vat_${crypto.randomUUID()}`, contractId,
        tenant: tenantName, unit: selectedUnit.no, prop: selectedProp.name,
        amount: 0, vatAmount: vatAmt, totalWithVat: vatAmt,
        due: leaseStart, bank: selectedProp.bank, no: `CH-${chNo++}`,
        status: "Upcoming", bounceCount: 0, penalty: 0, penaltyWaived: false,
        isVatCheque: true, history: [`VAT cheque — ${dateLabel}`],
      });
    }

    // Security deposit cheque
    const depositAmt = parseInt(securityDeposit) || 0;
    if (depositAmt > 0) {
      const depositWizRow = wizardRows.find(r => r.type === "securityDeposit");
      allNewCheques.push({
        id: `c_dep_${crypto.randomUUID()}`, contractId,
        tenant: tenantName, unit: selectedUnit.no, prop: selectedProp.name,
        amount: depositAmt, vatAmount: 0, totalWithVat: depositAmt,
        due: leaseStart, bank: depositWizRow?.depositBank || selectedProp.bank,
        no: depositWizRow?.chequeNo?.trim() || `CH-${chNo++}`,
        status: depositWizRow?.collected ? "Collected" : "Upcoming",
        bounceCount: 0, penalty: 0, penaltyWaived: false,
        chqBank: depositWizRow?.chqBank || "", chequeOwner: depositWizRow?.chequeOwner || "",
        isDeposit: true,
        history: depositWizRow?.collected
          ? [`Security deposit collected at attestation — ${dateLabel}`]
          : [`Security deposit created — due ${leaseStart}`],
      });
    }

    setCheques((cs) => [...cs, ...allNewCheques]);

    const occupiedIds = new Set([unitId, ...additionalUnits.map(u => u.unitId), ...subUnits.map((s) => s.unitId)]);
    setUnits((us) => us.map((u) => {
      if (!occupiedIds.has(u.id)) return u;
      const fee = u.id === unitId ? parseInt(rent) : (subUnits.find((s) => s.unitId === u.id)?.fee || 0);
      return { ...u, status: "Occupied", tenantId, tenant: tenantName,
               actualRent: parseInt(fee), expectedRent: u.expectedRent };
    }));

    const expFee = parseInt(attestFee) || 0;
    if (expFee > 0) {
      addExpense({
        id: `exp_${crypto.randomUUID()}`, type: "Attestation",
        description: attestDesc.trim() || "Attestation fee",
        amount: expFee, propId, prop: selectedProp.name,
        tenantId, tenant: tenantName, date: today.toISOString().split("T")[0],
      });
    }

    localStorage.removeItem(DRAFT_KEY);
    onClose();
  };

  // ── Sub-unit helpers ──────────────────────────────────────────────────────────
  const addSubUnit    = () => setSubUnits((s) => [...s, { unitId: "", unit: "", fee: "" }]);
  const removeSubUnit = (i) => setSubUnits((s) => s.filter((_, idx) => idx !== i));
  const updateSubUnit = (i, field, val) =>
    setSubUnits((s) => s.map((u, idx) => (idx !== i ? u : { ...u, [field]: val })));

  const availableForSub = (curId) =>
    allVacantInProp.filter((u) => u.id === curId || !selectedSubUnitIds.has(u.id));

  const canAddMoreSubUnits = allVacantInProp.some((u) => !selectedSubUnitIds.has(u.id));

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <>
    <Drawer
      title="New Lease"
      onClose={onClose}
      headerExtra={
        <div style={{ display: "flex", borderBottom: "1px solid var(--bd)" }}>
          {["Tenant Info", "Contract Terms", "Attestation"].map((label, idx) => (
            <button key={label}
              className="btn"
              style={{
                flex: 1, textAlign: "center", padding: "8px 4px", fontSize: 11, fontWeight: 700,
                borderRadius: 0, border: "none", background: "transparent",
                color:        step === idx + 1 ? "var(--ac)" : "var(--tx2)",
                borderBottom: step === idx + 1 ? "2px solid var(--ac)" : "2px solid transparent",
              }}
              onClick={() => { setError(""); setStep(idx + 1); }}
            >
              {step > idx + 1 ? "✓ " : `${idx + 1}. `}{label}
            </button>
          ))}
        </div>
      }
      footer={
        <>
          {step === 1 && (
            <>
              <button className="btn btn-p"
                onClick={() => { setError(""); if (validateStep1()) setStep(2); }}>
                Next: Contract Terms →
              </button>
              <button className="btn" onClick={discardDraft}>Cancel</button>
            </>
          )}
          {step === 2 && (
            <>
              <button className="btn btn-p" onClick={handleNext2to3}
                disabled={!unitId || !leaseStart || !leaseEnd || !rent || (useWizard ? !wizardValid : !scheduleValid)}>
                Next: Attestation →
              </button>
              <button className="btn" onClick={() => { setError(""); setStep(1); }}>← Back</button>
            </>
          )}
          {step === 3 && (
            <>
              <button className="btn btn-p" onClick={handleSubmit}>
                ✓ Complete & Create Lease
              </button>
              <button className="btn" style={{ fontSize: 11 }} onClick={onClose}>
                Complete Later
              </button>
            </>
          )}
        </>
      }
    >
          {draftBanner && (
            <div style={{
              background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 6,
              padding: "10px 14px", marginBottom: 12,
              display: "flex", alignItems: "center", gap: 8, fontSize: 12,
            }}>
              <span style={{ flex: 1 }}>Draft saved — resume where you left off?</span>
              <button className="btn btn-p" style={{ fontSize: 11 }} onClick={loadDraft}>Resume</button>
              <button className="btn" style={{ fontSize: 11 }}
                onClick={() => { localStorage.removeItem(DRAFT_KEY); setDraftBanner(false); }}>
                Start Fresh
              </button>
            </div>
          )}
          {error && <div className="al al-r" style={{ marginBottom: 10 }}>{error}</div>}

          {/* ── STEP 1 ────────────────────────────────────────────────────── */}
          {step === 1 && (
            <>
              {/* Tenant mode toggle */}
              <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
                {["new", "existing"].map((m) => (
                  <button
                    key={m}
                    className={`btn ${tenantMode === m ? "btn-p" : ""}`}
                    style={{ fontSize: 12, flex: 1 }}
                    onClick={() => { setTenantMode(m); setExistingTenantId(""); setTenantSearch(""); setError(""); }}
                  >
                    {m === "new" ? "New Tenant" : "Existing Tenant"}
                  </button>
                ))}
              </div>

              {/* ── Existing tenant picker ── */}
              {tenantMode === "existing" && (() => {
                const lcSearch = tenantSearch.toLowerCase();
                const filtered = tenants.filter((t) =>
                  !lcSearch || t.name.toLowerCase().includes(lcSearch) || (t.phone || "").includes(lcSearch)
                );
                const picked = tenants.find((t) => t.id === existingTenantId);
                return (
                  <>
                    <input
                      className="form-in"
                      placeholder="Search by name or phone…"
                      value={tenantSearch}
                      onChange={(e) => setTenantSearch(e.target.value)}
                      style={{ marginBottom: 8 }}
                    />
                    {picked && (
                      <div className="al" style={{ marginBottom: 8, fontSize: 12, background: "rgba(37,99,235,0.07)", borderColor: "#BFDBFE" }}>
                        <strong>Selected:</strong> {picked.name} · {picked.type} · {picked.phone}
                      </div>
                    )}
                    <div style={{ maxHeight: 220, overflowY: "auto", border: "1px solid var(--bd)", borderRadius: 6 }}>
                      {filtered.length === 0 && (
                        <div style={{ padding: "10px 12px", fontSize: 12, color: "var(--tx3)" }}>No tenants found.</div>
                      )}
                      {filtered.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => { setExistingTenantId(t.id); setTenantSearch(""); }}
                          style={{
                            padding: "8px 12px", cursor: "pointer", fontSize: 12,
                            borderBottom: "1px solid var(--bd)",
                            background: existingTenantId === t.id ? "var(--ac)" : "transparent",
                            color: existingTenantId === t.id ? "var(--acb)" : "var(--tx)",
                          }}
                        >
                          <strong>{t.name}</strong>
                          <span style={{ marginLeft: 8, opacity: 0.7 }}>{t.type} · {t.phone}</span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}

              {/* ── New tenant fields ── */}
              {tenantMode === "new" && <>
              <Row label="Full Name / Company *">
                <input className="form-in" placeholder="e.g. ABC Trading LLC"
                  value={name} onChange={(e) => setName(sanitizeText(e.target.value))} />
              </Row>
              <Row label="Tenant Type">
                <select className="form-in" value={tenantType} onChange={(e) => setTenantType(e.target.value)}>
                  {TENANT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Row>
              <Row label="Phone">
                <input className="form-in" placeholder="+971 50 123 4567"
                  value={phone} onChange={(e) => setPhone(sanitizePhone(e.target.value))} />
              </Row>
              <Row label="Phone 2 (optional)">
                <input className="form-in" placeholder="+971 55 ..."
                  value={phone2} onChange={(e) => setPhone2(sanitizePhone(e.target.value))} />
              </Row>
              {(tenantType === "Commercial" || tenantType === "Industrial") && (
                <Row label="Second Contact Person">
                  <input className="form-in" placeholder="e.g. Mohammed Al-Rashidi"
                    value={companyContact} onChange={(e) => setCompanyContact(sanitizeText(e.target.value))} />
                </Row>
              )}
              {tenantType === "Residential" && (
                <Row label="Place of Work">
                  <input className="form-in" placeholder="e.g. Dubai Municipality"
                    value={workplace} onChange={(e) => setWorkplace(sanitizeText(e.target.value))} />
                </Row>
              )}
              <Row label="Email">
                <input className="form-in" type="email" placeholder="accounts@company.ae"
                  value={email} onChange={(e) => setEmail(sanitizeEmail(e.target.value))} />
              </Row>
              <Row label="Nationality">
                <input className="form-in" list="nat-list" placeholder="Type or select…"
                  value={nationality} onChange={(e) => setNationality(sanitizeText(e.target.value))} />
                <datalist id="nat-list">
                  {NATIONALITIES.map((n) => <option key={n} value={n} />)}
                </datalist>
              </Row>
              </>}
            </>
          )}

          {/* ── STEP 2 ────────────────────────────────────────────────────── */}
          {step === 2 && (
            <>
              <Row label="Property *">
                <input className="form-in" list="prop-list" placeholder="Type to search…"
                  value={propSearch}
                  onChange={(e) => {
                    setPropSearch(e.target.value);
                    const match = properties.find(p => p.name === e.target.value);
                    if (match) { setPropId(match.id); setUnitId(""); setUnitSearch(""); setAdditionalUnits([]); setSubUnits([]); }
                    else setPropId("");
                  }}
                />
                <datalist id="prop-list">
                  {properties.map(p => <option key={p.id} value={p.name} />)}
                </datalist>
              </Row>

              {propId && (
                <Row label="Primary Unit *">
                  {primaryVacant.length === 0
                    ? <div style={{ fontSize: 11, color: "#DC2626", padding: "6px 0" }}>No vacant units.</div>
                    : (
                      <>
                        <input className="form-in" list="unit-list" placeholder="Type to search…"
                          value={unitSearch}
                          onChange={(e) => {
                            setUnitSearch(e.target.value);
                            const match = primaryVacant.find(u => `${u.no} · ${u.type}` === e.target.value || u.no === e.target.value);
                            if (match) { setUnitId(match.id); setRentEdited(false); }
                            else setUnitId("");
                          }}
                        />
                        <datalist id="unit-list">
                          {primaryVacant.filter(u => !selectedSubUnitIds.has(u.id) || u.id === unitId).map(u => (
                            <option key={u.id} value={`${u.no} · ${u.type}`} />
                          ))}
                        </datalist>
                      </>
                    )
                  }
                </Row>
              )}

              {/* Additional primary units */}
              {unitId && (
                <div style={{ marginBottom: 8 }}>
                  {additionalUnits.map((au) => (
                    <span key={au.unitId} style={{
                      display: "inline-flex", alignItems: "center", gap: 4,
                      background: "var(--ac)", color: "var(--acb)",
                      borderRadius: 12, padding: "2px 8px", fontSize: 11, marginRight: 6, marginBottom: 4
                    }}>
                      {au.unit}
                      <button onClick={() => setAdditionalUnits(prev => prev.filter(u => u.unitId !== au.unitId))}
                        style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontSize: 12 }}>×</button>
                    </span>
                  ))}
                  {showAddUnit ? (
                    <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
                      <input className="form-in" list="add-unit-list" placeholder="Select unit to add…"
                        value={addUnitSearch}
                        onChange={(e) => {
                          setAddUnitSearch(e.target.value);
                          const match = primaryVacant.find(u => `${u.no} · ${u.type}` === e.target.value || u.no === e.target.value);
                          if (match && !selectedSubUnitIds.has(match.id)) {
                            setAdditionalUnits(prev => [...prev, { unitId: match.id, unit: match.no }]);
                            setAddUnitSearch("");
                            setShowAddUnit(false);
                          }
                        }}
                        style={{ flex: 1 }}
                      />
                      <datalist id="add-unit-list">
                        {primaryVacant.filter(u => !selectedSubUnitIds.has(u.id)).map(u => (
                          <option key={u.id} value={`${u.no} · ${u.type}`} />
                        ))}
                      </datalist>
                      <button className="btn" style={{ fontSize: 11 }} onClick={() => { setShowAddUnit(false); setAddUnitSearch(""); }}>Cancel</button>
                    </div>
                  ) : (
                    primaryVacant.some(u => !selectedSubUnitIds.has(u.id)) && (
                      <button className="btn" style={{ fontSize: 11 }} onClick={() => setShowAddUnit(true)}>+ Add Unit</button>
                    )
                  )}
                </div>
              )}

              {/* Sub-units */}
              {unitId && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                    Sub-units (parking, storage, etc.)
                  </div>
                  {subUnits.map((su, i) => (
                    <div key={i} style={{ marginBottom: 8 }}>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                        <input className="form-in" list={`subunit-list-${i}`} placeholder="Type to search…"
                          style={{ flex: 2 }}
                          value={su.unit || ""}
                          onChange={(e) => {
                            const match = availableForSub(su.unitId).find(u => `${u.no} · ${u.type}` === e.target.value || u.no === e.target.value);
                            if (match) {
                              const autoFee = match.expectedRent || "";
                              updateSubUnit(i, "unitId", match.id);
                              updateSubUnit(i, "unit", match.no);
                              if (autoFee) updateSubUnit(i, "fee", String(autoFee));
                            } else {
                              updateSubUnit(i, "unit", e.target.value);
                              updateSubUnit(i, "unitId", "");
                            }
                          }}
                        />
                        <datalist id={`subunit-list-${i}`}>
                          {availableForSub(su.unitId).map(u => (
                            <option key={u.id} value={`${u.no} · ${u.type}`} />
                          ))}
                        </datalist>
                        <input className="form-in" type="number" placeholder="Fee (AED)" style={{ flex: 1 }}
                          value={su.fee}
                          onWheel={(e) => e.target.blur()}
                          onChange={(e) => { updateSubUnit(i, "fee", e.target.value); setAmountsEdited(false); }} />
                        <button className="btn" style={{ fontSize: 11 }} onClick={() => removeSubUnit(i)}>✕</button>
                      </div>
                      <div style={{ display: "flex", gap: 12, paddingLeft: 4, fontSize: 11 }}>
                        <label style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                          <input type="checkbox" checked={su.separatePayment || false}
                            onChange={(e) => updateSubUnit(i, "separatePayment", e.target.checked)} />
                          Separate Payment
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                          <input type="checkbox" checked={su.excludeFromVat || false}
                            onChange={(e) => updateSubUnit(i, "excludeFromVat", e.target.checked)} />
                          Excl. VAT
                        </label>
                      </div>
                    </div>
                  ))}
                  {canAddMoreSubUnits && (
                    <button className="btn" style={{ fontSize: 11 }} onClick={addSubUnit}>＋ Add Sub-unit</button>
                  )}
                </div>
              )}

              {selectedProp && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 10 }}>
                  Bank: <strong style={{ color: "var(--tx)" }}>{selectedProp.bank}</strong>
                </div>
              )}

              {/* Dates */}
              <div style={{ display: "flex", gap: 8 }}>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">Lease Start *</div>
                  <input className="form-in" type="date" value={leaseStart}
                    onChange={(e) => { setLeaseStart(e.target.value); setLeaseEndEdited(false); }} />
                </div>
                <div className="form-row" style={{ flex: 1 }}>
                  <div className="form-lb">Lease End *</div>
                  <input className="form-in" type="date" value={leaseEnd}
                    onChange={(e) => { setLeaseEnd(e.target.value); setLeaseEndEdited(true); }} />
                </div>
              </div>

              {/* Expected rent + Annual rent */}
              {selectedUnit?.expectedRent > 0 && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 4 }}>
                  Expected rent: <strong style={{ color: "var(--tx)" }}>{fmt(selectedUnit.expectedRent)}</strong>
                </div>
              )}
              <Row label="Annual Rent (AED) *">
                <input className="form-in" type="number" placeholder="e.g. 120000" value={rent}
                  onWheel={(e) => e.target.blur()}
                  onChange={(e) => { setRent(e.target.value); setRentEdited(true); setAmountsEdited(false); }} />
              </Row>
              {subUnits.some((s) => parseInt(s.fee) > 0) && (
                <div style={{ fontSize: 11, color: "var(--tx3)", marginBottom: 6 }}>
                  Primary: <strong>{fmt(parseInt(rent) || 0)}</strong>
                  {" + Sub-units: "}<strong>{fmt(subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0))}</strong>
                  {" = Total: "}<strong style={{ color: "var(--tx)" }}>{fmt((parseInt(rent) || 0) + subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0))}</strong>
                </div>
              )}

              {/* Number of cheques */}
              <Row label="Number of Cheques">
                <div style={{ display: "flex", gap: 4 }}>
                  {CHEQUE_COUNTS.map((n) => (
                    <button key={n}
                      className={`btn ${chequeCount === n ? "btn-p" : ""}`}
                      style={{ fontSize: 11, padding: "4px 12px" }}
                      onClick={() => { setChequeCount(n); setAmountsEdited(false); }}>
                      {n}
                    </button>
                  ))}
                </div>
              </Row>

              {/* Grace period - pre-lease booking period */}
              <Row label="Booking Grace Period (days)" hint="Days before lease start for tenant to prepare move-in">
                <input className="form-in" type="number" value={graceDays}
                  onWheel={(e) => e.target.blur()}
                  onChange={(e) => setGraceDays(parseInt(e.target.value) || 0)} style={{ maxWidth: 80 }} />
                {leaseStart && graceDays > 0 && (
                  <div style={{ fontSize: 10, color: "var(--tx3)", marginTop: 3 }}>
                    Unit secured from: <strong style={{ color: "var(--tx)" }}>{fmtDate(addDays(leaseStart, -graceDays))}</strong>
                  </div>
                )}
              </Row>

              {/* Security deposit */}
              <Row label="Security Deposit (AED)"
                hint={!depositTouched ? `Auto-filled for ${tenantType} tenants` : undefined}>
                <input className="form-in" type="number" value={securityDeposit}
                  onWheel={(e) => e.target.blur()}
                  onChange={(e) => { setSecurityDeposit(e.target.value); setDepositTouched(true); }} />
              </Row>

              {/* VAT */}
              <Row label="VAT (5%)">
                <VatBlock vatEnabled={vatEnabled} setVatEnabled={setVatEnabled}
                  totalRent={totalRent} vatAmt={vatAmt} vatMode={vatMode} setVatMode={setVatMode}
                  showAutoHint />
              </Row>

              {/* Rent freeze */}
              <Row label="Rent Freeze Until" hint="Defaults to lease start + 3 years (first contract)">
                <input className="form-in" type="date" value={rentFreezeTo}
                  onChange={(e) => setRentFreezeTo(sanitizeText(e.target.value, 10))} />
              </Row>

              {/* Company Charges Section */}
              <div style={{ marginTop: 14, padding: "12px 16px", background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#6366F1", textTransform: "uppercase", letterSpacing: ".06em" }}>
                    Company Charges (Income)
                  </div>
                  <button className="btn" style={{ fontSize: 10, padding: "2px 8px" }} onClick={() => {
                    const newCharge = { id: `cc_${Date.now()}`, type: "commission", amount: 0, vatAmount: 0 };
                    setCompanyCharges([...companyCharges, newCharge]);
                  }}>
                    + Add
                  </button>
                </div>
                
                {companyCharges.length === 0 && (
                  <div style={{ fontSize: 11, color: "var(--tx3)", fontStyle: "italic" }}>
                    No company charges. Click + Add to add commission, renewal fees, etc.
                  </div>
                )}
                
                {companyCharges.map((charge, idx) => (
                  <div key={charge.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                    <select
                      value={charge.type}
                      onChange={(e) => {
                        const updated = [...companyCharges];
                        updated[idx].type = e.target.value;
                        setCompanyCharges(updated);
                      }}
                      style={{ fontSize: 11, padding: "4px 8px", border: "1px solid var(--bd)", borderRadius: 4, background: "var(--sf2)" }}
                    >
                      <option value="commission">Commission</option>
                      <option value="renewal">Renewal Fee</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Amount"
                      value={charge.amount || ""}
                      onWheel={(e) => e.target.blur()}
                      onChange={(e) => {
                        const updated = [...companyCharges];
                        const amount = parseInt(e.target.value) || 0;
                        updated[idx].amount = amount;
                        updated[idx].vatAmount = vatEnabled ? Math.round(amount * 0.05) : 0;
                        setCompanyCharges(updated);
                      }}
                      style={{ fontSize: 11, padding: "4px 8px", border: "1px solid var(--bd)", borderRadius: 4, background: "var(--sf2)", width: 100 }}
                    />
                    {vatEnabled && (
                      <div style={{ fontSize: 10, color: "#D97706" }}>
                        +VAT: {fmt(charge.vatAmount)}
                      </div>
                    )}
                    <button 
                      onClick={() => setCompanyCharges(companyCharges.filter((_, i) => i !== idx))}
                      style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 14 }}
                    >
                      ×
                    </button>
                  </div>
                ))}
                
                {companyCharges.length > 0 && (
                  <div style={{ display: "flex", gap: 16, fontSize: 11, marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(99,102,241,0.2)" }}>
                    <span style={{ color: "var(--tx3)" }}>
                      Total: <strong style={{ color: "#6366F1" }}>{fmt(companyCharges.reduce((s, c) => s + c.amount, 0))}</strong>
                    </span>
                    {vatEnabled && (
                      <span style={{ color: "#D97706" }}>
                        VAT: <strong>{fmt(companyCharges.reduce((s, c) => s + c.vatAmount, 0))}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Cheque Schedule Wizard - Modal Version */}
              {totalRent > 0 && leaseStart && (
                <div style={{ marginTop: 14 }}>
                  {/* Wizard Summary Header */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      Cheque Schedule
                    </div>
                    <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => { generateWizardRows(); setWizardOpen(true); }}>
                      {useWizard ? "✓ Edit Schedule" : "⚡ Open Wizard"}
                    </button>
                  </div>

                  {/* Wizard Inline Editor */}
                  {useWizard && wizardRows.length > 0 && (
                    <>
                      <WizardTable
                        rows={wizardRows}
                        selectedProp={selectedProp}
                        tenantBankOptions={tenantBankOptions}
                        depositBankOptions={depositBankOptions}
                        chequeOwner={chequeOwner}
                        onChequeOwnerChange={(val) => {
                          setChequeOwner(val);
                          setWizardRows(prev => prev.map(r => ({ ...r, chequeOwner: val })));
                        }}
                        onUpdate={updateWizardRow}
                        onUpdateBatch={updateWizardRowBatch}
                        onRemove={removeWizardRow}
                        onAdd={addWizardRow}
                        onRegenerate={generateWizardRows}
                        onClear={() => { setWizardRows([]); setUseWizard(false); }}
                      />
                      <WizardTotals
                        totals={wizardTotals}
                        vatMode={vatMode}
                        getValidationErrors={getWizardValidationErrors}
                      />
                    </>
                  )}

                  {!useWizard && (
                    <div style={{ padding: 20, textAlign: "center", color: "var(--tx3)", fontSize: 12, border: "1px dashed var(--bd)", borderRadius: 8 }}>
                      Click "⚡ Generate Schedule" to create the payment schedule based on your settings.
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* ── STEP 3: ATTESTATION ─────────────────────────────────────────── */}
          {step === 3 && (
            <>
              <div className="al al-i" style={{ marginBottom: 12, fontSize: 12 }}>
                Review the payment schedule and enter the Municipality contract number to complete the lease.
                Nothing is saved until you click <strong>Complete &amp; Create Lease</strong>.
              </div>

              <Row label="Municipality Contract No. *" hint="Official Municipality contract number">
                <input className="form-in" placeholder="e.g. MUN-2025-XXXXXX"
                  value={contractNo} onChange={(e) => setContractNo(sanitizeChequeNo(e.target.value))} />
              </Row>

              {/* Read-only payment schedule */}
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", margin: "10px 0 6px" }}>
                Payment Schedule
              </div>
              <div style={{ border: "1px solid var(--bd)", borderRadius: 8, overflow: "hidden", marginBottom: 8 }}>
                {(useWizard ? wizardRows : schedule.map((s, i) => ({
                  id: `sched_${i}`,
                  label: `Installment ${s.index}`,
                  due: s.due,
                  amount: customAmounts[i] ?? s.amount,
                  vatAmount: vatEnabled && vatMode === "included" ? Math.round((customAmounts[i] ?? s.amount) * 0.05) : 0,
                  collected: false,
                  method: "cheque",
                }))).map((s, i) => {
                  const total = s.amount + (s.vatAmount || 0);
                  return (
                    <div key={s.id || i} style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "6px 10px", borderBottom: "1px solid var(--bd)", fontSize: 11,
                      background: s.collected ? "rgba(16,185,129,0.05)" : i % 2 === 0 ? "transparent" : "var(--sf)",
                    }}>
                      <span style={{ fontWeight: 700, color: "var(--ac)", minWidth: 18 }}>{i + 1}</span>
                      <span style={{ flex: 1, color: "var(--tx3)", fontSize: 10 }}>{s.label}</span>
                      <span style={{ color: "var(--tx3)", fontSize: 10 }}>{s.due}</span>
                      <strong style={{ color: "var(--tx)" }}>{fmt(total)}</strong>
                      {s.collected
                        ? <span style={{ fontSize: 10, color: "#10B981", fontWeight: 700, background: "#D1FAE5", padding: "1px 6px", borderRadius: 4 }}>✓</span>
                        : <span style={{ fontSize: 10, color: "var(--tx3)" }}>—</span>
                      }
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 10, color: "var(--tx3)", marginBottom: 12 }}>
                Uncollected payments will be saved as <strong>Upcoming</strong> and can be updated later.
              </div>

              {/* Attestation expense */}
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em", margin: "12px 0 6px" }}>
                Attestation Expense
              </div>
              <Row label="Amount (AED)">
                <input className="form-in" type="number" placeholder="0"
                  onWheel={(e) => e.target.blur()}
                  value={attestFee} onChange={(e) => setAttestFee(e.target.value)} />
              </Row>
              <Row label="Description">
                <input className="form-in" value={attestDesc}
                  onChange={(e) => setAttestDesc(sanitizeText(e.target.value, 500))} />
              </Row>
            </>
          )}

    </Drawer>
    
    {/* Wizard Modal Popup - Centered in viewport via Portal */}
    {wizardOpen && createPortal(
      <div style={{
        position: "fixed",
        top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }} onClick={() => setWizardOpen(false)}>
        <div style={{
          background: "var(--bg)",
          borderRadius: 12,
          width: "100%",
          maxWidth: 1100,
          maxHeight: "calc(100vh - 40px)",
          overflow: "auto",
          boxShadow: "0 25px 80px rgba(0,0,0,0.4)",
        }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "16px 20px",
              borderBottom: "1px solid var(--bd)",
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Cheque Schedule Wizard</h3>
                <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--tx3)" }}>
                  Configure all payments for this lease
                </p>
              </div>
              <button
                onClick={() => setWizardOpen(false)}
                style={{ background: "none", border: "none", fontSize: 24, color: "var(--tx3)", cursor: "pointer", padding: "4px 8px" }}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: 20 }}>
              <WizardTable
                rows={wizardRows}
                selectedProp={selectedProp}
                tenantBankOptions={tenantBankOptions}
                depositBankOptions={depositBankOptions}
                chequeOwner={chequeOwner}
                onChequeOwnerChange={(val) => {
                  setChequeOwner(val);
                  setWizardRows(prev => prev.map(r => ({ ...r, chequeOwner: val })));
                }}
                onUpdate={updateWizardRow}
                onUpdateBatch={updateWizardRowBatch}
                onRemove={removeWizardRow}
                onAdd={addWizardRow}
                onRegenerate={generateWizardRows}
                onClear={() => { setWizardRows([]); setUseWizard(false); }}
              />
              <WizardTotals
                totals={wizardTotals}
                vatMode={vatMode}
                getValidationErrors={getWizardValidationErrors}
              />
            </div>

            {/* Modal Footer */}
            <div style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
              padding: "16px 20px",
              borderTop: "1px solid var(--bd)",
            }}>
              <button className="btn" onClick={() => setWizardOpen(false)}>
                Cancel
              </button>
              <button
                className="btn btn-p"
                onClick={() => { setUseWizard(true); setWizardOpen(false); }}
                disabled={!wizardValid}
                title={!wizardValid ? "Fix validation errors before saving" : "Save schedule"}
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>,
      document.body
    )}
    </>
  );
}
