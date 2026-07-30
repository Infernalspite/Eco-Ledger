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
    const { category, description, title } = await req.json();

    if (!category) {
      return new Response(JSON.stringify({ error: "Category is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("OPENAI_API_KEY");
    let buyerCategories: string[] = [];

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
                  content: "Suggest likely buyer categories for surplus materials. Return ONLY a JSON array of strings. No preamble.",
                },
                { role: "user", content: `Title: ${title || ""}, Category: ${category}, Description: ${(description || "").slice(0, 500)}` },
              ],
              temperature: 0.4,
            }),
          });
          const data = await res.json();
          content = data.choices?.[0]?.message?.content || "[]";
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
              max_tokens: 500,
              messages: [
                {
                  role: "user",
                  content: `Given a surplus material listing with title "${title}", category "${category}", and description "${(description || "").slice(0, 500)}", suggest 4-6 likely buyer categories (types of companies that would want this material). Return ONLY a JSON array of strings, no preamble.`,
                },
              ],
            }),
          });
          const data = await res.json();
          content = data.content?.[0]?.text || "[]";
        }

        const match = content.match(/\[[\s\S]*\]/);
        buyerCategories = JSON.parse(match ? match[0] : content);
      } catch {
        buyerCategories = heuristicMatches(category);
      }
    } else {
      buyerCategories = heuristicMatches(category);
    }

    if (!Array.isArray(buyerCategories)) buyerCategories = heuristicMatches(category);

    return new Response(JSON.stringify({ buyer_categories: buyerCategories }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message, buyer_categories: [] }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

function heuristicMatches(category: string): string[] {
  const map: Record<string, string[]> = {
    "Packaging": ["Shipping companies", "E-commerce retailers", "Moving companies", "Craft suppliers"],
    "Furniture": ["Startups furnishing offices", "Nonprofits", "Co-working spaces", "Set design companies"],
    "Textiles & Fabric": ["Apparel manufacturers", "Shoe manufacturers", "Insulation producers", "Upholstery shops"],
    "Construction Materials": ["Construction firms", "Landscapers", "DIY furniture makers", "Pallet recyclers"],
    "IT & Electronics": ["Refurbishment companies", "Schools and nonprofits", "E-waste recyclers", "IT asset disposition firms"],
    "Manufacturing Materials": ["Metal fabricators", "Plastic molders", "Foundries", "Recycling facilities"],
  };
  return map[category] || ["Recycling facilities", "Manufacturers", "Construction firms", "Nonprofits"];
}
