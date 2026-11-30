RFP to Proposal agent (proof of concept)

Upload an RFP. The agent reads it, searches the web about the client, uses the files in /knowledge,
asks you questions, writes a plain-text first draft with an assumptions section and a compliance check,
then checks the draft twice: rule checks in code, and a fact-check by a separate model call.

The company in /knowledge is fictional (company_name in config/settings.json) and every person and
client name is invented.

Page sections
- Workspace: the three steps, a progress strip, "Behind this step" panels, rule-check and fact-check
  results, and the cost and time of each run. The last run is saved in your browser.
- How it works: the pipeline, how prompts are assembled and cached, where each fact may come from,
  knowledge coverage and freshness, current settings.
- From prototype to product: what runs here versus the production design.

Code map
- app/page.js            header, tabs
- app/Workspace.js       the three steps
- app/HowItWorks.js      explanation of the pipeline and knowledge
- app/Roadmap.js         prototype versus production
- app/api/analyze        analyst (web search)
- app/api/draft          writer (streams the draft, then run metrics)
- app/api/verify         model fact-check
- app/api/checks         rule checks in code (lib/rules.js)
- app/api/info           settings, knowledge coverage and freshness
- lib/claude.js          prompt assembly, caching, metrics

Run locally
1. npm install
2. Create .env.local with ANTHROPIC_API_KEY=...
3. npm run dev, then open http://localhost:3000

Deploy to Vercel
1. Import the repo (framework: Next.js, root directory: rfp-agent)
2. Settings, Environment Variables: ANTHROPIC_API_KEY
3. Deploy

Anthropic Console: web search must be enabled for your organization, or analysis will fail.

Configure the agent
All instructions, guardrails, rule checks and settings are in /config. See config/README.md.
Company facts and case studies go in /knowledge. Test RFPs are in /test-data (not read by the agent).
