/*
  Deterministic checks on a draft, run in code with no model involved.
  They back up the model fact-check: a model can miss things, these cannot.
*/

const NUMBER_RE = /(?<![\w.])([$€£₹])?\s?(\d[\d,]*(?:\.\d+)?)\s?(%|percent\b|\+)?/gi;

function splitDraft(draft) {
  const idx = draft.toUpperCase().lastIndexOf("COMPLIANCE CHECK");
  if (idx === -1) return { body: draft, compliance: "" };
  return { body: draft.slice(0, idx), compliance: draft.slice(idx) };
}

function sentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// "50%" and "50" are different claims, so the key keeps the kind of number
function numberKey(m) {
  const v = parseFloat(m[2].replace(/,/g, ""));
  if (Number.isNaN(v)) return null;
  const pct = m[3] && m[3] !== "+" ? "%" : "";
  const cur = m[1] ? "cur" : "";
  return `${cur}${v}${pct}`;
}

function numberValues(text) {
  const out = new Set();
  for (const m of text.matchAll(NUMBER_RE)) {
    const k = numberKey(m);
    if (k) out.add(k);
  }
  return out;
}

function stripPlaceholders(text) {
  return text.replace(/\[TO CONFIRM[^\]]*\]/gi, " ");
}

function checkNumbers(body, sourcesText, rfpIsText, ignoreBelow) {
  const known = numberValues(sourcesText);
  const unsupported = [];
  const seen = new Set();
  for (const line of stripPlaceholders(body).split("\n")) {
    // Drop heading numbers such as "12. Assumptions" or "4.2 Integration"
    const clean = line.replace(/^\s*\d+(\.\d+)*\.?\s+/, "");
    for (const s of sentences(clean)) {
      for (const m of s.matchAll(NUMBER_RE)) {
        const v = parseFloat(m[2].replace(/,/g, ""));
        if (Number.isNaN(v)) continue;
        const special = Boolean(m[1] || m[3]); // currency, percent or "+"
        if (v < ignoreBelow && !special) continue;
        if (known.has(numberKey(m))) continue;
        const key = `${m[0].trim()}|${s}`;
        if (seen.has(key)) continue;
        seen.add(key);
        unsupported.push({ value: m[0].trim(), sentence: s });
      }
    }
  }
  return {
    id: "numbers",
    label: "Every number has a source",
    status: unsupported.length ? (rfpIsText ? "fail" : "warn") : "pass",
    detail: unsupported.length
      ? rfpIsText
        ? `${unsupported.length} number(s) not found in the knowledge base, RFP, analysis or your answers.`
        : `${unsupported.length} number(s) not found in the text sources. The RFP is a PDF, so check these against it by hand.`
      : "Every number in the draft appears in a source.",
    items: unsupported.slice(0, 25).map((u) => `${u.value}: "${u.sentence}"`),
  };
}

function checkCompliance(compliance, analysis) {
  const ids = (analysis?.requirements || []).map((r) => r.id).filter(Boolean);
  if (!compliance) {
    return {
      id: "compliance",
      label: "Every requirement is mapped",
      status: "fail",
      detail: "The draft has no COMPLIANCE CHECK section.",
      items: [],
    };
  }
  const missing = ids.filter((id) => !new RegExp(`\\b${id}\\b`).test(compliance));
  const gapLines = compliance.split("\n").filter((l) => /\bGAP\b/.test(l));
  return {
    id: "compliance",
    label: "Every requirement is mapped",
    status: missing.length ? "fail" : gapLines.length ? "warn" : "pass",
    detail: missing.length
      ? `${missing.length} of ${ids.length} requirement(s) missing from the compliance check.`
      : gapLines.length
        ? `All ${ids.length} requirements mapped; ${gapLines.length} marked GAP.`
        : `All ${ids.length} requirements mapped to a section.`,
    items: [...missing.map((id) => `${id} is not in the compliance check`), ...gapLines.map((l) => l.trim())].slice(0, 25),
  };
}

function checkProtectedNames(draft, names) {
  const found = (names || []).filter((n) => n && new RegExp(`\\b${escapeRe(n)}\\b`, "i").test(draft));
  return {
    id: "names",
    label: "No protected client names",
    status: found.length ? "fail" : "pass",
    detail: found.length ? "A name that must stay anonymous appears in the draft." : `None of the ${names?.length || 0} protected names appear.`,
    items: found,
  };
}

function checkCommitments(body, patterns) {
  const hits = [];
  const regs = (patterns || []).map((p) => {
    try {
      return new RegExp(p, "i");
    } catch {
      return null;
    }
  });
  for (const s of sentences(body)) {
    if (/TO CONFIRM/i.test(s)) continue;
    if (regs.some((r) => r && r.test(s))) hits.push(s);
  }
  return {
    id: "commitments",
    label: "No unsourced commitments",
    status: hits.length ? "warn" : "pass",
    detail: hits.length
      ? `${hits.length} sentence(s) contain price, SLA, guarantee or date language. Confirm each came from your answers.`
      : "No price, SLA, guarantee or dated commitment language found.",
    items: hits.slice(0, 25),
  };
}

function checkBannedPhrases(body, phrases) {
  const found = (phrases || []).filter((p) => new RegExp(`\\b${escapeRe(p)}`, "i").test(body));
  return {
    id: "voice",
    label: "Company voice: no filler words",
    status: found.length ? "warn" : "pass",
    detail: found.length ? "Words from the voice guide's avoid list appear." : "No words from the avoid list.",
    items: found,
  };
}

function checkFormat(draft, analysis) {
  const items = [];
  const lines = draft.split("\n");
  if (lines.some((l) => /^\s*#{1,6}\s/.test(l))) items.push("Markdown heading symbols (#) found");
  if (/\*\*[^*]+\*\*/.test(draft)) items.push("Markdown bold (**) found");
  if (lines.some((l) => /^\s*\|.*\|\s*$/.test(l))) items.push("Markdown table found");
  const hasAssumptions = lines.some((l) => /^\s*\d+[.)]?\s.*assumption/i.test(l) || /^\s*assumptions\b/i.test(l));
  if (!hasAssumptions) items.push("No assumptions section heading found");
  return {
    id: "format",
    label: "Plain text and an assumptions section",
    status: items.length ? "warn" : "pass",
    detail: items.length ? "Format issues found." : "Plain text, with an assumptions section.",
    items,
  };
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function runRuleChecks({ draft, analysis, sourcesText, rfpIsText, config }) {
  const { body, compliance } = splitDraft(draft || "");
  const checks = [
    checkCompliance(compliance, analysis),
    checkProtectedNames(draft || "", config.protected_names),
    checkNumbers(body, sourcesText || "", rfpIsText, config.ignore_numbers_below ?? 10),
    checkCommitments(body, config.commitment_patterns),
    checkBannedPhrases(body, config.banned_phrases),
    checkFormat(draft || "", analysis),
  ];
  const toConfirm = (draft.match(/\[TO CONFIRM/gi) || []).length;
  const status = checks.some((c) => c.status === "fail") ? "fail" : checks.some((c) => c.status === "warn") ? "warn" : "pass";
  return { status, checks, to_confirm: toConfirm };
}
