// Demo files served from public/demo/de-ptp (Procure-to-Pay, fictitious client).
export const DEMO_DIR = "demo/de-ptp";
export const DEMO_RCM = "Sample_RCM_PTP.xlsx";
// Bump when a demo file changes so browsers do not reuse an old cached copy
export const DEMO_VERSION = "2026-12-14b";
export const DEMO_DOCS = ["P2P_SOP_Procure_to_Pay_v2.1.pdf", "P2P_Walkthrough_Notes_12-Nov-2026.pdf"];
export const COMPANY = "Avantika Industries Ltd";
// Walkthrough sample and evidence pack per control of the sample RCM
export const DEMO_EVIDENCE = {
  "P2P 01": {
    "sample": "PR-2026-04812",
    "file": "P2P-01_DE_Evidence.pdf"
  },
  "P2P 02": {
    "sample": "PR-2026-04830",
    "file": "P2P-02_DE_Evidence.pdf"
  },
  "P2P 03": {
    "sample": "PO-4500018221",
    "file": "P2P-03_DE_Evidence.pdf"
  },
  "P2P 04": {
    "sample": "PO-4500018305",
    "file": "P2P-04_DE_Evidence.pdf"
  },
  "P2P 05": {
    "sample": "Pending PR Report - Oct-2026",
    "file": "P2P-05_DE_Evidence.pdf"
  },
  "P2P 06": {
    "sample": "PO-4500018340",
    "file": "P2P-06_DE_Evidence.pdf"
  },
  "P2P 07": {
    "sample": "PO-4500018362",
    "file": "P2P-07_DE_Evidence.pdf"
  },
  "P2P 08": {
    "sample": "PO-4500018380",
    "file": "P2P-08_DE_Evidence.pdf"
  },
  "P2P 09": {
    "sample": "PO-4500018391",
    "file": "P2P-09_DE_Evidence.pdf"
  },
  "P2P 10": {
    "sample": "PO-4500018398",
    "file": "P2P-10_DE_Evidence.pdf"
  },
  "P2P 11": {
    "sample": "Vendor Report - Oct-2026",
    "file": "P2P-11_DE_Evidence.xlsx"
  },
  "P2P 12": {
    "sample": "PO-4500018405",
    "file": "P2P-12_DE_Evidence.pdf"
  },
  "P2P 13": {
    "sample": "GRN-7100045522",
    "file": "P2P-13_DE_Evidence.pdf"
  },
  "P2P 14": {
    "sample": "GRN-7100045560",
    "file": "P2P-14_DE_Evidence.pdf"
  },
  "P2P 15": {
    "sample": "GRN-7100045571",
    "file": "P2P-15_DE_Evidence.pdf"
  },
  "P2P 16": {
    "sample": "Responsibility listing - Define Receiving Options",
    "file": "P2P-16_DE_Evidence.xlsx"
  },
  "P2P 17": {
    "sample": "GRN-7100045590",
    "file": "P2P-17_DE_Evidence.pdf"
  },
  "P2P 18": {
    "sample": "Supplier change audit report - Sep-2026",
    "file": "P2P-18_DE_Evidence.pdf"
  },
  "P2P 19": {
    "sample": "MDM_USER2 change - V-10422",
    "file": "P2P-19_DE_Evidence.xlsx"
  },
  "P2P 20": {
    "sample": "Supplier creation attempt - AABCP4471K",
    "file": "P2P-20_DE_Evidence.pdf"
  },
  "P2P 21": {
    "sample": "PO-4500018415",
    "file": "P2P-21_DE_Evidence.pdf"
  },
  "P2P 22": {
    "sample": "Supplier V-12054",
    "file": "P2P-22_DE_Evidence.pdf"
  },
  "P2P 23": {
    "sample": "SRF-2026-0188",
    "file": "P2P-23_DE_Evidence.pdf"
  },
  "P2P 24": {
    "sample": "Contract expiry tracker - Oct-2026",
    "file": "P2P-24_DE_Evidence.pdf"
  }
};

// Attributes per test procedure (TP1, TP2 …) for the P2P controls. Used when an RCM for these
// controls has no Attributes column (e.g. the original RCM, or an old cached copy).
export const DEMO_ATTRIBUTES = {
 "P2P 01": [
  "1, 2",
  "2, 3",
  "2, 3",
  "1, 2, 3, 4, 5"
 ],
 "P2P 02": [
  "1, 2, 3, 4, 5",
  "1, 2, 3, 4, 5"
 ],
 "P2P 03": [
  "1, 2",
  "2, 3"
 ],
 "P2P 04": [
  "1, 2",
  "1, 2",
  "2, 3",
  "2, 3"
 ],
 "P2P 05": [
  "1, 2"
 ],
 "P2P 06": [
  "1, 2, 3, 4, 5",
  "1, 2, 3, 4, 5"
 ],
 "P2P 07": [
  "1, 2, 3, 4, 5",
  "1, 2, 3, 4, 5",
  "1, 2"
 ],
 "P2P 08": [
  "1, 2, 3, 4, 5",
  "1, 2"
 ],
 "P2P 09": [
  "1, 2",
  "1, 2",
  "1, 2, 3, 4, 5",
  "1, 2, 3, 4, 5"
 ],
 "P2P 10": [
  "1, 2, 3, 4, 5"
 ],
 "P2P 11": [
  "1, 2",
  "1, 2, 3, 4, 5"
 ],
 "P2P 12": [
  "1, 2, 3, 4, 5",
  "1, 2"
 ],
 "P2P 13": [
  "2, 3",
  "2, 3",
  "1, 2"
 ],
 "P2P 14": [
  "1, 2, 3, 4, 5",
  "1, 2"
 ],
 "P2P 15": [
  "1, 2, 3, 4, 5",
  "1, 2, 3, 4, 5"
 ],
 "P2P 16": [
  "1, 2, 4",
  "2, 3"
 ],
 "P2P 17": [
  "2, 3",
  "1, 2, 4"
 ],
 "P2P 18": [
  "1, 2, 3, 4, 5",
  "1, 2, 3"
 ],
 "P2P 19": [
  "1, 2, 4",
  "1, 2, 3, 4, 5"
 ],
 "P2P 20": [
  "1, 2, 3, 4, 5",
  "1, 2, 3"
 ],
 "P2P 21": [
  "1, 2, 3, 4, 5"
 ],
 "P2P 22": [
  "2, 3"
 ],
 "P2P 23": [
  "1, 2, 3, 4, 5",
  "2, 3"
 ],
 "P2P 24": [
  "1, 2, 3",
  "1, 2, 3"
 ]
};
