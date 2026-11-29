"use client";

import { useEffect, useRef, useState } from "react";
import { METRICS_MARKER } from "@/lib/constants";
import { Chip, StatusDot, Behind, money, tokens } from "./ui";

const MAX_PDF_MB = 3; // Vercel caps request bodies at about 4.5 MB
const STORE_KEY = "rfp-agent:last-run:v1";
const STORE_LIMIT = 2_500_000; // characters; browsers allow about 5 MB per site

function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Could not read the file."));
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      r.onload = () => resolve({ kind: "pdf", name: file.name, data: r.result.split(",")[1] });
      r.readAsDataURL(file);
    } else {
      r.onload = () => resolve({ kind: "text", name: file.name, text: r.result });
      r.readAsText(file);
    }
  });
}

function verdictClass(v = "") {
  const s = v.toLowerCase();
  if (s.startsWith("no")) return "nogo";
  if (s.includes("caution")) return "caution";
  return "go";
}

function ratingTone(r = "") {
  return { strong: "good", partial: "warn", weak: "bad" }[r.toLowerCase()] || "neutral";
}

// Shows [TO CONFIRM: ...] gaps highlighted inside the draft
function DraftText({ text }) {
  const parts = text.split(/(\[TO CONFIRM[^\]]*\])/gi);
  return parts.map((p, i) => (/^\[TO CONFIRM/i.test(p) ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>));
}

export default function Workspace({ info }) {
  const [file, setFile] = useState(null);
  const [pasted, setPasted] = useState("");
  const [notes, setNotes] = useState("");
  const [rfp, setRfp] = useState(null);

  const [analysis, setAnalysis] = useState(null);
  const [sources, setSources] = useState([]);
  const [answers, setAnswers] = useState({});
  const [draft, setDraft] = useState("");
  const [checkClaims, setCheckClaims] = useState(true);
  const [review, setReview] = useState(null);
  const [rules, setRules] = useState(null);
  const [metrics, setMetrics] = useState([]);

  const [busy, setBusy] = useState(""); // "", "analyzing", "drafting", "checking"
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [restored, setRestored] = useState(null); // { savedAt, rfpMissing }
  const loaded = useRef(false);

  // Restore the last run saved in this browser
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (saved?.analysis) {
        setNotes(saved.notes || "");
        setRfp(saved.rfp || null);
        setAnalysis(saved.analysis);
        setSources(saved.sources || []);
        setAnswers(saved.answers || {});
        setDraft(saved.draft || "");
        setReview(saved.review || null);
        setRules(saved.rules || null);
        setMetrics(saved.metrics || []);
        setCheckClaims(saved.checkClaims !== false);
        setRestored({ savedAt: saved.savedAt, rfpMissing: !saved.rfp });
      }
    } catch {
      /* storage unavailable or corrupt: start fresh */
    }
    loaded.current = true;
  }, []);

  // Save after every change, once nothing is running
  useEffect(() => {
    if (!loaded.current || busy || !analysis) return;
    try {
      const base = { savedAt: new Date().toISOString(), notes, analysis, sources, answers, draft, review, rules, metrics, checkClaims };
      let payload = JSON.stringify({ ...base, rfp });
      if (payload.length > STORE_LIMIT) payload = JSON.stringify({ ...base, rfp: null });
      localStorage.setItem(STORE_KEY, payload);
    } catch {
      /* storage full or blocked: the run still works, it just is not saved */
    }
  }, [busy, notes, rfp, analysis, sources, answers, draft, review, rules, metrics, checkClaims]);

  function startOver() {
    try {
      localStorage.removeItem(STORE_KEY);
    } catch {}
    setFile(null);
    setPasted("");
    setNotes("");
    setRfp(null);
    setAnalysis(null);
    setSources([]);
    setAnswers({});
    setDraft("");
    setReview(null);
    setRules(null);
    setMetrics([]);
    setError("");
    setRestored(null);
  }

  function addMetric(m) {
    if (m) setMetrics((list) => [...list, m]);
  }

  async function analyze() {
    setError("");
    let doc;
    try {
      if (file) {
        if (file.size > MAX_PDF_MB * 1024 * 1024) {
          throw new Error(`That file is over ${MAX_PDF_MB} MB. Paste the RFP text instead, or remove appendices from the PDF.`);
        }
        doc = await readFile(file);
      } else if (pasted.trim()) {
        doc = { kind: "text", name: "Pasted RFP", text: pasted };
      } else {
        throw new Error("Upload an RFP file or paste its text.");
      }
    } catch (e) {
      setError(e.message);
      return;
    }

    setAnalysis(null);
    setDraft("");
    setReview(null);
    setRules(null);
    setMetrics([]);
    setRestored(null);
    setRfp(doc);
    setBusy("analyzing");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfp: doc, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Analysis failed (${res.status}).`);
      setAnalysis(data.analysis);
      setSources(data.sources || []);
      setCheckClaims(data.checkClaims !== false);
      setAnswers({});
      addMetric(data.metrics);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function runRules(text) {
    try {
      const res = await fetch("/api/checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfp, analysis, answers, draft: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Rule checks failed (${res.status}).`);
      setRules(data);
    } catch (e) {
      setError(e.message);
    }
  }

  async function factCheck(text) {
    setBusy("checking");
    setReview(null);
    try {
      await runRules(text);
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfp, analysis, answers, draft: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Fact-check failed (${res.status}).`);
      setReview(data);
      addMetric(data.metrics);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function writeProposal() {
    if (!rfp) {
      setError("The RFP from the saved run was too large to keep in this browser. Add it again in step 1.");
      return;
    }
    setError("");
    setDraft("");
    setReview(null);
    setRules(null);
    setMetrics((list) => list.filter((m) => m.step === "Analyse"));
    setBusy("drafting");
    let finished = "";
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfp, analysis, answers }),
      });
      if (!res.ok || !res.body) throw new Error((await res.text()) || `Drafting failed (${res.status}).`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        const cut = text.indexOf(METRICS_MARKER);
        setDraft(cut === -1 ? text : text.slice(0, cut));
      }
      const cut = text.indexOf(METRICS_MARKER);
      if (cut !== -1) {
        try {
          addMetric(JSON.parse(text.slice(cut + METRICS_MARKER.length)));
        } catch {}
        text = text.slice(0, cut);
      }
      finished = text;
      setDraft(text);
    } catch (e) {
      setError(e.message);
    }
    setBusy("");
    if (finished) {
      if (checkClaims) await factCheck(finished);
      else await runRules(finished);
    }
  }

  async function copyDraft() {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function downloadDraft() {
    const blob = new Blob([draft], { type: "text/plain" });
    const a = document.createElement("a");
    const base = (analysis?.client || "proposal").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    a.href = URL.createObjectURL(blob);
    a.download = `${base}-proposal-draft.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const questions = analysis?.questions || [];
  const injections = analysis?.suspected_injections || [];
  const criteria = analysis?.evaluation_criteria || [];
  const byCriterion = analysis?.fit?.by_criterion || [];
  const m = info?.models || {};

  // Pipeline progress
  const stages = [
    { id: "s-rfp", label: "Add RFP", state: rfp || analysis ? "done" : "active" },
    { id: "s-analysis", label: "Analyse and research", state: busy === "analyzing" ? "running" : analysis ? "done" : "waiting" },
    { id: "s-analysis", label: "Your answers", state: draft ? "done" : analysis && !busy ? "active" : "waiting" },
    { id: "s-draft", label: "Draft", state: busy === "drafting" ? "running" : draft ? "done" : "waiting" },
    {
      id: "s-draft",
      label: "Checks",
      state: busy === "checking" ? "running" : rules && (review || !checkClaims) ? "done" : "waiting",
    },
  ];
  const totalCost = metrics.reduce((n, x) => (x.cost_usd == null ? n : n + x.cost_usd), 0);
  const totalSecs = metrics.reduce((n, x) => n + (x.seconds || 0), 0);

  return (
    <div className="workspace">
      <ol className="pipeline" aria-label="Progress">
        {stages.map((s, i) => (
          <li key={i} className={`stage stage-${s.state}`}>
            <a href={`#${s.id}`}>
              <span className="stage-num">{s.state === "done" ? "✓" : i + 1}</span>
              <span className="stage-label">{s.label}</span>
            </a>
          </li>
        ))}
      </ol>

      {restored && (
        <div className="notice">
          <span>
            Restored your last run from this browser
            {restored.savedAt ? ` (saved ${new Date(restored.savedAt).toLocaleString()})` : ""}.
            {restored.rfpMissing && " The RFP was too large to keep, so add it again before rewriting."}
          </span>
          <button className="link" onClick={startOver}>Start a new RFP</button>
        </div>
      )}

      <section className="step" id="s-rfp">
        <div className="step-head">
          <span className="step-num">1</span>
          <div>
            <h2>Add the RFP</h2>
            <p>PDF, TXT or Markdown up to {MAX_PDF_MB} MB, or paste the text.</p>
          </div>
        </div>

        {rfp && <p className="status" style={{ marginTop: 0 }}>Current RFP: {rfp.name}</p>}

        <label htmlFor="file" style={{ marginTop: 0 }}>RFP file</label>
        <input id="file" type="file" accept=".pdf,.txt,.md" onChange={(e) => setFile(e.target.files?.[0] || null)} />

        <label htmlFor="paste">
          Or paste the RFP text <span className="hint">(used only if no file is chosen)</span>
        </label>
        <textarea id="paste" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />

        <label htmlFor="notes">
          Notes for the agent <span className="hint">(optional: context, angle, competitors)</span>
        </label>
        <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />

        <div className="row">
          <button onClick={analyze} disabled={!!busy}>
            {busy === "analyzing" ? "Analyzing…" : analysis ? "Analyze again" : "Analyze RFP"}
          </button>
          {busy === "analyzing" && (
            <span className="status" role="status">Reading the RFP and researching the client. This takes 1 to 3 minutes.</span>
          )}
        </div>
        {error && !analysis && <div className="error" role="alert">{error}</div>}

        <Behind
          rows={[
            ["Model", m.analyze || "…"],
            ["Reads", "The RFP (labelled as untrusted data), your notes, the full knowledge base"],
            ["Tools", `Web search, at most ${info?.max_web_searches ?? "…"} searches. ${info?.research_sites || ""}`],
            ["Returns", "Requirements with IDs, evaluation criteria and weights, fit by criterion, risks, ranked questions with default assumptions, suspected injected instructions"],
            ["Rules applied", "Guardrails and company voice are part of every prompt; facts about us may only come from the knowledge base"],
          ]}
          production="Intake accepts several files per bid (addenda, Excel questionnaires, scanned PDFs through OCR), each requirement links back to its page, and risky clauses are matched against the partner's clause playbook."
        />
      </section>

      <section className="step" id="s-analysis" aria-disabled={!analysis}>
        <div className="step-head">
          <span className="step-num">2</span>
          <div>
            <h2>Review the analysis and answer the agent&apos;s questions</h2>
            <p>Leave any blank and the draft uses the stated assumption, or marks it [TO CONFIRM].</p>
          </div>
        </div>

        {analysis && (
          <>
            {injections.length > 0 && (
              <div className="alert" role="alert">
                <p className="alert-title">Hidden instructions found and ignored ({injections.length})</p>
                <p className="alert-sub">Text in the RFP or on a web page tried to instruct the AI. The agent did not follow it. Check whether the client intended this.</p>
                <ul>
                  {injections.map((x, i) => (
                    <li key={i}>
                      <q>{x.text}</q> <span className="tag">{x.where}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <dl className="meta">
              <dt>Client</dt>
              <dd>{analysis.client || "Unknown"}</dd>
              <dt>RFP</dt>
              <dd>{analysis.rfp_title || "Untitled"}</dd>
              <dt>Due</dt>
              <dd>{analysis.due_date || "Not stated"}</dd>
              <dt>Fit</dt>
              <dd>
                <span className={`verdict ${verdictClass(analysis.fit?.verdict)}`}>{analysis.fit?.verdict || "Unrated"}</span>{" "}
                {analysis.fit?.reason}
              </dd>
            </dl>
            <p>{analysis.summary}</p>

            {(byCriterion.length > 0 || criteria.length > 0) && (
              <details open>
                <summary>Fit against the evaluation criteria</summary>
                <table className="grid">
                  <thead>
                    <tr>
                      <th>Criterion</th>
                      <th>Weight</th>
                      <th>Our fit</th>
                      <th>Why</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(byCriterion.length ? byCriterion : criteria).map((c, i) => {
                      const weight = c.weight || criteria.find((x) => x.criterion === c.criterion)?.weight;
                      return (
                        <tr key={i}>
                          <td>{c.criterion}</td>
                          <td>{weight || "–"}</td>
                          <td>{c.rating ? <Chip tone={ratingTone(c.rating)}>{c.rating}</Chip> : "–"}</td>
                          <td>{c.note || ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </details>
            )}

            <details>
              <summary>Client research</summary>
              <p style={{ fontSize: 15 }}>{analysis.client_research}</p>
              {sources.length > 0 && (
                <ul>
                  {sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noreferrer">{s.title || s.url}</a>
                    </li>
                  ))}
                </ul>
              )}
            </details>

            {analysis.risks?.length > 0 && (
              <details>
                <summary>Risks and red flags ({analysis.risks.length})</summary>
                <ul>
                  {analysis.risks.map((r, i) => (
                    <li key={i}>
                      <Chip tone={r.severity === "high" ? "bad" : r.severity === "low" ? "neutral" : "warn"}>{r.severity || "medium"}</Chip>{" "}
                      {r.clause}
                      {r.why && <span className="tag"> — {r.why}</span>}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <details>
              <summary>Requirements found ({analysis.requirements?.length || 0})</summary>
              <ul>
                {(analysis.requirements || []).map((r) => (
                  <li key={r.id}>
                    <span className="tag">{r.id}{r.mandatory ? ", mandatory" : ""}</span> {r.text}
                  </li>
                ))}
              </ul>
            </details>

            <details>
              <summary>Required proposal structure</summary>
              <ul>
                {(analysis.response_structure || []).map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </details>

            <h3 className="subhead">Questions for the bid team</h3>
            <div>
              {questions.length === 0 && <p className="status">The agent has no questions. Go ahead and write the proposal.</p>}
              {questions.map((q) => (
                <div className="question" key={q.id}>
                  <label htmlFor={q.id}>
                    <span className="tag">{q.id}</span> {q.question}
                  </label>
                  <p className="why">
                    {q.why}
                    {q.criterion && <> · <span className="crit">{q.criterion}</span></>}
                  </p>
                  <textarea
                    id={q.id}
                    rows={2}
                    value={answers[q.id] || ""}
                    placeholder={q.assumption ? `If left blank: ${q.assumption}` : "If left blank: [TO CONFIRM]"}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

            <div className="row">
              <button onClick={writeProposal} disabled={!!busy}>
                {busy === "drafting" ? "Writing…" : draft ? "Rewrite proposal" : "Write proposal"}
              </button>
              {busy === "drafting" && <span className="status" role="status">Writing in the RFP&apos;s section order.</span>}
            </div>
            {error && analysis && <div className="error" role="alert">{error}</div>}
          </>
        )}

        <Behind
          rows={[
            ["Why these questions", "The analyst asks only what the RFP, knowledge base and web cannot answer, ranked by the weight of the criterion each one affects"],
            ["Blank answers", "Scope assumptions are used and listed in the proposal; anything about price, team, certifications or commitments stays [TO CONFIRM]"],
            ["Fit verdict", "Based only on the knowledge base, rated per evaluation criterion"],
          ]}
          production="Questions can be assigned to colleagues, client questions are batched for the RFP's clarification window, and approved answers are saved to the knowledge hub so the next bid asks fewer."
        />
      </section>

      <section className="step" id="s-draft" aria-disabled={!draft}>
        <div className="step-head">
          <span className="step-num">3</span>
          <div>
            <h2>Review the draft</h2>
            <p>Plain text in the RFP&apos;s structure, then rule checks in code and a fact-check by a separate model call.</p>
          </div>
        </div>

        {draft && (
          <>
            <div className="row" style={{ marginTop: 0 }}>
              <button className="secondary" onClick={copyDraft} disabled={busy === "drafting"}>
                {copied ? "Copied" : "Copy text"}
              </button>
              <button className="secondary" onClick={downloadDraft} disabled={busy === "drafting"}>
                Download .txt
              </button>
              <button className="secondary" onClick={() => factCheck(draft)} disabled={!!busy || !rfp}>
                {busy === "checking" ? "Checking…" : "Check again"}
              </button>
            </div>

            {busy === "checking" && (
              <p className="status" role="status">Running rule checks, then checking every claim against the knowledge base, RFP and your answers.</p>
            )}

            <div className="checks">
              {rules && (
                <div className={`panel panel-${rules.status}`}>
                  <p className="panel-title">
                    Rule checks <Chip tone="neutral">code, no model</Chip>
                    <span className="panel-meta">{rules.to_confirm} [TO CONFIRM] gap{rules.to_confirm === 1 ? "" : "s"} left to fill</span>
                  </p>
                  <ul className="rule-list">
                    {rules.checks.map((c) => (
                      <li key={c.id}>
                        <details>
                          <summary>
                            <StatusDot status={c.status} /> <strong>{c.label}</strong> <span className="tag">{c.detail}</span>
                          </summary>
                          {c.items?.length > 0 && (
                            <ul>{c.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
                          )}
                        </details>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {review && (
                <div className={`panel ${review.issues?.length ? "panel-warn" : "panel-pass"}`}>
                  <p className="panel-title">
                    Fact-check <Chip tone="neutral">{m.verify || "model"}</Chip>
                    <span className="panel-meta">
                      {review.issues?.length
                        ? `${review.issues.length} claim${review.issues.length > 1 ? "s" : ""} to fix before sending`
                        : "No unsupported claims found"}
                    </span>
                  </p>
                  {review.issues?.length > 0 && (
                    <ol className="issues">
                      {review.issues.map((it, i) => (
                        <li key={i}>
                          <q>{it.claim}</q>
                          <span className="problem">{it.problem}</span>
                          {it.fix && <span className="fix">Fix: {it.fix}</span>}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>

            <p className="legend">
              <mark>[TO CONFIRM: …]</mark> marks a gap the agent would not guess. Fill these before sending.
            </p>
            <div className="paper">
              <DraftText text={draft} />
            </div>
          </>
        )}

        <Behind
          rows={[
            ["Writer", `${m.draft || "…"}, no web access; writes only from the RFP, knowledge base, analysis and your answers`],
            ["Rule checks", `In code: every requirement mapped, ${info?.rules?.protected_names ?? "…"} protected names absent, every number found in a source, price/SLA/guarantee language flagged, filler words, plain-text format`],
            ["Fact-check", `${m.verify || "…"}, a separate call with its own instructions, so the writer never grades itself`],
            ["Output", "Plain text by design; formatting is applied in the final template"],
          ]}
          production="Each section is drafted and regenerated on its own, every claim carries a company, client or Salesforce citation, and export to Word is blocked until risks are reviewed and approvals are recorded."
        />
      </section>

      {metrics.length > 0 && (
        <section className="step cost">
          <h2 className="subhead" style={{ marginTop: 0 }}>Cost and time for this run</h2>
          <table className="grid">
            <thead>
              <tr>
                <th>Step</th>
                <th>Model</th>
                <th>Input</th>
                <th>Cached read</th>
                <th>Output</th>
                <th>Searches</th>
                <th>Time</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((x, i) => (
                <tr key={i}>
                  <td>{x.step}</td>
                  <td>{x.model}</td>
                  <td>{tokens(x.input_tokens + (x.cache_creation_input_tokens || 0))}</td>
                  <td>{tokens(x.cache_read_input_tokens)}</td>
                  <td>{tokens(x.output_tokens)}</td>
                  <td>{x.web_search_requests || 0}</td>
                  <td>{x.seconds}s</td>
                  <td>{money(x.cost_usd)}</td>
                </tr>
              ))}
              <tr className="total">
                <td colSpan={6}>Total</td>
                <td>{Math.round(totalSecs)}s</td>
                <td>{money(totalCost)}</td>
              </tr>
            </tbody>
          </table>
          <p className="hint" style={{ marginTop: 8 }}>
            Estimated at the list prices in config/settings.json. Cached reads are billed at a fraction of the input price,
            which is why rewrites and re-checks cost less than the first pass.
          </p>
        </section>
      )}
    </div>
  );
}
