import { fmt } from '../../../utils/format';

const TYPE_LABELS = {
  installment: (seq) => `Inst. ${seq}`,
  'installment+vat': (seq) => `Inst. ${seq}+VAT`,
  securityDeposit: () => 'Deposit',
  commission: () => 'Commission',
  renewal: () => 'Renewal',
  other: () => 'Others',
  parking: () => 'Parking',
  vat: () => 'VAT 5%',
  custom: () => 'Custom',
};

// Column indices for tab-order navigation
const COL = { type: 0, due: 1, amount: 2, vat: 3, method: 4, chequeNo: 5, chqBank: 6, depositBank: 7, collected: 8 };

function tabHandler(colIdx) {
  return (e) => {
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const col = String(colIdx);
    const all = [...document.querySelectorAll(`[data-col="${col}"]`)];
    const cur = e.currentTarget;
    const nextInCol = all[all.indexOf(cur) + 1];
    if (nextInCol) {
      nextInCol.focus();
    } else {
      // Wrap to first row of next column
      const nextColInputs = [...document.querySelectorAll(`[data-col="${colIdx + 1}"]`)];
      if (nextColInputs[0]) nextColInputs[0].focus();
    }
  };
}

export function WizardRow({
  row,
  index,
  selectedProp,
  depositBankOptions,
  onUpdate,
  onUpdateBatch,
  onRemove,
  onPropagateBank,
  onPropagateSeq,
}) {
  const handleTypeChange = (e) => {
    const newType = e.target.value;
    const labelFn = TYPE_LABELS[newType] || TYPE_LABELS.custom;
    const label = labelFn(row.seq);
    const depositBank = ['commission', 'renewal', 'other'].includes(newType)
      ? 'Company Account'
      : selectedProp?.bank || '';
    onUpdateBatch(row.id, { type: newType, label, depositBank });
  };

  const handleMethodChange = (e) => {
    const m = e.target.value;
    onUpdateBatch(row.id, {
      method: m,
      chequeNo: m === 'cash' ? 'Cash' : (row.chequeNo === 'Cash' ? '' : row.chequeNo),
    });
  };

  const handleVatChange = (e) => {
    onUpdate(row.id, 'vatAmount', parseInt(e.target.value) || 0);
  };

  const handleSeqBlur = (e) => {
    const val = e.target.value.trim();
    if (!val) return;
    const match = val.match(/^(.*?)(\d+)$/);
    if (match) onPropagateSeq(index, val);
  };

  const handleBankBlur = (e) => {
    if (index === 0 && e.target.value.trim()) {
      onPropagateBank(e.target.value.trim());
    }
  };

  return (
    <div className="wizard-row" style={{ background: index % 2 === 0 ? 'transparent' : 'var(--sf)' }}>
      {/* Sequence */}
      <div className="wizard-seq">{row.seq}</div>

      {/* Payment Type */}
      <select
        className="wizard-select"
        value={row.type}
        onChange={handleTypeChange}
        data-col={COL.type}
        onKeyDown={tabHandler(COL.type)}
      >
        <option value="installment">Installment</option>
        <option value="installment+vat">Inst. + VAT</option>
        <option value="securityDeposit">Deposit</option>
        <option value="vat">VAT</option>
        <option value="commission">Commission</option>
        <option value="renewal">Renewal</option>
        <option value="other">Others</option>
        <option value="parking">Parking</option>
        <option value="custom">Custom</option>
      </select>

      {/* Due Date */}
      <input
        type="date"
        className="wizard-input"
        value={row.due}
        onChange={(e) => onUpdate(row.id, 'due', e.target.value)}
        data-col={COL.due}
        onKeyDown={tabHandler(COL.due)}
      />

      {/* Base Amount */}
      <input
        type="number"
        className="wizard-input wizard-number"
        value={row.amount || ''}
        disabled={row.type === 'vat'}
        onChange={(e) => onUpdate(row.id, 'amount', parseInt(e.target.value) || 0)}
        onWheel={(e) => e.target.blur()}
        style={{ opacity: row.type === 'vat' ? 0.5 : 1 }}
        data-col={COL.amount}
        onKeyDown={tabHandler(COL.amount)}
      />

      {/* VAT Amount */}
      <input
        type="number"
        className="wizard-input wizard-number"
        value={row.vatAmount || ''}
        disabled={row.type === 'securityDeposit'}
        onChange={handleVatChange}
        onWheel={(e) => e.target.blur()}
        style={{
          background: row.vatAmount > 0 ? '#FEF3C7' : 'var(--sf2)',
          color: row.vatAmount > 0 ? '#D97706' : 'var(--tx)',
          opacity: row.type === 'securityDeposit' ? 0.5 : 1,
        }}
        data-col={COL.vat}
        onKeyDown={tabHandler(COL.vat)}
      />

      {/* Total */}
      <div className="wizard-total">{fmt(row.amount + row.vatAmount)}</div>

      {/* Payment Method */}
      <select
        className="wizard-select"
        value={row.method}
        onChange={handleMethodChange}
        data-col={COL.method}
        onKeyDown={tabHandler(COL.method)}
      >
        <option value="cheque">Cheque</option>
        <option value="cash">Cash</option>
        <option value="transfer">Transfer</option>
      </select>

      {/* Cheque Number */}
      <input
        type="text"
        className="wizard-input"
        value={row.chequeNo || ''}
        onChange={(e) => onUpdate(row.id, 'chequeNo', e.target.value.replace(/[^\w\-]/g, ''))}
        onBlur={handleSeqBlur}
        placeholder={row.method === 'cash' ? 'Cash' : 'Optional'}
        data-col={COL.chequeNo}
        onKeyDown={tabHandler(COL.chequeNo)}
      />

      {/* Chq.Bank (renamed from Tenant Bank) */}
      <input
        type="text"
        className="wizard-input"
        value={row.chqBank || ''}
        onChange={(e) => onUpdate(row.id, 'chqBank', e.target.value.replace(/[\x00-\x1F\x7F-\x9F]/g, ''))}
        onBlur={handleBankBlur}
        placeholder="Bank name"
        list="chqBanks"
        data-col={COL.chqBank}
        onKeyDown={tabHandler(COL.chqBank)}
      />

      {/* Deposit To — dropdown */}
      <select
        className="wizard-select"
        value={row.depositBank || ''}
        onChange={(e) => onUpdate(row.id, 'depositBank', e.target.value)}
        data-col={COL.depositBank}
        onKeyDown={tabHandler(COL.depositBank)}
      >
        <option value="">— Select —</option>
        {(depositBankOptions || []).map((b) => (
          <option key={b} value={b}>{b}</option>
        ))}
      </select>

      {/* Collected checkbox */}
      <div className="wizard-collected">
        <input
          type="checkbox"
          checked={row.collected || false}
          onChange={(e) => onUpdate(row.id, 'collected', e.target.checked)}
          title="Mark as collected"
          data-col={COL.collected}
          onKeyDown={tabHandler(COL.collected)}
        />
      </div>

      {/* Remove Button */}
      <button
        className="wizard-remove"
        onClick={() => onRemove(row.id)}
        aria-label="Remove row"
      >
        ×
      </button>
    </div>
  );
}
