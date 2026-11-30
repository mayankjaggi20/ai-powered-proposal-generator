"use client";

import { useEffect, useState } from "react";
import Workspace from "./Workspace";
import HowItWorks from "./HowItWorks";
import Roadmap from "./Roadmap";

const TABS = [
  { id: "workspace", label: "Workspace" },
  { id: "how", label: "How it works" },
  { id: "product", label: "From prototype to product" },
];

export default function Home() {
  const [tab, setTab] = useState("workspace");
  const [info, setInfo] = useState(null);

  useEffect(() => {
    fetch("/api/info")
      .then((r) => (r.ok ? r.json() : null))
      .then(setInfo)
      .catch(() => setInfo(null));
    const fromHash = TABS.find((t) => `#${t.id}` === window.location.hash);
    if (fromHash) setTab(fromHash.id);
  }, []);

  function choose(id) {
    setTab(id);
    history.replaceState(null, "", id === "workspace" ? " " : `#${id}`);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <h1>RFP to proposal</h1>
            <p className="lede">
              Turns a Request for Proposal into a grounded, reviewable first draft. It reads the RFP, researches the
              client, uses the company&apos;s knowledge base, asks what it can&apos;t find, writes the draft and checks it.
            </p>
            <p className="badges">
              <span className="chip chip-planned">Proof of concept</span>
              <span className="chip chip-neutral">Fictional company: {info?.company_name || "…"}</span>
            </p>
          </div>
          <nav className="tabs" role="tablist" aria-label="Sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? "tab-on" : ""}`}
                onClick={() => choose(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main>
        {/* Workspace stays mounted so a running analysis or draft is not lost when switching tabs */}
        <div hidden={tab !== "workspace"}>
          <Workspace info={info} />
        </div>
        {tab === "how" && <HowItWorks info={info} />}
        {tab === "product" && <Roadmap />}
      </main>

      <footer className="foot">
        Proof of concept. A person reviews every draft before it goes to a client; the tool never sends anything.
      </footer>
    </>
  );
}
