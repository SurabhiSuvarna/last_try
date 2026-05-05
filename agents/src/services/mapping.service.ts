import { normalize } from "../utils/normalize";
import { FIELD_SYNONYMS } from "../utils/fieldSynonyms";

interface MappingResult {
  proposedMapping: Record<string, string>;
  mappingConfidence: Record<string, number>;
  missingFields: string[];
}

export function mapFields(
  rows: Record<string, any>[],
  requiredFields: string[],
  optionalFields: string[] = [],
): MappingResult {

  if (!rows || rows.length === 0) {
    throw new Error("No rows available for mapping");
  }

  const headers = Object.keys(rows[0]);
  const normalizedHeaders = headers.map((header) => ({
    original: header,
    normalized: normalize(header),
  }));

  const proposedMapping: Record<string, string> = {};
  const mappingConfidence: Record<string, number> = {};
  const missingFields: string[] = [];
  const usedHeaders = new Set<string>();

  for (const required of requiredFields) {
    const match = findBestHeaderMatch(required, normalizedHeaders, usedHeaders);

    if (match && match.score >= 70) {
      proposedMapping[required] = match.header;
      mappingConfidence[required] = match.score;
      usedHeaders.add(match.header);
    } else {
      missingFields.push(required);
    }
  }

  for (const optionalField of optionalFields) {
    if (proposedMapping[optionalField]) {
      continue;
    }

    const match = findBestHeaderMatch(optionalField, normalizedHeaders, usedHeaders);
    if (match && match.score >= 80) {
      proposedMapping[optionalField] = match.header;
      mappingConfidence[optionalField] = match.score;
      usedHeaders.add(match.header);
    }
  }

  return {
    proposedMapping,
    mappingConfidence,
    missingFields
  };
}

function findBestHeaderMatch(
  field: string,
  headers: { original: string; normalized: string }[],
  usedHeaders: Set<string>,
): { header: string; score: number } | null {
  const aliases = [field, ...(FIELD_SYNONYMS[field] || [])].map((value) =>
    normalize(value),
  );

  let bestMatch: { header: string; score: number } | null = null;

  for (const header of headers) {
    if (usedHeaders.has(header.original)) {
      continue;
    }

    let score = 0;
    for (const alias of aliases) {
      const aliasScore = scoreAliasToHeader(alias, header.normalized);
      score = Math.max(score, aliasScore);
    }

    if (!bestMatch || score > bestMatch.score) {
      bestMatch = { header: header.original, score };
    }
  }

  return bestMatch;
}

function scoreAliasToHeader(alias: string, normalizedHeader: string): number {
  if (alias === normalizedHeader) return 100;
  if (normalizedHeader.includes(alias) || alias.includes(normalizedHeader)) return 90;

  const aliasTokens = tokenize(alias);
  const headerTokens = tokenize(normalizedHeader);
  if (aliasTokens.length === 0 || headerTokens.length === 0) return 0;

  let overlap = 0;
  for (const token of aliasTokens) {
    if (headerTokens.includes(token)) {
      overlap++;
    }
  }

  const denominator = Math.max(aliasTokens.length, headerTokens.length);
  return Math.round((overlap / denominator) * 100);
}

function tokenize(value: string): string[] {
  return value
    .split(/[_\s-]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}
