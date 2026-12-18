import {
  AGENT_KEYS,
  AGENT_LABELS,
  type AgentKey,
  type AgentRunRecord,
  type CoordinatorReport,
  type CustomerResearchOutput,
  type FinancialRiskOutput,
  type MarketResearchOutput,
  type ProductOperationsOutput,
  type SalesMarketingOutput,
  type StartupRecord,
  type StartupVersionSummary,
} from "../schemas/startup.ts";

function mdCell(value: unknown): string {
  return String(value ?? "—")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim();
}

function mdBullets(items: string[], emptyText = "None recorded."): string {
  const cleaned = items.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) return `_ ${emptyText} _`.replace(/_ /g, "_").replace(/ _/g, "_");
  return cleaned.map((item) => `- ${item}`).join("\n");
}

function usd(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(value)).toLocaleString("en-US")}`;
}

export function slugifyFilename(input: string, fallback = "nextgents-report"): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

function reportHeader(title: string, startup: StartupRecord, subtitle?: string): string {
  const startupName = startup.briefJson?.startupTitle || startup.idea.slice(0, 60);
  const lines = [
    `# ${title}`,
    "",
    `**Startup:** ${startupName}  `,
    `**Version:** v${startup.currentVersion}  `,
    `**Generated:** ${new Date(startup.updatedAt).toISOString()}  `,
  ];
  if (subtitle) lines.push(`**Scope:** ${subtitle}  `);
  lines.push("", "---", "");
  return lines.join("\n");
}

export function buildMarketAgentMarkdown(
  data: MarketResearchOutput,
  startup: StartupRecord
): string {
  const compRows = data.competitors.map(
    (c) =>
      `| ${mdCell(c.name)} | ${mdCell(c.competitorType ?? "Direct")} | ${mdCell(c.pricingModel)} | ${c.marketPresenceScore}/100 | ${c.differentiationScore}/100 | ${mdCell(c.positioning)} |`
  );
  const trendLines = data.marketTrends.map(
    (t) => `${t.trend} (Impact: ${t.impactScore}/10, ${t.timeframe}, ${t.classification})`
  );
  const gapSummary = data.competitorGapAnalysis
    ? [
        "",
        "### Competitor Gap Highlights",
        "",
        data.competitorGapAnalysis.overview,
        "",
        "**Top Market Gaps:**",
        mdBullets(
          data.competitorGapAnalysis.marketGaps.map(
            (g) => `**${g.gapTitle}:** ${g.description} _(${g.evidenceBasis})_`
          )
        ),
        "",
        "**Recommended Differentiating Features:**",
        mdBullets(
          data.competitorGapAnalysis.differentiatingFeatures.map(
            (f) => `**${f.feature}** [${f.priority}] — solves: ${f.solvesGap}`
          )
        ),
      ].join("\n")
    : "";

  const recommendations = data.competitorGapAnalysis?.strategicRecommendations.length
    ? data.competitorGapAnalysis.strategicRecommendations.map(
        (r) => `**${r.recommendation}** (${r.horizon}) — ${r.rationale}`
      )
    : data.entryOpportunities.map((o) => `Pursue entry wedge: ${o}`);

  return [
    reportHeader("Market Research Agent — Analytical Report", startup, "Market Sizing, Trends & Competitor Gap Analysis"),
    "## 1. Executive Summary",
    "",
    data.executiveSummary || data.industryOverview,
    "",
    "## 2. Research Findings",
    "",
    "### Market Sizing (TAM / SAM / SOM)",
    "",
    "| Tier | Estimate | Classification | Methodology |",
    "| :--- | :---: | :--- | :--- |",
    `| TAM | ${mdCell(data.marketSize.tam.valueLabel)} | ${mdCell(data.marketSize.tam.classification)} | ${mdCell(data.marketSize.tam.methodology)} |`,
    `| SAM | ${mdCell(data.marketSize.sam.valueLabel)} | ${mdCell(data.marketSize.sam.classification)} | ${mdCell(data.marketSize.sam.methodology)} |`,
    `| SOM | ${mdCell(data.marketSize.som.valueLabel)} | ${mdCell(data.marketSize.som.classification)} | ${mdCell(data.marketSize.som.methodology)} |`,
    "",
    `### Growth Potential`,
    "",
    `Estimated CAGR: **${data.growthPotential.cagrEstimatePct}%** (${data.growthPotential.timeframe}, ${data.growthPotential.classification}).`,
    "",
    mdBullets(data.growthPotential.drivers),
    "",
    "### Key Market Trends",
    "",
    mdBullets(trendLines),
    "",
    "## 3. Detailed Analysis",
    "",
    "### Industry Overview",
    "",
    data.industryOverview,
    "",
    "### Customer Demand Dynamics",
    "",
    data.customerDemand,
    "",
    "### Competitive Landscape",
    "",
    "| Competitor | Type | Pricing | Presence | Differentiation | Positioning |",
    "| :--- | :--- | :--- | :---: | :---: | :--- |",
    ...compRows,
    gapSummary,
    "",
    "## 4. Evidence and Assumptions",
    "",
    data.dataLimitationsAndSources,
    ...(data.competitorGapAnalysis?.researchSources.length
      ? [
          "",
          "### Sources & Basis",
          "",
          mdBullets(
            data.competitorGapAnalysis.researchSources.map(
              (s) => `**${s.source}** (${s.type}): ${s.note}`
            )
          ),
        ]
      : []),
    "",
    "## 5. Opportunities",
    "",
    mdBullets(data.entryOpportunities),
    "",
    "## 6. Risks and Limitations",
    "",
    mdBullets(data.marketThreats),
    "",
    "## 7. Recommendations",
    "",
    mdBullets(recommendations),
    "",
    "## 8. Conclusion",
    "",
    data.conclusion ||
      "Market sizing and competitor positioning above should be treated as directional hypotheses until verified through direct buyer interviews and live pricing checks.",
    "",
  ].join("\n");
}

export function buildCustomerAgentMarkdown(
  data: CustomerResearchOutput,
  startup: StartupRecord
): string {
  const segRows = data.targetSegments.map(
    (s) =>
      `| ${mdCell(s.segmentName)} | ${s.estimatedSharePct}% | ${s.urgencyScore}/10 | ${mdCell(s.description)} |`
  );
  const wtpRows = data.willingnessToPay.map(
    (w) =>
      `| ${mdCell(w.tierLabel)} | ${usd(w.monthlyPriceUsd)}/mo | ${mdCell(w.confidence)} | ${mdCell(w.rationale)} |`
  );
  const val = data.startupIdeaValidation;

  return [
    reportHeader("Customer Research Agent — Analytical Report", startup, "Personas, Pain Points & Startup Idea Validation"),
    "## 1. Executive Summary",
    "",
    data.executiveSummary ||
      val?.genuineProblemAssessment.summary ||
      data.buyingBehavior,
    "",
    "## 2. Research Findings",
    "",
    "### Target Customer Segments",
    "",
    "| Segment | Est. Share | Urgency | Description |",
    "| :--- | :---: | :---: | :--- |",
    ...segRows,
    "",
    "### Ranked Pain Points",
    "",
    mdBullets(
      data.painPoints.map(
        (p) =>
          `**${p.pain}** — Severity ${p.severityScore}/10${p.frequency ? `, Frequency: ${p.frequency}` : ""}. Current workaround: ${p.currentWorkaround}`
      )
    ),
    "",
    "## 3. Detailed Analysis",
    "",
    "### Customer Personas",
    "",
    ...data.personas.flatMap((p) => [
      `#### ${p.name} — ${p.role}`,
      `${p.demographics}`,
      "",
      `- **Goals:** ${p.goals.join("; ")}`,
      `- **Frustrations:** ${p.frustrations.join("; ")}`,
      `- **Buying Triggers:** ${p.buyingTriggers.join("; ")}`,
      `- **Preferred Channels:** ${p.preferredChannels.join(", ")}`,
      "",
    ]),
    "### Buying Behavior",
    "",
    data.buyingBehavior,
    "",
    "### Willingness-to-Pay Hypotheses",
    "",
    "| Tier | Monthly Price | Confidence | Rationale |",
    "| :--- | :---: | :--- | :--- |",
    ...wtpRows,
    ...(val
      ? [
          "",
          "### Idea Validation Snapshot",
          "",
          `- **Problem Verdict:** ${val.genuineProblemAssessment.verdict}`,
          `- **Problem-Solution Fit:** ${val.problemSolutionFit.fitRating}`,
          `- **WTP Validation Status:** ${val.willingnessToPayAssessment.validationStatus}`,
        ]
      : []),
    "",
    "## 4. Evidence and Assumptions",
    "",
    val?.genuineProblemAssessment.evidenceDisclaimer ||
      "All customer demand, persona, and willingness-to-pay statements are analytical hypotheses until confirmed with real target customers.",
    ...(val?.evidenceGaps.length
      ? [
          "",
          "### Key Evidence Gaps",
          "",
          mdBullets(
            val.evidenceGaps.map(
              (g) => `**${g.gap}:** ${g.whyItMatters} _(How to gather: ${g.howToGatherEvidence})_`
            )
          ),
        ]
      : []),
    "",
    "## 5. Opportunities",
    "",
    mdBullets(data.needsAndExpectations),
    "",
    "## 6. Risks and Limitations",
    "",
    mdBullets([
      ...data.acquisitionChallenges,
      ...(val?.majorBusinessRisks.map(
        (r) => `[${r.severity}] **${r.risk}** (${r.category}) — Mitigation: ${r.mitigation}`
      ) ?? []),
    ]),
    "",
    "## 7. Recommendations",
    "",
    mdBullets(
      val?.recommendations.length
        ? val.recommendations
        : data.validationExperiments.map(
            (e) => `Run **${e.experiment}** (${e.timeline}) — Success metric: ${e.successMetric}`
          )
    ),
    "",
    "## 8. Conclusion",
    "",
    data.conclusion ||
      "Execute the prioritized customer interviews and validation experiments before committing capital to full-scale product development.",
    "",
  ].join("\n");
}

export function buildProductAgentMarkdown(
  data: ProductOperationsOutput,
  startup: StartupRecord
): string {
  const featureRows = data.coreFeatures.map(
    (f) => `| ${mdCell(f.name)} | ${mdCell(f.priority)} | ${mdCell(f.complexity)} | ${mdCell(f.description)} |`
  );
  return [
    reportHeader("Product & Operations Agent — Analytical Report", startup, "MVP Blueprint, Architecture & Operations"),
    "## 1. Executive Summary",
    "",
    data.executiveSummary || data.productConcept,
    "",
    "## 2. Research Findings",
    "",
    `**Unique Value Proposition:** ${data.uniqueValueProposition}`,
    "",
    "### Core Feature Matrix",
    "",
    "| Feature | Priority | Complexity | Description |",
    "| :--- | :--- | :---: | :--- |",
    ...featureRows,
    "",
    "## 3. Detailed Analysis",
    "",
    "### Product Concept & Proposed Solution",
    "",
    data.productConcept,
    "",
    data.proposedSolution,
    "",
    "### MVP Blueprint",
    "",
    `- **Scope:** ${data.mvpBlueprint.scopeSummary}`,
    `- **Launch Goal:** ${data.mvpBlueprint.launchGoal}`,
    `- **Estimated Build Time:** ${data.mvpBlueprint.estimatedBuildWeeks} weeks`,
    `- **Out of Scope for MVP:** ${data.mvpBlueprint.outOfScope.join("; ")}`,
    "",
    "### Technology Stack",
    "",
    `- **Frontend:** ${data.technologyRequirements.frontend}`,
    `- **Backend:** ${data.technologyRequirements.backend}`,
    `- **Data & AI:** ${data.technologyRequirements.dataAndAi}`,
    `- **Infrastructure:** ${data.technologyRequirements.infrastructure}`,
    `- **Integrations:** ${data.technologyRequirements.thirdPartyIntegrations.join(", ")}`,
    "",
    "### Development Roadmap",
    "",
    mdBullets(
      data.developmentRoadmap.map(
        (p) => `**${p.phase}** (${p.duration}) — ${p.deliverables.join(", ")}. Milestone: ${p.milestone}`
      )
    ),
    "",
    "## 4. Evidence and Assumptions",
    "",
    "Build timeline, team roles, and stack choices assume the stated budget constraint and a lean iterative release cadence.",
    "",
    "### Key Dependencies",
    "",
    mdBullets(data.requiredResourcesAndOps.keyDependencies),
    "",
    "## 5. Opportunities",
    "",
    data.scalabilityPlan,
    "",
    "## 6. Risks and Limitations",
    "",
    mdBullets(data.implementationChallenges),
    "",
    "## 7. Recommendations",
    "",
    mdBullets([
      `Keep Phase 1 strictly locked to Must-Have MVP features (${data.coreFeatures.filter((f) => f.priority === "Must-Have MVP").map((f) => f.name).join(", ")}).`,
      `Staff initial roles: ${data.requiredResourcesAndOps.initialTeamRoles.join(", ")}.`,
      `Validate the ${data.prototypeConcept.screens.length}-screen clickable prototype with early adopters prior to full engineering.`,
    ]),
    "",
    "## 8. Conclusion",
    "",
    data.conclusion ||
      "Delivering the focused MVP first reduces engineering risk and yields real customer usage data to guide Phase 2.",
    "",
  ].join("\n");
}

export function buildSalesAgentMarkdown(
  data: SalesMarketingOutput,
  startup: StartupRecord
): string {
  const tierRows = data.pricingAndPackaging.map(
    (t) =>
      `| ${mdCell(t.tierName)} | ${usd(t.monthlyPriceUsd)}/mo | ${mdCell(t.targetBuyer)} | ${mdCell(t.includedFeatures.join(", "))} |`
  );
  const chanRows = data.salesChannels.map(
    (c) => `| P${c.priority} | ${mdCell(c.channel)} | ${mdCell(c.expectedEfficiency)} | ${mdCell(c.role)} |`
  );
  return [
    reportHeader("Sales & Marketing Agent — Analytical Report", startup, "Positioning, Pricing & Go-To-Market"),
    "## 1. Executive Summary",
    "",
    data.executiveSummary || data.brandPositioning,
    "",
    "## 2. Research Findings",
    "",
    "### Ranked Sales Channels",
    "",
    "| Priority | Channel | Expected Efficiency | Role |",
    "| :---: | :--- | :---: | :--- |",
    ...chanRows,
    "",
    "### Pricing & Packaging Tiers",
    "",
    "| Tier | Price | Target Buyer | Included Features |",
    "| :--- | :---: | :--- | :--- |",
    ...tierRows,
    "",
    "## 3. Detailed Analysis",
    "",
    `**Brand Positioning:** ${data.brandPositioning}`,
    "",
    `**Marketing Strategy:** ${data.marketingStrategy}`,
    "",
    `**Acquisition Strategy:** ${data.acquisitionStrategy}`,
    "",
    `**Digital Marketing Plan:** ${data.digitalMarketingPlan}`,
    "",
    "### Launch Campaign",
    "",
    `- **Pre-Launch:** ${data.launchCampaign.preLaunch}`,
    `- **Launch Week:** ${data.launchCampaign.launchWeek}`,
    `- **Post-Launch:** ${data.launchCampaign.postLaunch}`,
    "",
    "### Retention Strategy",
    "",
    data.retentionStrategy,
    "",
    "## 4. Evidence and Assumptions",
    "",
    `**Modeled Monthly Marketing Budget:** ${usd(data.marketingBudgetAssumptions.monthlyBudgetUsd)}/mo`,
    "",
    data.marketingBudgetAssumptions.rationale,
    "",
    mdBullets(
      data.marketingBudgetAssumptions.allocationBreakdown.map(
        (a) => `${a.category}: ${a.percentage}% (${usd(a.monthlyUsd)}/mo)`
      )
    ),
    "",
    "## 5. Opportunities",
    "",
    data.growthStrategy,
    "",
    "## 6. Risks and Limitations",
    "",
    "Channel efficiency ratings, conversion assumptions, and pricing tiers are directional hypotheses until validated via live campaign tests.",
    "",
    "## 7. Recommendations",
    "",
    mdBullets(
      data.marketingExperiments.map(
        (e) => `**${e.experiment}** (${e.channel}): ${e.hypothesis} — Success metric: ${e.successMetric}`
      )
    ),
    "",
    "## 8. Conclusion",
    "",
    data.conclusion ||
      "Concentrate early budget on the top one or two channels and test messaging experiments before scaling paid acquisition.",
    "",
  ].join("\n");
}

export function buildFinancialAgentMarkdown(
  data: FinancialRiskOutput,
  startup: StartupRecord
): string {
  const costRows = data.startupCosts.map(
    (c) => `| ${mdCell(c.item)} | ${mdCell(c.category)} | ${usd(c.amountUsd)} | ${mdCell(c.assumptionNote)} |`
  );
  const ds = data.detailedScenarioAnalysis;
  const scenarioSection = ds
    ? [
        "",
        "### Scenario Analysis Summary (Monthly Run-Rate)",
        "",
        "| Metric | Optimistic | Realistic | Pessimistic |",
        "| :--- | :---: | :---: | :---: |",
        `| Estimated Customers | ${ds.optimistic.estimatedCustomers} | ${ds.realistic.estimatedCustomers} | ${ds.pessimistic.estimatedCustomers} |`,
        `| Monthly Revenue | ${usd(ds.optimistic.monthlyRevenueUsd)} | ${usd(ds.realistic.monthlyRevenueUsd)} | ${usd(ds.pessimistic.monthlyRevenueUsd)} |`,
        `| Gross Profit | ${usd(ds.optimistic.grossProfitMonthlyUsd)} | ${usd(ds.realistic.grossProfitMonthlyUsd)} | ${usd(ds.pessimistic.grossProfitMonthlyUsd)} |`,
        `| Operating Expenses | ${usd(ds.optimistic.operatingExpensesMonthlyUsd)} | ${usd(ds.realistic.operatingExpensesMonthlyUsd)} | ${usd(ds.pessimistic.operatingExpensesMonthlyUsd)} |`,
        `| Marketing Expenses | ${usd(ds.optimistic.marketingExpensesMonthlyUsd)} | ${usd(ds.realistic.marketingExpensesMonthlyUsd)} | ${usd(ds.pessimistic.marketingExpensesMonthlyUsd)} |`,
        `| Net Profit / Loss | ${usd(ds.optimistic.netProfitMonthlyUsd)} | ${usd(ds.realistic.netProfitMonthlyUsd)} | ${usd(ds.pessimistic.netProfitMonthlyUsd)} |`,
        `| Break-Even Customers | ${ds.optimistic.breakEvenCustomers} | ${ds.realistic.breakEvenCustomers} | ${ds.pessimistic.breakEvenCustomers} |`,
      ].join("\n")
    : "";

  return [
    reportHeader("Financial & Risk Agent — Analytical Report", startup, "Unit Economics, Projections, Scenarios & Risks"),
    "## 1. Executive Summary",
    "",
    data.executiveSummary ||
      `Initial modeled investment is ${usd(data.initialInvestmentUsd)}, with ARPU of ${usd(data.pricingAssumptions.averageRevenuePerUserMonthlyUsd)}/mo, ${data.pricingAssumptions.grossMarginPct}% gross margin, LTV:CAC of ${data.unitEconomics.ltvCacRatio}x, and break-even at ${data.breakEvenAnalysis.breakEvenCustomers} active customers.`,
    "",
    "## 2. Research Findings",
    "",
    "### Key Unit Economics (Modeled)",
    "",
    `- **Initial Investment:** ${usd(data.initialInvestmentUsd)}`,
    `- **Monthly ARPU:** ${usd(data.pricingAssumptions.averageRevenuePerUserMonthlyUsd)}`,
    `- **Gross Margin:** ${data.pricingAssumptions.grossMarginPct}%`,
    `- **CAC / LTV:** ${usd(data.unitEconomics.cacUsd)} / ${usd(data.unitEconomics.ltvUsd)} (Ratio: **${data.unitEconomics.ltvCacRatio}x**)`,
    `- **Payback Period:** ${data.unitEconomics.paybackMonths} months`,
    `- **Break-Even:** ${data.breakEvenAnalysis.breakEvenCustomers} customers (~${data.breakEvenAnalysis.breakEvenMonths} months)`,
    "",
    "### Startup Costs",
    "",
    "| Item | Category | Amount | Assumption Basis |",
    "| :--- | :--- | :---: | :--- |",
    ...costRows,
    "",
    "## 3. Detailed Analysis",
    "",
    "### Break-Even Formula",
    "",
    data.breakEvenAnalysis.formulaExplanation,
    "",
    "### Cash Flow Considerations",
    "",
    data.cashFlowConsiderations,
    scenarioSection,
    "",
    "## 4. Evidence and Assumptions",
    "",
    ds?.methodologyDisclaimer ||
      "All financial metrics are transparent modeled assumptions and are not verified market data or guaranteed outcomes.",
    "",
    mdBullets(data.explicitAssumptions),
    "",
    "## 5. Opportunities",
    "",
    mdBullets(
      data.revenueStreams.map(
        (r) => `**${r.stream}** (${r.estimatedSharePct}% est. share): ${r.pricingMechanism}`
      )
    ),
    "",
    "## 6. Risks and Limitations",
    "",
    mdBullets([
      ...data.financialRisks.map(
        (r) => `[Financial · L${r.likelihoodScore}/I${r.impactScore}] **${r.risk}** — Mitigation: ${r.mitigation}`
      ),
      ...data.businessRisks.map(
        (r) => `[${r.category} · L${r.likelihoodScore}/I${r.impactScore}] **${r.risk}** — Mitigation: ${r.mitigation}`
      ),
    ]),
    "",
    "## 7. Recommendations",
    "",
    mdBullets(
      ds?.recommendations.length
        ? ds.recommendations
        : [
            "Validate ARPU and CAC with live pilot customers before scaling fixed monthly expenses.",
            "Track monthly burn closely against the Pessimistic scenario buffer.",
          ]
    ),
    "",
    "## 8. Conclusion",
    "",
    data.conclusion ||
      "Revisit these calculations after collecting early pilot revenue and acquisition cost measurements.",
    "",
  ].join("\n");
}

export function buildAgentMarkdownReport(
  agentKey: AgentKey,
  output: unknown,
  startup: StartupRecord
): string {
  switch (agentKey) {
    case "market_research":
      return buildMarketAgentMarkdown(output as MarketResearchOutput, startup);
    case "customer_research":
      return buildCustomerAgentMarkdown(output as CustomerResearchOutput, startup);
    case "product_operations":
      return buildProductAgentMarkdown(output as ProductOperationsOutput, startup);
    case "sales_marketing":
      return buildSalesAgentMarkdown(output as SalesMarketingOutput, startup);
    case "financial_risk":
      return buildFinancialAgentMarkdown(output as FinancialRiskOutput, startup);
  }
}

export function buildCompetitorGapMarkdown(
  market: MarketResearchOutput,
  startup: StartupRecord
): string {
  const gap = market.competitorGapAnalysis;
  const matrixRows = gap?.comparisonMatrix.length
    ? gap.comparisonMatrix.map(
        (r) =>
          `| ${mdCell(r.competitorName)} | ${mdCell(r.competitorType)} | ${mdCell(r.pricing)} | ${mdCell(r.keyFeatures.join(", "))} | ${mdCell(r.targetCustomers)} | ${mdCell(r.primaryStrength)} | ${mdCell(r.primaryWeakness)} |`
      )
    : market.competitors.map(
        (c) =>
          `| ${mdCell(c.name)} | ${mdCell(c.competitorType ?? "Direct")} | ${mdCell(c.pricingModel)} | ${mdCell((c.keyFeatures ?? []).join(", "))} | ${mdCell(c.targetCustomers ?? "—")} | ${mdCell(c.strengths[0] ?? "—")} | ${mdCell(c.weaknesses[0] ?? "—")} |`
      );

  return [
    reportHeader("Competitor Gap Analysis Report", startup, "Produced by Market Research Agent"),
    "## 1. Competitor Overview",
    "",
    gap?.overview || market.industryOverview,
    "",
    "## 2. Competitor Comparison",
    "",
    "| Competitor | Type | Pricing | Key Features | Target Customers | Primary Strength | Primary Weakness |",
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ...matrixRows,
    "",
    "## 3. Strengths and Weaknesses",
    "",
    ...market.competitors.flatMap((c) => [
      `### ${c.name} (${c.competitorType ?? "Direct"})`,
      c.productsAndServices ? `**Products & Services:** ${c.productsAndServices}` : "",
      `- **Strengths:** ${c.strengths.join("; ")}`,
      `- **Weaknesses:** ${c.weaknesses.join("; ")}`,
      `- **Confidence Note:** ${c.confidenceNote}`,
      "",
    ]),
    "## 4. Underserved Needs & Market Gaps",
    "",
    ...(gap?.underservedNeeds.length
      ? [
          "### Underserved Customer Needs",
          "",
          mdBullets(
            gap.underservedNeeds.map(
              (n) => `**[${n.severity}] ${n.need}** (${n.affectedSegment}) — Why missed: ${n.whyCompetitorsMissIt}`
            )
          ),
          "",
        ]
      : []),
    "### Actionable Market Gaps",
    "",
    mdBullets(
      gap?.marketGaps.length
        ? gap.marketGaps.map(
            (g) => `**${g.gapTitle}:** ${g.description} Opportunity: ${g.opportunitySizeNote}. Basis: _${g.evidenceBasis}_`
          )
        : market.entryOpportunities
    ),
    "",
    "## 5. Competitive Advantages & Differentiating Features",
    "",
    ...(gap?.competitiveAdvantages.length
      ? ["### Competitive Advantages", "", mdBullets(gap.competitiveAdvantages), ""]
      : []),
    ...(gap?.differentiatingFeatures.length
      ? [
          "### Recommended Unique Features",
          "",
          "| Feature | Priority | Solves Gap | Competitor Comparison |",
          "| :--- | :--- | :--- | :--- |",
          ...gap.differentiatingFeatures.map(
            (f) =>
              `| ${mdCell(f.feature)} | ${mdCell(f.priority)} | ${mdCell(f.solvesGap)} | ${mdCell(f.competitorComparison)} |`
          ),
          "",
        ]
      : []),
    "## 6. Strategic Recommendations",
    "",
    mdBullets(
      gap?.strategicRecommendations.length
        ? gap.strategicRecommendations.map(
            (r) => `**${r.recommendation}** (${r.horizon}) — ${r.rationale}`
          )
        : market.entryOpportunities
    ),
    "",
    "## 7. Research Sources",
    "",
    gap?.researchSources.length
      ? mdBullets(gap.researchSources.map((s) => `**${s.source}** (${s.type}): ${s.note}`))
      : market.dataLimitationsAndSources,
    "",
    `> _Note:_ ${market.dataLimitationsAndSources}`,
    "",
  ].join("\n");
}

export function buildScenarioAnalysisMarkdown(
  finance: FinancialRiskOutput,
  startup: StartupRecord
): string {
  const ds = finance.detailedScenarioAnalysis;
  if (!ds) {
    return [
      reportHeader("Financial Scenario Analysis Report", startup, "Produced by Financial & Risk Agent"),
      "Detailed monthly scenario breakdown is not present on this earlier analysis run. Run an iterative refinement to generate it.",
      "",
    ].join("\n");
  }

  const list = [ds.optimistic, ds.realistic, ds.pessimistic];
  return [
    reportHeader("Financial Scenario Analysis Report", startup, "Produced by Financial & Risk Agent"),
    `> **Transparency Disclaimer:** ${ds.methodologyDisclaimer}`,
    "",
    "## 1. Scenario Overview",
    "",
    ds.comparisonSummary,
    "",
    "## 2. Monthly Run-Rate Comparison Table",
    "",
    "| Metric | Optimistic | Realistic | Pessimistic |",
    "| :--- | :---: | :---: | :---: |",
    `| Estimated Customers | ${ds.optimistic.estimatedCustomers} | ${ds.realistic.estimatedCustomers} | ${ds.pessimistic.estimatedCustomers} |`,
    `| Monthly ARPU | $${ds.optimistic.arpuMonthlyUsd.toFixed(2)} | $${ds.realistic.arpuMonthlyUsd.toFixed(2)} | $${ds.pessimistic.arpuMonthlyUsd.toFixed(2)} |`,
    `| Gross Margin % | ${ds.optimistic.grossMarginPct}% | ${ds.realistic.grossMarginPct}% | ${ds.pessimistic.grossMarginPct}% |`,
    `| Monthly Revenue | ${usd(ds.optimistic.monthlyRevenueUsd)} | ${usd(ds.realistic.monthlyRevenueUsd)} | ${usd(ds.pessimistic.monthlyRevenueUsd)} |`,
    `| Direct Costs (COGS) | ${usd(ds.optimistic.cogsMonthlyUsd)} | ${usd(ds.realistic.cogsMonthlyUsd)} | ${usd(ds.pessimistic.cogsMonthlyUsd)} |`,
    `| Gross Profit | ${usd(ds.optimistic.grossProfitMonthlyUsd)} | ${usd(ds.realistic.grossProfitMonthlyUsd)} | ${usd(ds.pessimistic.grossProfitMonthlyUsd)} |`,
    `| Operating Expenses | ${usd(ds.optimistic.operatingExpensesMonthlyUsd)} | ${usd(ds.realistic.operatingExpensesMonthlyUsd)} | ${usd(ds.pessimistic.operatingExpensesMonthlyUsd)} |`,
    `| Marketing Expenses | ${usd(ds.optimistic.marketingExpensesMonthlyUsd)} | ${usd(ds.realistic.marketingExpensesMonthlyUsd)} | ${usd(ds.pessimistic.marketingExpensesMonthlyUsd)} |`,
    `| **Net Profit / Loss** | **${usd(ds.optimistic.netProfitMonthlyUsd)}** | **${usd(ds.realistic.netProfitMonthlyUsd)}** | **${usd(ds.pessimistic.netProfitMonthlyUsd)}** |`,
    `| Break-Even Customers | ${ds.optimistic.breakEvenCustomers} | ${ds.realistic.breakEvenCustomers} | ${ds.pessimistic.breakEvenCustomers} |`,
    `| Est. Break-Even Months | ${ds.optimistic.breakEvenMonths ?? "N/A"} | ${ds.realistic.breakEvenMonths ?? "N/A"} | ${ds.pessimistic.breakEvenMonths ?? "N/A"} |`,
    "",
    "## 3. Year-1 Cumulative Comparison Table",
    "",
    "| Metric | Optimistic | Realistic | Pessimistic |",
    "| :--- | :---: | :---: | :---: |",
    `| Year-1 Revenue | ${usd(ds.optimistic.year1RevenueUsd)} | ${usd(ds.realistic.year1RevenueUsd)} | ${usd(ds.pessimistic.year1RevenueUsd)} |`,
    `| Year-1 Total Costs (incl. CapEx) | ${usd(ds.optimistic.year1CostsUsd)} | ${usd(ds.realistic.year1CostsUsd)} | ${usd(ds.pessimistic.year1CostsUsd)} |`,
    `| **Year-1 Net Profit / Loss** | **${usd(ds.optimistic.year1NetUsd)}** | **${usd(ds.realistic.year1NetUsd)}** | **${usd(ds.pessimistic.year1NetUsd)}** |`,
    "",
    "## 4. Scenario Assumptions, Break-Even Formulas & Risks",
    "",
    ...list.flatMap((sc) => [
      `### ${sc.label} Scenario`,
      "",
      `- **Break-Even Calculation:** ${sc.breakEvenSummary}`,
      "",
      "**Transparent Assumptions:**",
      mdBullets(sc.assumptions),
      "",
      "**Financial Risks:**",
      mdBullets(sc.financialRisks),
      "",
    ]),
    "## 5. Key Sensitivity Drivers",
    "",
    mdBullets(ds.keySensitivityDrivers),
    "",
    "## 6. Recommendations",
    "",
    mdBullets(ds.recommendations),
    "",
  ].join("\n");
}

export function buildIdeaValidationMarkdown(
  customer: CustomerResearchOutput,
  startup: StartupRecord
): string {
  const val = customer.startupIdeaValidation;
  if (!val) {
    return [
      reportHeader("Startup Idea Validation Report", startup, "Produced by Customer Research Agent"),
      "Structured idea validation is not present on this earlier analysis run. Run an iterative refinement to generate it.",
      "",
    ].join("\n");
  }

  return [
    reportHeader("Startup Idea Validation Report", startup, "Produced by Customer Research Agent"),
    `> **Evidence Notice:** ${val.genuineProblemAssessment.evidenceDisclaimer}`,
    "",
    "## 1. Problem Validation Report",
    "",
    `- **Verdict:** ${val.genuineProblemAssessment.verdict}`,
    `- **Summary:** ${val.genuineProblemAssessment.summary}`,
    `- **Why It Matters:** ${val.genuineProblemAssessment.whyItMatters}`,
    "",
    "### Problem Severity & Frequency",
    "",
    "| Problem | Severity | Frequency | Impact of Inaction | Current Alternative |",
    "| :--- | :---: | :--- | :--- | :--- |",
    ...val.problemSeverityAndFrequency.map(
      (p) =>
        `| ${mdCell(p.problem)} | ${p.severityScore}/10 | ${mdCell(p.frequency)} | ${mdCell(p.impactOfInaction)} | ${mdCell(p.currentAlternative)} |`
    ),
    "",
    "### Existing Alternatives & Competitors",
    "",
    "| Alternative | Type | Strengths | Limitations | Switching Friction |",
    "| :--- | :--- | :--- | :--- | :---: |",
    ...val.existingAlternatives.map(
      (a) =>
        `| ${mdCell(a.alternative)} | ${mdCell(a.type)} | ${mdCell(a.strengths)} | ${mdCell(a.limitations)} | ${mdCell(a.switchingFriction)} |`
    ),
    "",
    "## 2. Target Customer Analysis",
    "",
    `- **Primary Buyer:** ${val.targetCustomerAnalysis.primaryBuyer}`,
    `- **End User:** ${val.targetCustomerAnalysis.endUser}`,
    `- **Early Adopter Profile:** ${val.targetCustomerAnalysis.earlyAdopterProfile}`,
    `- **Reachability:** ${val.targetCustomerAnalysis.reachabilityNote}`,
    "",
    "### Willingness-to-Pay Assessment",
    "",
    `- **Status:** ${val.willingnessToPayAssessment.validationStatus}`,
    `- **Price Sensitivity:** ${val.willingnessToPayAssessment.pricingSensitivity}`,
    `- **Summary:** ${val.willingnessToPayAssessment.summary}`,
    "",
    mdBullets(val.willingnessToPayAssessment.keySignalsToTest),
    "",
    "## 3. Problem-Solution Fit Assessment",
    "",
    `- **Rating:** ${val.problemSolutionFit.fitRating}`,
    `- **Summary:** ${val.problemSolutionFit.summary}`,
    `- **Biggest Fit Risk:** ${val.problemSolutionFit.biggestFitRisk}`,
    "",
    mdBullets(val.problemSolutionFit.keyAssumptions),
    "",
    "## 4. Critical Assumptions & Product-Market Fit",
    "",
    "### Ranked Critical Assumptions",
    "",
    mdBullets(
      val.criticalAssumptions.map(
        (a) => `**#${a.validationPriority} [${a.riskLevel}]** (${a.category}): ${a.assumption}`
      )
    ),
    "",
    "### Product-Market Fit Assumptions",
    "",
    "| Assumption | Risk | How to Test | Falsification Criteria |",
    "| :--- | :---: | :--- | :--- |",
    ...val.productMarketFitAssumptions.map(
      (p) =>
        `| ${mdCell(p.assumption)} | ${mdCell(p.riskLevel)} | ${mdCell(p.howToTest)} | ${mdCell(p.falsificationCriteria)} |`
    ),
    "",
    "## 5. Customer Interview Questions",
    "",
    mdBullets(
      customer.validationQuestions.map((q) => `“${q.question}” — _Tests: ${q.whatItTests}_`)
    ),
    "",
    "## 6. Validation Experiments",
    "",
    mdBullets(
      customer.validationExperiments.map(
        (e) => `**${e.experiment}** (${e.timeline}) — Hypothesis: ${e.hypothesis}. Success Metric: ${e.successMetric}`
      )
    ),
    "",
    "## 7. Risks and Recommendations",
    "",
    "### Major Business Risks",
    "",
    mdBullets(
      val.majorBusinessRisks.map(
        (r) => `**[${r.severity}] ${r.risk}** (${r.category}) — Mitigation: ${r.mitigation}`
      )
    ),
    "",
    "### Recommendations",
    "",
    mdBullets(val.recommendations),
    "",
    "## 8. Evidence Gaps",
    "",
    mdBullets(
      val.evidenceGaps.map(
        (g) => `**${g.gap}:** ${g.whyItMatters} _(Gather via: ${g.howToGatherEvidence})_`
      )
    ),
    "",
  ].join("\n");
}

export function buildFinalCoordinatorMarkdown(params: {
  startup: StartupRecord;
  report: CoordinatorReport;
  versions?: StartupVersionSummary[];
}): string {
  const { startup, report, versions = [] } = params;
  const vs = report.startupValidationScore;
  const sections: string[] = [
    reportHeader("Consolidated Startup Intelligence Report", startup, "Coordinator Synthesis across 5 Specialist Agents"),
    "## 1. Executive Summary",
    "",
    report.executiveSummary,
    "",
    "## 2. Startup Idea Overview",
    "",
    report.startupIdeaOverview,
    "",
    "## 3. Problem and Proposed Solution",
    "",
    report.problemAndProposedSolution,
    "",
    "## 4. Market Research",
    "",
    report.marketResearch,
    "",
    "## 5. TAM, SAM, and SOM",
    "",
    `- **TAM:** $${report.tamSamSom.tamUsdMillions}M`,
    `- **SAM:** $${report.tamSamSom.samUsdMillions}M`,
    `- **SOM:** $${report.tamSamSom.somUsdMillions}M`,
    "",
    report.tamSamSom.narrative,
    "",
    `_Confidence Note:_ ${report.tamSamSom.confidenceNote}`,
    "",
    "## 6. Competitor Analysis",
    "",
    report.competitorAnalysis,
    ...(report.competitorGapSummary
      ? ["", "### Competitor Gap Integration", "", report.competitorGapSummary]
      : []),
    "",
    "## 7. Customer Personas",
    "",
    report.customerPersonas,
    "",
    "## 8. Customer Pain Points",
    "",
    report.customerPainPoints,
    ...(report.ideaValidationSummary
      ? ["", "### Startup Idea Validation Integration", "", report.ideaValidationSummary]
      : []),
    "",
    "## 9. Product and MVP Blueprint",
    "",
    report.productAndMvpBlueprint,
    "",
    "## 10. Prototype Concept",
    "",
    report.prototypeConcept,
    "",
    "## 11. Technology and Operations Plan",
    "",
    report.technologyAndOperationsPlan,
    "",
    "## 12. Sales and Marketing Strategy",
    "",
    report.salesAndMarketingStrategy,
    "",
    "## 13. Revenue Model",
    "",
    report.revenueModel,
    "",
    "## 14. Financial Analysis",
    "",
    report.financialAnalysis,
    ...(report.scenarioAnalysisSummary
      ? ["", "### Financial Scenario Integration", "", report.scenarioAnalysisSummary]
      : []),
    "",
    "## 15. Break-Even Analysis",
    "",
    report.breakEvenAnalysis,
    "",
    "## 16. SWOT Analysis",
    "",
    "### Strengths",
    mdBullets(report.swotAnalysis.strengths),
    "",
    "### Weaknesses",
    mdBullets(report.swotAnalysis.weaknesses),
    "",
    "### Opportunities",
    mdBullets(report.swotAnalysis.opportunities),
    "",
    "### Threats",
    mdBullets(report.swotAnalysis.threats),
    "",
    "## 17. Risk Assessment",
    "",
    `**Overall Risk Level:** ${report.riskAssessment.overallRiskLevel} — ${report.riskAssessment.summary}`,
    "",
    mdBullets(
      report.riskAssessment.topRisks.map(
        (r) => `[${r.category} · L${r.likelihood}/I${r.impact}] **${r.title}** — Mitigation: ${r.mitigation}`
      )
    ),
    "",
    "## 18. Growth Opportunities",
    "",
    mdBullets(report.growthOpportunities),
    "",
    "## 19. Startup Validation Score",
    "",
    `**Overall Score:** ${vs.overallScore} / 100 — ${vs.verdictLabel}`,
    "",
    `> ${vs.disclaimer}`,
    "",
    "## 20. Final Coordinator Recommendations",
    "",
    report.finalCoordinatorRecommendations.synthesisNarrative,
    "",
    mdBullets(
      report.finalCoordinatorRecommendations.prioritizedActions.map(
        (a) => `**P${a.priority} (${a.ownerFocus}):** ${a.action} — ${a.rationale}`
      )
    ),
    "",
    "## 21. Step-by-Step Execution Roadmap",
    "",
    mdBullets(
      report.executionRoadmap.map(
        (s) =>
          `**Step ${s.stepNumber}: ${s.phaseTitle}** (${s.timeframe}) — Objectives: ${s.objectives.join("; ")}. Validation Gate: ${s.validationGate}`
      )
    ),
  ];

  if (report.preservedAgentHighlights?.length) {
    sections.push(
      "",
      "## Preserved Individual Agent Highlights",
      "",
      mdBullets(report.preservedAgentHighlights.map((h) => `**${h.agentName}:** ${h.keyTakeaway}`))
    );
  }

  if (report.contradictionsAndGapsResolved.length) {
    sections.push(
      "",
      "## Cross-Agent Contradictions & Gaps Resolved",
      "",
      mdBullets(report.contradictionsAndGapsResolved)
    );
  }

  if (report.missingInformationAndEvidenceGaps?.length) {
    sections.push(
      "",
      "## Missing Information & Evidence Gaps",
      "",
      mdBullets(report.missingInformationAndEvidenceGaps)
    );
  }

  if (versions.length > 0) {
    sections.push(
      "",
      "## Version History",
      "",
      mdBullets(
        versions.map(
          (v) =>
            `**v${v.versionNumber}** (${v.createdAt}): ${v.changeSummary}${v.affectedAgents.length ? ` — Regenerated: ${v.affectedAgents.map((k) => AGENT_LABELS[k]).join(", ")}` : ""}${v.preservedAgents.length ? ` | Preserved: ${v.preservedAgents.map((k) => AGENT_LABELS[k]).join(", ")}` : ""}`
        )
      )
    );
  }

  if (report.limitationsNotice) {
    sections.push("", "## Methodological Limitations", "", report.limitationsNotice, "");
  }

  return sections.join("\n");
}

export function buildMarkdownBundle(params: {
  startup: StartupRecord;
  agents: AgentRunRecord[];
  report: CoordinatorReport | null;
  versions: StartupVersionSummary[];
}): string {
  const parts: string[] = [];
  if (params.report) {
    parts.push(
      buildFinalCoordinatorMarkdown({
        startup: params.startup,
        report: params.report,
        versions: params.versions,
      })
    );
  }

  const market = params.agents.find((a) => a.agentKey === "market_research")?.outputJson as
    | MarketResearchOutput
    | undefined;
  const customer = params.agents.find((a) => a.agentKey === "customer_research")?.outputJson as
    | CustomerResearchOutput
    | undefined;
  const finance = params.agents.find((a) => a.agentKey === "financial_risk")?.outputJson as
    | FinancialRiskOutput
    | undefined;

  if (market) parts.push("\n\n---\n\n" + buildCompetitorGapMarkdown(market, params.startup));
  if (finance?.detailedScenarioAnalysis) {
    parts.push("\n\n---\n\n" + buildScenarioAnalysisMarkdown(finance, params.startup));
  }
  if (customer?.startupIdeaValidation) {
    parts.push("\n\n---\n\n" + buildIdeaValidationMarkdown(customer, params.startup));
  }

  for (const key of AGENT_KEYS) {
    const run = params.agents.find((a) => a.agentKey === key);
    if (!run?.outputJson) continue;
    const md = run.markdownReport || buildAgentMarkdownReport(key, run.outputJson, params.startup);
    parts.push("\n\n---\n\n" + md);
  }

  return parts.join("").trim() + "\n";
}
