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
    const { text } = await req.json();

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return new Response(JSON.stringify({ error: "Text is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("OPENAI_API_KEY");
    const useOpenAI = !Deno.env.get("ANTHROPIC_API_KEY");

    let promises: { description: string; target_metric: string; target_date: string }[] = [];

    if (apiKey) {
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
                content: "Extract discrete sustainability promises from the text. Return ONLY a JSON array of objects with keys: description, target_metric, target_date (YYYY-MM-DD or empty). No preamble, no explanation.",
              },
              { role: "user", content: text.slice(0, 8000) },
            ],
            temperature: 0.3,
          }),
        });
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content || "[]";
        promises = JSON.parse(content);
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
            max_tokens: 2000,
            messages: [
              {
                role: "user",
                content: `Extract discrete sustainability promises from the following text. Return ONLY a JSON array of objects with keys: description (string), target_metric (string), target_date (YYYY-MM-DD or empty string). No preamble, no explanation, just the JSON array.\n\nText:\n${text.slice(0, 8000)}`,
              },
            ],
          }),
        });
        const data = await res.json();
        const content = data.content?.[0]?.text || "[]";
        const match = content.match(/\[[\s\S]*\]/);
        promises = JSON.parse(match ? match[0] : "[]");
      }
    } else {
      // Fallback: simple heuristic extraction
      promises = extractHeuristic(text);
    }

    if (!Array.isArray(promises)) promises = [];

    return new Response(JSON.stringify({ promises }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message, promises: [] }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

function extractHeuristic(text: string): { description: string; target_metric: string; target_date: string }[] {
  const results: { description: string; target_metric: string; target_date: string }[] = [];
  const sentences = text.split(/[.\n]/);
  const keywords = ["reduce", "achieve", "net-zero", "carbon", "emission", "renewable", "waste", "recycle", "sustainab", "energy", "climate", "net zero"];

  for (const s of sentences) {
    const trimmed = s.trim();
    if (trimmed.length < 15) continue;
    if (keywords.some((k) => trimmed.toLowerCase().includes(k))) {
      const dateMatch = trimmed.match(/20\d{2}/);
      results.push({
        description: trimmed.slice(0, 200),
        target_metric: "See description",
        target_date: dateMatch ? `${dateMatch[0]}-12-31` : "",
      });
    }
    if (results.length >= 5) break;
  }
  return results;
}
