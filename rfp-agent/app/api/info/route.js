import { loadSettings, loadKnowledgeFiles, readJsonConfig, modelFor } from "@/lib/claude";

export const dynamic = "force-dynamic";

// The starter knowledge a partner would load at onboarding, and what each one unlocks
const STARTER = [
  { id: "fact_sheet", label: "Company fact sheet", unlocks: "About us, credentials, offices, headcount" },
  { id: "case_studies", label: "Case studies with naming rules", unlocks: "Relevant experience, proof in every section" },
  { id: "methodology", label: "Services and delivery methodology", unlocks: "Delivery approach, governance, testing, training" },
  { id: "security", label: "Security and data protection practices", unlocks: "Security and compliance section" },
  { id: "team_cvs", label: "Team CVs", unlocks: "Team structure with named leads" },
  { id: "past_proposals", label: "Past proposals", unlocks: "Reusable wording and structure" },
  { id: "rate_card", label: "Approved rate card", unlocks: "Pricing (until then always TO CONFIRM)" },
  { id: "clause_playbook", label: "Clause playbook", unlocks: "Agreed positions on risky terms" },
];

export async function GET() {
  const settings = await loadSettings();
  const [files, rules] = await Promise.all([loadKnowledgeFiles(settings), readJsonConfig("rule-checks.json")]);
  const today = new Date().toISOString().slice(0, 10);

  const knowledge = files.map((f) => {
    const gaps = f.content.split("\n").filter((l) => /^\s*TO FILL IN/i.test(l)).map((l) => l.trim());
    const reviewBy = f.meta.review_by || null;
    return {
      name: f.name,
      title: f.meta.title || f.name,
      owner: f.meta.owner || null,
      review_by: reviewBy,
      freshness: !reviewBy ? "no date" : reviewBy < today ? "expired" : "current",
      covers: (f.meta.covers || "").split(",").map((s) => s.trim()).filter(Boolean),
      words: f.content.split(/\s+/).filter(Boolean).length,
      gaps,
    };
  });

  const coverage = STARTER.map((item) => {
    const providers = knowledge.filter((k) => k.covers.includes(item.id));
    const status = !providers.length ? "missing" : providers.some((p) => p.gaps.length) ? "partial" : "present";
    return { ...item, status, files: providers.map((p) => p.name) };
  });
  const score = Math.round(
    (coverage.reduce((n, c) => n + (c.status === "present" ? 1 : c.status === "partial" ? 0.5 : 0), 0) / coverage.length) * 100
  );

  return Response.json({
    company_name: settings.company_name,
    models: { analyze: modelFor(settings, "analyze"), draft: modelFor(settings, "draft"), verify: modelFor(settings, "verify") },
    max_web_searches: settings.max_web_searches,
    max_questions: settings.max_questions,
    research_sites: settings.allowed_domains?.length
      ? `Only: ${settings.allowed_domains.join(", ")}`
      : settings.blocked_domains?.length
        ? `Open web, except: ${settings.blocked_domains.join(", ")}`
        : "Open web",
    prompt_caching: settings.prompt_caching,
    check_claims_after_draft: settings.check_claims_after_draft,
    knowledge,
    total_words: knowledge.reduce((n, k) => n + k.words, 0),
    coverage,
    coverage_score: score,
    rules: {
      protected_names: (rules.protected_names || []).length,
      banned_phrases: (rules.banned_phrases || []).length,
      commitment_patterns: (rules.commitment_patterns || []).length,
    },
  });
}
