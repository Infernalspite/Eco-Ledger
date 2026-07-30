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
    const { category, amount } = await req.json();

    if (!category || typeof amount !== "number") {
      return new Response(JSON.stringify({ error: "Category and amount are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Bucket the amount for privacy — never send exact figures to AI
    const bucket = bucketAmount(amount);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("OPENAI_API_KEY");
    let emissionsKg: number | null = null;
    let usedAi = false;

    if (apiKey) {
      try {
        const useOpenAI = !Deno.env.get("ANTHROPIC_API_KEY");
        let content = "";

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
                  content: "Estimate kg CO2 emissions for a purchase. Return ONLY a JSON object: {\"kg_co2\": number}. No preamble.",
                },
                { role: "user", content: `Category: ${category}, Amount bucket: ${bucket}` },
              ],
              temperature: 0.3,
            }),
          });
          const data = await res.json();
          content = data.choices?.[0]?.message?.content || "{}";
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
              max_tokens: 200,
              messages: [
                {
                  role: "user",
                  content: `Estimate the kg CO2 emissions for a purchase in the category "${category}" with an amount in the bucket "${bucket}". Return ONLY a JSON object: {"kg_co2": number}. No preamble.`,
                },
              ],
            }),
          });
          const data = await res.json();
          content = data.content?.[0]?.text || "{}";
        }

        const parsed = JSON.parse(content);
        if (parsed.kg_co2) {
          emissionsKg = Math.round(parsed.kg_co2 * amount);
          usedAi = true;
        }
      } catch {
        // Fall back to heuristic
      }
    }

    if (emissionsKg === null) {
      // Heuristic fallback: category-based multiplier
      const factors: Record<string, number> = {
        "Office Supplies": 0.35,
        "IT & Electronics": 0.52,
        "Business Travel - Air": 0.18,
        "Business Travel - Ground": 0.09,
        "Utilities - Electricity": 0.42,
        "Utilities - Gas": 0.53,
        "Logistics & Shipping": 0.61,
        "Manufacturing Materials": 0.78,
        "Food & Beverage": 0.31,
        "Professional Services": 0.12,
      };
      const factor = factors[category] || 0.4;
      emissionsKg = Math.round(amount * factor);
    }

    return new Response(JSON.stringify({
      estimated_emissions_kg: emissionsKg,
      is_estimated: true,
      source: usedAi ? "ai" : "heuristic",
      amount_bucket: bucket,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

function bucketAmount(amount: number): string {
  if (amount < 100) return "under $100";
  if (amount < 500) return "$100–500";
  if (amount < 1000) return "$500–1,000";
  if (amount < 5000) return "$1,000–5,000";
  if (amount < 25000) return "$5,000–25,000";
  return "over $25,000";
}
