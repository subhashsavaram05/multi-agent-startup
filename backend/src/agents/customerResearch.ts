import {
  CustomerResearchOutputSchema,
  type CustomerResearchOutput,
  type StartupBrief,
} from "../schemas/startup.ts";
import { generateStructuredJson } from "../services/geminiService.ts";
import { ensureStartupIdeaValidation } from "../services/strategicFallbacks.ts";

const CUSTOMER_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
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
          frequency: { type: "string" },
          currentWorkaround: { type: "string" },
        },
        required: ["pain", "severityScore", "frequency", "currentWorkaround"],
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
    startupIdeaValidation: {
      type: "object",
      properties: {
        genuineProblemAssessment: {
          type: "object",
          properties: {
            verdict: {
              type: "string",
              enum: [
                "Plausible Problem (Needs Evidence)",
                "Unvalidated Hypothesis",
                "Weak / Low-Urgency Signal",
              ],
            },
            summary: { type: "string" },
            whyItMatters: { type: "string" },
            evidenceDisclaimer: { type: "string" },
          },
          required: ["verdict", "summary", "whyItMatters", "evidenceDisclaimer"],
        },
        targetCustomerAnalysis: {
          type: "object",
          properties: {
            primaryBuyer: { type: "string" },
            endUser: { type: "string" },
            earlyAdopterProfile: { type: "string" },
            reachabilityNote: { type: "string" },
          },
          required: ["primaryBuyer", "endUser", "earlyAdopterProfile", "reachabilityNote"],
        },
        problemSeverityAndFrequency: {
          type: "array",
          items: {
            type: "object",
            properties: {
              problem: { type: "string" },
              severityScore: { type: "number" },
              frequency: { type: "string" },
              impactOfInaction: { type: "string" },
              currentAlternative: { type: "string" },
            },
            required: [
              "problem",
              "severityScore",
              "frequency",
              "impactOfInaction",
              "currentAlternative",
            ],
          },
        },
        existingAlternatives: {
          type: "array",
          items: {
            type: "object",
            properties: {
              alternative: { type: "string" },
              type: {
                type: "string",
                enum: ["Direct Competitor", "Indirect Tool", "Manual Workaround", "Status Quo"],
              },
              strengths: { type: "string" },
              limitations: { type: "string" },
              switchingFriction: { type: "string", enum: ["High", "Medium", "Low"] },
            },
            required: ["alternative", "type", "strengths", "limitations", "switchingFriction"],
          },
        },
        willingnessToPayAssessment: {
          type: "object",
          properties: {
            summary: { type: "string" },
            pricingSensitivity: { type: "string", enum: ["High", "Moderate", "Low"] },
            validationStatus: {
              type: "string",
              enum: ["Hypothesis — Unproven", "Analog-Supported Hypothesis"],
            },
            keySignalsToTest: { type: "array", items: { type: "string" } },
          },
          required: ["summary", "pricingSensitivity", "validationStatus", "keySignalsToTest"],
        },
        problemSolutionFit: {
          type: "object",
          properties: {
            fitRating: {
              type: "string",
              enum: [
                "Strong Hypothesis (Unverified)",
                "Moderate Hypothesis",
                "Early Hypothesis",
              ],
            },
            summary: { type: "string" },
            keyAssumptions: { type: "array", items: { type: "string" } },
            biggestFitRisk: { type: "string" },
          },
          required: ["fitRating", "summary", "keyAssumptions", "biggestFitRisk"],
        },
        productMarketFitAssumptions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              assumption: { type: "string" },
              riskLevel: { type: "string", enum: ["High", "Medium", "Low"] },
              howToTest: { type: "string" },
              falsificationCriteria: { type: "string" },
            },
            required: ["assumption", "riskLevel", "howToTest", "falsificationCriteria"],
          },
        },
        criticalAssumptions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              assumption: { type: "string" },
              category: { type: "string" },
              riskLevel: { type: "string", enum: ["High", "Medium", "Low"] },
              validationPriority: { type: "integer" },
            },
            required: ["assumption", "category", "riskLevel", "validationPriority"],
          },
        },
        majorBusinessRisks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              risk: { type: "string" },
              category: { type: "string" },
              severity: { type: "string", enum: ["High", "Medium", "Low"] },
              mitigation: { type: "string" },
            },
            required: ["risk", "category", "severity", "mitigation"],
          },
        },
        evidenceGaps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              gap: { type: "string" },
              whyItMatters: { type: "string" },
              howToGatherEvidence: { type: "string" },
            },
            required: ["gap", "whyItMatters", "howToGatherEvidence"],
          },
        },
        recommendations: { type: "array", items: { type: "string" } },
      },
      required: [
        "genuineProblemAssessment",
        "targetCustomerAnalysis",
        "problemSeverityAndFrequency",
        "existingAlternatives",
        "willingnessToPayAssessment",
        "problemSolutionFit",
        "productMarketFitAssumptions",
        "criticalAssumptions",
        "majorBusinessRisks",
        "evidenceGaps",
        "recommendations",
      ],
    },
    conclusion: { type: "string" },
  },
  required: [
    "executiveSummary",
    "targetSegments",
    "personas",
    "painPoints",
    "needsAndExpectations",
    "buyingBehavior",
    "willingnessToPay",
    "acquisitionChallenges",
    "validationQuestions",
    "validationExperiments",
    "startupIdeaValidation",
    "conclusion",
  ],
};

function enforceEvidenceHonesty(output: CustomerResearchOutput): CustomerResearchOutput {
  if (output.startupIdeaValidation) {
    const disc = output.startupIdeaValidation.genuineProblemAssessment.evidenceDisclaimer.trim();
    if (!disc.toLowerCase().includes("not proven") && !disc.toLowerCase().includes("unproven") && !disc.toLowerCase().includes("no actual customer")) {
      output.startupIdeaValidation.genuineProblemAssessment.evidenceDisclaimer = `${disc} Customer demand is not proven until validated with direct interviews, usage data, or paid commitments from real target customers.`;
    }
    output.startupIdeaValidation.criticalAssumptions =
      output.startupIdeaValidation.criticalAssumptions
        .sort((a, b) => a.validationPriority - b.validationPriority)
        .map((item, idx) => ({ ...item, validationPriority: idx + 1 }));
  }
  return output;
}

export async function runCustomerResearchAgent(
  brief: StartupBrief,
  rawIdea: string,
  refinementFeedback?: string,
  timeoutMs?: number
): Promise<CustomerResearchOutput> {
  const systemInstruction = `You are the Customer Research Agent at NextGents, an expert in customer discovery, jobs-to-be-done research, and Lean Startup idea validation.
Produce BOTH a rigorous customer analysis AND a complete Startup Idea Validation assessment:
1. executiveSummary (2-4 sentences summarizing customer hypotheses and validation priorities)
2. 3-4 target customer segments whose estimatedSharePct values sum to ~100%
3. 2-3 detailed, grounded customer personas
4. 4-6 ranked pain points with severityScore (1-10), frequency (e.g., Daily, Weekly, Monthly), and currentWorkaround
5. Customer needs & expectations
6. Buying behavior & procurement cycle
7. Willingness-to-pay hypotheses clearly labeled as hypotheses/analogs
8. Customer acquisition challenges
9. 6-8 non-leading "Mom Test" style practical customer interview questions
10. 3-4 concrete validation experiments with measurable success criteria
11. startupIdeaValidation covering:
   - genuineProblemAssessment (honest verdict — NEVER claim demand is proven without actual customer evidence!)
   - targetCustomerAnalysis (primaryBuyer, endUser, earlyAdopterProfile, reachabilityNote)
   - problemSeverityAndFrequency (3-5 problems with severity 1-10, frequency, impact of inaction, current alternative)
   - existingAlternatives (3-5 alternatives including direct competitors, indirect tools, manual workarounds, and status quo)
   - willingnessToPayAssessment (summary, pricingSensitivity, validationStatus, keySignalsToTest)
   - problemSolutionFit (fitRating — always framed as hypothesis/unverified — summary, keyAssumptions, biggestFitRisk)
   - productMarketFitAssumptions (3-5 testable assumptions with riskLevel, howToTest, falsificationCriteria)
   - criticalAssumptions (4-6 ranked assumptions with category, riskLevel, validationPriority 1..N)
   - majorBusinessRisks (3-5 customer/demand/adoption risks with mitigation)
   - evidenceGaps (4-6 specific gaps describing what real-world evidence is currently missing and how to collect it)
   - recommendations (4-5 immediate next validation steps before scaling spend)
12. conclusion (concise closing assessment).

CRITICAL RULE:
- NEVER claim that customer demand, problem-solution fit, or willingness to pay is "proven" or "confirmed" without actual real-world customer evidence provided in the brief. Frame everything honestly as hypotheses requiring validation.`;

  const prompt = `Startup Title: ${brief.startupTitle}
Raw User Idea: ${rawIdea}
Core Problem: ${brief.coreProblem}
Proposed Offering: ${brief.proposedOffering}
Industry: ${brief.inferredIndustry}
Geography: ${brief.inferredGeography}
Target Customer: ${brief.inferredTargetCustomer}
${refinementFeedback ? `\nREFINEMENT INSTRUCTIONS:\n${refinementFeedback}\nUpdate impacted customer and validation sections while preserving unaffected prior decisions.` : ""}`;

  const output = await generateStructuredJson({
    routeKey: "customer_research",
    agentLabel: "Customer Research Agent",
    systemInstruction,
    prompt,
    jsonSchema: CUSTOMER_JSON_SCHEMA,
    zodSchema: CustomerResearchOutputSchema,
    thinkingLevel: "medium",
    timeoutMs,
  });

  return ensureStartupIdeaValidation(enforceEvidenceHonesty(output), brief);
}
