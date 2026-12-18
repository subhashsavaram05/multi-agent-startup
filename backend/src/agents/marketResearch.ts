import {
  MarketResearchOutputSchema,
  type MarketResearchOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";
import { ensureCompetitorGapAnalysis } from "../services/strategicFallbacks.ts";

const MARKET_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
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
          competitorType: { type: "string", enum: ["Direct", "Indirect"] },
          productsAndServices: { type: "string" },
          keyFeatures: { type: "array", items: { type: "string" } },
          targetCustomers: { type: "string" },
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
          "competitorType",
          "productsAndServices",
          "keyFeatures",
          "targetCustomers",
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
    competitorGapAnalysis: {
      type: "object",
      properties: {
        overview: { type: "string" },
        comparisonMatrix: {
          type: "array",
          items: {
            type: "object",
            properties: {
              competitorName: { type: "string" },
              competitorType: { type: "string", enum: ["Direct", "Indirect"] },
              pricing: { type: "string" },
              keyFeatures: { type: "array", items: { type: "string" } },
              targetCustomers: { type: "string" },
              primaryStrength: { type: "string" },
              primaryWeakness: { type: "string" },
            },
            required: [
              "competitorName",
              "competitorType",
              "pricing",
              "keyFeatures",
              "targetCustomers",
              "primaryStrength",
              "primaryWeakness",
            ],
          },
        },
        underservedNeeds: {
          type: "array",
          items: {
            type: "object",
            properties: {
              need: { type: "string" },
              affectedSegment: { type: "string" },
              whyCompetitorsMissIt: { type: "string" },
              severity: { type: "string", enum: ["High", "Medium", "Low"] },
            },
            required: ["need", "affectedSegment", "whyCompetitorsMissIt", "severity"],
          },
        },
        marketGaps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              gapTitle: { type: "string" },
              description: { type: "string" },
              opportunitySizeNote: { type: "string" },
              evidenceBasis: { type: "string" },
            },
            required: ["gapTitle", "description", "opportunitySizeNote", "evidenceBasis"],
          },
        },
        competitiveAdvantages: { type: "array", items: { type: "string" } },
        differentiatingFeatures: {
          type: "array",
          items: {
            type: "object",
            properties: {
              feature: { type: "string" },
              solvesGap: { type: "string" },
              competitorComparison: { type: "string" },
              priority: { type: "string", enum: ["Core MVP", "Near-Term", "Differentiator"] },
            },
            required: ["feature", "solvesGap", "competitorComparison", "priority"],
          },
        },
        strategicRecommendations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              recommendation: { type: "string" },
              rationale: { type: "string" },
              horizon: { type: "string" },
            },
            required: ["recommendation", "rationale", "horizon"],
          },
        },
        researchSources: {
          type: "array",
          items: {
            type: "object",
            properties: {
              source: { type: "string" },
              type: {
                type: "string",
                enum: ["Public Category Knowledge", "Industry Analog", "Requires Verification"],
              },
              note: { type: "string" },
            },
            required: ["source", "type", "note"],
          },
        },
      },
      required: [
        "overview",
        "comparisonMatrix",
        "underservedNeeds",
        "marketGaps",
        "competitiveAdvantages",
        "differentiatingFeatures",
        "strategicRecommendations",
        "researchSources",
      ],
    },
    entryOpportunities: { type: "array", items: { type: "string" } },
    marketThreats: { type: "array", items: { type: "string" } },
    dataLimitationsAndSources: { type: "string" },
    conclusion: { type: "string" },
  },
  required: [
    "executiveSummary",
    "industryOverview",
    "marketSize",
    "marketTrends",
    "customerDemand",
    "growthPotential",
    "competitors",
    "competitorGapAnalysis",
    "entryOpportunities",
    "marketThreats",
    "dataLimitationsAndSources",
    "conclusion",
  ],
};

export async function runMarketResearchAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string,
  timeoutMs?: number
): Promise<MarketResearchOutput> {
  const systemInstruction = `You are the Market Research Agent at NextGents, a senior market intelligence and competitive strategy analyst.
Analyze the startup idea thoroughly AND produce a deep Competitor Gap Analysis:
1. Executive summary (concise 2-4 sentence synthesis of market attractiveness and competitive whitespace)
2. Industry and market overview
3. Target market and market size (TAM, SAM, SOM) in USD millions using bottom-up or top-down transparent logic (keep each valueLabel concise, e.g. "$950M" or "$45M (3-Yr Target)")
4. 4-6 key market trends with 1-10 impact score (each trend phrased as one sharp, readable sentence)
5. Customer demand dynamics (never claim demand is proven without primary evidence)
6. Market growth potential (CAGR estimate + drivers)
7. 4-6 realistic competitors covering BOTH Direct and Indirect competitors (or category alternatives/workarounds). For each, include competitorType, productsAndServices, keyFeatures, targetCustomers, strengths, weaknesses, a crisp one-line opportunityGap showing the concrete unmet need this startup can win, pricingModel, marketPresenceScore (1-100), differentiationScore (1-100), and confidenceNote.
8. competitorGapAnalysis (for the dedicated Competitor Gap Analysis Report):
   - overview of the competitive landscape
   - comparisonMatrix comparing every identified competitor on type, pricing, key features, target customers, primary strength, and primary weakness
   - 3-5 underservedNeeds (need, affectedSegment, whyCompetitorsMissIt, severity)
   - 3-5 actionable marketGaps (gapTitle, description, opportunitySizeNote, evidenceBasis)
   - 3-5 competitiveAdvantages the startup can realistically build
   - 4-6 differentiatingFeatures recommending unique features mapped to specific gaps and how they differ from competitors
   - 4-5 strategicRecommendations with rationale and execution horizon
   - researchSources (honest accounting of source basis — classify as "Public Category Knowledge", "Industry Analog", or "Requires Verification"; NEVER invent fake URLs, fake Gartner/Statista numbers, or fabricated citations)
9. Market entry opportunities & market threats
10. Explicit data limitations & source disclosure, plus a concise conclusion.

CRITICAL RULES:
- Clearly distinguish Verified Research vs Estimate vs Assumption.
- NEVER invent fake academic citations, fake Gartner/Statista statistics, fabricated URLs, or private company revenue numbers.
- If live external search data is unavailable, explicitly explain which figures require primary verification.
- Ensure TAM >= SAM >= SOM mathematically.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Structured Summary: ${brief.oneLineSummary}
Industry: ${brief.inferredIndustry}
Target Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
Key Assumptions: ${brief.keyAssumptions.join("; ")}
${refinementFeedback ? `\nREFINEMENT INSTRUCTIONS:\n${refinementFeedback}\nUpdate impacted market and competitor gap sections while preserving unaffected prior decisions.` : ""}`;

  const output = await generateStructuredJson({
    routeKey: "market_research",
    agentLabel: "Market Research Agent",
    systemInstruction,
    prompt,
    jsonSchema: MARKET_JSON_SCHEMA,
    zodSchema: MarketResearchOutputSchema,
    thinkingLevel: "medium",
    timeoutMs,
  });

  // Enforce TAM >= SAM >= SOM ordering invariant if model slightly drifted
  if (output.marketSize.sam.numericUsdMillions > output.marketSize.tam.numericUsdMillions) {
    output.marketSize.sam.numericUsdMillions = output.marketSize.tam.numericUsdMillions;
  }
  if (output.marketSize.som.numericUsdMillions > output.marketSize.sam.numericUsdMillions) {
    output.marketSize.som.numericUsdMillions = output.marketSize.sam.numericUsdMillions;
  }

  return ensureCompetitorGapAnalysis(output, brief);
}
