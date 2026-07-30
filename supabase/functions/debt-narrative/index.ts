import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { totalDebt, totalBase, paidPct, promiseCount, evidenceCount, overdueCount } = await req.json();

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("OPENAI_API_KEY");
    let summary = "";

    if (apiKey) {
      try {
        const useOpenAI = !Deno.env.get("ANTHROPIC_API_KEY");

        if (useOpenAI) {
          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content: "Write a concise 2-3 sentence plain-language summary of a company's sustainability debt score status. Be factual and specific. No preamble.",
                },
                {
                  role: "user",
                  content: `Total debt: ${totalDebt}, Base debt: ${totalBase}, Paid down: ${paidPct}%, Active promises: ${promiseCount}, Evidence items: ${evidenceCount}, Overdue promises: ${overdueCount}.`,
                },
              ],
              temperature: 0.5,
            }),
          });
          const data = await res.json();
          summary = data.choices?.[0]?.message?.content || "";
        } else {
          const res = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-api-key": apiKey,
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify({
              model: "claude-3-5-sonnet-20241022",
              max_tokens: 300,
              messages: [
                {
                  role: "user",
                  content: `Write a concise 2-3 sentence plain-language summary of a company's sustainability debt score status. Be factual and specific. Here are the numbers: Total debt score: ${totalDebt}, Original base debt: ${totalBase}, Percentage paid down: ${paidPct}%, Active promises: ${promiseCount}, Verified evidence items: ${evidenceCount}, Overdue promises: ${overdueCount}. Just return the summary text, no preamble.`,
                },
              ],
            }),
          });
          const data = await res.json();
          summary = data.content?.[0]?.text || "";
        }
      } catch {
        summary = "";
      }
    }

    if (!summary) {
      summary =
        `Your company's sustainability debt stands at ${Math.round(totalDebt).toLocaleString()} points, ` +
        `${paidPct}% paid down from the original ${Math.round(totalBase).toLocaleString()}. ` +
        `${evidenceCount} verified evidence items have been recorded across ${promiseCount} promises. ` +
        `${overdueCount} promise(s) are overdue and accruing additional debt.`;
    }

    return new Response(JSON.stringify({ summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message, summary: "Unable to generate narrative at this time." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
