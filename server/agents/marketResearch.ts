import {
  MarketResearchOutputSchema,
  type MarketResearchOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const MARKET_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    industryOverview: { type: "string" },
    marketSize: {
      type: "object",
      properties: {
        tam: {
          type: "object",
          properties: {
            valueLabel: { type: "string" },
            numericUsdMillions: { type: "number" },
            methodology: { type: "string" },
            classification: { type: "string", enum: ["Verified Research", "Estimate", "Assumption"] },
          },
          required: ["valueLabel", "numericUsdMillions", "methodology", "classification"],
        },
        sam: {
          type: "object",
          properties: {
            valueLabel: { type: "string" },
            numericUsdMillions: { type: "number" },
            methodology: { type: "string" },
            classification: { type: "string", enum: ["Verified Research", "Estimate", "Assumption"] },
          },
          required: ["valueLabel", "numericUsdMillions", "methodology", "classification"],
        },
        som: {
          type: "object",
          properties: {
            valueLabel: { type: "string" },
            numericUsdMillions: { type: "number" },
            methodology: { type: "string" },
            classification: { type: "string", enum: ["Verified Research", "Estimate", "Assumption"] },
          },
          required: ["valueLabel", "numericUsdMillions", "methodology", "classification"],
        },
      },
      required: ["tam", "sam", "som"],
    },
    marketTrends: {
      type: "array",
      items: {
        type: "object",
        properties: {
          trend: { type: "string" },
          impactScore: { type: "number" },
          timeframe: { type: "string" },
          classification: { type: "string", enum: ["Verified Research", "Estimate", "Assumption"] },
        },
        required: ["trend", "impactScore", "timeframe", "classification"],
      },
    },
    customerDemand: { type: "string" },
    growthPotential: {
      type: "object",
      properties: {
        cagrEstimatePct: { type: "number" },
        timeframe: { type: "string" },
        drivers: { type: "array", items: { type: "string" } },
        classification: { type: "string", enum: ["Verified Research", "Estimate", "Assumption"] },
      },
      required: ["cagrEstimatePct", "timeframe", "drivers", "classification"],
    },
    competitors: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          positioning: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          weaknesses: { type: "array", items: { type: "string" } },
          opportunityGap: { type: "string" },
          pricingModel: { type: "string" },
          marketPresenceScore: { type: "number" },
          differentiationScore: { type: "number" },
          confidenceNote: { type: "string" },
        },
        required: [
          "name",
          "positioning",
          "strengths",
          "weaknesses",
          "opportunityGap",
          "pricingModel",
          "marketPresenceScore",
          "differentiationScore",
          "confidenceNote",
        ],
      },
    },
    entryOpportunities: { type: "array", items: { type: "string" } },
    marketThreats: { type: "array", items: { type: "string" } },
    dataLimitationsAndSources: { type: "string" },
  },
  required: [
    "industryOverview",
    "marketSize",
    "marketTrends",
    "customerDemand",
    "growthPotential",
    "competitors",
    "entryOpportunities",
    "marketThreats",
    "dataLimitationsAndSources",
  ],
};

export async function runMarketResearchAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string
): Promise<MarketResearchOutput> {
  const systemInstruction = `You are the Market Research Agent at NextGents, a senior market intelligence analyst.
Analyze the startup idea thoroughly:
1. Industry and market overview
2. Target market and market size (TAM, SAM, SOM) in USD millions using bottom-up or top-down transparent logic (keep each valueLabel concise, e.g. "$950M" or "$45M (3-Yr Target)")
3. 4-6 key market trends with 1-10 impact score (each trend phrased as one sharp, readable sentence)
4. Customer demand dynamics
5. Market growth potential (CAGR estimate + drivers)
6. 3-5 realistic competitors or category alternatives — include concise positioning, core strength(s), weaknesses, and a crisp one-line opportunityGap showing the concrete unmet need this startup can win (if exact pricing/share isn't externally verified, state clearly in confidenceNote)
7. Market entry opportunities & market threats
8. Explicit data limitations & source disclosure

CRITICAL RULES:
- Clearly distinguish Verified Research vs Estimate vs Assumption.
- NEVER invent fake academic citations, fake Gartner/Statista statistics, or fabricated private company revenue numbers.
- If live external search data is unavailable, explicitly explain in dataLimitationsAndSources which figures are directional top-down/bottom-up estimates requiring primary validation.
- Ensure TAM >= SAM >= SOM mathematically.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Structured Summary: ${brief.oneLineSummary}
Industry: ${brief.inferredIndustry}
Target Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
Key Assumptions: ${brief.keyAssumptions.join("; ")}
${refinementFeedback ? `\nCOORDINATOR REFINEMENT REQUEST:\n${refinementFeedback}\nAddress every point requested above.` : ""}`;

  const output = await generateStructuredJson({
    agentLabel: "Market Research Agent",
    systemInstruction,
    prompt,
    jsonSchema: MARKET_JSON_SCHEMA,
    zodSchema: MarketResearchOutputSchema,
    thinkingLevel: "medium",
  });

  // Enforce TAM >= SAM >= SOM ordering invariant if model slightly drifted
  if (output.marketSize.sam.numericUsdMillions > output.marketSize.tam.numericUsdMillions) {
    output.marketSize.sam.numericUsdMillions = output.marketSize.tam.numericUsdMillions;
  }
  if (output.marketSize.som.numericUsdMillions > output.marketSize.sam.numericUsdMillions) {
    output.marketSize.som.numericUsdMillions = output.marketSize.sam.numericUsdMillions;
  }

  return output;
}
