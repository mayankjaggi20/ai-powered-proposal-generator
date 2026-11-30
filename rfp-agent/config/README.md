Agent configuration

Edit these files in GitHub. Vercel redeploys automatically and the agent uses the new version.
Every change is a commit, so any edit can be undone (see REVERTING.md in the repository root).

settings.json
  company_name              Name the agent writes as. Replaces {{company_name}} in every config and knowledge file.
  model                     Fallback Claude model for any step not listed under models
  models                    Model per step: analyze, draft, verify
  max_web_searches          Web searches allowed per RFP analysis
  max_questions             Most questions the agent may ask you
  blocked_domains           Sites the agent must never use for research, e.g. ["competitor.com"]
  allowed_domains           If filled, research is limited to only these sites. Leave empty for the open web.
                            Use one or the other, not both.
  check_claims_after_draft  true = automatically fact-check every draft against your sources
  prompt_caching            true = cache the stable part of each prompt (guardrails, voice, knowledge, RFP)
  pricing_usd_per_million_tokens, cache_read_multiplier, cache_write_multiplier, web_search_usd_per_1000
                            List prices used to estimate the cost shown after each run. Check them against
                            Anthropic's current pricing page when models change.

rule-checks.json            Deterministic checks run in code on every draft (no model involved):
  protected_names           Names that must never appear in a draft (e.g. internal names of anonymous clients)
  banned_phrases            Filler words from the company voice guide
  commitment_patterns       Regular expressions for prices, SLAs, guarantees and dated commitments
  ignore_numbers_below      Numbers smaller than this are not checked against sources (list numbering, phases)

company-voice.md            How we write: tone, style, words to use and avoid. Applies to every step.
guardrails.md               Hard rules the agent must never break. Applies to every step.
analyst-instructions.md     Step 1: how to read the RFP, research, and what to ask you.
writer-instructions.md      Step 3: how to write the proposal.
reviewer-instructions.md    Fact-check: how strictly to check the draft.

How each prompt is assembled (most stable first, so it can be cached)
  1. guardrails.md   2. company-voice.md   3. knowledge files      <- cached, shared by every step
  4. the step's role file   5. the fixed output format              <- cached per step
  6. the RFP (cached), then this run's analysis, answers or draft

The output formats the app depends on (the JSON structure of the analysis and the fact-check)
are kept in the code so an edit here cannot break the app.
