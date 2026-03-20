import { WizardRow } from './WizardRow';

export function WizardTable({
  rows,
  selectedProp,
  tenantBankOptions,
  depositBankOptions,
  chequeOwner,
  onChequeOwnerChange,
  onUpdate,
  onUpdateBatch,
  onRemove,
  onAdd,
  onRegenerate,
  onClear,
}) {
  const handlePropagateBank = (bankValue) => {
    rows.forEach((r) => {
      if (!r.chqBank) {
        onUpdate(r.id, 'chqBank', bankValue);
      }
    });
  };

  const handlePropagateSeq = (fromIndex, value) => {
    const match = value.match(/^(.*?)(\d+)$/);
    if (!match) return;
    const prefix = match[1];
    let num = parseInt(match[2], 10);
    rows.slice(fromIndex + 1).forEach((r) => {
      if (!r.chequeNo) {
        num++;
        onUpdate(r.id, 'chequeNo', `${prefix}${num}`);
      }
    });
  };

  const handleSelectAll = () => {
    const anyUnchecked = rows.some(r => !r.collected);
    rows.forEach(r => onUpdate(r.id, 'collected', anyUnchecked));
  };

  const handleChequeOwnerChange = (e) => {
    onChequeOwnerChange(e.target.value);
  };

  // Merge passed-in options with values typed in current session
  const chqBankOptions = [...new Set([
    ...(tenantBankOptions || []),
    ...rows.map(r => r.chqBank).filter(Boolean),
  ])];

  return (
    <div className="wizard-container">
      {/* Action Buttons */}
      <div className="wizard-actions" style={{ flexWrap: 'wrap', gap: 6 }}>
        <button className="btn btn-p wizard-btn" onClick={onAdd}>
          + Add Payment
        </button>
        <button className="btn wizard-btn" onClick={onRegenerate}>
          ↺ Regenerate
        </button>

        {/* Cheque Owner global field */}
        <input
          type="text"
          className="wizard-input"
          style={{ fontSize: 10, padding: '3px 6px', width: 140 }}
          placeholder="Cheque Owner name"
          value={chequeOwner || ''}
          onChange={handleChequeOwnerChange}
          title="Name that appears on all cheques"
        />

        <button className="btn wizard-btn wizard-btn-danger" onClick={onClear}>
          Clear All
        </button>
      </div>

      {/* Wizard Full Table */}
      <div className="wizard-table-wrapper">
        {/* Table Header */}
        <div className="wizard-header">
          <div>#</div>
          <div>Type</div>
          <div>Due Date</div>
          <div className="wizard-text-right">Base</div>
          <div className="wizard-text-right">VAT</div>
          <div className="wizard-text-right">Total</div>
          <div>Method</div>
          <div>Chq No.</div>
          <div>Chq.Bank</div>
          <div>Deposit To</div>
          <div
            style={{ textAlign: 'center', cursor: 'pointer', userSelect: 'none', fontSize: 10 }}
            title="Click to select/deselect all"
            onClick={handleSelectAll}
          >
            Collected
          </div>
          <div></div>
        </div>

        {/* Table Rows */}
        {rows.map((row, idx) => (
          <WizardRow
            key={row.id}
            row={row}
            index={idx}
            selectedProp={selectedProp}
            depositBankOptions={depositBankOptions}
            onUpdate={onUpdate}
            onUpdateBatch={onUpdateBatch}
            onRemove={onRemove}
            onPropagateBank={handlePropagateBank}
            onPropagateSeq={handlePropagateSeq}
          />
        ))}
      </div>

      {/* DataList for Chq.Bank autocomplete — includes current session entries */}
      <datalist id="chqBanks">
        {chqBankOptions.map((bank) => (
          <option key={bank} value={bank} />
        ))}
      </datalist>
    </div>
  );
}
