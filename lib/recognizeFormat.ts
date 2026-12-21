export type FormatRecognition = {
  likelyMatch: boolean;
  score: number | null;
  readable: boolean;
  candidateName: string | null;
  targetRole: string | null;
  checks: { label: string; matched: boolean }[];
};

/** Parse "Name of Person - Job Role" filenames (tolerant of numbering, spacing, and copy suffixes). */
export function parseResumeFilename(fileName: string): {
  matches: boolean;
  candidateName: string | null;
  targetRole: string | null;
} {
  let stem = fileName.replace(/\.(pdf|docx|doc|txt)$/i, '').trim();
  // Strip optional leading index like "1-", "1- ", "(01) ", "3-"
  stem = stem.replace(/^(?:\(\d+\)\s*|\d+\s*[-_.]\s*)/, '').trim();
  // Strip optional trailing " - Copy", "(1)", trailing hyphens
  stem = stem.replace(/\s*[-–—]\s*copy(?:\s*\(\d+\))?\s*$/i, '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s*[-–—]\s*$/, '').trim();
  // Strip optional leading "ALL OG - " prefix
  stem = stem.replace(/^all\s+og\s*[-–—]\s*/i, '').trim();

  const match = stem.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (!match) return { matches: false, candidateName: null, targetRole: null };

  const rawName = match[1].trim();
  const rawRole = match[2].trim();
  const nameTokens = rawName.match(/\p{L}[\p{L}.'’-]*/gu) ?? [];
  const validName =
    nameTokens.length >= 1 &&
    rawName.length >= 3 &&
    /^[\p{L}\s.'’-]+$/u.test(rawName) &&
    !/^(resume|cv|document|file|copy|final|updated|draft)$/i.test(rawName);
  const validRole = /\p{L}{2,}/u.test(rawRole) && !/^(resume|cv|copy|final|updated|draft)$/i.test(rawRole);

  if (!validName || !validRole) {
    return { matches: false, candidateName: null, targetRole: null };
  }
  return { matches: true, candidateName: rawName, targetRole: rawRole };
}

/** Matches the user's resume format conventions ("Name of Person - Job Role" + structured sections). */
export function recognizeFormat(fileName: string, plainText: string, extractError: string | null): FormatRecognition {
  const text = plainText.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const readable = !extractError && text.length >= 150;
  const parsed = parseResumeFilename(fileName);

  const experienceIndex = text.search(/\b(?:professional|work)\s+experience\b/i);
  const experience = experienceIndex < 0 ? '' : text.slice(experienceIndex).split(/\b(?:education|certifications|certificates|personal projects|publications)\b/i)[0];
  const hasProject = /\bproject(?:\s+(?:name|title))?\s*[:–—-]\s*\S/i.test(experience) || /\b(?:developed|built|delivered|implemented|led|worked on)\b[^.!?]{0,160}\bproject\b/i.test(experience);
  const hasTechStack = /\b(?:technology|tech)\s+stack\s*:/i.test(experience);
  const hasCerts = /\b(?:certifications?|certificates?)\b/i.test(text);

  const checks = [
    { label: 'Filename: Name - Job Role', matched: parsed.matches },
    { label: 'Summary section', matched: /\b(?:professional\s+)?summary\b/i.test(text) },
    { label: 'Technical Skills section', matched: /\btechnical\s+skills\b/i.test(text) },
    { label: 'Professional / Work Experience section', matched: experienceIndex >= 0 },
    { label: 'Education section', matched: /\beducation\b/i.test(text) },
    { label: 'Certifications / Certificates section', matched: hasCerts },
    { label: 'Project or Tech Stack detail inside experience', matched: hasProject || hasTechStack },
  ];

  const coreMatched = checks.slice(0, 5).filter((c) => c.matched).length;
  const totalMatched = checks.filter((c) => c.matched).length;
  const likelyMatch = readable && parsed.matches && experienceIndex >= 0 && coreMatched >= 4;
  const score = likelyMatch ? Math.min(100, 82 + totalMatched * 2.5) : null;

  return {
    checks,
    readable,
    likelyMatch,
    candidateName: parsed.candidateName,
    targetRole: parsed.targetRole,
    score: score !== null ? Math.round(score) : null,
  };
}
