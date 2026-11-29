import {
  client,
  loadSettings,
  modelFor,
  buildSystem,
  rfpBlock,
  answersText,
  extractTagged,
  runMetrics,
} from "@/lib/claude";

export const maxDuration = 300;

const OUTPUT_FORMAT = `Finish with exactly one JSON object inside <result></result> tags and nothing after it:
{
  "verdict": "Clean" | "Needs fixes",
  "issues": [
    { "claim": "the exact sentence or phrase from the draft", "problem": "why it is unsupported or wrong", "fix": "what to change it to, or [TO CONFIRM: ...]" }
  ]
}
List at most 25 issues, most serious first, and keep each field to one or two sentences.
Return an empty issues list if nothing needs fixing.`;

export async function POST(req) {
  const started = Date.now();
  try {
    const { rfp, analysis, answers, draft } = await req.json();
    const settings = await loadSettings();
    const model = modelFor(settings, "verify");
    const system = await buildSystem("reviewer-instructions.md", OUTPUT_FORMAT, settings);

    const response = await client.messages.create({
      model,
      max_tokens: 16000,
      system,
      messages: [
        {
          role: "user",
          content: [
            rfpBlock(rfp, settings),
            {
              type: "text",
              text: `<research_notes>\n${JSON.stringify(analysis, null, 2)}\n</research_notes>\n\n<bid_team_answers>\n${answersText(analysis, answers) || "(none)"}\n</bid_team_answers>\n\n<draft>\n${draft}\n</draft>\n\nFact-check the draft.`,
            },
          ],
        },
      ],
    });

    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const result = extractTagged(text, "result");
    if (!result) {
      const why = response.stop_reason === "max_tokens" ? " It ran out of room; try again, or shorten the draft." : " Try again.";
      return Response.json({ error: `The fact-check did not return a result.${why}` }, { status: 502 });
    }
    return Response.json({ ...result, metrics: runMetrics("Fact-check", model, response.usage, settings, started) });
  } catch (err) {
    return Response.json({ error: err.message || "Fact-check failed." }, { status: 500 });
  }
}
