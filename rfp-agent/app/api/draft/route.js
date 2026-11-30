import { client, loadSettings, modelFor, buildSystem, rfpBlock, answersText, runMetrics } from "@/lib/claude";
import { METRICS_MARKER } from "@/lib/constants";

export const maxDuration = 300;

export async function POST(req) {
  const started = Date.now();
  const { rfp, analysis, answers } = await req.json();
  const settings = await loadSettings();
  const model = modelFor(settings, "draft");
  const system = await buildSystem("writer-instructions.md", "", settings);

  // The writer does not need the quoted injection text again
  const { suspected_injections, ...forWriter } = analysis || {};

  const stream = client.messages.stream({
    model,
    max_tokens: 24000,
    system,
    messages: [
      {
        role: "user",
        content: [
          rfpBlock(rfp, settings),
          {
            type: "text",
            text: `<analysis>\n${JSON.stringify(forWriter, null, 2)}\n</analysis>\n\n<bid_team_answers>\n${answersText(analysis, answers) || "(no questions asked)"}\n</bid_team_answers>\n\nWrite the full proposal now.`,
          },
        ],
      },
    ],
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      stream.on("text", (t) => controller.enqueue(encoder.encode(t)));
      try {
        const final = await stream.finalMessage();
        if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n[Draft stopped at the length limit. Rewrite, or ask for a shorter draft in the notes.]"));
        }
        const metrics = runMetrics("Draft", model, final.usage, settings, started);
        controller.enqueue(encoder.encode(METRICS_MARKER + JSON.stringify(metrics)));
      } catch (err) {
        controller.enqueue(encoder.encode(`\n\n[Drafting stopped: ${err.message}]`));
      }
      controller.close();
    },
  });

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
