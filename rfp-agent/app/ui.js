"use client";

// Small shared pieces used across the page

export function Chip({ tone = "neutral", children }) {
  return <span className={`chip chip-${tone}`}>{children}</span>;
}

export function StatusDot({ status }) {
  const label = { pass: "Pass", warn: "Review", fail: "Fail" }[status] || status;
  return <span className={`dot dot-${status}`} aria-label={label} title={label} />;
}

// "Behind this step": what the agent saw, what it did, and what the production design adds
export function Behind({ rows, production }) {
  return (
    <details className="behind">
      <summary>Behind this step</summary>
      <dl className="behind-grid">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {production && (
        <p className="behind-prod">
          <Chip tone="planned">Production design</Chip> {production}
        </p>
      )}
    </details>
  );
}

export function money(n) {
  if (n == null) return "n/a";
  return n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`;
}

export function tokens(n) {
  if (!n) return "0";
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
