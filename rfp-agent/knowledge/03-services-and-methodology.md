---
title: Services and delivery methodology
covers: methodology, security
owner: Elena Brooks (Director)
review_by: 2027-05-31
---
Services and delivery methodology (fictional, for this proof of concept)

Services
- Salesforce implementation: Sales Cloud, Service Cloud, Experience Cloud, Health Cloud, Nonprofit Cloud
- Integration: REST and SOAP APIs, middleware where the client already has it, event-driven patterns
- Data migration: profiling, cleansing, de-duplication, mapping, trial loads, reconciliation
- Agentforce and AI agents: use-case discovery, prompt and agent design, guardrails, rollout
- Managed services after go-live: release support, enhancements, admin support

Delivery phases
1. Discovery: workshops with business and IT owners, current-state review, backlog of user stories.
2. Design: solution design per workstream, data model, integration design, security model. Signed off by the client before build.
3. Build: two-week sprints with a demo to the client at the end of each sprint.
4. Test: system testing by our QA team, integration testing with client systems, user acceptance testing led by the client with our support.
5. Deploy: cutover plan, data load rehearsal, go-live checklist.
6. Hypercare: a period of close support after go-live, length agreed per engagement.

Governance
- Weekly status report and call with the client's project lead.
- Steering committee monthly, or at each phase gate.
- Shared RAID log (risks, assumptions, issues, dependencies).

Testing approach
- Test cases written from user stories during build.
- Automated Apex test coverage above the Salesforce minimum.
- Defects tracked to closure with severity agreed with the client.

Change management and training
- Train-the-trainer sessions, role-based user guides and recorded walkthroughs.
- Adoption dashboards after go-live where the client wants them.

Security and data protection practices
- ISO 27001 certified information security management system.
- Least-privilege access to client orgs; named accounts only; access removed at roll-off.
- Client data stays in the client's Salesforce org; no copies on personal devices.
- Background checks for all consultants.

TO FILL IN: standard hypercare length, managed-services tiers and response times (do not state response times until added here).
