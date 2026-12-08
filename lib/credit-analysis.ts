export type CreditAnalysisObjectiveIndicator = {
  code?: string | null;
  label?: string | null;
  value?: string | number | boolean | null;
  status?: string | null;
  message?: string | null;
};

export type CreditAnalysisDistribution = Record<string, number | string | null | undefined>;
export type CreditAnalysisUnknownRecord = Record<string, unknown>;

export function getCreditAnalysisStorageKey(proposalId: string | number) {
  return `credit-analysis:v2:${String(proposalId)}`;
}

export function getLegacyCreditAnalysisStorageKey(proposalId: string | number) {
  return `credit-analysis:${String(proposalId)}`;
}

export type CreditAnalysisResult = {
  document?: string | null;
  personType?: "PF" | "PJ" | string | null;
  provider?: string | null;
  status?: string | null;
  message?: string | null;
  financialRisk?: CreditAnalysisCheck<CreditAnalysisResult["summary"] extends infer Summary ? Summary extends { financialRisk?: infer Risk } ? Risk : never : never> | null;
  kyc?: CreditAnalysisCheck<CreditAnalysisResult["summary"] extends infer Summary ? Summary extends { kyc?: infer Kyc } ? Kyc : never : never> | null;
  documents?: CreditAnalysisDocumentCheck[] | null;
  facematch?: CreditAnalysisCheck<CreditAnalysisUnknownRecord> | null;
  facematchDocumentIndex?: number | null;
  summary?: {
    financialRisk?: {
      score?: number | null;
      level?: string | null;
      estimatedIncomeRange?: string | null;
      totalAssets?: string | null;
      currentlyEmployed?: boolean | null;
      currentlyOwner?: boolean | null;
      currentlyOnCollection?: boolean | null;
      last365DaysCollectionOccurrences?: number | null;
      currentConsecutiveCollectionMonths?: number | null;
      currentlyReceivingAssistance?: boolean | null;
      lastOccupationStartDate?: string | null;
    } | null;
    familyFinancialRisk?: {
      score?: number | null;
      level?: string | null;
      totalMembers?: number | null;
      totalCurrentlyEmployedMembers?: number | null;
      membersCurrentlyOnCollection?: number | null;
      last365DaysTotalCollectionOccurrences?: number | null;
      riskLevelDistribution?: CreditAnalysisDistribution | null;
      riskLevelByRelationshipType?: Record<string, string | null | undefined> | null;
    } | null;
    collections?: {
      currentlyOnCollection?: boolean | null;
      last30DaysOccurrences?: number | null;
      last90DaysOccurrences?: number | null;
      last180DaysOccurrences?: number | null;
      last365DaysOccurrences?: number | null;
      totalCollectionMonths?: number | null;
      currentConsecutiveCollectionMonths?: number | null;
      maxConsecutiveCollectionMonths?: number | null;
      collectionOccurrences?: number | null;
      collectionOrigins?: number | null;
      firstCollectionDate?: string | null;
      lastCollectionDate?: string | null;
      last30DaysOrigins?: number | null;
      last90DaysOrigins?: number | null;
      last180DaysOrigins?: number | null;
      last365DaysOrigins?: number | null;
    } | null;
    kyc?: {
      currentlyPep?: boolean | null;
      currentlySanctioned?: boolean | null;
      previouslySanctioned?: boolean | null;
      last30DaysSanctions?: number | null;
      last90DaysSanctions?: number | null;
      last180DaysSanctions?: number | null;
      lastYearPepOccurrences?: number | null;
      last365DaysSanctions?: number | null;
      last3YearsSanctions?: number | null;
      last5YearsSanctions?: number | null;
      last5PlusYearsSanctions?: number | null;
      last3YearsPepOccurrences?: number | null;
      last5YearsPepOccurrences?: number | null;
      last5PlusYearsPepOccurrences?: number | null;
      firstSanctionDate?: string | null;
      lastSanctionDate?: string | null;
      currentlyElectoralDonor?: boolean | null;
      historicalElectoralDonor?: boolean | null;
      totalElectoralDonations?: number | null;
      totalElectoralDonationAmount?: string | number | null;
    } | null;
    indebtedness?: {
      likelyInDebt?: boolean | null;
    } | null;
    demographicData?: Array<{
      dataOrigin?: string | null;
      dataAggregationLevel?: string | null;
      dataCountry?: string | null;
      estimatedIncomeRange?: string | null;
      estimatedInstructionLevel?: string | null;
      socialClass?: string | null;
    }> | null;
    financialData?: {
      totalAssets?: string | null;
      incomeEstimates?: Record<string, string | null | undefined> | null;
      taxReturnsCount?: number | null;
      lastUpdateDate?: string | null;
    } | null;
    onlineBettingPropensity?: unknown;
    lawsuitsDistribution?: {
      totalLawsuits?: number | null;
      statusDistribution?: CreditAnalysisDistribution | null;
      partyTypeDistribution?: CreditAnalysisDistribution | null;
      courtTypeDistribution?: CreditAnalysisDistribution | null;
      typeDistribution?: CreditAnalysisDistribution | null;
      courtNameDistribution?: CreditAnalysisDistribution | null;
      stateDistribution?: CreditAnalysisDistribution | null;
      courtLevelDistribution?: CreditAnalysisDistribution | null;
    } | null;
    sites?: {
      totalSites?: number | null;
      activeSites?: number | null;
      totalDomains?: number | null;
      associatedEntities?: number | null;
      totalDomainsPresentInWhoIs?: number | null;
      firstCapturedDomain?: string | null;
      lastUpdatedDomain?: string | null;
    } | null;
    onlineAds?: unknown;
    socialAssistance?: {
      totalAssistances?: number | null;
      totalActiveAssistances?: number | null;
      totalCurrentBeneficiaries?: number | null;
      totalAmountReceived?: string | number | null;
      assistanceIncomePercentageRange?: string | null;
      totalInstallmentsReceived?: number | null;
      receivingAssistance?: boolean | null;
    } | null;
    documentoscopy?: CreditAnalysisUnknownRecord | null;
    documentoscopia?: CreditAnalysisUnknownRecord | null;
    ocr?: CreditAnalysisUnknownRecord | null;
    identityValidation?: CreditAnalysisUnknownRecord | null;
    identity?: CreditAnalysisUnknownRecord | null;
    faceMatch?: CreditAnalysisUnknownRecord | null;
    face_match?: CreditAnalysisUnknownRecord | null;
    facialComparison?: CreditAnalysisUnknownRecord | null;
    selfie?: CreditAnalysisUnknownRecord | null;
    objectiveIndicators?: Array<CreditAnalysisObjectiveIndicator | string> | null;
  } | null;
};

export type CreditAnalysisCheckStatus = "COMPLETED" | "FAILED" | "UNAVAILABLE" | "PENDING" | "REVIEW_REQUIRED" | string;

export type CreditAnalysisCheck<T = CreditAnalysisUnknownRecord> = {
  status?: CreditAnalysisCheckStatus | null;
  errorCode?: string | null;
  result?: T | null;
  message?: string | null;
  reason?: string | null;
  detail?: string | null;
} & CreditAnalysisUnknownRecord;

export type CreditAnalysisDocumentCheck = {
  documentIndex?: number | null;
  kind?: string | null;
  documentoscopy?: CreditAnalysisCheck<CreditAnalysisUnknownRecord> | null;
  applicationComparison?: CreditAnalysisCheck<CreditAnalysisUnknownRecord> | null;
} & CreditAnalysisUnknownRecord;

export function findNestedRecord(value: unknown, key: string): Record<string, unknown> | null {
  const found = findNestedValue(value, key);
  return found && typeof found === "object" && !Array.isArray(found) ? found as Record<string, unknown> : null;
}

export function findNestedArray(value: unknown, key: string): unknown[] | null {
  const found = findNestedValue(value, key);
  return Array.isArray(found) ? found : null;
}

function findNestedValue(value: unknown, key: string, seen = new Set<unknown>()): unknown {
  if (!value || typeof value !== "object" || seen.has(value)) return null;
  seen.add(value);

  if (!Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    if (record[key] != null) return record[key];
    if (record.result && typeof record.result === "object") {
      const fromResult = findNestedValue(record.result, key, seen);
      if (fromResult != null) return fromResult;
    }
    if (record.summary && typeof record.summary === "object") {
      const fromSummary = findNestedValue(record.summary, key, seen);
      if (fromSummary != null) return fromSummary;
    }
    for (const nested of Object.values(record)) {
      const found = findNestedValue(nested, key, seen);
      if (found != null) return found;
    }
    return null;
  }

  for (const nested of value) {
    const found = findNestedValue(nested, key, seen);
    if (found != null) return found;
  }
  return null;
}

export function readProposalRiskScore(analysis: CreditAnalysisResult | null, allowFamilyReference = false) {
  if (!analysis) return null;
  const individual = [analysis.summary?.financialRisk, analysis.financialRisk?.result]
    .map(readScore)
    .find((score) => score !== null);
  if (individual) return { ...individual, source: "individual" } as const;

  if (!allowFamilyReference) return null;
  const family = readScore(analysis.summary?.familyFinancialRisk)
    ?? readScore(findNestedRecord(analysis, "familyFinancialRisk"));
  return family ? { ...family, source: "family" } as const : null;
}

function readScore(risk: unknown) {
  if (!risk || typeof risk !== "object" || !("score" in risk)) return null;
  const { score } = risk;
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 1000) return null;
  const level = "level" in risk && typeof risk.level === "string" ? risk.level.trim() || null : null;
  return { value: score, level };
}
