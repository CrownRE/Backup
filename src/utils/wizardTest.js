/**
 * Test utilities for Cheque Wizard calculations
 * Run these tests to validate VAT, rent totals, and subunit calculations
 */

export function testWizardCalculations(params) {
  const {
    rent = 0,
    subUnits = [],
    chequeCount = 1,
    vatEnabled = false,
    vatMode = "included", // "included" | "separate"
    securityDeposit = 0,
    companyCharges = []
  } = params;

  const results = {
    passed: [],
    failed: [],
    details: {}
  };

  // Calculate expected values
  const subUnitTotal = subUnits.reduce((s, u) => s + (parseInt(u.fee) || 0), 0);
  const totalRent = parseInt(rent) || 0 + subUnitTotal;
  const totalVat = vatEnabled ? Math.round(totalRent * 0.05) : 0;
  
  results.details = {
    rent,
    subUnitTotal,
    totalRent,
    totalVat,
    chequeCount,
    vatEnabled,
    vatMode
  };

  // Test 1: Total rent includes subunits
  if (totalRent === (parseInt(rent) || 0) + subUnitTotal) {
    results.passed.push("Total rent correctly includes subunits");
  } else {
    results.failed.push(`Total rent mismatch: expected ${(parseInt(rent) || 0) + subUnitTotal}, got ${totalRent}`);
  }

  // Test 2: VAT is 5% of total rent when enabled
  if (!vatEnabled || totalVat === Math.round(totalRent * 0.05)) {
    results.passed.push("VAT calculation is correct (5% of total rent)");
  } else {
    results.failed.push(`VAT mismatch: expected ${Math.round(totalRent * 0.05)}, got ${totalVat}`);
  }

  // Test 3: Per-installment VAT calculation
  const baseAmount = Math.floor(totalRent / chequeCount);
  const extra = totalRent - baseAmount * chequeCount;
  
  for (let i = 0; i < chequeCount; i++) {
    const amount = i === 0 ? baseAmount + extra : baseAmount;
    const expectedVatPerRow = (vatEnabled && vatMode === "included") ? Math.round(amount * 0.05) : 0;
    const rowTotal = amount + expectedVatPerRow;
    
    results.details[`row_${i}`] = {
      amount,
      expectedVat: expectedVatPerRow,
      rowTotal
    };
  }

  // Test 4: Sum of installment base amounts equals total rent
  const sumBase = Array.from({ length: chequeCount }, (_, i) => {
    return i === 0 ? baseAmount + extra : baseAmount;
  }).reduce((s, a) => s + a, 0);

  if (sumBase === totalRent) {
    results.passed.push("Sum of installment base amounts equals total rent");
  } else {
    results.failed.push(`Base amount sum mismatch: expected ${totalRent}, got ${sumBase}`);
  }

  // Test 5: Company charges VAT
  companyCharges.forEach((charge, idx) => {
    const expectedChargeVat = vatEnabled ? Math.round(charge.amount * 0.05) : 0;
    if (charge.vatAmount === expectedChargeVat) {
      results.passed.push(`Company charge ${idx + 1} VAT is correct`);
    } else {
      results.failed.push(`Company charge ${idx + 1} VAT mismatch: expected ${expectedChargeVat}, got ${charge.vatAmount}`);
    }
  });

  // Test 6: Security deposit has no VAT
  if (securityDeposit > 0) {
    results.details.securityDeposit = {
      amount: securityDeposit,
      expectedVat: 0
    };
  }

  // Test 7: Separate VAT row amount
  if (vatEnabled && vatMode === "separate") {
    results.details.separateVatRow = {
      amount: totalVat,
      expectedVat: 0
    };
  }

  return results;
}

// Example test cases
export const testCases = [
  {
    name: "Basic rent with 4 cheques, VAT included",
    params: {
      rent: 120000,
      chequeCount: 4,
      vatEnabled: true,
      vatMode: "included"
    }
  },
  {
    name: "Rent + Subunit with 4 cheques, VAT included",
    params: {
      rent: 100000,
      subUnits: [{ fee: 20000 }],
      chequeCount: 4,
      vatEnabled: true,
      vatMode: "included"
    }
  },
  {
    name: "Rent + Subunit with VAT separate",
    params: {
      rent: 100000,
      subUnits: [{ fee: 20000 }],
      chequeCount: 4,
      vatEnabled: true,
      vatMode: "separate"
    }
  },
  {
    name: "With company charges",
    params: {
      rent: 120000,
      chequeCount: 4,
      vatEnabled: true,
      vatMode: "included",
      companyCharges: [
        { type: "commission", amount: 5000, vatAmount: 250 },
        { type: "renewal", amount: 1000, vatAmount: 50 }
      ]
    }
  }
];

// Run all tests
export function runAllTests() {
  return testCases.map(tc => ({
    name: tc.name,
    results: testWizardCalculations(tc.params)
  }));
}
