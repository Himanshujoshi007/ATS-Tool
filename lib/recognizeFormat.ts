export type FormatRecognition = {
  likelyMatch: boolean;
  score: number | null;
  readable: boolean;
  checks: { label: string; matched: boolean }[];
};

const TRAILING_COPY_SUFFIX = /(?:\s*\(\d+\)|\s*\[\d+\]|\s*[-–—]\s*(?:copy|final|updated|latest|resume|cv|v?\d+))+$/i;
const LEADING_TAG_PREFIX = /^(?:(?:\d+|og|all\s+og)\s*[-–—]\s*)/i;
const NON_NAME_WORDS = /\b(?:resume|cv|curriculum|vitae|updated|final|draft|template|sample|document)\b/i;

function checkFilenameConvention(fileName: string): boolean {
  let stem = fileName.replace(/\.(pdf|docx|txt)$/i, '').trim();
  stem = stem.replace(LEADING_TAG_PREFIX, '').trim();
  stem = stem.replace(TRAILING_COPY_SUFFIX, '').trim();

  // Accept "Full Name - Job Title" with flexible spacing around dash separators,
  // including multi-part role suffixes like "Project Manager - NON IT" or "AI - ML Engineer".
  const match = stem.match(/^(.+?)\s*[-–—]+\s*(.+)$/);
  if (!match) return false;

  const namePart = match[1].trim();
  const rolePart = match[2].trim();

  if (!namePart || !rolePart) return false;
  if (!/^[\p{L}\s.'’-]+$/u.test(namePart)) return false;
  if (NON_NAME_WORDS.test(namePart)) return false;
  if (!/\p{L}/u.test(rolePart)) return false;

  const nameWords = namePart.match(/\p{L}[\p{L}.'’-]*/gu) ?? [];
  return nameWords.length >= 1;
}

/**
 * Matches the ResumePro house format conventions observed across reference resumes
 * (filename convention, header bar, Summary, categorized Technical Skills,
 * Professional Experience entries, and Education).
 */
export function recognizeFormat(fileName: string, plainText: string, extractError: string | null): FormatRecognition {
  const lines = plainText
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.replace(/[^\S\n]+/g, ' ').trim())
    .filter(Boolean);
  const text = lines.join(' ').trim();
  const readable = !extractError && text.length >= 150;

  const filenameMatches = checkFilenameConvention(fileName);

  const headerLines = lines.slice(0, 5).join(' ');
  const pipeContactHeader = (headerLines.match(/\|/g) ?? []).length >= 2;

  const hasSummary = /\b(?:professional\s+)?summary\b/i.test(text);
  const hasTechSkills = /\btechnical\s+skills\b/i.test(text);

  const skillsStart = lines.findIndex(line => /^(?:technical\s+)?skills$/i.test(line));
  const skillsSlice = skillsStart >= 0
    ? lines.slice(skillsStart + 1, skillsStart + 20)
    : lines.slice(0, 25);
  const categorizedSkillsCount = skillsSlice.filter(line =>
    /^[A-Za-z][A-Za-z0-9/&,+() -]{1,50}:\s+\S/.test(line)
  ).length;
  const hasCategorizedSkills = categorizedSkillsCount >= 2;

  const experienceIndex = text.search(/\b(?:professional|work)\s+experience\b/i);
  const experience = experienceIndex < 0
    ? ''
    : text.slice(experienceIndex).split(/\b(?:education|certifications|personal projects)\b/i)[0];

  const hasLegacyProject =
    /\bproject(?:\s+(?:name|title))?\s*[:–—-]\s*\S/i.test(experience) ||
    /\b(?:developed|built|delivered|implemented|led|worked on)\b[^.!?]{0,160}\bproject\b/i.test(experience);

  const hasStructuredRoleEntry =
    /(?:^|\s)[A-Za-z][^|\n]{1,65},\s*[A-Za-z][^|\n]{1,75}(?:\s+(?:0?[1-9]|1[0-2])\/\d{4}|\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4})/i.test(experience) ||
    /\b(?:0?[1-9]|1[0-2])\/\d{4}\s*[-–—]\s*(?:present|current|(?:0?[1-9]|1[0-2])\/\d{4})\b/i.test(experience);

  const hasTechStackLabel = /\b(?:technology|tech)\s+stack\s*:/i.test(experience);
  const hasEducation = /\beducation\b/i.test(text);

  const checks = [
    { label: 'Filename: full name - job title', matched: filenameMatches },
    { label: 'Pipe-separated contact header', matched: pipeContactHeader },
    { label: 'Summary section', matched: hasSummary },
    { label: 'Technical Skills section', matched: hasTechSkills },
    { label: 'Categorized Technical Skills block', matched: hasCategorizedSkills },
    { label: 'Professional / Work Experience section', matched: experienceIndex >= 0 },
    { label: 'Structured experience entries or project', matched: hasStructuredRoleEntry || hasLegacyProject },
    { label: 'Technology Stack / Tech Stack label', matched: hasTechStackLabel },
    { label: 'Education section', matched: hasEducation },
  ];

  const count = checks.filter(check => check.matched).length;
  const hasExperienceStructure = experienceIndex >= 0 && (hasStructuredRoleEntry || hasLegacyProject);
  const likelyMatch = readable && filenameMatches && hasExperienceStructure && count >= 5;

  // Map matched house-format checks strictly into 91–100 when matched.
  const score = likelyMatch ? Math.min(100, Math.max(91, 91 + Math.round(((count - 5) / 4) * 9))) : null;

  return { checks, readable, likelyMatch, score };
}

/**
 * Adjusts the displayed audit score to reflect house-format alignment:
 * - Matching house-format resumes score > 90% (91–100).
 * - Non-matching resumes receive a lower score so format alignment clearly separates them.
 */
export function applyFormatScore(baseScore: number, assessable: boolean, format: FormatRecognition): number {
  if (!assessable) return 0;
  if (format.likelyMatch && format.score !== null) {
    return Math.max(baseScore, format.score);
  }
  return Math.max(0, Math.min(78, Math.round(baseScore * 0.78)));
}
