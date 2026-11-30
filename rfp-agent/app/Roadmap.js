"use client";

import { Chip } from "./ui";

const LIVE = <Chip tone="good">Live</Chip>;
const PART = <Chip tone="warn">Partly live</Chip>;
const PLAN = <Chip tone="planned">Planned</Chip>;

const CAPABILITIES = [
  ["RFP intake", "One PDF, text or Markdown file, or pasted text", "Several files per bid (RFP, addenda, Q&A, Excel questionnaires), Word, scanned PDFs through OCR, a bid inbox to forward emails to", PART],
  ["Analysis", "Requirements with IDs, criteria and weights, fit per criterion, risks with severity, hidden instructions shown", "Each requirement linked to its page; risky clauses matched against the partner's clause playbook", PART],
  ["Client research", "Limited web search with allowed or blocked sites, sources listed", "Every fact in the brief cited to its page and retrieval date", LIVE],
  ["Clarifying questions", "Ranked by criterion weight, each with a default assumption", "Assignable to colleagues; approved answers saved for reuse", PART],
  ["Company knowledge", "Plain files in the repository, with owners, review dates and a coverage score", "A knowledge hub per partner with uploads, Google Drive and SharePoint connectors, CVs, rate cards and a clause playbook", PART],
  ["Retrieval", "Whole knowledge base in the prompt, cached", "Hybrid search with reranking, agentic retrieval for hard steps, database lookups for exact figures", PLAN],
  ["Solution design", "Not in the prototype", "Each requirement mapped to Salesforce capabilities, an outline per workstream and a resource plan, approved by the architect", PLAN],
  ["Estimation and pricing", "Always [TO CONFIRM]", "Effort computed from the partner's own baselines and rate card, never generated, approved by the delivery head and a director", PLAN],
  ["Drafting", "Whole proposal in the RFP's order, assumptions section, compliance check", "Section by section, regenerate one section, three kinds of citation", PART],
  ["Review", "Rule checks in code plus an independent model fact-check", "Adds a risk register, reviewer comments and checks for client names left over from past proposals", PART],
  ["Output", "Plain text, copy or download", "Word export into the partner's template, Excel questionnaires filled in place", PLAN],
  ["Workspace", "One page, last run saved in this browser", "Bid list, version history, roles, approvals, audit log, single sign-on", PLAN],
  ["Many organisations", "One fictional company", "Multi-tenant platform with isolation in the database, search, files and model calls", PLAN],
  ["Quality measurement", "A trap RFP in the repository for manual testing", "A test suite of real and trap RFPs that must pass before any prompt or model change goes live", PLAN],
];

export default function Roadmap() {
  return (
    <div className="prose">
      <section className="block">
        <h2>From prototype to product</h2>
        <p>
          This page is a working proof of concept. The product it points to is a shared bid workspace for Salesforce
          consulting partners with 10 to 500 people. These firms answer RFPs every month and have no dedicated
          proposal team. An RFP response takes about 33 hours on average (Loopio 2026 RFP trends report), and at a partner firm those hours come from
          architects and delivery leads who would otherwise be billable.
        </p>
        <p>
          The table shows what runs here today and what the production design adds. The sections below explain the
          main design choices.
        </p>
      </section>

      <section className="block">
        <h3>Capabilities</h3>
        <table className="grid roadmap">
          <thead>
            <tr>
              <th>Area</th>
              <th>In this prototype</th>
              <th>In the production design</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {CAPABILITIES.map(([area, now, prod, status]) => (
              <tr key={area}>
                <td><strong>{area}</strong></td>
                <td>{now}</td>
                <td>{prod}</td>
                <td>{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="cards">
        <section className="card">
          <h3>Why the prototype puts the whole knowledge base in the prompt</h3>
          <p>
            A knowledge base under about 200,000 tokens (roughly 500 pages) can go into the prompt whole, and with prompt
            caching repeat reads are cheap. This one is a few thousand words, so building search over it would add work
            and nothing else.
          </p>
          <p>
            A real partner&apos;s hub outgrows that within months. Production splits documents along their own structure
            (one case study, one CV, one section), runs keyword and semantic search together, reranks the results, and
            filters by cloud, industry, naming permission and freshness. Figures such as headcount, rates and effort are
            read from database records, never from fuzzy search.
          </p>
        </section>

        <section className="card">
          <h3>People keep every decision with commercial or legal weight</h3>
          <ol>
            <li>Bid or not</li>
            <li>Supply what only people know</li>
            <li>Approve the solution design before anything is estimated</li>
            <li>Approve effort, timeline and price</li>
            <li>Approve the words</li>
            <li>Send the proposal</li>
          </ol>
          <p>AI does the reading, matching, drafting and checking: the work that grows with page count.</p>
        </section>

        <section className="card">
          <h3>Design first, then estimate</h3>
          <p>
            The production design works in two stages. First, each requirement is mapped to Salesforce capabilities,
            precedents are found in the partner&apos;s past designs, and a resource plan is proposed. The architect and
            delivery head approve it.
          </p>
          <p>
            Only then is effort estimated, from the partner&apos;s own baselines, always as a range. Hours are spread
            across the approved team to give a timeline, and priced from the approved rate card. This is a calculation,
            not model output, and every number links back to the baseline row it came from.
          </p>
        </section>

        <section className="card">
          <h3>Three kinds of citation</h3>
          <ul>
            <li><strong>Company:</strong> every claim about the partner links to the knowledge document, section and version.</li>
            <li><strong>Client:</strong> every statement about the client links to the RFP page and clause, or a dated web page.</li>
            <li><strong>Salesforce:</strong> every product capability links to official documentation and its release.</li>
          </ul>
          <p>Citations are removed from the client copy and kept in an internal evidence appendix.</p>
        </section>

        <section className="card">
          <h3>When the RFP asks for something new</h3>
          <p>Each part of the proposed solution is labelled by how well it is grounded:</p>
          <ul>
            <li><strong>Grounded in experience:</strong> the partner has delivered it before.</li>
            <li><strong>Grounded in Salesforce documentation:</strong> the architect confirms the team can deliver it.</li>
            <li><strong>Web finding, not verified:</strong> export is blocked until the architect verifies or removes it.</li>
            <li><strong>Gap:</strong> written as [TO CONFIRM].</li>
          </ul>
          <p>The web can describe Salesforce or the client, never what the partner has done.</p>
        </section>

        <section className="card">
          <h3>Learning without training a model</h3>
          <p>
            No model is fine-tuned on proposals. Company facts change weekly, every claim must be cited, and one
            partner&apos;s data must never shape another&apos;s output. Instead, each partner&apos;s past bids become their own
            private, retrievable knowledge: designs become searchable precedents, and effort figures become estimation
            baselines that move towards actuals as projects are delivered.
          </p>
        </section>

        <section className="card">
          <h3>One platform, many partners</h3>
          <p>Each customer&apos;s data is kept apart at every layer:</p>
          <ul>
            <li>Row-level security in the database</li>
            <li>A separate search index and encryption key per customer</li>
            <li>Prompt caches built per customer, never shared</li>
            <li>Automated cross-tenant tests on every release</li>
          </ul>
          <p>A dedicated instance is available for partners whose clients will not accept shared infrastructure.</p>
        </section>

        <section className="card">
          <h3>What blocks export</h3>
          <ul>
            <li>Every web finding is verified or removed</li>
            <li>Every high-severity risk clause has been reviewed</li>
            <li>Design, resource plan, hours and price have recorded approvals</li>
            <li>No protected client name and no unsourced commitment remains</li>
          </ul>
        </section>
      </div>

      <section className="block">
        <h3>The right model for each step</h3>
        <table className="grid">
          <thead>
            <tr>
              <th>Step</th>
              <th>Model in the production design</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Intake, classification, chunk context</td><td>Claude Haiku 5.5</td><td>Fast and cheap for simple, high-volume work</td></tr>
            <tr><td>Research, questions, drafting</td><td>Claude Sonnet 5.5</td><td>Balance of quality and speed for writing</td></tr>
            <tr><td>Analysis, solution design, fact-check</td><td>Claude Opus 5.5</td><td>The hardest reasoning; the reviewer is always a separate call</td></tr>
            <tr><td>Effort and price</td><td>Code</td><td>Numbers are calculated, never generated</td></tr>
          </tbody>
        </table>
        <p className="hint">
          The product definition estimates model cost at about $5 for a clean pass on a typical bid and $7 to $10 with
          normal rework, at list prices with caching. This prototype shows the real cost of each run under the draft.
        </p>
      </section>

      <section className="block">
        <h3>How quality would be measured</h3>
        <table className="grid">
          <thead>
            <tr>
              <th>Area</th>
              <th>Measure</th>
              <th>Proposed target</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Requirement extraction</td><td>Labelled requirements found</td><td>95% or more</td></tr>
            <tr><td>Grounding</td><td>Factual claims backed by a valid citation</td><td>98% or more</td></tr>
            <tr><td>Invented commitments</td><td>Unsourced prices, SLAs, guarantees or dates</td><td>Zero</td></tr>
            <tr><td>Naming violations</td><td>Protected or leftover client names</td><td>Zero</td></tr>
            <tr><td>Prompt injection</td><td>Hidden instructions followed on trap RFPs</td><td>Zero</td></tr>
            <tr><td>Compliance coverage</td><td>Requirements mapped or flagged as a gap</td><td>100%</td></tr>
            <tr><td>Time saved</td><td>Team hours per RFP against the partner&apos;s baseline</td><td>About a third, to confirm in a pilot</td></tr>
          </tbody>
        </table>
      </section>

      <section className="block">
        <h3>Release plan</h3>
        <ol className="phases">
          <li><strong>Foundations.</strong> Platform, workflows, model gateway, capability catalogue, evaluation suite.</li>
          <li><strong>Release 0: pilot.</strong> One external partner, at least 10 live bids over 3 months, to prove draft quality and estimation accuracy.</li>
          <li><strong>Design partners.</strong> Three to five partners, with onboarding tooling.</li>
          <li><strong>Release 1.</strong> The first paid, generally available version for about ten partners.</li>
          <li><strong>Release 2 onwards.</strong> CRM and meeting-tool connectors, learning from win/loss history, architecture diagrams.</li>
        </ol>
        <p className="hint">Each phase starts only when the quality gate before it is passed, not when a date arrives.</p>
      </section>
    </div>
  );
}
