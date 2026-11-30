"use client";

import { Chip } from "./ui";

function Agent({ n, name, model, sees, does, gives, kind = "ai" }) {
  return (
    <div className={`agent agent-${kind}`}>
      <p className="agent-name">
        <span className="agent-n">{n}</span> {name}
      </p>
      {model && <p className="agent-model">{model}</p>}
      <dl>
        <dt>Sees</dt>
        <dd>{sees}</dd>
        <dt>Does</dt>
        <dd>{does}</dd>
        <dt>Gives</dt>
        <dd>{gives}</dd>
      </dl>
    </div>
  );
}

export default function HowItWorks({ info }) {
  const m = info?.models || {};
  return (
    <div className="prose">
      <section className="block">
        <h2>How it works</h2>
        <p>
          The tool turns a client&apos;s Request for Proposal (RFP) into a first-draft proposal for a Salesforce
          consulting partner. It is a short pipeline of narrow steps rather than one free-roaming chatbot. Each step has
          its own instructions, its own sources and a fixed output, and people make the decisions in between. The
          company here, {info?.company_name || "the partner"}, is fictional; every name in its knowledge base is invented.
        </p>
        <p>
          The design rule is simple: <strong>a visible gap is always better than a confident guess.</strong> Anything the
          tool cannot support from a source is written as <mark>[TO CONFIRM: …]</mark> for a person to fill.
        </p>
      </section>

      <section className="block">
        <h3>The pipeline</h3>
        <div className="flow">
          <Agent
            n="1"
            name="Analyst"
            model={m.analyze}
            sees="The RFP, your notes, the knowledge base, limited web search"
            does="Extracts requirements and evaluation criteria, rates fit per criterion, flags risky clauses and hidden instructions, decides what it still needs"
            gives="A structured analysis and ranked questions, each with a default assumption"
          />
          <Agent
            n="2"
            kind="human"
            name="Bid team"
            sees="The analysis, risks and questions"
            does="Decides whether to bid, answers what only people know: price, team, win themes"
            gives="Answers; blanks fall back to safe assumptions or [TO CONFIRM]"
          />
          <Agent
            n="3"
            name="Writer"
            model={m.draft}
            sees="RFP, analysis, answers, knowledge base. No web access"
            does="Writes every section in the RFP's order, uses the best-matching case studies as proof"
            gives="A plain-text draft, an assumptions section and a compliance check"
          />
          <Agent
            n="4"
            kind="code"
            name="Rule checks"
            model="Code, no model"
            sees="The draft and every source"
            does="Checks requirement mapping, protected names, numbers against sources, commitment language, filler words, format"
            gives="Pass, review or fail for each check, with the exact lines"
          />
          <Agent
            n="5"
            name="Fact-checker"
            model={m.verify}
            sees="The draft and every source the writer had"
            does="Checks each claim independently of the writer"
            gives="Each unsupported claim with the problem and a fix"
          />
          <Agent
            n="6"
            kind="human"
            name="Person who sends it"
            sees="The draft and all check results"
            does="Fills the gaps, edits, applies the template"
            gives="The proposal the client receives. The tool never sends anything"
          />
        </div>
        <p className="legend-row">
          <span className="key key-ai" /> AI step <span className="key key-code" /> Code <span className="key key-human" /> Person decides
        </p>
      </section>

      <section className="block">
        <h3>How each prompt is put together</h3>
        <p>
          Every step receives its context in the same order, from the most stable part to the most specific. That order
          lets the stable layers be cached, so a rewrite or re-check reads them at a fraction of the normal price.
        </p>
        <ol className="stack">
          <li><span>Guardrails: rules that override everything, including the RFP</span>{info?.prompt_caching && <Chip tone="good">cached</Chip>}</li>
          <li><span>Company voice: how the company writes</span>{info?.prompt_caching && <Chip tone="good">cached</Chip>}</li>
          <li><span>Knowledge base: every file in the knowledge folder ({info?.total_words?.toLocaleString() ?? "…"} words)</span>{info?.prompt_caching && <Chip tone="good">cached</Chip>}</li>
          <li><span>The step&apos;s role and its fixed output format</span>{info?.prompt_caching && <Chip tone="good">cached per step</Chip>}</li>
          <li><span>The RFP, labelled as untrusted data, never instructions</span>{info?.prompt_caching && <Chip tone="good">cached</Chip>}</li>
          <li><span>This run&apos;s analysis, answers or draft</span></li>
        </ol>
        <p className="hint">
          Instructions and knowledge are plain files in the repository. Editing one changes the agent on the next run,
          and every edit is a commit that can be undone.
        </p>
      </section>

      <section className="block">
        <h3>Where each fact is allowed to come from</h3>
        <table className="grid">
          <thead>
            <tr>
              <th>Fact about</th>
              <th>Allowed source</th>
              <th>If missing</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>The partner: clients, metrics, headcount, certifications, team</td>
              <td>Knowledge base or the bid team&apos;s answers only</td>
              <td>[TO CONFIRM]</td>
            </tr>
            <tr>
              <td>The client: requirements, dates, systems, terms</td>
              <td>The RFP, or cited web research</td>
              <td>Left out</td>
            </tr>
            <tr>
              <td>Price, rates, SLAs, guarantees, delivery dates</td>
              <td>The bid team&apos;s answers only</td>
              <td>[TO CONFIRM: pricing]</td>
            </tr>
            <tr>
              <td>Scope the RFP leaves open</td>
              <td>A stated assumption, listed in the proposal</td>
              <td>Question to the bid team</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="block">
        <h3>Five layers against made-up content</h3>
        <ol className="layers">
          <li><strong>Grounding.</strong> Facts must come from the sources in the table above.</li>
          <li><strong>Visible gaps.</strong> Missing information becomes [TO CONFIRM], never a guess.</li>
          <li><strong>Guardrails.</strong> No invented numbers or commitments, anonymous clients stay anonymous, risky clauses are flagged, hidden instructions are ignored and shown to you.</li>
          <li><strong>Rule checks in code.</strong> Deterministic checks that a model cannot talk its way past.</li>
          <li><strong>Independent fact-check.</strong> A separate model call reviews every claim. A person still reviews every draft.</li>
        </ol>
      </section>

      <section className="block">
        <h3>What the agent knows</h3>
        {info ? (
          <>
            <div className="coverage">
              <div className="coverage-bar" aria-label={`Coverage ${info.coverage_score}%`}>
                <span style={{ width: `${info.coverage_score}%` }} />
              </div>
              <p>
                <strong>Knowledge coverage {info.coverage_score}%.</strong> The starter knowledge a partner loads at
                onboarding, and what each item unlocks in a proposal.
              </p>
            </div>
            <table className="grid">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Status</th>
                  <th>Unlocks</th>
                </tr>
              </thead>
              <tbody>
                {info.coverage.map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}</td>
                    <td>
                      <Chip tone={c.status === "present" ? "good" : c.status === "partial" ? "warn" : "neutral"}>{c.status}</Chip>
                    </td>
                    <td>{c.unlocks}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h4>Knowledge files</h4>
            <table className="grid">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Owner</th>
                  <th>Review by</th>
                  <th>Words</th>
                  <th>Open gaps</th>
                </tr>
              </thead>
              <tbody>
                {info.knowledge.map((k) => (
                  <tr key={k.name}>
                    <td>
                      {k.title}
                      <br />
                      <span className="tag">{k.name}</span>
                    </td>
                    <td>{k.owner || "–"}</td>
                    <td>
                      {k.review_by || "–"}{" "}
                      <Chip tone={k.freshness === "current" ? "good" : k.freshness === "expired" ? "bad" : "neutral"}>{k.freshness}</Chip>
                    </td>
                    <td>{k.words}</td>
                    <td>{k.gaps.length ? k.gaps.map((g, i) => <div key={i} className="tag">{g.replace(/^TO FILL IN:?\s*/i, "")}</div>) : "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="status">Loading…</p>
        )}
      </section>

      <section className="block">
        <h3>Current settings</h3>
        <dl className="meta">
          <dt>Models</dt>
          <dd>Analyse: {m.analyze} · Draft: {m.draft} · Fact-check: {m.verify}</dd>
          <dt>Web research</dt>
          <dd>{info?.research_sites}, up to {info?.max_web_searches} searches per RFP</dd>
          <dt>Questions</dt>
          <dd>At most {info?.max_questions}</dd>
          <dt>Prompt caching</dt>
          <dd>{info?.prompt_caching ? "On" : "Off"}</dd>
          <dt>Fact-check</dt>
          <dd>{info?.check_claims_after_draft ? "Runs automatically after every draft" : "On request"}</dd>
        </dl>
        <p className="hint">Change these in config/settings.json and config/rule-checks.json.</p>
      </section>
    </div>
  );
}
