import { useState, useEffect, useMemo, useRef, createContext, useContext } from "react";

// ─── TODAY ────────────────────────────────────────────────────────────────────
const TODAY = "2025-03-03";
const ThemeCtx = createContext(false);
const NavCtx   = createContext(null);
const useDark   = () => useContext(ThemeCtx);
const useNav    = () => useContext(NavCtx);

// ─── DATA ─────────────────────────────────────────────────────────────────────
const initCheques = [
  { id:"c1",  tenant:"ABC Trading LLC",  unit:"Shop-04",    prop:"Al Majaz Tower",   amount:30000, due:"2025-03-03", bank:"ENBD ****4521", no:"CH-4455", status:"Collected",             penalty:0, penaltyWaived:false, history:["Collected by Fatima — 2025-03-03 09:12"] },
  { id:"c2",  tenant:"Gulf Logistics",   unit:"Office-12",  prop:"Palm Vista",       amount:25000, due:"2025-03-03", bank:"ADCB ****7789", no:"CH-4456", status:"Deposited",             penalty:0, penaltyWaived:false, history:["Collected — 2025-03-02","Deposited by Ahmed — 2025-03-03 11:05"] },
  { id:"c3",  tenant:"Khan & Sons",      unit:"Villa-08",   prop:"Al Majaz Tower",   amount:45000, due:"2025-03-03", bank:"ENBD ****4521", no:"CH-4457", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c4",  tenant:"Sharjah Steel",    unit:"WH-03",      prop:"Oasis Industrial", amount:18000, due:"2025-03-04", bank:"FAB ****3344",  no:"CH-4458", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c5",  tenant:"Prime Retail",     unit:"Shop-07",    prop:"Al Majaz Tower",   amount:22000, due:"2025-02-22", bank:"ENBD ****4521", no:"CH-4412", status:"Returned",              penalty:500, penaltyWaived:false, history:["Collected — 2025-02-21","Deposited — 2025-02-22","Returned: Insufficient funds — 2025-02-24"] },
  { id:"c6",  tenant:"Al Noor Medical",  unit:"Office-03",  prop:"Palm Vista",       amount:15000, due:"2025-03-03", bank:"ADCB ****7789", no:"CH-4460", status:"Pending Verification",  penalty:0, penaltyWaived:false, history:["Collected — 2025-03-02","Deposited by Ahmed — 2025-03-03 10:30"] },
  { id:"c7",  tenant:"Al Baraka Retail", unit:"Shop-02",    prop:"Al Majaz Tower",   amount:12000, due:"2025-03-05", bank:"ENBD ****4521", no:"CH-4461", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c8",  tenant:"Vision Tech",      unit:"Office-08",  prop:"Palm Vista",       amount:19500, due:"2025-03-07", bank:"ADCB ****7789", no:"CH-4462", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c9",  tenant:"Gulf Freight",     unit:"WH-01",      prop:"Oasis Industrial", amount:32000, due:"2025-03-08", bank:"FAB ****3344",  no:"CH-4463", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c10", tenant:"Metro Supplies",   unit:"Shop-11",    prop:"Al Majaz Tower",   amount:8500,  due:"2025-03-10", bank:"ENBD ****4521", no:"CH-4465", status:"Upcoming",              penalty:0, penaltyWaived:false, history:[] },
  { id:"c11", tenant:"Khan & Sons",      unit:"Villa-08",   prop:"Al Majaz Tower",   amount:45000, due:"2025-02-01", bank:"ENBD ****4521", no:"CH-4388", status:"Cleared",               penalty:0, penaltyWaived:false, history:["Cleared — 2025-02-05"] },
  { id:"c12", tenant:"Gulf Logistics",   unit:"Office-12",  prop:"Palm Vista",       amount:25000, due:"2025-02-01", bank:"ADCB ****7789", no:"CH-4387", status:"Cleared",               penalty:0, penaltyWaived:false, history:["Cleared — 2025-02-04"] },
];

const initTransfers = [
  { id:"tr1", from:"Khalid", to:"Sara",  prop:"Al Majaz Tower",   amount:12000, due:"2025-03-08", status:"Pending",     ref:"", method:"bank", slip:null, note:"" },
  { id:"tr2", from:"Khalid", to:"Sara",  prop:"Oasis Industrial", amount:5400,  due:"2025-03-10", status:"Transferred", ref:"REF-2034", method:"bank", slip:null, note:"Confirmed" },
  { id:"tr3", from:"Khalid", to:"Ahmed", prop:"Oasis Industrial", amount:3600,  due:"2025-03-10", status:"Pending",     ref:"", method:"cheque", slip:null, note:"" },
];

const TENANTS_DATA = [
  { id:"t1", name:"ABC Trading LLC",  unit:"Shop-04",    prop:"Al Majaz Tower",   leaseEnd:"2025-04-15", status:"Renewal Pending", rent:120000, daysLeft:43 },
  { id:"t2", name:"Prime Retail",     unit:"Shop-07",    prop:"Al Majaz Tower",   leaseEnd:"2025-03-20", status:"Renewal Pending", rent:88000,  daysLeft:17 },
  { id:"t3", name:"Khan & Sons",      unit:"Villa-08",   prop:"Al Majaz Tower",   leaseEnd:"2025-05-01", status:"Active",          rent:180000, daysLeft:59 },
  { id:"t4", name:"Gulf Logistics",   unit:"Office-12",  prop:"Palm Vista",       leaseEnd:"2025-06-30", status:"Active",          rent:100000, daysLeft:119},
  { id:"t5", name:"Al Noor Medical",  unit:"Office-03",  prop:"Palm Vista",       leaseEnd:"2025-09-15", status:"Active",          rent:78000,  daysLeft:196},
  { id:"t6", name:"Sharjah Steel",    unit:"WH-03",      prop:"Oasis Industrial", leaseEnd:"2026-01-31", status:"Active",          rent:72000,  daysLeft:334},
];

const PROPS = [
  { id:"p1", name:"Al Majaz Tower",   area:"Al Majaz, Sharjah",  type:"Residential", units:48, occupied:44, owners:[{name:"Khalid",pct:60},{name:"Sara",pct:40}],                       bank:"ENBD ****4521", value:18500000 },
  { id:"p2", name:"Palm Vista",       area:"Al Khan, Sharjah",   type:"Commercial",  units:22, occupied:19, owners:[{name:"Khalid",pct:100}],                                           bank:"ADCB ****7789", value:9200000  },
  { id:"p3", name:"Oasis Industrial", area:"SAIF Zone, Sharjah", type:"Industrial",  units:12, occupied:10, owners:[{name:"Khalid",pct:50},{name:"Sara",pct:30},{name:"Ahmed",pct:20}], bank:"FAB ****3344",  value:6800000  },
];

const ROLE_TASKS = {
  admin:[
    { id:"a1", text:"Review overdue Ch#4412 — Prime Retail (7 days past grace)",   pri:"Urgent", nav:"cheques"   },
    { id:"a2", text:"Approve pending verification — Al Noor Medical Ch#4460",       pri:"Urgent", nav:"cheques"   },
    { id:"a3", text:"ABC Trading renewal expires Apr 15 — initiate process",        pri:"High",   nav:"renewals"  },
    { id:"a4", text:"Prime Retail RDSC notice ends Mar 3 — confirm court filing",   pri:"Urgent", nav:"courts"    },
    { id:"a5", text:"Review 3 pending owner transfer obligations",                  pri:"Medium", nav:"transfers" },
  ],
  leasing:[
    { id:"l1", text:"Collect Ch#4457 — Khan & Sons (Villa-08) due today",           pri:"Urgent", nav:"collections" },
    { id:"l2", text:"Follow up on returned Ch#4412 — Prime Retail 7 days overdue",  pri:"Urgent", nav:"collections" },
    { id:"l3", text:"Contact ABC Trading for lease renewal (43 days left)",          pri:"High",   nav:"renewals"    },
    { id:"l4", text:"Prime Retail lease expires Mar 20 — send renewal notice",       pri:"High",   nav:"renewals"    },
    { id:"l5", text:"Submit daily collection handoff report by 17:00",              pri:"Medium", nav:"reports"     },
  ],
  accountant:[
    { id:"ac1", text:"Deposit Ch#4455 — ABC Trading (ENBD ****4521 bank run)",     pri:"Urgent", nav:"deposits"  },
    { id:"ac2", text:"Verify ADCB deposit batch before 14:00 bank cutoff",         pri:"High",   nav:"verify"    },
    { id:"ac3", text:"Escalate Ch#4412 Prime Retail to manager — 7 days returned", pri:"High",   nav:"cheques"   },
    { id:"ac4", text:"Reconcile Feb cleared cheques against bank statements",      pri:"Medium", nav:"reports"   },
    { id:"ac5", text:"Prepare March income summary for owner distribution",        pri:"Medium", nav:"reports"   },
  ],
  manager:[
    { id:"m1", text:"Verify Al Noor Medical Ch#4460 — deposited, awaiting sign-off",pri:"Urgent", nav:"verify"     },
    { id:"m2", text:"RDSC: Prime Retail notice ends today — proceed or defer",       pri:"Urgent", nav:"courts"     },
    { id:"m3", text:"Confirm transfer: Khalid → Sara AED 12,000 (Al Majaz)",        pri:"High",   nav:"transfers"  },
    { id:"m4", text:"Review ABC Trading renewal terms before negotiation",           pri:"High",   nav:"renewals"   },
    { id:"m5", text:"Audit self-verification flags on ENBD ****4521 account",        pri:"Medium", nav:"cheques"    },
  ],
  owner:[
    { id:"o1", text:"Confirm receipt of AED 5,400 from Khalid (Oasis Industrial)",  pri:"Urgent", nav:"transfers" },
    { id:"o2", text:"Send AED 12,000 to Sara — Al Majaz distribution due Mar 8",    pri:"High",   nav:"transfers" },
    { id:"o3", text:"Send AED 3,600 to Ahmed — Oasis share due Mar 10",             pri:"High",   nav:"transfers" },
    { id:"o4", text:"Review March income statement when available",                 pri:"Medium", nav:"statements"},
  ],
};

const ROLES = [
  { id:"admin",      label:"Admin",      user:"Admin User",       sub:"Real Estate Admin", icon:"🏛" },
  { id:"leasing",    label:"Leasing",    user:"Fatima Al-Rashed", sub:"Leasing Manager",   icon:"🗂" },
  { id:"accountant", label:"Accountant", user:"Ahmed Al-Sayed",   sub:"Accountant",        icon:"📊" },
  { id:"manager",    label:"Manager",    user:"Omar Al-Nasser",   sub:"Property Manager",  icon:"✅" },
  { id:"owner",      label:"Owner",      user:"Khalid Al-Rashid", sub:"Owner",             icon:"👤" },
];

const NAV_ITEMS = {
  admin:      [{ id:"dashboard",l:"Dashboard",i:"📊"},{id:"cheques",l:"Cheques",i:"💳",b:2},{id:"renewals",l:"Renewals",i:"🔁",b:2},{id:"transfers",l:"Transfers",i:"🔄",b:3},{id:"courts",l:"Court Cases",i:"⚖️",b:1},{id:"calendar",l:"Calendar",i:"📅"},{id:"reports",l:"Reports",i:"📈"},{id:"settings",l:"Settings",i:"⚙️"}],
  leasing:    [{id:"dashboard",l:"Dashboard",i:"📊"},{id:"collections",l:"Collections",i:"💳",b:3},{id:"renewals",l:"Renewals",i:"🔁",b:2},{id:"calendar",l:"Calendar",i:"📅"},{id:"reports",l:"Reports",i:"📈"}],
  accountant: [{id:"dashboard",l:"Dashboard",i:"📊"},{id:"deposits",l:"Deposit Queue",i:"🏦",b:5},{id:"verify",l:"Verification",i:"✅",b:1},{id:"cheques",l:"All Cheques",i:"💳"},{id:"calendar",l:"Calendar",i:"📅"},{id:"reports",l:"Reports",i:"📈"}],
  manager:    [{id:"dashboard",l:"Dashboard",i:"📊"},{id:"verify",l:"Verify Queue",i:"✅",b:1},{id:"cheques",l:"Cheques",i:"💳"},{id:"renewals",l:"Renewals",i:"🔁"},{id:"courts",l:"Court Cases",i:"⚖️",b:1},{id:"transfers",l:"Transfers",i:"🔄",b:2},{id:"calendar",l:"Calendar",i:"📅"},{id:"reports",l:"Reports",i:"📈"}],
  owner:      [{id:"dashboard",l:"Dashboard",i:"📊"},{id:"properties",l:"My Properties",i:"🏛"},{id:"transfers",l:"Transfers",i:"🔄",b:2},{id:"calendar",l:"Calendar",i:"📅"},{id:"statements",l:"Statements",i:"📄"}],
};

const fmt = n => "AED " + Number(n).toLocaleString("en-AE");
const pct = (a,b) => Math.round((a/b)*100);

const WEEK_START = "2025-03-03";
const WEEK_END   = "2025-03-09";
const inRange = (d, s, e) => d >= s && d <= e;
const isToday = d => d === TODAY;

// Status colors
const SCOL = (dark) => ({
  "Upcoming":             dark ? {bg:"#1a2f4a",c:"#93C5FD"} : {bg:"#EFF6FF",c:"#2563EB"},
  "Collected":            dark ? {bg:"#3a2a08",c:"#FCD34D"} : {bg:"#FFFBEB",c:"#B45309"},
  "Deposited":            dark ? {bg:"#2e1a4f",c:"#C4B5FD"} : {bg:"#F5F3FF",c:"#6D28D9"},
  "Pending Verification": dark ? {bg:"#3a2a08",c:"#FCD34D"} : {bg:"#FFFBEB",c:"#B45309"},
  "Cleared":              dark ? {bg:"#0d2d1a",c:"#6EE7B7"} : {bg:"#ECFDF5",c:"#065F46"},
  "Overdue":              dark ? {bg:"#3a0f0f",c:"#FCA5A5"} : {bg:"#FEF2F2",c:"#B91C1C"},
  "Returned":             dark ? {bg:"#3a0f0f",c:"#FCA5A5"} : {bg:"#FEF2F2",c:"#B91C1C"},
  "Active":               dark ? {bg:"#0d2d1a",c:"#6EE7B7"} : {bg:"#ECFDF5",c:"#065F46"},
  "Renewal Pending":      dark ? {bg:"#3a2a08",c:"#FCD34D"} : {bg:"#FFFBEB",c:"#B45309"},
  "Notice Sent":          dark ? {bg:"#3a2a08",c:"#FCD34D"} : {bg:"#FFFBEB",c:"#B45309"},
  "Pending":              dark ? {bg:"#3a2a08",c:"#FCD34D"} : {bg:"#FFFBEB",c:"#B45309"},
  "Transferred":          dark ? {bg:"#0d2d1a",c:"#6EE7B7"} : {bg:"#ECFDF5",c:"#065F46"},
  "Cash Paid":            dark ? {bg:"#0d2d1a",c:"#6EE7B7"} : {bg:"#ECFDF5",c:"#065F46"},
});

// ─── CSS ──────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#F2F4F8;--sf:#FFF;--sf2:#F5F6FA;--bd:#E8EAF0;--bd2:#CBD0DA;
  --tx:#0F1117;--tx2:#4B5563;--tx3:#9CA3AF;
  --ac:#4A6CF7;--acb:#EEF2FF;--act:#3B5BD6;
  --s0:0 1px 3px rgba(0,0,0,.06),0 1px 2px rgba(0,0,0,.04);
  --s1:0 4px 16px rgba(0,0,0,.07),0 1px 4px rgba(0,0,0,.04);
  --s2:0 8px 32px rgba(0,0,0,.10),0 2px 8px rgba(0,0,0,.05);
  --r:14px;--rs:10px;--sw:240px;--sc:64px;--th:60px;--bnh:68px;
  --fn:'Plus Jakarta Sans',sans-serif;--tr:.2s cubic-bezier(.4,0,.2,1);
}
[data-theme=dark]{
  --bg:#0F1117;--sf:#1A1D27;--sf2:#141620;--bd:#252836;--bd2:#323547;
  --tx:#F0F2F8;--tx2:#9CA3AF;--tx3:#6B7280;
  --ac:#6B8EFF;--acb:#1E2440;--act:#93B4FF;
  --s0:0 1px 3px rgba(0,0,0,.4);--s1:0 4px 16px rgba(0,0,0,.35);--s2:0 8px 32px rgba(0,0,0,.5);
}
html,body{height:100%;overflow:hidden}
body{font-family:var(--fn);background:var(--bg);color:var(--tx);-webkit-font-smoothing:antialiased;transition:background .2s,color .2s}
/* LAYOUT */
.wrap{position:fixed;inset:0;display:flex;flex-direction:column;background:var(--bg)}
.inner{display:flex;flex:1;overflow:hidden}
/* SIDEBAR */
.sb{width:var(--sw);height:100%;background:var(--sf);border-right:1px solid var(--bd);display:flex;flex-direction:column;flex-shrink:0;overflow:hidden;transition:width var(--tr);position:relative;z-index:20}
.sb.col{width:var(--sc)}
.sb-top{display:flex;align-items:center;gap:10px;padding:0 14px;height:var(--th);border-bottom:1px solid var(--bd);flex-shrink:0}
.logo-ic{width:34px;height:34px;background:var(--ac);border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
.logo-nm{font-size:15px;font-weight:800;color:var(--tx);letter-spacing:-.02em}
.logo-sb{font-size:9px;color:var(--tx3);text-transform:uppercase;letter-spacing:.06em}
.col-btn{position:absolute;top:50%;right:-13px;transform:translateY(-50%);width:26px;height:26px;background:var(--sf);border:1px solid var(--bd);border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--tx3);box-shadow:var(--s0);transition:all var(--tr);z-index:5}
.col-btn:hover{color:var(--ac);border-color:var(--ac)}
.sb-usr{display:flex;align-items:center;gap:9px;padding:10px 14px;border-bottom:1px solid var(--bd);flex-shrink:0;overflow:hidden}
.av{width:32px;height:32px;border-radius:50%;background:var(--acb);display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
.u-n{font-size:12px;font-weight:700;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.u-r{font-size:10px;color:var(--tx3)}
.sb-nav{flex:1;overflow-y:auto;overflow-x:hidden;padding:8px}
.sb-nav::-webkit-scrollbar{width:3px}
.sb-nav::-webkit-scrollbar-thumb{background:var(--bd2);border-radius:2px}
.ni{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:9px;cursor:pointer;margin-bottom:2px;transition:all var(--tr);white-space:nowrap}
.ni:hover{background:var(--sf2)}
.ni.on{background:var(--acb)}
.ni-ic{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;background:var(--sf2);transition:transform var(--tr)}
.ni:hover .ni-ic{transform:scale(1.06)}
.ni.on .ni-ic{background:var(--acb)}
.ni-lb{font-size:13px;font-weight:500;color:var(--tx2);flex:1}
.ni.on .ni-lb{color:var(--ac);font-weight:700}
.ni-bd{font-size:9px;font-weight:700;padding:2px 6px;border-radius:8px;background:#EF4444;color:#fff;flex-shrink:0}
.sb.col .logo-nm,.sb.col .logo-sb,.sb.col .u-n,.sb.col .u-r,.sb.col .ni-lb,.sb.col .ni-bd{display:none}
.sb.col .sb-usr,.sb.col .ni{justify-content:center}
.sb.col .sb-top{justify-content:center}
.sb-ft{padding:10px 14px;border-top:1px solid var(--bd);flex-shrink:0;font-size:9px;color:var(--tx3);font-weight:500}
.sb.col .sb-ft{display:none}
/* MAIN */
.main{flex:1;display:flex;flex-direction:column;overflow:hidden;min-width:0}
/* TOPBAR */
.tb{height:var(--th);background:var(--sf);border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;padding:0 22px;flex-shrink:0;gap:12px}
.tb-l{display:flex;align-items:center;gap:10px;min-width:0}
.tb-r{display:flex;align-items:center;gap:8px;flex-shrink:0}
.tb-title{font-size:19px;font-weight:800;color:var(--tx);letter-spacing:-.025em;white-space:nowrap}
.tb-date{font-size:11px;color:var(--tx3);font-weight:500}
.tb-unm{font-size:13px;font-weight:700;color:var(--tx);text-align:right;white-space:nowrap}
.tb-url{font-size:10px;color:var(--tx3);text-align:right}
.th-btn{width:34px;height:34px;border-radius:50%;border:1px solid var(--bd);background:var(--sf2);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;transition:all var(--tr);flex-shrink:0}
.th-btn:hover{border-color:var(--ac);background:var(--acb)}
.rl-sel{font-family:var(--fn);font-size:12px;font-weight:600;padding:6px 10px;border-radius:7px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx);cursor:pointer;outline:none;max-width:145px}
.rl-sel:focus{border-color:var(--ac)}
[data-theme=dark] .rl-sel option{background:#1A1D27;color:#F0F2F8}
/* CONTENT */
.ct{flex:1;overflow-y:auto;overflow-x:hidden;padding:22px}
.ct::-webkit-scrollbar{width:4px}
.ct::-webkit-scrollbar-thumb{background:var(--bd2);border-radius:2px}
/* BOTTOM NAV */
.bna{position:fixed;bottom:0;left:0;right:0;height:var(--bnh);background:var(--sf);border-top:1px solid var(--bd);display:none;align-items:center;overflow-x:auto;overflow-y:hidden;z-index:100;-webkit-overflow-scrolling:touch;padding:0 4px;box-shadow:0 -2px 12px rgba(0,0,0,.07)}
.bna::-webkit-scrollbar{display:none}
.bn-it{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 12px;min-width:64px;cursor:pointer;border-radius:10px;transition:all var(--tr);flex-shrink:0;position:relative}
.bn-it:hover{background:var(--sf2)}.bn-it.on{background:var(--acb)}
.bn-iw{position:relative}.bn-ic{font-size:21px;line-height:1}
.bn-dot{position:absolute;top:-3px;right:-5px;width:7px;height:7px;background:#EF4444;border-radius:50%;border:2px solid var(--sf)}
.bn-lb{font-size:10px;font-weight:600;color:var(--tx3);white-space:nowrap}.bn-it.on .bn-lb{color:var(--ac)}
@media(max-width:767px){.sb{display:none}.ct{padding:16px;padding-bottom:calc(16px + var(--bnh))}.bna{display:flex}.col-btn{display:none}}
/* PAGE HEADER */
.ph{margin-bottom:18px}.ph-t{font-size:23px;font-weight:800;color:var(--tx);letter-spacing:-.03em}.ph-s{font-size:12px;color:var(--tx3);margin-top:3px}
/* STATS */
.sg{display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:12px;margin-bottom:18px}
.sc{background:var(--sf);border-radius:var(--r);padding:14px 16px;display:flex;align-items:center;gap:12px;box-shadow:var(--s0);border:1px solid var(--bd);transition:all var(--tr)}
.sc:hover{box-shadow:var(--s1);transform:translateY(-1px)}.s-ic{width:48px;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0}
.s-lb{font-size:11px;color:var(--tx2);font-weight:500;margin-bottom:2px}.s-vl{font-size:21px;font-weight:800;color:var(--tx);letter-spacing:-.03em;line-height:1}.s-sb{font-size:11px;color:var(--tx3);margin-top:2px}
/* TASKS */
.tsk-card{background:var(--sf);border-radius:var(--r);border:1px solid var(--bd);box-shadow:var(--s0);margin-bottom:16px;overflow:hidden}
.tsk-hd{display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid var(--bd)}
.tsk-ht{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:800;color:var(--tx)}
.tsk-hb{font-size:9px;font-weight:700;padding:2px 7px;border-radius:8px;background:#EF4444;color:#fff}
.tsk-row{display:flex;align-items:flex-start;gap:10px;padding:11px 16px;border-top:1px solid var(--bd);transition:background var(--tr)}
.tsk-row:first-of-type{border-top:none}.tsk-row:hover{background:var(--sf2)}
.tsk-ck{width:18px;height:18px;border-radius:5px;border:2px solid var(--bd2);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px;cursor:pointer;transition:all var(--tr)}
.tsk-ck.done{background:var(--ac);border-color:var(--ac);color:#fff;font-size:10px}
.tsk-tx{flex:1;font-size:12.5px;font-weight:500;color:var(--tx);cursor:pointer;line-height:1.45}
.tsk-tx:hover{color:var(--ac);text-decoration:underline}
.tsk-row.done-r .tsk-tx{text-decoration:line-through;color:var(--tx3);cursor:default}
.tsk-row.done-r .tsk-tx:hover{text-decoration:line-through;color:var(--tx3)}
.pr-u{font-size:9px;font-weight:700;padding:2px 7px;border-radius:8px;background:#FEE2E2;color:#B91C1C;flex-shrink:0;margin-top:2px}
.pr-h{font-size:9px;font-weight:700;padding:2px 7px;border-radius:8px;background:#FFFBEB;color:#A16207;flex-shrink:0;margin-top:2px}
.pr-m{font-size:9px;font-weight:700;padding:2px 7px;border-radius:8px;background:#DBEAFE;color:#1E40AF;flex-shrink:0;margin-top:2px}
[data-theme=dark] .pr-u{background:#3a1010;color:#FCA5A5}[data-theme=dark] .pr-h{background:#3a2808;color:#FCD34D}[data-theme=dark] .pr-m{background:#1a2a45;color:#93C5FD}
/* ALERTS */
.al{border-radius:var(--rs);padding:11px 14px;margin-bottom:14px;font-size:12.5px;font-weight:500;display:flex;align-items:flex-start;gap:8px;border:1px solid}
.al-r{background:#FEF2F2;color:#991B1B;border-color:#FECACA}.al-a{background:#FFFBEB;color:#92400E;border-color:#FDE68A}.al-b{background:#EFF6FF;color:#1E40AF;border-color:#BFDBFE}
[data-theme=dark] .al-r{background:#2d1414;color:#FCA5A5;border-color:#7F1D1D}[data-theme=dark] .al-a{background:#2d2008;color:#FCD34D;border-color:#78350F}[data-theme=dark] .al-b{background:#111e35;color:#93C5FD;border-color:#1E3A6E}
/* CARD */
.card{background:var(--sf);border-radius:var(--r);border:1px solid var(--bd);box-shadow:var(--s0);overflow:hidden;margin-bottom:14px}
.card-h{padding:13px 16px;border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.card-t{font-size:14px;font-weight:800;color:var(--tx)}.card-a{font-size:12px;color:var(--ac);font-weight:600;cursor:pointer;white-space:nowrap}
/* TABLE */
.tbl{overflow-x:auto}
table{width:100%;border-collapse:collapse}thead tr{background:var(--sf2)}
th{text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--tx3);padding:9px 14px;white-space:nowrap;cursor:pointer;user-select:none;transition:color var(--tr)}
th:hover{color:var(--ac)}
td{padding:12px 14px;font-size:12.5px;color:var(--tx2);border-top:1px solid var(--bd);vertical-align:middle}
tr:hover td{background:var(--sf2);cursor:pointer}
.td-m{color:var(--tx);font-weight:600}.td-s{font-size:10px;color:var(--tx3);margin-top:2px}.td-a{font-weight:800;color:var(--tx);font-size:13px}
/* BADGE */
.bdg{display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;padding:3px 8px;border-radius:20px;white-space:nowrap}
.bdg::before{content:'●';font-size:7px}
/* BUTTONS */
.btn{font-family:var(--fn);font-size:11px;font-weight:700;padding:6px 12px;border-radius:7px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);cursor:pointer;transition:all var(--tr);white-space:nowrap}
.btn:hover{border-color:var(--bd2);color:var(--tx)}
.btn-p{background:var(--ac);color:#fff;border-color:var(--ac)}.btn-p:hover{opacity:.88;color:#fff}
.btn-d{background:#FEF2F2;color:#DC2626;border-color:#FECACA}.btn-d:hover{background:#FEE2E2}
.btn-g{background:#ECFDF5;color:#065F46;border-color:#A7F3D0}.btn-g:hover{background:#D1FAE5}
.btn-a{background:#FFFBEB;color:#B45309;border-color:#FDE68A}.btn-a:hover{background:#FEF3C7}
[data-theme=dark] .btn-d{background:#2d1414;color:#FCA5A5;border-color:#7F1D1D}
[data-theme=dark] .btn-g{background:#0d2d1a;color:#6EE7B7;border-color:#065F46}
[data-theme=dark] .btn-a{background:#2d2008;color:#FCD34D;border-color:#78350F}
/* 2COL */
.g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media(max-width:960px){.g2{grid-template-columns:1fr}}
/* PROP GRID */
.pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:14px}
.pc{background:var(--sf);border:1px solid var(--bd);border-radius:var(--r);padding:16px;box-shadow:var(--s0);cursor:pointer;transition:all var(--tr)}
.pc:hover{box-shadow:var(--s1);transform:translateY(-2px);border-color:var(--ac)}
.p-nm{font-size:15px;font-weight:800;color:var(--tx);letter-spacing:-.02em;margin-bottom:2px}
.p-ar{font-size:11px;color:var(--tx3);margin-bottom:12px}
.o-row{display:flex;justify-content:space-between;font-size:11px;color:var(--tx3);margin-bottom:4px;font-weight:500}
.o-bar{height:5px;background:var(--bd);border-radius:3px;overflow:hidden;margin-bottom:10px}
.o-fill{height:100%;border-radius:3px;background:linear-gradient(90deg,#4A6CF7,#7B91F9)}
.ow-tags{display:flex;gap:4px;flex-wrap:wrap}
.ow-tag{background:var(--sf2);border:1px solid var(--bd);border-radius:4px;padding:2px 6px;font-size:9px;font-weight:600;color:var(--tx2)}
/* TRANSFER ITEM */
.tr-it{display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--bd);transition:background var(--tr)}
.tr-it:first-child{border-top:none}.tr-it:hover{background:var(--sf2);cursor:pointer}
.tr-ic{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
.tr-m{font-size:13px;font-weight:600;color:var(--tx)}.tr-s{font-size:10px;color:var(--tx3);margin-top:1px}
.tr-am{font-size:14px;font-weight:800;color:var(--tx);text-align:right}.tr-du{font-size:10px;color:var(--tx3);text-align:right;margin-top:1px}
/* SORT ARROWS */
.sort-ic{font-size:10px;margin-left:3px;opacity:.5}.sort-ic.on{opacity:1;color:var(--ac)}
/* VIEW TOGGLE */
.vtog{display:flex;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;padding:3px;gap:2px}
.vtog-btn{font-size:11px;font-weight:600;padding:4px 10px;border-radius:6px;border:none;background:transparent;color:var(--tx3);cursor:pointer;transition:all var(--tr)}
.vtog-btn.on{background:var(--sf);color:var(--tx);box-shadow:var(--s0)}
/* MODAL OVERLAY */
.ovl{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:50;display:flex;align-items:center;justify-content:center;padding:20px}
/* CHEQUE DRAWER */
.drawer{position:fixed;top:0;right:0;width:420px;max-width:95vw;height:100%;background:var(--sf);border-left:1px solid var(--bd);box-shadow:var(--s2);z-index:60;display:flex;flex-direction:column;overflow:hidden;animation:slideIn .22s ease}
@keyframes slideIn{from{transform:translateX(100%)}to{transform:translateX(0)}}
.drw-hd{padding:16px 18px;border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;flex-shrink:0}
.drw-t{font-size:16px;font-weight:800;color:var(--tx)}.drw-x{width:30px;height:30px;border-radius:50%;border:1px solid var(--bd);background:var(--sf2);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--tx3)}
.drw-x:hover{border-color:var(--bd2);color:var(--tx)}.drw-bd{flex:1;overflow-y:auto;padding:16px 18px}
.drw-bd::-webkit-scrollbar{width:3px}.drw-bd::-webkit-scrollbar-thumb{background:var(--bd2);border-radius:2px}
.drw-ft{padding:14px 18px;border-top:1px solid var(--bd);display:flex;gap:8px;flex-shrink:0;flex-wrap:wrap}
.info-row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--bd);font-size:12.5px}
.info-row:last-child{border-bottom:none}.info-lb{color:var(--tx3);font-weight:500}.info-vl{color:var(--tx);font-weight:600;text-align:right}
.hist-item{font-size:11px;color:var(--tx3);padding:4px 0;border-bottom:1px solid var(--bd)}.hist-item:last-child{border-bottom:none}
.form-row{margin-bottom:12px}
.form-lb{font-size:11px;font-weight:700;color:var(--tx2);margin-bottom:4px;text-transform:uppercase;letter-spacing:.05em}
.form-in{width:100%;padding:8px 10px;border-radius:7px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx);font-family:var(--fn);font-size:12.5px;outline:none;transition:border-color var(--tr)}
.form-in:focus{border-color:var(--ac)}.form-in::placeholder{color:var(--tx3)}
.rad-row{display:flex;gap:8px;flex-wrap:wrap}
.rad-btn{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:7px;border:1px solid var(--bd);background:var(--sf2);cursor:pointer;font-size:12px;font-weight:600;color:var(--tx2);transition:all var(--tr)}
.rad-btn.on{border-color:var(--ac);background:var(--acb);color:var(--ac)}.rad-btn:hover{border-color:var(--bd2);color:var(--tx)}
.upload-zone{border:2px dashed var(--bd2);border-radius:9px;padding:20px;text-align:center;cursor:pointer;transition:all var(--tr);background:var(--sf2)}
.upload-zone:hover{border-color:var(--ac);background:var(--acb)}
.upload-preview{width:100%;max-height:140px;object-fit:cover;border-radius:7px;margin-top:8px}
.sect-hd{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--tx3);margin:14px 0 8px}
/* MODAL */
.modal{background:var(--sf);border-radius:var(--r);width:100%;max-width:480px;box-shadow:var(--s2);overflow:hidden;animation:fadeUp .2s ease}
@keyframes fadeUp{from{transform:translateY(16px);opacity:0}to{transform:translateY(0);opacity:1}}
.modal-h{padding:16px 18px;border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between}
.modal-t{font-size:15px;font-weight:800;color:var(--tx)}.modal-bd{padding:18px}.modal-ft{padding:14px 18px;border-top:1px solid var(--bd);display:flex;gap:8px;justify-content:flex-end}
/* CALENDAR */
.cal-wrap{display:flex;flex-direction:column;height:100%}
.cal-tb{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px}
.cal-nav{display:flex;align-items:center;gap:8px}
.cal-nav-btn{width:28px;height:28px;border-radius:50%;border:1px solid var(--bd);background:var(--sf2);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:13px;color:var(--tx2);transition:all var(--tr)}
.cal-nav-btn:hover{border-color:var(--ac);color:var(--ac)}
.cal-month{font-size:16px;font-weight:800;color:var(--tx);letter-spacing:-.02em}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:1px;background:var(--bd);border-radius:var(--r);overflow:hidden;border:1px solid var(--bd)}
.cal-dh{background:var(--sf2);padding:8px 0;text-align:center;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--tx3)}
.cal-dc{background:var(--sf);padding:6px 8px;min-height:80px;transition:background var(--tr);cursor:pointer;position:relative}
.cal-dc:hover{background:var(--sf2)}.cal-dc.today{background:var(--acb)}.cal-dc.other-m{opacity:.35}
.cal-dn{font-size:12px;font-weight:700;color:var(--tx2);margin-bottom:4px}.cal-dc.today .cal-dn{color:var(--ac)}
.cal-dot{font-size:10px;font-weight:600;padding:1px 5px;border-radius:4px;display:block;margin-bottom:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* WEEK VIEW */
.wk-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:8px}
.wk-col{background:var(--sf);border:1px solid var(--bd);border-radius:var(--rs);overflow:hidden}
.wk-hd{padding:8px;text-align:center;background:var(--sf2);border-bottom:1px solid var(--bd)}
.wk-date{font-size:12px;font-weight:700;color:var(--tx)}.wk-day{font-size:10px;color:var(--tx3)}
.wk-hd.today{background:var(--acb)}.wk-hd.today .wk-date{color:var(--ac)}
.wk-ev{padding:4px 6px;margin:4px;border-radius:5px;font-size:10px;font-weight:600;cursor:pointer}
/* DAY VIEW */
.day-ev{background:var(--sf);border:1px solid var(--bd);border-radius:var(--rs);padding:12px 14px;margin-bottom:8px;display:flex;align-items:flex-start;gap:10px;cursor:pointer;transition:all var(--tr)}
.day-ev:hover{box-shadow:var(--s1);border-color:var(--bd2)}
.day-ev-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;margin-top:3px}
.exp-row{display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap}
`;

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function Bdg({ s }) {
  const dark = useDark();
  const col = (SCOL(dark)[s] || SCOL(dark)["Upcoming"]);
  return <span className="bdg" style={{ background: col.bg, color: col.c }}>{s}</span>;
}
function PriBadge({ p }) {
  const c = { Urgent:"pr-u", High:"pr-h", Medium:"pr-m" }[p] || "pr-m";
  return <span className={c}>{p}</span>;
}
function Stat({ icon, ibg, label, value, sub }) {
  return (
    <div className="sc">
      <div className="s-ic" style={{ background: ibg }}>{icon}</div>
      <div style={{ flex:1, minWidth:0 }}>
        <div className="s-lb">{label}</div>
        <div className="s-vl">{value}</div>
        {sub && <div className="s-sb">{sub}</div>}
      </div>
    </div>
  );
}
function SortTh({ label, k, sort, setSort }) {
  const active = sort.k === k;
  const toggle = () => setSort(s => ({ k, d: s.k===k && s.d==="asc" ? "desc" : "asc" }));
  return (
    <th onClick={toggle}>
      {label}
      <span className={`sort-ic ${active?"on":""}`}>
        {active ? (sort.d==="asc" ? " ↑" : " ↓") : " ↕"}
      </span>
    </th>
  );
}
function VTog({ opts, val, set }) {
  return (
    <div className="vtog">
      {opts.map(o => <button key={o} className={`vtog-btn ${val===o?"on":""}`} onClick={()=>set(o)}>{o}</button>)}
    </div>
  );
}

// ─── TASKS WIDGET ─────────────────────────────────────────────────────────────
function TasksWidget({ role }) {
  const { setNav } = useNav();
  const [tasks, setTasks] = useState(() => ROLE_TASKS[role].map(t => ({ ...t, done:false })));
  useEffect(() => setTasks(ROLE_TASKS[role].map(t=>({...t,done:false}))), [role]);
  const toggle = (e, id) => { e.stopPropagation(); setTasks(ts => ts.map(t => t.id===id ? {...t, done:!t.done} : t)); };
  const pending = tasks.filter(t=>!t.done).length;
  return (
    <div className="tsk-card">
      <div className="tsk-hd">
        <span className="tsk-ht">📋 Today's Tasks {pending>0 && <span className="tsk-hb">{pending}</span>}</span>
        <span style={{fontSize:11,color:"var(--tx3)"}}>{tasks.filter(t=>t.done).length}/{tasks.length} done</span>
      </div>
      {tasks.map(t => (
        <div key={t.id} className={`tsk-row ${t.done?"done-r":""}`}>
          <div className={`tsk-ck ${t.done?"done":""}`} onClick={e => toggle(e, t.id)}>{t.done?"✓":""}</div>
          <span className="tsk-tx" onClick={() => !t.done && setNav(t.nav)}>{t.text}</span>
          <PriBadge p={t.pri} />
        </div>
      ))}
    </div>
  );
}

// ─── CHEQUE DRAWER ────────────────────────────────────────────────────────────
function ChequeDrawer({ cheque, role, onClose, onUpdate }) {
  const [mode, setMode] = useState(null); // null | "amend" | "cash" | "substitute" | "clear" | "return"
  const [newDate, setNewDate] = useState(cheque.due);
  const [note, setNote] = useState("");
  const [cashRef, setCashRef] = useState("");

  const canDeposit  = ["admin","accountant"].includes(role) && cheque.status === "Collected";
  const canClear    = ["admin","manager"].includes(role) && ["Deposited","Pending Verification"].includes(cheque.status);
  const canAmend    = ["admin","accountant","leasing"].includes(role) && ["Upcoming","Collected"].includes(cheque.status);
  const canSwapCash = ["admin","accountant","leasing"].includes(role) && ["Upcoming","Collected","Returned"].includes(cheque.status);
  const canWaive    = role === "manager" && cheque.status === "Returned" && cheque.penalty > 0 && !cheque.penaltyWaived;
  const canSub      = cheque.status === "Returned";
  const canCollect  = role === "leasing" && cheque.status === "Upcoming";

  const doAction = (action) => {
    const ts = new Date().toLocaleString("en-AE");
    let updates = {};
    if (action === "collect")  updates = { status:"Collected",    history:[...cheque.history, `Collected by Fatima — ${ts}`] };
    if (action === "deposit")  updates = { status:"Deposited",    history:[...cheque.history, `Deposited by ${role} — ${ts}`] };
    if (action === "clear")    updates = { status:"Cleared",      history:[...cheque.history, `Cleared by Omar — ${ts}`] };
    if (action === "return")   updates = { status:"Returned",     penalty:500, history:[...cheque.history, `Returned: ${note||"Insufficient funds"} — ${ts}. Bounce fee AED 500 applied.`] };
    if (action === "amend")    updates = { due:newDate,           history:[...cheque.history, `Date amended ${cheque.due} → ${newDate}: ${note} — ${ts}`] };
    if (action === "cash")     updates = { status:"Cash Paid",    history:[...cheque.history, `Switched to Cash — Ref: ${cashRef} — ${ts}`] };
    if (action === "substitute") updates = { status:"Cash Paid",  history:[...cheque.history, `Cash substitute received — Ref: ${cashRef} — ${ts}`] };
    if (action === "waive")    updates = { penaltyWaived:true,    history:[...cheque.history, `Bounce fee waived by Manager — ${ts}`] };
    onUpdate({ ...cheque, ...updates });
    setMode(null); setNote(""); setCashRef("");
  };

  return (
    <>
      <div className="ovl" style={{zIndex:55}} onClick={onClose}/>
      <div className="drawer">
        <div className="drw-hd">
          <div className="drw-t">{cheque.tenant}</div>
          <div className="drw-x" onClick={onClose}>✕</div>
        </div>
        <div className="drw-bd">
          <Bdg s={cheque.status} />
          <div style={{marginTop:12}}>
            <div className="info-row"><span className="info-lb">Cheque No.</span><span className="info-vl">{cheque.no}</span></div>
            <div className="info-row"><span className="info-lb">Unit</span><span className="info-vl">{cheque.unit} · {cheque.prop}</span></div>
            <div className="info-row"><span className="info-lb">Amount</span><span className="info-vl" style={{fontSize:15,fontWeight:800}}>{fmt(cheque.amount)}</span></div>
            <div className="info-row"><span className="info-lb">Due Date</span><span className="info-vl">{cheque.due}</span></div>
            <div className="info-row"><span className="info-lb">Bank Account</span><span className="info-vl">{cheque.bank}</span></div>
            {cheque.penalty > 0 && (
              <div className="info-row">
                <span className="info-lb">Bounce Fee</span>
                <span className="info-vl" style={{color: cheque.penaltyWaived ? "#15803D":"#DC2626"}}>
                  {cheque.penaltyWaived ? "WAIVED" : fmt(cheque.penalty)}
                </span>
              </div>
            )}
          </div>

          {/* Amend form */}
          {mode === "amend" && (
            <div style={{marginTop:14,padding:12,background:"var(--sf2)",borderRadius:8,border:"1px solid var(--bd)"}}>
              <div className="sect-hd">Amendment Details</div>
              <div className="form-row"><div className="form-lb">New Due Date</div><input type="date" className="form-in" value={newDate} onChange={e=>setNewDate(e.target.value)}/></div>
              <div className="form-row"><div className="form-lb">Reason / Note</div><input className="form-in" placeholder="e.g. Tenant requested 7-day delay" value={note} onChange={e=>setNote(e.target.value)}/></div>
              <div style={{display:"flex",gap:6}}>
                <button className="btn btn-p" onClick={()=>doAction("amend")} disabled={!note}>Confirm Amendment</button>
                <button className="btn" onClick={()=>setMode(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Cash substitute form */}
          {(mode === "cash" || mode === "substitute") && (
            <div style={{marginTop:14,padding:12,background:"var(--sf2)",borderRadius:8,border:"1px solid var(--bd)"}}>
              <div className="sect-hd">{mode==="cash"?"Switch to Cash Payment":"Cash Substitute"}</div>
              <div className="form-row"><div className="form-lb">Payment Reference</div><input className="form-in" placeholder="Cash receipt / transfer ref" value={cashRef} onChange={e=>setCashRef(e.target.value)}/></div>
              <div className="form-row"><div className="form-lb">Amount</div><input className="form-in" value={fmt(cheque.amount)} readOnly style={{opacity:.7}}/></div>
              <div style={{display:"flex",gap:6}}>
                <button className="btn btn-g" onClick={()=>doAction(mode)} disabled={!cashRef}>Confirm Cash</button>
                <button className="btn" onClick={()=>setMode(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Return form */}
          {mode === "return" && (
            <div style={{marginTop:14,padding:12,background:"var(--sf2)",borderRadius:8,border:"1px solid var(--bd)"}}>
              <div className="sect-hd">Mark as Returned</div>
              <div className="form-row"><div className="form-lb">Bank Return Reason</div><input className="form-in" placeholder="e.g. Insufficient funds / Account closed" value={note} onChange={e=>setNote(e.target.value)}/></div>
              <div style={{fontSize:12,color:"#DC2626",marginBottom:8}}>⚠ AED 500 bounce fee will be applied automatically.</div>
              <div style={{display:"flex",gap:6}}>
                <button className="btn btn-d" onClick={()=>doAction("return")}>Confirm Returned</button>
                <button className="btn" onClick={()=>setMode(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* History */}
          {cheque.history.length > 0 && (
            <div style={{marginTop:16}}>
              <div className="sect-hd">History</div>
              {cheque.history.map((h,i) => <div key={i} className="hist-item">{h}</div>)}
            </div>
          )}
        </div>

        <div className="drw-ft">
          {canCollect  && <button className="btn btn-p" onClick={()=>doAction("collect")}>Mark Collected</button>}
          {canDeposit  && <button className="btn btn-p" onClick={()=>doAction("deposit")}>Mark Deposited</button>}
          {canAmend    && mode!=="amend"  && <button className="btn btn-a" onClick={()=>setMode("amend")}>Amend Date</button>}
          {canSwapCash && mode!=="cash"   && cheque.status!=="Returned" && <button className="btn btn-a" onClick={()=>setMode("cash")}>Switch to Cash</button>}
          {canSub      && mode!=="substitute" && <button className="btn btn-g" onClick={()=>setMode("substitute")}>Cash Substitute</button>}
          {canClear    && mode!=="return"  && <button className="btn btn-g" onClick={()=>doAction("clear")}>✓ Mark Cleared</button>}
          {canClear    && mode!=="return"  && <button className="btn btn-d" onClick={()=>setMode("return")}>✕ Mark Returned</button>}
          {canWaive    && <button className="btn btn-a" onClick={()=>doAction("waive")}>Waive Penalty</button>}
        </div>
      </div>
    </>
  );
}

// ─── TRANSFER MODAL ───────────────────────────────────────────────────────────
function TransferModal({ transfer, onClose, onUpdate }) {
  const [method, setMethod] = useState(transfer.method || "bank");
  const [ref, setRef]       = useState(transfer.ref || "");
  const [note, setNote]     = useState(transfer.note || "");
  const [preview, setPreview] = useState(null);
  const fileRef = useRef();

  const handleFile = e => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = ev => setPreview(ev.target.result);
    reader.readAsDataURL(f);
  };

  const confirm = () => {
    onUpdate({ ...transfer, method, ref, note, status:"Transferred", slip:preview });
    onClose();
  };

  return (
    <div className="ovl">
      <div className="modal">
        <div className="modal-h">
          <div className="modal-t">Record Transfer</div>
          <div className="drw-x" onClick={onClose}>✕</div>
        </div>
        <div className="modal-bd">
          <div className="info-row"><span className="info-lb">To</span><span className="info-vl">{transfer.to}</span></div>
          <div className="info-row"><span className="info-lb">Property</span><span className="info-vl">{transfer.prop}</span></div>
          <div className="info-row"><span className="info-lb">Amount</span><span className="info-vl" style={{fontSize:16,fontWeight:800,color:"var(--ac)"}}>{fmt(transfer.amount)}</span></div>
          <div className="info-row" style={{marginBottom:12}}><span className="info-lb">Due Date</span><span className="info-vl">{transfer.due}</span></div>

          <div className="form-row">
            <div className="form-lb">Payment Method</div>
            <div className="rad-row">
              <div className={`rad-btn ${method==="bank"?"on":""}`} onClick={()=>setMethod("bank")}>🏦 Bank Transfer</div>
              <div className={`rad-btn ${method==="cheque"?"on":""}`} onClick={()=>setMethod("cheque")}>📄 Cheque</div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-lb">{method==="bank"?"Transfer Reference":"Cheque Number"}</div>
            <input className="form-in" placeholder={method==="bank"?"Bank ref / IBAN ref":"Cheque no."} value={ref} onChange={e=>setRef(e.target.value)}/>
          </div>

          <div className="form-row">
            <div className="form-lb">Upload {method==="bank"?"Transfer Slip":"Cheque Photo"}</div>
            <div className="upload-zone" onClick={()=>fileRef.current.click()}>
              {preview
                ? <img src={preview} alt="slip" className="upload-preview"/>
                : <div style={{fontSize:13,color:"var(--tx3)"}}>📎 Click to upload {method==="bank"?"transfer slip":"cheque photo"}</div>
              }
            </div>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{display:"none"}} onChange={handleFile}/>
          </div>

          <div className="form-row">
            <div className="form-lb">Notes</div>
            <input className="form-in" placeholder="Optional notes" value={note} onChange={e=>setNote(e.target.value)}/>
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-p" onClick={confirm} disabled={!ref}>Confirm Transfer</button>
        </div>
      </div>
    </div>
  );
}

// ─── CALENDAR VIEW ────────────────────────────────────────────────────────────
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS   = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

function buildEvents(cheques, role) {
  const evs = [];
  cheques.forEach(c => {
    if (["Cleared","Returned","Cash Paid"].includes(c.status) && c.due < "2025-03-01") return;
    evs.push({ date:c.due, label:`${c.no} — ${c.tenant}`, type:"cheque", color:"#8B5CF6", sub:`${fmt(c.amount)}`, status:c.status });
  });
  TENANTS_DATA.forEach(t => {
    if (t.daysLeft <= 90) evs.push({ date:t.leaseEnd, label:`Lease: ${t.name}`, type:"renewal", color:"#D97706", sub:`${t.daysLeft}d` });
  });
  initTransfers.forEach(t => {
    evs.push({ date:t.due, label:`Transfer → ${t.to}`, type:"transfer", color:"#EC4899", sub:fmt(t.amount) });
  });
  if (role === "manager" || role === "admin") {
    evs.push({ date:"2025-03-03", label:"RDSC Filing: Prime Retail", type:"court", color:"#EF4444", sub:"Notice period ends" });
  }
  return evs;
}

function CalendarView({ role, cheques }) {
  const [view,  setView]  = useState("Month");
  const [year,  setYear]  = useState(2025);
  const [month, setMonth] = useState(2); // 0-indexed, March
  const [expStart, setExpStart] = useState("2025-03-01");
  const [expEnd,   setExpEnd]   = useState("2025-03-31");

  const events = useMemo(() => buildEvents(cheques, role), [cheques, role]);

  const prevM = () => { if(month===0){setMonth(11);setYear(y=>y-1)}else setMonth(m=>m-1); };
  const nextM = () => { if(month===11){setMonth(0);setYear(y=>y+1)}else setMonth(m=>m+1); };

  const exportCSV = () => {
    const filtered = events.filter(e => e.date >= expStart && e.date <= expEnd);
    const rows = [["Date","Type","Label","Detail"]].concat(filtered.map(e=>[e.date,e.type,e.label,e.sub]));
    const csv  = rows.map(r=>r.join(",")).join("\n");
    const blob = new Blob([csv], {type:"text/csv"});
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href=url; a.download=`calendar_${expStart}_${expEnd}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // Build month grid
  const firstDay = new Date(year, month, 1);
  const startDow = (firstDay.getDay()+6)%7; // Mon-based
  const daysInM  = new Date(year, month+1, 0).getDate();
  const cells    = [];
  for (let i=0; i<startDow; i++) { const d=new Date(year,month,1-startDow+i); cells.push({date:d,cur:false}); }
  for (let d=1; d<=daysInM; d++) cells.push({date:new Date(year,month,d), cur:true});
  while(cells.length % 7 !== 0) { const last=cells[cells.length-1].date; cells.push({date:new Date(last.getFullYear(),last.getMonth(),last.getDate()+1),cur:false}); }

  const dStr = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const eventsOn = ds => events.filter(e => e.date === ds);

  // Week dates (Mon Mar 3 – Sun Mar 9)
  const weekDates = ["2025-03-03","2025-03-04","2025-03-05","2025-03-06","2025-03-07","2025-03-08","2025-03-09"];

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10}}>
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={prevM}>‹</button>
          <span className="cal-month">{MONTHS[month]} {year}</span>
          <button className="cal-nav-btn" onClick={nextM}>›</button>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
          <VTog opts={["Day","Week","Month"]} val={view} set={setView}/>
        </div>
      </div>

      {/* Export row */}
      <div className="exp-row">
        <span style={{fontSize:11,color:"var(--tx3)",fontWeight:700,textTransform:"uppercase",letterSpacing:".06em"}}>Export Report:</span>
        <input type="date" className="form-in" style={{width:140,padding:"5px 8px",fontSize:11}} value={expStart} onChange={e=>setExpStart(e.target.value)}/>
        <span style={{fontSize:11,color:"var(--tx3)"}}>→</span>
        <input type="date" className="form-in" style={{width:140,padding:"5px 8px",fontSize:11}} value={expEnd} onChange={e=>setExpEnd(e.target.value)}/>
        <button className="btn btn-p" style={{fontSize:11,padding:"5px 12px"}} onClick={exportCSV}>📥 Export CSV</button>
      </div>

      {/* MONTH VIEW */}
      {view === "Month" && (
        <div className="cal-grid">
          {DAYS.map(d => <div key={d} className="cal-dh">{d}</div>)}
          {cells.map((cell,i) => {
            const ds = dStr(cell.date);
            const evs = eventsOn(ds);
            return (
              <div key={i} className={`cal-dc ${!cell.cur?"other-m":""} ${ds===TODAY?"today":""}`}>
                <div className="cal-dn">{cell.date.getDate()}</div>
                {evs.slice(0,3).map((e,j) => (
                  <span key={j} className="cal-dot" style={{background:e.color+"22",color:e.color}}>● {e.label}</span>
                ))}
                {evs.length>3 && <span style={{fontSize:9,color:"var(--tx3)"}}>+{evs.length-3} more</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "Week" && (
        <div className="wk-grid">
          {weekDates.map((ds,i) => {
            const evs = eventsOn(ds);
            const d   = new Date(ds);
            return (
              <div key={ds} className="wk-col">
                <div className={`wk-hd ${ds===TODAY?"today":""}`}>
                  <div className="wk-date">{d.getDate()}</div>
                  <div className="wk-day">{DAYS[i]}</div>
                </div>
                <div style={{padding:4}}>
                  {evs.length===0 && <div style={{fontSize:10,color:"var(--tx3)",padding:"6px 4px"}}>—</div>}
                  {evs.map((e,j) => (
                    <div key={j} className="wk-ev" style={{background:e.color+"20",color:e.color}}>
                      {e.label}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAY VIEW */}
      {view === "Day" && (
        <div>
          <div style={{fontSize:14,fontWeight:700,color:"var(--tx)",marginBottom:12}}>Today — {TODAY}</div>
          {eventsOn(TODAY).length === 0 && <div style={{color:"var(--tx3)",fontSize:13}}>No events scheduled for today.</div>}
          {eventsOn(TODAY).map((e,i) => (
            <div key={i} className="day-ev">
              <div className="day-ev-dot" style={{background:e.color}}/>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:"var(--tx)"}}>{e.label}</div>
                <div style={{fontSize:11,color:"var(--tx3)",marginTop:2}}>{e.sub}</div>
                <span className="bdg" style={{background:e.color+"20",color:e.color,marginTop:4,display:"inline-flex"}}>{e.type}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── RENEWALS TABLE ───────────────────────────────────────────────────────────
function RenewalsTable({ tenants }) {
  const [sort, setSort] = useState({ k:"daysLeft", d:"asc" });
  const sorted = useMemo(() => [...tenants].sort((a,b) => {
    const av = a[sort.k], bv = b[sort.k];
    return sort.d==="asc" ? (av>bv?1:-1) : (av<bv?1:-1);
  }), [tenants, sort]);
  return (
    <div className="card">
      <div className="card-h"><span className="card-t">Lease Renewals</span></div>
      <div className="tbl"><table>
        <thead><tr>
          <SortTh label="Tenant"  k="name"     sort={sort} setSort={setSort}/>
          <SortTh label="Unit"    k="unit"     sort={sort} setSort={setSort}/>
          <SortTh label="Expiry"  k="leaseEnd" sort={sort} setSort={setSort}/>
          <SortTh label="Days Left" k="daysLeft" sort={sort} setSort={setSort}/>
          <SortTh label="Rent"    k="rent"     sort={sort} setSort={setSort}/>
          <th>Status</th>
        </tr></thead>
        <tbody>{sorted.map(t=>(
          <tr key={t.id}>
            <td className="td-m">{t.name}</td>
            <td style={{fontFamily:"monospace",fontSize:12}}>{t.unit}</td>
            <td>{t.leaseEnd}</td>
            <td><span style={{fontWeight:800,color:t.daysLeft<30?"#DC2626":t.daysLeft<60?"#D97706":"var(--tx2)"}}>{t.daysLeft}d</span></td>
            <td className="td-a">{fmt(t.rent)}</td>
            <td><Bdg s={t.status}/></td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}

// ─── CHEQUES TABLE ────────────────────────────────────────────────────────────
function ChequesTable({ cheques, setCheques, role, title, filter, showViewToggle }) {
  const [view, setView]     = useState("Day");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    let list = cheques.filter(filter || (()=>true));
    if (showViewToggle) {
      if (view==="Day")  list = list.filter(c => c.due === TODAY);
      if (view==="Week") list = list.filter(c => inRange(c.due, WEEK_START, WEEK_END));
    }
    return list;
  }, [cheques, filter, view, showViewToggle]);

  const updateCheque = updated => {
    setCheques(cs => cs.map(c => c.id===updated.id ? updated : c));
    setSelected(updated);
  };

  return (
    <>
      <div className="card">
        <div className="card-h">
          <span className="card-t">{title || "Cheques"}</span>
          {showViewToggle && <VTog opts={["Day","Week","All"]} val={view} set={setView}/>}
        </div>
        <div className="tbl"><table>
          <thead><tr><th>Tenant</th><th>Amount</th><th>Due</th><th>Cheque No.</th><th>Status</th></tr></thead>
          <tbody>
            {filtered.length===0 && <tr><td colSpan={5} style={{textAlign:"center",color:"var(--tx3)",padding:20}}>No cheques for {view==="Day"?"today":view==="Week"?"this week":"this selection"}.</td></tr>}
            {filtered.map(c=>(
              <tr key={c.id} onClick={()=>setSelected(c)}>
                <td><div className="td-m">{c.tenant}</div><div className="td-s">{c.unit} · {c.prop}</div></td>
                <td className="td-a">{fmt(c.amount)}</td>
                <td style={{fontSize:12}}>{c.due}</td>
                <td style={{fontFamily:"monospace",fontSize:12}}>{c.no}</td>
                <td><Bdg s={c.status}/></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      {selected && <ChequeDrawer cheque={selected} role={role} onClose={()=>setSelected(null)} onUpdate={updateCheque}/>}
    </>
  );
}

// ─── DASHBOARDS ───────────────────────────────────────────────────────────────
function Dashboard({ role, cheques, setCheques, transfers, setTransfers }) {
  const { nav } = useNav();
  const { setNav } = useNav();

  // Calendar
  if (nav === "calendar") return (
    <>
      <div className="ph"><div className="ph-t">Calendar</div><div className="ph-s">Events connected to your role</div></div>
      <CalendarView role={role} cheques={cheques}/>
    </>
  );
  if (nav === "reports") return (
    <>
      <div className="ph"><div className="ph-t">Reports</div><div className="ph-s">Export & scheduled reports</div></div>
      <div className="card" style={{padding:24,textAlign:"center",color:"var(--tx3)"}}>Report builder coming soon — use Calendar export for date-range exports.</div>
    </>
  );

  // OWNER TRANSFERS PAGE
  if (nav === "transfers") {
    const [selectedTr, setSelectedTr] = useState(null);
    const myT = transfers.filter(t => role==="owner" ? t.from==="Khalid" : true);
    return (
      <>
        <div className="ph"><div className="ph-t">Transfers</div><div className="ph-s">Owner income distributions</div></div>
        <div className="card">
          <div className="card-h"><span className="card-t">All Transfers</span></div>
          {myT.map(t => (
            <div className="tr-it" key={t.id} onClick={()=>t.status==="Pending"&&setSelectedTr(t)}>
              <div className="tr-ic" style={{background:t.status==="Transferred"?"#ECFDF5":"#FFFBEB"}}>{t.status==="Transferred"?"✅":"🔄"}</div>
              <div style={{flex:1,minWidth:0}}>
                <div className="tr-m">{t.from} → {t.to} · {t.prop}</div>
                <div className="tr-s">Due {t.due} · {t.method==="bank"?"Bank Transfer":"Cheque"} {t.ref&&`· Ref: ${t.ref}`}</div>
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontWeight:800,fontSize:14,color:"var(--tx)"}}>{fmt(t.amount)}</div>
                <Bdg s={t.status==="Transferred"?"Transferred":"Pending"}/>
              </div>
              {t.status==="Pending" && <button className="btn btn-p" style={{marginLeft:8}} onClick={e=>{e.stopPropagation();setSelectedTr(t);}}>Record</button>}
            </div>
          ))}
        </div>
        {selectedTr && (
          <TransferModal
            transfer={selectedTr}
            onClose={()=>setSelectedTr(null)}
            onUpdate={updated=>{setTransfers(ts=>ts.map(t=>t.id===updated.id?updated:t));setSelectedTr(null);}}
          />
        )}
      </>
    );
  }

  // RENEWALS PAGE
  if (nav === "renewals") return (
    <>
      <div className="ph"><div className="ph-t">Lease Renewals</div><div className="ph-s">Sorted by soonest expiry · click headers to re-sort</div></div>
      <RenewalsTable tenants={TENANTS_DATA}/>
    </>
  );

  // CHEQUES / COLLECTIONS / DEPOSITS / VERIFY PAGES
  if (["cheques","collections","deposits","verify"].includes(nav)) {
    const titles = { cheques:"All Cheques", collections:"Collection Queue", deposits:"Deposit Queue", verify:"Verification Queue" };
    const filters = {
      cheques:     ()=>true,
      collections: c=>["Upcoming","Collected","Overdue"].includes(c.status),
      deposits:    c=>c.status==="Collected",
      verify:      c=>["Deposited","Pending Verification"].includes(c.status),
    };
    return (
      <>
        <div className="ph"><div className="ph-t">{titles[nav]}</div><div className="ph-s">Click a row to view details and take action</div></div>
        <ChequesTable cheques={cheques} setCheques={setCheques} role={role} title={titles[nav]} filter={filters[nav]} showViewToggle={nav==="cheques"}/>
      </>
    );
  }

  // COURTS PAGE
  if (nav === "courts") return (
    <>
      <div className="ph"><div className="ph-t">Court Cases</div><div className="ph-s">RDSC — Rental Disputes Settlement Centre</div></div>
      <div className="card"><div className="tbl"><table>
        <thead><tr><th>Tenant</th><th>Property</th><th>Type</th><th>Claim</th><th>Status</th><th>Can File</th></tr></thead>
        <tbody><tr>
          <td className="td-m">Prime Retail<div className="td-s">Shop-07</div></td>
          <td>Al Majaz Tower</td><td>Rent Recovery</td>
          <td className="td-a">{fmt(22000)}</td>
          <td><Bdg s="Notice Sent"/></td>
          <td style={{fontWeight:700,color:"#DC2626"}}>2025-03-03 ← Today</td>
        </tr></tbody>
      </table></div></div>
    </>
  );

  // DASHBOARDS per role
  const tv = PROPS.reduce((s,p)=>s+p.value,0);
  const tu = PROPS.reduce((s,p)=>s+p.units,0);
  const to = PROPS.reduce((s,p)=>s+p.occupied,0);
  const ov = cheques.filter(c=>c.status==="Returned"||c.status==="Overdue");
  const todayCheques = cheques.filter(c=>c.due===TODAY);

  const dashMap = {
    admin: (
      <>
        <div className="ph"><div className="ph-t">Admin Dashboard</div><div className="ph-s">Monday, 3 March 2025</div></div>
        <TasksWidget role={role}/>
        <div className="al al-r">⚠️ {fmt(ov.reduce((s,c)=>s+c.amount,0))} overdue/returned — Prime Retail Ch#4412 needs resolution.</div>
        <div className="sg">
          <Stat icon="🏛" ibg="#EEF2FF" label="Properties"       value="3"              sub="Sharjah portfolio"/>
          <Stat icon="📊" ibg="#ECFDF5" label="Occupancy"        value={pct(to,tu)+"%"} sub={`${to}/${tu} units`}/>
          <Stat icon="💰" ibg="#F5F3FF" label="Portfolio Value"   value={fmt(tv)}        sub="Est. total"/>
          <Stat icon="💳" ibg="#FFFBEB" label="Cheques Today"     value={todayCheques.length} sub={`${fmt(todayCheques.reduce((s,c)=>s+c.amount,0))}`}/>
          <Stat icon="⚠️" ibg="#FEF2F2" label="Returned/Overdue"  value={ov.length}      sub="Action required"/>
          <Stat icon="🔄" ibg="#FDF2F8" label="Pending Transfers" value={transfers.filter(t=>t.status==="Pending").length} sub="Owner obligations"/>
        </div>
        <div className="g2">
          <ChequesTable cheques={cheques} setCheques={setCheques} role={role} title="Today's Cheques" showViewToggle/>
          <RenewalsTable tenants={TENANTS_DATA}/>
        </div>
      </>
    ),
    leasing: (
      <>
        <div className="ph"><div className="ph-t">Collection Dashboard</div><div className="ph-s">3 March 2025 · Click any cheque to take action</div></div>
        <TasksWidget role={role}/>
        <div className="al al-a">📋 Daily handoff report due at 17:00 — log all collected cheques.</div>
        <div className="sg">
          <Stat icon="💳" ibg="#F5F3FF" label="Collect Today" value={cheques.filter(c=>c.due===TODAY&&c.status==="Upcoming").length} sub={fmt(cheques.filter(c=>c.due===TODAY&&c.status==="Upcoming").reduce((s,c)=>s+c.amount,0))}/>
          <Stat icon="✅" ibg="#ECFDF5" label="Collected"     value={cheques.filter(c=>c.status==="Collected").length} sub="Ready for deposit"/>
          <Stat icon="⚠️" ibg="#FEF2F2" label="Returned"      value={cheques.filter(c=>c.status==="Returned").length} sub="Needs resolution"/>
          <Stat icon="🔁" ibg="#FFFBEB" label="Renewals Due"  value={TENANTS_DATA.filter(t=>t.daysLeft<=60).length} sub="Within 60 days"/>
        </div>
        <ChequesTable cheques={cheques} setCheques={setCheques} role={role} title="Today's Collection Queue" showViewToggle filter={c=>["Upcoming","Collected","Returned"].includes(c.status)}/>
        <RenewalsTable tenants={TENANTS_DATA}/>
      </>
    ),
    accountant: (
      <>
        <div className="ph"><div className="ph-t">Bank Run Prep</div><div className="ph-s">3 March 2025 · Click cheque to amend or switch to cash</div></div>
        <TasksWidget role={role}/>
        <div className="sg">
          <Stat icon="🏦" ibg="#F5F3FF" label="Ready to Deposit"   value={fmt(cheques.filter(c=>c.status==="Collected").reduce((s,c)=>s+c.amount,0))} sub={`${cheques.filter(c=>c.status==="Collected").length} cheques`}/>
          <Stat icon="⏳" ibg="#FFFBEB" label="Pending Verification" value={cheques.filter(c=>c.status==="Pending Verification").length} sub="Awaiting manager"/>
          <Stat icon="✅" ibg="#ECFDF5" label="Cleared This Week"   value={cheques.filter(c=>c.status==="Cleared").length} sub="All confirmed"/>
          <Stat icon="❌" ibg="#FEF2F2" label="Returned"            value={cheques.filter(c=>c.status==="Returned").length} sub="Action needed"/>
        </div>
        <ChequesTable cheques={cheques} setCheques={setCheques} role={role} title="Deposit Queue — Click to Act" filter={c=>["Collected","Deposited","Pending Verification","Returned"].includes(c.status)}/>
      </>
    ),
    manager: (
      <>
        <div className="ph"><div className="ph-t">Manager Dashboard</div><div className="ph-s">Verification · Legal · Approvals</div></div>
        <TasksWidget role={role}/>
        <div className="al al-b">⚠️ You are the account holder for Al Majaz Tower (ENBD ****4521). Verifications flagged for Admin audit.</div>
        <div className="sg">
          <Stat icon="✅" ibg="#ECFDF5" label="Verify Queue"     value={cheques.filter(c=>["Deposited","Pending Verification"].includes(c.status)).length} sub="Awaiting sign-off"/>
          <Stat icon="⚖️" ibg="#FEF2F2" label="Court Cases"      value="1" sub="Notice ends today"/>
          <Stat icon="🔄" ibg="#FDF2F8" label="Pending Transfers" value={transfers.filter(t=>t.status==="Pending").length} sub="Owner obligations"/>
          <Stat icon="💳" ibg="#FFFBEB" label="Returned Cheques"  value={cheques.filter(c=>c.status==="Returned").length} sub="Penalty review needed"/>
        </div>
        <ChequesTable cheques={cheques} setCheques={setCheques} role={role} title="Verification Queue — Click to Clear or Return" filter={c=>["Deposited","Pending Verification","Returned"].includes(c.status)}/>
      </>
    ),
    owner: (
      <>
        <div className="ph"><div className="ph-t">My Portfolio</div><div className="ph-s">Khalid Al-Rashid · View-only</div></div>
        <TasksWidget role={role}/>
        <div className="sg">
          <Stat icon="💰" ibg="#EEF2FF" label="My Asset Value"    value={fmt(PROPS.reduce((s,p)=>{const m=p.owners.find(o=>o.name==="Khalid");return m?s+(p.value*m.pct/100):s;},0))} sub="Ownership-weighted"/>
          <Stat icon="🔄" ibg="#FEF2F2" label="Transfers to Send" value={transfers.filter(t=>t.from==="Khalid"&&t.status==="Pending").length} sub={fmt(transfers.filter(t=>t.from==="Khalid"&&t.status==="Pending").reduce((s,t)=>s+t.amount,0))}/>
          <Stat icon="✅" ibg="#ECFDF5" label="Income This Month" value={fmt(142000)} sub="Cleared cheques"/>
          <Stat icon="⏳" ibg="#FFFBEB" label="Pending Clearance" value={fmt(45000)} sub="Awaiting manager"/>
        </div>
        <div className="card">
          <div className="card-h"><span className="card-t">My Properties</span></div>
          <div className="pg" style={{margin:0,padding:14,paddingTop:14}}>
            {PROPS.filter(p=>p.owners.some(o=>o.name==="Khalid")).map(p=>{
              const me=p.owners.find(o=>o.name==="Khalid");
              return (
                <div className="pc" key={p.id}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <span style={{fontSize:10,fontWeight:700,color:["var(--ac)"],background:"var(--acb)",padding:"2px 8px",borderRadius:20}}>{me.pct}% stake</span>
                    <span style={{fontSize:11,fontWeight:800,color:"#15803D"}}>+{fmt(p.value*me.pct/100)}</span>
                  </div>
                  <div className="p-nm">{p.name}</div>
                  <div className="p-ar">📍 {p.area}</div>
                  <div className="o-row"><span>Occupancy</span><span style={{fontWeight:800,color:"var(--tx)"}}>{pct(p.occupied,p.units)}%</span></div>
                  <div className="o-bar"><div className="o-fill" style={{width:pct(p.occupied,p.units)+"%"}}/></div>
                  <div style={{fontSize:10,color:"var(--tx3)"}}>{p.bank}</div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card">
          <div className="card-h"><span className="card-t">Transfers</span><span className="card-a" onClick={()=>setNav("transfers")}>Record transfer →</span></div>
          {transfers.filter(t=>t.from==="Khalid").map(t=>(
            <div className="tr-it" key={t.id} onClick={()=>setNav("transfers")}>
              <div className="tr-ic" style={{background:t.status==="Transferred"?"#ECFDF5":"#FFFBEB"}}>{t.status==="Transferred"?"✅":"🔄"}</div>
              <div style={{flex:1,minWidth:0}}>
                <div className="tr-m">To {t.to} · {t.prop}</div>
                <div className="tr-s">Due {t.due} · {t.method==="bank"?"Bank Transfer":"Cheque"}</div>
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontWeight:800,fontSize:13,color:"var(--tx)"}}>{fmt(t.amount)}</div>
                <Bdg s={t.status==="Transferred"?"Transferred":"Pending"}/>
              </div>
            </div>
          ))}
        </div>
      </>
    ),
  };

  return dashMap[role] || dashMap["admin"];
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────
function Sidebar({ role, nav, setNav, col, setCol }) {
  const r = ROLES.find(x=>x.id===role);
  return (
    <div className={`sb ${col?"col":""}`}>
      <div className="sb-top">
        <div className="logo-ic">🏠</div>
        <div style={{overflow:"hidden",whiteSpace:"nowrap"}}>
          <div className="logo-nm">Alwan</div>
          <div className="logo-sb">Property Mgmt</div>
        </div>
      </div>
      <button className="col-btn" onClick={()=>setCol(c=>!c)}>{col?"›":"‹"}</button>
      <div className="sb-usr">
        <div className="av">{r.icon}</div>
        <div style={{overflow:"hidden"}}>
          <div className="u-n">{r.user}</div>
          <div className="u-r">{r.sub}</div>
        </div>
      </div>
      <div className="sb-nav">
        {(NAV_ITEMS[role]||[]).map(item=>(
          <div key={item.id} className={`ni ${nav===item.id?"on":""}`} onClick={()=>setNav(item.id)} title={item.l}>
            <div className="ni-ic">{item.i}</div>
            <span className="ni-lb">{item.l}</span>
            {item.b&&<span className="ni-bd">{item.b}</span>}
          </div>
        ))}
      </div>
      <div className="sb-ft">DEMO · v3.2 · Schema Locked</div>
    </div>
  );
}

function BottomNav({ role, nav, setNav }) {
  return (
    <div className="bna">
      {(NAV_ITEMS[role]||[]).map(item=>(
        <div key={item.id} className={`bn-it ${nav===item.id?"on":""}`} onClick={()=>setNav(item.id)}>
          <div className="bn-iw"><span className="bn-ic">{item.i}</span>{item.b&&<span className="bn-dot"/>}</div>
          <span className="bn-lb">{item.l}</span>
        </div>
      ))}
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [role,      setRole]      = useState("admin");
  const [nav,       setNav]       = useState("dashboard");
  const [dark,      setDark]      = useState(false);
  const [col,       setCol]       = useState(false);
  const [cheques,   setCheques]   = useState(initCheques);
  const [transfers, setTransfers] = useState(initTransfers);

  useEffect(()=>setNav("dashboard"),[role]);

  const r        = ROLES.find(x=>x.id===role);
  const navItem  = (NAV_ITEMS[role]||[]).find(n=>n.id===nav);
  const navCtx   = { nav, setNav };

  return (
    <ThemeCtx.Provider value={dark}>
      <NavCtx.Provider value={navCtx}>
        <style>{CSS}</style>
        <BottomNav role={role} nav={nav} setNav={setNav}/>
        <div className="wrap" data-theme={dark?"dark":"light"}>
          <div className="inner">
            <Sidebar role={role} nav={nav} setNav={setNav} col={col} setCol={setCol}/>
            <div className="main">
              <div className="tb">
                <div className="tb-l">
                  <span className="tb-title">{navItem?.l||"Dashboard"}</span>
                  <span className="tb-date">Mon 3 Mar 2025</span>
                </div>
                <div className="tb-r">
                  <div><div className="tb-unm">{r.user}</div><div className="tb-url">{r.sub}</div></div>
                  <select className="rl-sel" value={role} onChange={e=>setRole(e.target.value)}>
                    {ROLES.map(x=><option key={x.id} value={x.id}>{x.icon} {x.label}</option>)}
                  </select>
                  <button className="th-btn" onClick={()=>setDark(d=>!d)}>{dark?"☀️":"🌙"}</button>
                </div>
              </div>
              <div className="ct">
                <Dashboard
                  role={role} nav={nav}
                  cheques={cheques} setCheques={setCheques}
                  transfers={transfers} setTransfers={setTransfers}
                />
              </div>
            </div>
          </div>
        </div>
      </NavCtx.Provider>
    </ThemeCtx.Provider>
  );
}
