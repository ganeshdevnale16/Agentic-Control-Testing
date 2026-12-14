# Agentic Controls Testing – ITGC (SAP Password Configuration)

Same stack and UI as `Agentic-control-test-main`: React 19 + Vite 8 + Tailwind 4, lucide-react,
ExcelJS + file-saver (Excel download), SheetJS (reading extracts). Added: mammoth (.docx) and
pdf.js (.pdf) to read policy documents.

## Run
```bash
cd Frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Flow
1. **Policy document** – upload .docx / .pdf / .txt (or "Use demo policy"). The agent extracts every
   measurable requirement and maps it to the SAP profile parameter (A1..An). Behavioural rules are
   listed as "Manual test".
2. **Evidence source** – *Connect to SAP* (agent pulls table PAHI itself) or *Upload an extract*
   (Excel/CSV + the record count shown in SE16 + optional screenshots). A sample extract can be
   downloaded from the chat to try the manual path.
3. **Agent testing** – live checklist (pause/resume) with Pass / Exception / Note per step and a
   time-stamped activity log: connection, extraction, C&A (IPE), sample tie-out, attribute testing,
   evidence annotation.
4. **Results & report** – conclusion, KPIs, results per attribute with procedure / observation /
   conclusion narratives and annotated evidence, exceptions written as condition / criteria / cause /
   effect / recommendation. Downloads: full report (Print / Save as PDF) and Excel workpaper
   (Summary, Test Attributes, Testing, Exceptions, IPE C&A, Evidence images, Audit Trail,
   Processing Log, Population).

## Where things live
| Path | What |
|---|---|
| `src/Chatbot.jsx` | Conversation flow (stages: policy → source → testing → done) and Q&A |
| `src/engine/policyParser.js` | Policy text → test attributes |
| `src/engine/testEngine.js` | C&A, sample, per-instance tests, narratives, exceptions, conclusion |
| `src/engine/sapConnector.js` | **Simulated** SAP connector (PAHI, 2 instances) |
| `src/engine/fileReaders.js` | .docx / .pdf / .txt policy and Excel/CSV extract readers |
| `src/engine/evidenceAnnotator.js` | SE16-style annotated evidence images |
| `src/modules/itgc-password/data/` | Control context, demo policy, SAP parameter knowledge base |
| `src/components/` | Navbar, ModuleMenu, Sidebar, ProcessChecklist, ResultsDashboard, ReportView… |
| `src/utils/exportExcel.js` | Excel workpaper |

## Connecting a real SAP system
The SAP option currently returns simulated data. To go live, replace `generatePahiExtract()`,
`screenRecordCount()` and `requery()` in `src/engine/sapConnector.js` with calls to a backend that
reads PAHI via RFC_READ_TABLE (or OData) using a read-only service account, returning rows in the
same shape: `{ host, system, date, state, param, value }`. Never call SAP directly from the browser.

## Testing logic notes
- Every application server instance is tested; an attribute fails if any instance fails.
- A value of 0 for expiry / lock / idle / auto-logout parameters disables the check and is an exception.
- Parameters missing from the active population are exceptions (kernel default must be confirmed in RZ11).
- In manual mode, checks that need system access are marked "Not performed", not "Agreed".

---

# Module 2 – ITGC Change Management (demo)

Opens from the module menu. Deloitte theme (black / Deloitte green #86BC25, Open Sans) is applied app-wide.

## Terminology
| Term | Meaning / source |
|---|---|
| SNOW change request | ServiceNow change record (CHG…) – requestor, assignee, state, justification, change tasks, approvals, back-out plan |
| Solman request | SAP Solution Manager (ChaRM) request (6… / 7…) linked to the SNOW change request |
| Transport request | SAP transport (CIDK…) – E070 / STMS |
| Developer / Implementer | Transport owner / user who imported the transport into production |
| Change types | **Normal**, **Standard (pre-approved)**, **Emergency** – per the client change policy; each has its own criteria |

## Flow (Tester view)
1. **RCM** – upload the Risk & Control Matrix; the tool shows a Control Summary (ID, objective, risk, description, nature, frequency – event based, key, owner, systems, testing method, test approach) and the **testing criteria by change type**.
2. **Population** – **Pull from ACTT** (IPE passed on reliance on the ACTT population) or **Upload manually** (full IPE: 11 checks). Change type is mapped to every transport from the SNOW change request extract.
3. **Samples** – upload a Selected Samples file, or select per the client sampling methodology (`SAMPLING` in `data/demo.js`): random, stratified by change type, at least 2 per type.
4. **Evidence** – SNOW change request records, test evidence and approval evidence by change type; every sample is tested against attributes A1–A5 using only the criteria for its change type.
   - A1 Change request raised & justified · A2 Tested before deployment · A3 Test results evidenced · A4 Authorised for deployment (incl. back-out plan) · A5 Segregation of duties
   - **N/A** is used where the change type does not need testing (e.g. a standard catalogue item); the reason is recorded.
5. **Results** – verdict, test procedures performed, per-sample results, attribute summary (√ / X / N/A / NT), exceptions, improvement opportunities, annotated evidence preview,
   an exception summary with one bullet per sample, and **Review**.

## Reviewer and control owner workflow
Three tabs at the top of the module: **Tester view**, **Reviewer view**, **Control owner view** (red badges show what is waiting).

1. **Tester** finishes testing and clicks **Send to reviewer**.
2. **Reviewer view** – shows the verdict, KPIs and the exception summary (one bullet per sample). The reviewer **approves**, or **rejects**.
   A rejection needs (a) the **phase where the issue is** – RCM, Population & IPE, Samples, or Evidence & testing – and (b) an observation.
3. **Control owner is notified** in both cases (badge on the owner tab + message in the tester chat).
   - Approved → notification card, owner acknowledges. Work paper can be downloaded as final.
   - Rejected → owner **accepts** or **rejects** the observation, adds notes and reference documents.
4. **Owner accepts** → the tester chat shows it and testing restarts **from the phase the reviewer flagged** (not from evidence), keeping the full chat history:
   - RCM → upload RCM again → population → samples → evidence → testing
   - Population & IPE → choose / upload population again → samples → evidence → testing
   - Samples → select samples again → evidence → testing
   - Evidence & testing → upload evidence (or re-test with the owner's documents) → testing
5. **Owner rejects** → no re-test. The reason and documents are shown to the reviewer in the Reviewer view (review history) and the results come back to the reviewer to review again.

## Work paper (own format)
Summary (engagement details, **test procedures performed** – testing method, IPE, population, sampling, number of samples, attributes, conclusion –
and a one-line exception summary per sample) · RCM & Attributes (incl. criteria by change type and attribute summary) · Population & IPE (incl. change type split) ·
Sample Testing · Evidence (3 annotated screenshots per sample: SNOW change request, SNOW change tasks & approvals, STMS import history) · Exceptions · Improvement Opportunities · Review Log
(reviewer decision, **phase flagged**, observation, owner response, notes, reference documents).

This is a scripted demo: any uploaded file gives the same result. Round 2 tests the sample that was missing evidence in round 1.

## Where things live
| Path | What |
|---|---|
| `src/modules/itgc-change/data/demo.js` | All demo values – RCM, attributes, population, IPE, samples (round 1 and 2), improvements |
| `src/modules/itgc-change/ChangeChatbot.jsx` | Conversation flow, send-to-reviewer, review decision, owner response, restart-from-phase |
| `src/modules/itgc-change/components.jsx` | Choice cards, KPI strip, banners, Reviewer panel, Owner panel, view tabs, `PHASES` |
| `src/modules/itgc-change/evidenceImages.js` | Annotated evidence screenshots (canvas) |
| `src/modules/itgc-change/exportWorkpaper.js` | Work paper (Excel) |

---

# Module 3 – Non-FS Control Testing: Vendor bank-detail change (P2P-04) – test of design

Flow: **1** upload the **SOP and the walkthrough** (only these two) → **2** walkthrough checked against the SOP, RCM and
test-of-design plan generated → **3** upload evidence → **4** test of design, observations, report and workpaper.

**RCM download** is in the client's format (same as the NFS-02 RCM extract: title lines, then one row per control).

**Scripted demo:** whatever files are uploaded, the tool reads the predefined files from the *Design Testing Evidence Pack v3*
(`public/demo/nfs`), so the result is always the same and matches WP-P2P-04-TOD.

## What it tests (aligned to WP-P2P-04-TOD)
Ten design attributes, each concluded Pass / Deficiency / Partial with tick marks (✓ ✗ ◐, T = corroborated in the transcript):
A1 Risk linkage · A2 Policy governance · A3 Ownership and authority · A4 Precision and criteria · A5 Frequency and timing ·
A6 System alignment · A7 Segregation of duties · A8 Information used (IPE) · A9 Exceptions and escalation · A10 Evidence of performance.
43 annotations A{n}-{k} point to the exact text (PDF page) or cells (Excel range) – same refs, locations and highlights as the template.

## Demo files (`public/demo/nfs`, from the evidence pack)
| Ref | File | Step |
|---|---|---|
| NFS-01 | SOP-FIN-012 v3.0 | 1 |
| NFS-06 | Walkthrough transcript 14-Oct-2026 | 1 |
| NFS-02 | Existing RCM extract – P2P-04 | 3 |
| NFS-03 | SAP sensitive fields, user access (SUIM), F110 calendar | 3 |
| NFS-04 | VCRF VCR-2026-0389 | 3 |
| NFS-05 | Weekly change report W38 with sign-off | 3 |
| NFS-07 | Cancelled cheque (VCRF attachment 2) | 3 |
| `Annotated_Evidence/` | The pack's annotated copies, zipped with the workpaper | – |

## Workpaper – downloaded as a zip: WP-P2P-04-TOD_Design_Test_Workpaper.xlsx + Annotated_Evidence folder
Cover · Legend · ToD Testing · Walkthrough Trace · Annotation Index (links to the annotated copy) · Observations (O1–O5, draft for
management response) · Review & Sign-off · **Exception Summary** (one point per attribute) (reviewer-agent notes RN-1… and human sign-off fields) · **Annotated Evidence** (each
source page / sheet with highlights and A{n}-{k} tags, coloured by result) · RCM, evidence inputs and processing log.

## Code
| Path | What |
|---|---|
| `engine/transcriptParser.js` | Reads the walkthrough transcript (time stamp, speaker, page) |
| `engine/evidenceParser.js` | VCRF (document check, sender), cancelled cheque, Excel evidence |
| `engine/rcmBuilder.js` | RCM, preliminary design read, A1–A10 test-of-design plan |
| `engine/testEngine.js` | Test of design, annotations, walkthrough trace, observations, review notes |
| `annotate.js` | Draws the annotated evidence (PDF pages via pdf.js, Excel ranges) |
| `exportNfs.js` | RCM download and the WP-…-TOD workpaper |

---

# Modules 5 & 6 – Design effectiveness (DE-With RCM / DE-Without RCM)

Both live in `src/modules/de-common/` and share one engine and chat flow (`DeChatbot.jsx`, switched by `mode`).

| Step | DE-With RCM | DE-Without RCM |
|---|---|---|
| 1 | Upload the RCM (Excel/CSV, any layout) | Upload the SOP and the walkthrough |
| 2 | RCM analysis: controls by sub-process, RCM quality checks, assertion coverage, design read per control, **dropdown to view any control** | RCM generated from the SOP + walkthrough (processing shown step by step; each control traced to its SOP clause). Demo: the shared Procure-to-Pay RCM is the RCM produced |
| 3 | Select controls with check boxes (search, sub-process filter, "Select key controls", *Details* per row) | same |
| 4 | Sample: always **1 walkthrough sample per control** (auto-selected) + evidence requested per test attribute | same |
| 5 | Evidence read (PDF/Word/Excel/CSV/text), linked to its control by ID in file name or content; every RCM test attribute concluded Pass / Partial / Deficiency / Not tested with annotations (file, page/line or sheet/row); conclusion, observations, report (print/PDF) and Excel workpaper | same |

Demo files: `public/demo/de-ptp/` – `Sample_RCM_PTP.xlsx`, P2P SOP and walkthrough notes, and one evidence pack per control
(`evidence/P2P-xx_DE_Evidence.*`). Designed exceptions: P2P 01, 11, 16, 18 (deficient), P2P 05, 24 (partial).

RCM columns used for testing: **Test Procedure** (steps numbered `TP1.`, `TP2.` … or `1.`, `2.` …) and **Attributes**
(attributes per test procedure, e.g. `TP1-1, 2  TP2-2, 3  TP4-1, 2, 3, 4, 5`). An older RCM with a "Test Attributes"
column still loads. In the tool every step is shown as TP1, TP2 … in a Test procedure | Attributes table.

| Path | What |
|---|---|
| `engine/rcmParser.js` | Finds the RCM header row and maps columns by header text; splits test attributes |
| `engine/rcmAnalysis.js` | KPIs, sub-process profile, RCM quality checks, assertion coverage, design flags, attribute labels |
| `engine/planning.js` | Evidence request per attribute, sample per control, SOP-clause mapping and RCM-generation processing |
| `engine/deTest.js` | Test of design per control (sections "Attribute n" or keyword match), annotations, observations, summary |
| `engine/deReaders.js` | Evidence readers keeping page/line or sheet/row locations; links files to controls |
| `exportDe.js` | RCM / analysis download and the DE workpaper |

## Module URLs and embedding
Each module has its own URL (hash routing, works on GitHub Pages):

```
https://<host>/<repo>/#/de-with-rcm
https://<host>/<repo>/#/de-without-rcm
https://<host>/<repo>/#/nfs-vendor-bank        (and itgc-change, itgc-password, fs-credit-sanction)
```

Add `?embed=1` to hide the top bar and the "All modules" link, e.g. in an iframe:

```html
<iframe src="https://<host>/<repo>/#/de-with-rcm?embed=1" style="width:100%;height:900px;border:0"></iframe>
```

`?module=de-with-rcm&embed=1` (query string instead of hash) works too.

## Standalone links (only module 5 or 6, no way back to the menu)

Two extra pages are built next to `index.html`:

```
https://<host>/<repo>/de-with-rcm.html
https://<host>/<repo>/de-without-rcm.html
```

Each page loads only its own module – no module menu, no "All modules" link, the logo does nothing and
changing the URL hash cannot open another module. Add `?embed=1` to also hide the top bar
(e.g. `de-with-rcm.html?embed=1` inside an iframe). The full app with all modules (`index.html`) is unchanged.
Files: `de-with-rcm.html`, `de-without-rcm.html`, `src/standalone.jsx`, inputs in `vite.config.js`.
