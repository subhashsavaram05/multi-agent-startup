import {
  CustomerResearchOutputSchema,
  type CustomerResearchOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const CUSTOMER_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    targetSegments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          segmentName: { type: "string" },
          estimatedSharePct: { type: "number" },
          urgencyScore: { type: "number" },
          description: { type: "string" },
        },
        required: ["segmentName", "estimatedSharePct", "urgencyScore", "description"],
      },
    },
    personas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          role: { type: "string" },
          demographics: { type: "string" },
          goals: { type: "array", items: { type: "string" } },
          frustrations: { type: "array", items: { type: "string" } },
          buyingTriggers: { type: "array", items: { type: "string" } },
          preferredChannels: { type: "array", items: { type: "string" } },
        },
        required: [
          "name",
          "role",
          "demographics",
          "goals",
          "frustrations",
          "buyingTriggers",
          "preferredChannels",
        ],
      },
    },
    painPoints: {
      type: "array",
      items: {
        type: "object",
        properties: {
          pain: { type: "string" },
          severityScore: { type: "number" },
          currentWorkaround: { type: "string" },
        },
        required: ["pain", "severityScore", "currentWorkaround"],
      },
    },
    needsAndExpectations: { type: "array", items: { type: "string" } },
    buyingBehavior: { type: "string" },
    willingnessToPay: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tierLabel: { type: "string" },
          monthlyPriceUsd: { type: "number" },
          rationale: { type: "string" },
          confidence: {
            type: "string",
            enum: ["Low Hypothesis", "Moderate Hypothesis", "Strong Analog"],
          },
        },
        required: ["tierLabel", "monthlyPriceUsd", "rationale", "confidence"],
      },
    },
    acquisitionChallenges: { type: "array", items: { type: "string" } },
    validationQuestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          whatItTests: { type: "string" },
        },
        required: ["question", "whatItTests"],
      },
    },
    validationExperiments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          experiment: { type: "string" },
          hypothesis: { type: "string" },
          successMetric: { type: "string" },
          timeline: { type: "string" },
        },
        required: ["experiment", "hypothesis", "successMetric", "timeline"],
      },
    },
  },
  required: [
    "targetSegments",
    "personas",
    "painPoints",
    "needsAndExpectations",
    "buyingBehavior",
    "willingnessToPay",
    "acquisitionChallenges",
    "validationQuestions",
    "validationExperiments",
  ],
};

export async function runCustomerResearchAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string
): Promise<CustomerResearchOutput> {
  const systemInstruction = `You are the Customer Research Agent at NextGents, an expert in customer discovery and jobs-to-be-done research.
Produce a rigorous, practical customer analysis:
1. 3-4 target customer segments whose estimatedSharePct values sum to ~100%
2. 2-3 detailed, grounded customer personas
3. 4-6 ranked pain points with severityScore (1-10) and current workaround
4. Customer needs & expectations
5. Buying behavior & procurement cycle
6. Willingness-to-pay hypotheses clearly labeled as hypotheses/analogs
7. Customer acquisition challenges
8. 6-8 non-leading "Mom Test" style practical customer interview questions
9. 3-4 concrete validation experiments with measurable success criteria.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Core Problem: ${brief.coreProblem}
Proposed Offering: ${brief.proposedOffering}
Industry: ${brief.inferredIndustry}
Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
${refinementFeedback ? `\nCOORDINATOR REFINEMENT REQUEST:\n${refinementFeedback}\nAddress every point requested above.` : ""}`;

  return generateStructuredJson({
    agentLabel: "Customer Research Agent",
    systemInstruction,
    prompt,
    jsonSchema: CUSTOMER_JSON_SCHEMA,
    zodSchema: CustomerResearchOutputSchema,
    thinkingLevel: "medium",
  });
}
