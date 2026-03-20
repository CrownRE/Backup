import { fmt } from '../../../utils/format';

export function WizardTotals({ totals, vatMode, getValidationErrors }) {
  const errors = getValidationErrors();
  const {
    rentTotal,
    unitVatTotal,
    unitIncomeTotal,
    depositTotal,
    companyIncomeTotal,
    companyVatTotal,
    unitTotal,
    companyTotal,
    grandTotal,
  } = totals;

  return (
    <div className="wizard-totals">
      {/* Validation Errors */}
      {errors.length > 0 && (
        <div className="wizard-errors">
          <div className="wizard-errors-title">Validation Issues:</div>
          <ul>
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary Cards */}
      <div className="wizard-summary">
        {/* Unit (Owner) Section */}
        <div className="wizard-summary-section">
          <div className="wizard-summary-title">Unit (Owner)</div>
          <div className="wizard-summary-row">
            <span>Base Rent:</span>
            <span>{fmt(rentTotal)}</span>
          </div>
          {unitIncomeTotal > 0 && (
            <div className="wizard-summary-row">
              <span>Sub-unit / Parking:</span>
              <span>{fmt(unitIncomeTotal)}</span>
            </div>
          )}
          {unitVatTotal > 0 && (
            <div className="wizard-summary-row">
              <span>VAT:</span>
              <span>{fmt(unitVatTotal)}</span>
            </div>
          )}
          <div className="wizard-summary-row">
            <span>Deposit:</span>
            <span>{fmt(depositTotal)}</span>
          </div>
          <div className="wizard-summary-row wizard-summary-total">
            <span>Unit Total:</span>
            <span>{fmt(unitTotal)}</span>
          </div>
        </div>

        {/* Company Section */}
        <div className="wizard-summary-section">
          <div className="wizard-summary-title">Company</div>
          <div className="wizard-summary-row">
            <span>Income:</span>
            <span>{fmt(companyIncomeTotal)}</span>
          </div>
          <div className="wizard-summary-row">
            <span>VAT:</span>
            <span>{fmt(companyVatTotal)}</span>
          </div>
          <div className="wizard-summary-row wizard-summary-total">
            <span>Company Total:</span>
            <span>{fmt(companyTotal)}</span>
          </div>
        </div>

        {/* Grand Total */}
        <div className="wizard-summary-section wizard-summary-grand">
          <div className="wizard-summary-row wizard-summary-grand-row">
            <span>Grand Total:</span>
            <span>{fmt(grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}


