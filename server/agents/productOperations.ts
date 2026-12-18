import {
  ProductOperationsOutputSchema,
  type ProductOperationsOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";

const PRODUCT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    productConcept: { type: "string" },
    proposedSolution: { type: "string" },
    coreFeatures: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          priority: { type: "string", enum: ["Must-Have MVP", "Phase 2", "Future"] },
          description: { type: "string" },
          complexity: { type: "string", enum: ["Low", "Medium", "High"] },
        },
        required: ["name", "priority", "description", "complexity"],
      },
    },
    uniqueValueProposition: { type: "string" },
    mvpBlueprint: {
      type: "object",
      properties: {
        scopeSummary: { type: "string" },
        outOfScope: { type: "array", items: { type: "string" } },
        launchGoal: { type: "string" },
        estimatedBuildWeeks: { type: "integer" },
      },
      required: ["scopeSummary", "outOfScope", "launchGoal", "estimatedBuildWeeks"],
    },
    technologyRequirements: {
      type: "object",
      properties: {
        frontend: { type: "string" },
        backend: { type: "string" },
        dataAndAi: { type: "string" },
        infrastructure: { type: "string" },
        thirdPartyIntegrations: { type: "array", items: { type: "string" } },
      },
      required: ["frontend", "backend", "dataAndAi", "infrastructure", "thirdPartyIntegrations"],
    },
    developmentRoadmap: {
      type: "array",
      items: {
        type: "object",
        properties: {
          phase: { type: "string" },
          duration: { type: "string" },
          deliverables: { type: "array", items: { type: "string" } },
          milestone: { type: "string" },
        },
        required: ["phase", "duration", "deliverables", "milestone"],
      },
    },
    requiredResourcesAndOps: {
      type: "object",
      properties: {
        initialTeamRoles: { type: "array", items: { type: "string" } },
        operationalWorkflow: { type: "string" },
        keyDependencies: { type: "array", items: { type: "string" } },
      },
      required: ["initialTeamRoles", "operationalWorkflow", "keyDependencies"],
    },
    implementationChallenges: { type: "array", items: { type: "string" } },
    scalabilityPlan: { type: "string" },
    prototypeConcept: {
      type: "object",
      properties: {
        appName: { type: "string" },
        tagline: { type: "string" },
        userFlowSteps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              stepNumber: { type: "integer" },
              title: { type: "string" },
              description: { type: "string" },
            },
            required: ["stepNumber", "title", "description"],
          },
        },
        screens: {
          type: "array",
          items: {
            type: "object",
            properties: {
              screenId: { type: "string" },
              title: { type: "string" },
              purpose: { type: "string" },
              keyElements: { type: "array", items: { type: "string" } },
              primaryAction: { type: "string" },
              sampleMetrics: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "string" },
                  },
                  required: ["label", "value"],
                },
              },
            },
            required: [
              "screenId",
              "title",
              "purpose",
              "keyElements",
              "primaryAction",
              "sampleMetrics",
            ],
          },
        },
      },
      required: ["appName", "tagline", "userFlowSteps", "screens"],
    },
    conclusion: { type: "string" },
  },
  required: [
    "executiveSummary",
    "productConcept",
    "proposedSolution",
    "coreFeatures",
    "uniqueValueProposition",
    "mvpBlueprint",
    "technologyRequirements",
    "developmentRoadmap",
    "requiredResourcesAndOps",
    "implementationChallenges",
    "scalabilityPlan",
    "prototypeConcept",
    "conclusion",
  ],
};

export async function runProductOperationsAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string,
  timeoutMs?: number
): Promise<ProductOperationsOutput> {
  const systemInstruction = `You are the Product & Operations Agent at NextGents, a Principal Product Architect and Technical COO.
Design a concrete, buildable product & operations blueprint specific to the startup idea:
0. executiveSummary (2-4 sentences summarizing the MVP scope, build timeline, and operational approach)
1. Product/service concept and proposed solution
2. 6-8 prioritized core features (Must-Have MVP, Phase 2, Future) — keep each feature name crisp (2-5 words) and description to 1 clear sentence
3. Sharp unique value proposition (1-2 concise sentences)
4. Realistic MVP blueprint (what is in scope, explicit out-of-scope items, launch goal, estimatedBuildWeeks)
5. Practical technology requirements — keep frontend, backend, dataAndAi, infrastructure, and thirdPartyIntegrations as concise, readable stack labels (e.g. "Mobile-First Web (React)", "Node.js REST API", "Vision & NLP AI Model") rather than long prose paragraphs
6. 3-4 phase development roadmap — use clear timeframe durations (e.g. "Weeks 1–4", "Weeks 5–8", "Weeks 9–12"), crisp phase titles, a short milestone summary, and 3 concise deliverables per phase
7. Required team roles, operational workflow, and external dependencies
8. Implementation challenges and scalability plan
9. An interactive prototypeConcept with 4-5 clear userFlowSteps and 4 realistic main screens (each with screenId, title, purpose, 3-5 keyElements, primaryAction, and 2-3 sampleMetrics) so the frontend can render a clickable MVP preview
10. conclusion (concise closing summary of execution readiness and key technical decision).`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Core Problem: ${brief.coreProblem}
Proposed Offering: ${brief.proposedOffering}
Budget Constraint Note: ${brief.budgetConstraintNote}
Target Customer: ${brief.inferredTargetCustomer}
${refinementFeedback ? `\nREFINEMENT INSTRUCTIONS:\n${refinementFeedback}\nUpdate impacted product and operations sections while preserving unaffected prior decisions.` : ""}`;

  return generateStructuredJson({
    routeKey: "product_operations",
    agentLabel: "Product & Operations Agent",
    systemInstruction,
    prompt,
    jsonSchema: PRODUCT_JSON_SCHEMA,
    zodSchema: ProductOperationsOutputSchema,
    thinkingLevel: "medium",
    timeoutMs,
  });
}
