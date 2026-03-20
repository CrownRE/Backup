/**
 * Property Documents Data
 * Tracks documents associated with properties
 */

export const PROPERTY_DOCUMENTS = [
  // Property p1 documents
  {
    id: "doc1",
    propertyId: "p1",
    name: "Site Plan",
    type: "Map",
    fileUrl: "/docs/p1-siteplan.pdf",
    uploadDate: "2024-01-10",
  },
  {
    id: "doc2",
    propertyId: "p1",
    name: "Title Deed",
    type: "Title Deed",
    fileUrl: "/docs/p1-deed.pdf",
    uploadDate: "2023-12-01",
  },
  {
    id: "doc3",
    propertyId: "p1",
    name: "Building Certificate",
    type: "Building Certificate",
    fileUrl: "/docs/p1-building-cert.pdf",
    uploadDate: "2024-02-15",
  },
  {
    id: "doc4",
    propertyId: "p1",
    name: "Construction Plan",
    type: "Construction Documents",
    fileUrl: "/docs/p1-construction.pdf",
    uploadDate: "2024-01-20",
  },
  {
    id: "doc5",
    propertyId: "p1",
    name: "Financial Study 2024",
    type: "Financial Study",
    fileUrl: "/docs/p1-financial-study.pdf",
    uploadDate: "2024-01-05",
  },

  // Property p2 documents
  {
    id: "doc6",
    propertyId: "p2",
    name: "Site Plan",
    type: "Map",
    fileUrl: "/docs/p2-siteplan.pdf",
    uploadDate: "2023-12-15",
  },
  {
    id: "doc7",
    propertyId: "p2",
    name: "Title Deed",
    type: "Title Deed",
    fileUrl: "/docs/p2-deed.pdf",
    uploadDate: "2023-11-20",
  },
  {
    id: "doc8",
    propertyId: "p2",
    name: "Renovation Plans",
    type: "Proposed Designs",
    fileUrl: "/docs/p2-renovation.pdf",
    uploadDate: "2024-02-01",
  },

  // Property p3 documents
  {
    id: "doc9",
    propertyId: "p3",
    name: "Site Plan",
    type: "Map",
    fileUrl: "/docs/p3-siteplan.pdf",
    uploadDate: "2023-12-01",
  },
  {
    id: "doc10",
    propertyId: "p3",
    name: "Title Deed",
    type: "Title Deed",
    fileUrl: "/docs/p3-deed.pdf",
    uploadDate: "2023-10-15",
  },
  {
    id: "doc11",
    propertyId: "p3",
    name: "Building Certificate",
    type: "Building Certificate",
    fileUrl: "/docs/p3-building-cert.pdf",
    uploadDate: "2024-01-10",
  },
  {
    id: "doc12",
    propertyId: "p3",
    name: "Construction Costs",
    type: "Financial Bills / Construction Costs",
    fileUrl: "/docs/p3-construction-costs.pdf",
    uploadDate: "2024-01-25",
  },

  // Property p4 documents
  {
    id: "doc13",
    propertyId: "p4",
    name: "Site Plan",
    type: "Map",
    fileUrl: "/docs/p4-siteplan.pdf",
    uploadDate: "2023-11-01",
  },
  {
    id: "doc14",
    propertyId: "p4",
    name: "Title Deed",
    type: "Title Deed",
    fileUrl: "/docs/p4-deed.pdf",
    uploadDate: "2023-09-15",
  },
  {
    id: "doc15",
    propertyId: "p4",
    name: "Building Certificate",
    type: "Building Certificate",
    fileUrl: "/docs/p4-building-cert.pdf",
    uploadDate: "2024-02-01",
  },
];

export const DOCUMENT_TYPES = [
  "Map / Site Plan",
  "Title Deed",
  "Building Certificate",
  "Construction Documents",
  "Proposed Designs",
  "Financial Study",
  "Financial Bills / Construction Costs",
  "Other",
];
