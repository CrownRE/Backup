// Unit records for 4 real properties.
// status: "Occupied" | "Vacant" | "Pending"
// floor: Floor designation (B1-B9, P1-P5, G, M, 1-99)

export const UNITS = [

  // ── A&S 1 G.2198 (p1) — 16 Industrial Yards ─────────────────────────────
  { id:"u01", propId:"p1", prop:"A&S 1 G.2198", no:"YD-01", type:"Yard", size:800,  expectedRent:120000, actualRent:120000, floor:"G", status:"Occupied", tenantId:"t1",  tenant:"Hamdan Industrial LLC",      serviceCharge:3000 },
  { id:"u02", propId:"p1", prop:"A&S 1 G.2198", no:"YD-02", type:"Yard", size:750,  expectedRent:104000, actualRent:104000, floor:"G", status:"Occupied", tenantId:"t2",  tenant:"Gulf Metal Works LLC",       serviceCharge:3000 },
  { id:"u03", propId:"p1", prop:"A&S 1 G.2198", no:"YD-03", type:"Yard", size:850,  expectedRent:128000, actualRent:128000, floor:"G", status:"Occupied", tenantId:"t3",  tenant:"Al Reem Trading LLC",        serviceCharge:3000 },
  { id:"u04", propId:"p1", prop:"A&S 1 G.2198", no:"YD-04", type:"Yard", size:700,  expectedRent:96000,  actualRent:null,   floor:"G", status:"Vacant",   tenantId:null,  tenant:null,                         serviceCharge:3000 },
  { id:"u05", propId:"p1", prop:"A&S 1 G.2198", no:"YD-05", type:"Yard", size:900,  expectedRent:140000, actualRent:140000, floor:"G", status:"Occupied", tenantId:"t4",  tenant:"Sharjah Cement Products LLC", serviceCharge:3000 },
  { id:"u06", propId:"p1", prop:"A&S 1 G.2198", no:"YD-06", type:"Yard", size:780,  expectedRent:112000, actualRent:112000, floor:"G", status:"Occupied", tenantId:"t5",  tenant:"Desert Steel LLC"           },
  { id:"u07", propId:"p1", prop:"A&S 1 G.2198", no:"YD-07", type:"Yard", size:820,  expectedRent:120000, actualRent:120000, floor:"G", status:"Occupied", tenantId:"t6",  tenant:"Al Noor Industries LLC"     },
  { id:"u08", propId:"p1", prop:"A&S 1 G.2198", no:"YD-08", type:"Yard", size:950,  expectedRent:148000, actualRent:148000, floor:"G", status:"Occupied", tenantId:"t7",  tenant:"Emirates Fabrication LLC"   },
  { id:"u09", propId:"p1", prop:"A&S 1 G.2198", no:"YD-09", type:"Yard", size:760,  expectedRent:108000, actualRent:null,   floor:"G", status:"Vacant",   tenantId:null,  tenant:null                         },
  { id:"u10", propId:"p1", prop:"A&S 1 G.2198", no:"YD-10", type:"Yard", size:830,  expectedRent:124000, actualRent:124000, floor:"G", status:"Occupied", tenantId:"t8",  tenant:"Gulf Construction LLC"      },
  { id:"u11", propId:"p1", prop:"A&S 1 G.2198", no:"YD-11", type:"Yard", size:880,  expectedRent:136000, actualRent:136000, floor:"G", status:"Occupied", tenantId:"t9",  tenant:"Al Masa Equipment LLC"      },
  { id:"u12", propId:"p1", prop:"A&S 1 G.2198", no:"YD-12", type:"Yard", size:750,  expectedRent:100000, actualRent:100000, floor:"G", status:"Occupied", tenantId:"t10", tenant:"Horizon Industrial LLC"      },
  { id:"u13", propId:"p1", prop:"A&S 1 G.2198", no:"YD-13", type:"Yard", size:800,  expectedRent:136000, actualRent:136000, floor:"G", status:"Occupied", tenantId:"t11", tenant:"Al Watani Contracting LLC"   },
  { id:"u14", propId:"p1", prop:"A&S 1 G.2198", no:"YD-14", type:"Yard", size:870,  expectedRent:132000, actualRent:null,   floor:"G", status:"Vacant",   tenantId:null,  tenant:null                         },
  { id:"u15", propId:"p1", prop:"A&S 1 G.2198", no:"YD-15", type:"Yard", size:900,  expectedRent:100000, actualRent:100000, floor:"G", status:"Occupied", tenantId:"t12", tenant:"Al Rawabi Materials LLC"     },
  { id:"u16", propId:"p1", prop:"A&S 1 G.2198", no:"YD-16", type:"Yard", size:820,  expectedRent:120000, actualRent:120000, floor:"G", status:"Occupied", tenantId:"t13", tenant:"Star Logistics LLC"          },

  // ── AR 3 G.10908 (p2) — 5 Industrial Yards ──────────────────────────────
  { id:"u17", propId:"p2", prop:"AR 3 G.10908", no:"YD-01", type:"Yard", size:1200, expectedRent:180000, actualRent:180000, floor:"G", status:"Occupied", tenantId:"t14", tenant:"Al Falak Heavy Industries LLC" },
  { id:"u18", propId:"p2", prop:"AR 3 G.10908", no:"YD-02", type:"Yard", size:1100, expectedRent:160000, actualRent:160000, floor:"G", status:"Occupied", tenantId:"t15", tenant:"Gulf Contracting Group LLC"    },
  { id:"u19", propId:"p2", prop:"AR 3 G.10908", no:"YD-03", type:"Yard", size:1050, expectedRent:150000, actualRent:null,   floor:"G", status:"Vacant",   tenantId:null,  tenant:null                            },
  { id:"u20", propId:"p2", prop:"AR 3 G.10908", no:"YD-04", type:"Yard", size:1150, expectedRent:148000, actualRent:148000, floor:"G", status:"Occupied", tenantId:"t16", tenant:"Arabian Steel Works LLC"       },
  { id:"u21", propId:"p2", prop:"AR 3 G.10908", no:"YD-05", type:"Yard", size:1250, expectedRent:188000, actualRent:188000, floor:"G", status:"Occupied", tenantId:"t17", tenant:"Eastern Fabrication LLC"       },

  // ── AY 1 G.81 (p3) — 16 Apartments + 5 Shops ────────────────────────────
  // Floor 1 Apartments
  { id:"u22", propId:"p3", prop:"AY 1 G.81", no:"AY1-101", type:"Apartment", size:900, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t18", tenant:"Mohammed Al-Farsi"    },
  { id:"u23", propId:"p3", prop:"AY 1 G.81", no:"AY1-102", type:"Apartment", size:850, expectedRent:34000, actualRent:34000, floor:"1", status:"Occupied", tenantId:"t19", tenant:"Fatima Al-Rashidi"    },
  { id:"u24", propId:"p3", prop:"AY 1 G.81", no:"AY1-103", type:"Apartment", size:920, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t20", tenant:"Ahmed Salim"           },
  { id:"u25", propId:"p3", prop:"AY 1 G.81", no:"AY1-104", type:"Apartment", size:880, expectedRent:34000, actualRent:34000, floor:"1", status:"Occupied", tenantId:"t21", tenant:"Mariam Hassan"         },
  { id:"u26", propId:"p3", prop:"AY 1 G.81", no:"AY1-105", type:"Apartment", size:870, expectedRent:34000, actualRent:34000, floor:"1", status:"Occupied", tenantId:"t22", tenant:"Khalid Yousuf"         },
  { id:"u27", propId:"p3", prop:"AY 1 G.81", no:"AY1-106", type:"Apartment", size:900, expectedRent:36000, actualRent:null,  floor:"1", status:"Vacant",   tenantId:null,  tenant:null                    },
  { id:"u28", propId:"p3", prop:"AY 1 G.81", no:"AY1-107", type:"Apartment", size:880, expectedRent:35000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t23", tenant:"Nasser Al-Ali"         },
  { id:"u29", propId:"p3", prop:"AY 1 G.81", no:"AY1-108", type:"Apartment", size:910, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t24", tenant:"Sara Al-Jabri"         },
  // Floor 2 Apartments
  { id:"u30", propId:"p3", prop:"AY 1 G.81", no:"AY1-201", type:"Apartment", size:950, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t25", tenant:"Omar Tariq"            },
  { id:"u31", propId:"p3", prop:"AY 1 G.81", no:"AY1-202", type:"Apartment", size:900, expectedRent:36000, actualRent:36000, floor:"2", status:"Occupied", tenantId:"t26", tenant:"Layla Qassim"          },
  { id:"u32", propId:"p3", prop:"AY 1 G.81", no:"AY1-203", type:"Apartment", size:920, expectedRent:36000, actualRent:36000, floor:"2", status:"Occupied", tenantId:"t27", tenant:"Rania Al-Nasser"       },
  { id:"u33", propId:"p3", prop:"AY 1 G.81", no:"AY1-204", type:"Apartment", size:880, expectedRent:34000, actualRent:34000, floor:"2", status:"Occupied", tenantId:"t28", tenant:"Jamal Ibrahim"         },
  { id:"u34", propId:"p3", prop:"AY 1 G.81", no:"AY1-205", type:"Apartment", size:940, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t29", tenant:"Hessa Al-Mansoori"     },
  { id:"u35", propId:"p3", prop:"AY 1 G.81", no:"AY1-206", type:"Apartment", size:900, expectedRent:36000, actualRent:36000, floor:"2", status:"Occupied", tenantId:"t30", tenant:"Saeed Al-Blooshi"      },
  { id:"u36", propId:"p3", prop:"AY 1 G.81", no:"AY1-207", type:"Apartment", size:910, expectedRent:36000, actualRent:null,  floor:"2", status:"Vacant",   tenantId:null,  tenant:null                    },
  { id:"u37", propId:"p3", prop:"AY 1 G.81", no:"AY1-208", type:"Apartment", size:950, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t31", tenant:"Ali Hassan"             },
  // Ground Floor Shops
  { id:"u38", propId:"p3", prop:"AY 1 G.81", no:"AY1-SH1", type:"Shop", size:450, expectedRent:72000, actualRent:72000, floor:"G", status:"Occupied", tenantId:"t32", tenant:"Al Baraka Market LLC"     },
  { id:"u39", propId:"p3", prop:"AY 1 G.81", no:"AY1-SH2", type:"Shop", size:480, expectedRent:76000, actualRent:76000, floor:"G", status:"Occupied", tenantId:"t33", tenant:"Noor Pharmacy LLC"         },
  { id:"u40", propId:"p3", prop:"AY 1 G.81", no:"AY1-SH3", type:"Shop", size:420, expectedRent:64000, actualRent:64000, floor:"G", status:"Occupied", tenantId:"t34", tenant:"City Laundry Services LLC" },
  { id:"u41", propId:"p3", prop:"AY 1 G.81", no:"AY1-SH4", type:"Shop", size:500, expectedRent:85000, actualRent:null,  floor:"G", status:"Vacant",   tenantId:null,  tenant:null                        },
  { id:"u42", propId:"p3", prop:"AY 1 G.81", no:"AY1-SH5", type:"Shop", size:460, expectedRent:74000, actualRent:74000, floor:"G", status:"Occupied", tenantId:"t35", tenant:"Gulf Electronics LLC"      },

  // ── SSL 6 G.805 (p4) — 16 Apartments + 5 Shops ───────────────────────────
  // Floor 1 Apartments
  { id:"u43", propId:"p4", prop:"SSL 6 G.805", no:"MT-101", type:"Apartment", size:900, expectedRent:38000, actualRent:38000, floor:"1", status:"Occupied", tenantId:"t36", tenant:"Hassan Al-Zaabi"      },
  { id:"u44", propId:"p4", prop:"SSL 6 G.805", no:"MT-102", type:"Apartment", size:880, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t37", tenant:"Maryam Jassim"        },
  { id:"u45", propId:"p4", prop:"SSL 6 G.805", no:"MT-103", type:"Apartment", size:920, expectedRent:38000, actualRent:38000, floor:"1", status:"Occupied", tenantId:"t38", tenant:"Yousuf Al-Balushi"    },
  { id:"u46", propId:"p4", prop:"SSL 6 G.805", no:"MT-104", type:"Apartment", size:870, expectedRent:35000, actualRent:null,  floor:"1", status:"Vacant",   tenantId:null,  tenant:null                    },
  { id:"u47", propId:"p4", prop:"SSL 6 G.805", no:"MT-105", type:"Apartment", size:900, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t39", tenant:"Amina Al-Hamad"       },
  { id:"u48", propId:"p4", prop:"SSL 6 G.805", no:"MT-106", type:"Apartment", size:950, expectedRent:38000, actualRent:38000, floor:"1", status:"Occupied", tenantId:"t40", tenant:"Tariq Mohammed"        },
  { id:"u49", propId:"p4", prop:"SSL 6 G.805", no:"MT-107", type:"Apartment", size:880, expectedRent:36000, actualRent:36000, floor:"1", status:"Occupied", tenantId:"t41", tenant:"Noura Al-Khatri"      },
  { id:"u50", propId:"p4", prop:"SSL 6 G.805", no:"MT-108", type:"Apartment", size:910, expectedRent:37000, actualRent:null,  floor:"1", status:"Vacant",   tenantId:null,  tenant:null                    },
  // Floor 2 Apartments
  { id:"u51", propId:"p4", prop:"SSL 6 G.805", no:"MT-201", type:"Apartment", size:950, expectedRent:40000, actualRent:40000, floor:"2", status:"Occupied", tenantId:"t42", tenant:"Ibrahim Rashid"        },
  { id:"u52", propId:"p4", prop:"SSL 6 G.805", no:"MT-202", type:"Apartment", size:900, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t43", tenant:"Salma Al-Nuaimi"       },
  { id:"u53", propId:"p4", prop:"SSL 6 G.805", no:"MT-203", type:"Apartment", size:920, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t44", tenant:"Faisal Al-Mazrouei"    },
  { id:"u54", propId:"p4", prop:"SSL 6 G.805", no:"MT-204", type:"Apartment", size:880, expectedRent:36000, actualRent:null,  floor:"2", status:"Vacant",   tenantId:null,  tenant:null                    },
  { id:"u55", propId:"p4", prop:"SSL 6 G.805", no:"MT-205", type:"Apartment", size:940, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t45", tenant:"Dalila Hassan"         },
  { id:"u56", propId:"p4", prop:"SSL 6 G.805", no:"MT-206", type:"Apartment", size:900, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t46", tenant:"Majid Al-Suwaidi"      },
  { id:"u57", propId:"p4", prop:"SSL 6 G.805", no:"MT-207", type:"Apartment", size:910, expectedRent:38000, actualRent:38000, floor:"2", status:"Occupied", tenantId:"t47", tenant:"Reem Al-Qasimi"        },
  { id:"u58", propId:"p4", prop:"SSL 6 G.805", no:"MT-208", type:"Apartment", size:950, expectedRent:40000, actualRent:40000, floor:"2", status:"Occupied", tenantId:"t48", tenant:"Zayed Al-Falasi"       },
  // Ground Floor Shops
  { id:"u59", propId:"p4", prop:"SSL 6 G.805", no:"MT-SH1", type:"Shop", size:480, expectedRent:80000, actualRent:80000, floor:"G", status:"Occupied", tenantId:"t49", tenant:"Al Maha Supermarket LLC" },
  { id:"u60", propId:"p4", prop:"SSL 6 G.805", no:"MT-SH2", type:"Shop", size:460, expectedRent:74000, actualRent:74000, floor:"G", status:"Occupied", tenantId:"t50", tenant:"Express Telecom LLC"      },
  { id:"u61", propId:"p4", prop:"SSL 6 G.805", no:"MT-SH3", type:"Shop", size:500, expectedRent:85000, actualRent:null,  floor:"G", status:"Vacant",   tenantId:null,  tenant:null                       },
  { id:"u62", propId:"p4", prop:"SSL 6 G.805", no:"MT-SH4", type:"Shop", size:450, expectedRent:72000, actualRent:72000, floor:"G", status:"Occupied", tenantId:"t51", tenant:"Zara Boutique LLC"        },
  { id:"u63", propId:"p4", prop:"SSL 6 G.805", no:"MT-SH5", type:"Shop", size:470, expectedRent:78000, actualRent:78000, floor:"G", status:"Occupied", tenantId:"t52", tenant:"Arabian Coffee LLC"       },
];
