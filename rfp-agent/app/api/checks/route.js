import { loadSettings, loadKnowledge, readJsonConfig, answersText } from "@/lib/claude";
import { runRuleChecks } from "@/lib/rules";

function removeInjected(text, injections) {
  let lines = text.split("\n");
  for (const inj of injections) {
    const probe = (inj?.text || "").toLowerCase().replace(/\s+/g, " ").slice(0, 40).trim();
    if (probe.length < 12) continue;
    lines = lines.filter((l) => !l.toLowerCase().replace(/\s+/g, " ").includes(probe));
  }
  return lines.join("\n");
}

// Rule checks in code: fast, free, no model call
export async function POST(req) {
  try {
    const { rfp, analysis, answers, draft } = await req.json();
    if (!draft) return Response.json({ error: "No draft to check." }, { status: 400 });
    const settings = await loadSettings();
    const [knowledge, config] = await Promise.all([loadKnowledge(settings), readJsonConfig("rule-checks.json")]);
    const rfpIsText = rfp?.kind !== "pdf";
    // Text the analyst flagged as an injected instruction is not a valid source for numbers
    const { suspected_injections = [], ...cleanAnalysis } = analysis || {};
    const rfpText = removeInjected(rfpIsText ? rfp?.text || "" : "", suspected_injections);
    const sourcesText = [knowledge, rfpText, JSON.stringify(cleanAnalysis), answersText(analysis, answers)].join("\n");
    return Response.json(runRuleChecks({ draft, analysis, sourcesText, rfpIsText, config }));
  } catch (err) {
    return Response.json({ error: err.message || "Rule checks failed." }, { status: 500 });
  }
}
