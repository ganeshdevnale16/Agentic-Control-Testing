import DeChatbot from "./DeChatbot";

const PLATFORM = "https://www.figma.com/proto/XXTWaqp4Vl82lbR22SL9XW/FUTURE-OF-CONTROLS?node-id=301-1510&t=mj7wpfJNODnqaAK0-1";
const columns = [
  { key: "step", label: "Step", minWidth: 60 },
  { key: "what", label: "What happens", minWidth: 330 },
  { key: "need", label: "What I need from you", minWidth: 220 },
];

export const deWithRcmModule = {
  id: "de-with-rcm",
  mode: "with-rcm",
  Chat: DeChatbot,
  platformUrl: PLATFORM,
  menu: {
    title: "DE-With RCM",
    tagline: "Upload your RCM – I analyse it, you pick the controls, and I test the design of each on one walkthrough sample with annotated evidence",
    badge: "Design effectiveness · RCM provided",
    accent: "#0076A8",
  },
  welcome: {
    assistantName: "design effectiveness testing assistant",
    intro: (
      <>
        I read your <strong>risk and control matrix</strong>, analyse it – profile of the controls, RCM quality checks and a preliminary design read of every control – and let you choose the controls to test. For each
        control I take <strong>one walkthrough sample</strong>, ask for the evidence, test the design of every RCM test procedure and give you the conclusion, observations, report and Excel workpaper.
      </>
    ),
    summaryTable: {
      title: "How it works",
      columns,
      rows: [
        { step: "1", what: "Upload the RCM", need: "RCM in Excel or CSV (any layout)" },
        { step: "2", what: "I analyse the RCM – controls by sub-process, quality checks, assertion coverage, design read; view any control from the dropdown", need: "Nothing – watch the processing" },
        { step: "3", what: "Select the controls to test", need: "Tick the controls and press Proceed" },
        { step: "4", what: "I select one walkthrough sample per control and list the evidence needed", need: "Upload the evidence" },
        { step: "5", what: "I test the design of every test procedure, annotate the evidence and give you the conclusion, report and workpaper", need: "Nothing" },
      ],
    },
    closing: <div>Shall we start? Press Upload RCM, or try the flow with the sample Procure-to-Pay RCM.</div>,
  },
};

export const deWithoutRcmModule = {
  id: "de-without-rcm",
  mode: "without-rcm",
  Chat: DeChatbot,
  platformUrl: PLATFORM,
  menu: {
    title: "DE-Without RCM",
    tagline: "Builds the RCM from your SOP and walkthrough, then you pick the controls and I test their design on one walkthrough sample",
    badge: "Design effectiveness · Procure-to-Pay",
    accent: "#005587",
  },
  welcome: {
    assistantName: "design effectiveness testing assistant",
    intro: (
      <>
        I build the <strong>risk and control matrix</strong> for the process from its SOP and walkthrough – risks, control activities traced to the SOP, classification, assertions, test procedures and attributes. You then choose the
        controls to test; for each I take <strong>one walkthrough sample</strong>, ask for the evidence, test the design of every test procedure and write up the conclusion, observations, report and workpaper.
      </>
    ),
    summaryTable: {
      title: "How it works",
      columns,
      rows: [
        { step: "1", what: "Upload the SOP and the walkthrough", need: "SOP and walkthrough transcript or notes (PDF, Word, text)" },
        { step: "2", what: "I identify the risks and controls, agree the walkthrough to the SOP and generate the RCM", need: "Nothing – watch the processing" },
        { step: "3", what: "Select the controls to test", need: "Tick the controls and press Proceed" },
        { step: "4", what: "I select one walkthrough sample per control and list the evidence needed", need: "Upload the evidence" },
        { step: "5", what: "I test the design of every test procedure, annotate the evidence and give you the conclusion, report and workpaper", need: "Nothing" },
      ],
    },
    closing: <div>Shall we create the RCM? Press Create RCM, or try the whole flow with the demo files.</div>,
  },
};
