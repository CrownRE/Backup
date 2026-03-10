import { useState }      from "react";
import { VTog }          from "../components/ui/Badge";
import { TransfersView } from "./TransfersPage";
import { VatView }       from "./finance/VatView";
import { DepositsView }  from "./finance/DepositsView";
import { ArrearsView }   from "./finance/ArrearsView";

export function FinancePage() {
  const [financeTab, setFinanceTab] = useState("vat");

  return (
    <>
      <div className="ph">
        <div className="ph-t">Finance</div>
        <div className="ph-s">VAT is tracked quarterly per property. Security deposits are settled when a tenant vacates.</div>
      </div>

      <VTog
        opts={[
          { v: "vat",       l: "VAT Accounts" },
          { v: "deposits",  l: "Deposits"     },
          { v: "transfers", l: "Transfers"    },
          { v: "arrears",   l: "Arrears"      },
        ]}
        val={financeTab}
        set={setFinanceTab}
      />

      {financeTab === "vat"       && <VatView />}
      {financeTab === "deposits"  && <DepositsView />}
      {financeTab === "transfers" && <TransfersView />}
      {financeTab === "arrears"   && <ArrearsView />}
    </>
  );
}
