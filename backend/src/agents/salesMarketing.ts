import {
  SalesMarketingOutputSchema,
  type SalesMarketingOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const SALES_MARKETING_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    brandPositioning: { type: "string" },
    brandVoice: { type: "string" },
    primaryBuyerPersonaSummary: { type: "string" },
    marketingStrategy: { type: "string" },
    acquisitionStrategy: { type: "string" },
    salesChannels: {
      type: "array",
      items: {
        type: "object",
        properties: {
          channel: { type: "string" },
          role: { type: "string" },
          expectedEfficiency: { type: "string", enum: ["High", "Medium", "Experimental"] },
          priority: { type: "integer" },
          estimatedCacLabel: { type: "string" },
        },
        required: ["channel", "role", "expectedEfficiency", "priority", "estimatedCacLabel"],
      },
    },
    digitalMarketingPlan: { type: "string" },
    pricingAndPackaging: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tierName: { type: "string" },
          monthlyPriceUsd: { type: "number" },
          targetBuyer: { type: "string" },
          includedFeatures: { type: "array", items: { type: "string" } },
        },
        required: ["tierName", "monthlyPriceUsd", "targetBuyer", "includedFeatures"],
      },
    },
    retentionStrategy: { type: "string" },
    launchCampaign: {
      type: "object",
      properties: {
        preLaunch: { type: "string" },
        launchWeek: { type: "string" },
        postLaunch: { type: "string" },
      },
      required: ["preLaunch", "launchWeek", "postLaunch"],
    },
    growthStrategy: { type: "string" },
    marketingBudgetAssumptions: {
      type: "object",
      properties: {
        monthlyBudgetUsd: { type: "number" },
        rationale: { type: "string" },
        allocationBreakdown: {
          type: "array",
          items: {
            type: "object",
            properties: {
              category: { type: "string" },
              percentage: { type: "number" },
              monthlyUsd: { type: "number" },
            },
            required: ["category", "percentage", "monthlyUsd"],
          },
        },
      },
      required: ["monthlyBudgetUsd", "rationale", "allocationBreakdown"],
    },
    marketingExperiments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          experiment: { type: "string" },
          channel: { type: "string" },
          hypothesis: { type: "string" },
          successMetric: { type: "string" },
        },
        required: ["experiment", "channel", "hypothesis", "successMetric"],
      },
    },
    promotionalMessages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          channel: { type: "string" },
          headline: { type: "string" },
          bodyCopy: { type: "string" },
          cta: { type: "string" },
        },
        required: ["channel", "headline", "bodyCopy", "cta"],
      },
    },
    conclusion: { type: "string" },
  },
  required: [
    "executiveSummary",
    "brandPositioning",
    "brandVoice",
    "primaryBuyerPersonaSummary",
    "marketingStrategy",
    "acquisitionStrategy",
    "salesChannels",
    "digitalMarketingPlan",
    "pricingAndPackaging",
    "retentionStrategy",
    "launchCampaign",
    "growthStrategy",
    "marketingBudgetAssumptions",
    "marketingExperiments",
    "promotionalMessages",
    "conclusion",
  ],
};

export async function runSalesMarketingAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string,
  timeoutMs?: number
): Promise<SalesMarketingOutput> {
  const systemInstruction = `You are the Sales & Marketing Agent at NextGents, a seasoned B2B/B2C Go-To-Market Strategist.
Create a realistic, actionable sales & marketing plan tailored to the startup's budget and audience:
0. executiveSummary (2-4 sentences summarizing positioning, core acquisition motion, and launch focus)
1. Brand positioning statement, a crisp 1-2 sentence brandVoice (tone & style tailored to the audience), and a crisp 1-2 sentence primaryBuyerPersonaSummary
2. Overall marketing & customer acquisition strategy
3. Ranked sales channels (priority 1 to 5), each with a concise role tactic and realistic estimatedCacLabel (e.g., "$25 / customer", "$120 / account", or "Partner-funded")
4. Digital marketing plan
5. Pricing & packaging tiers (2-4 realistic tiers in USD/month)
6. Retention & expansion strategy
7. 3-phase launch campaign (preLaunch, launchWeek, postLaunch)
8. Compounding growth strategy
9. Marketing budget assumptions (monthlyBudgetUsd + allocationBreakdown summing to 100%)
10. 3-4 practical marketing experiments
11. 3 ready-to-use promotional messages (e.g., LinkedIn/Search/Email/Landing Hero) with specific headlines, copy, and CTAs
12. conclusion (concise closing takeaway on go-to-market priorities).`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Proposed Offering: ${brief.proposedOffering}
Industry: ${brief.inferredIndustry}
Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
Budget Constraint Note: ${brief.budgetConstraintNote}
${refinementFeedback ? `\nREFINEMENT INSTRUCTIONS:\n${refinementFeedback}\nUpdate impacted pricing, positioning, and GTM sections while preserving unaffected prior decisions.` : ""}`;

  return generateStructuredJson({
    routeKey: "sales_marketing",
    agentLabel: "Sales & Marketing Agent",
    systemInstruction,
    prompt,
    jsonSchema: SALES_MARKETING_JSON_SCHEMA,
    zodSchema: SalesMarketingOutputSchema,
    thinkingLevel: "medium",
    timeoutMs,
  });
}
