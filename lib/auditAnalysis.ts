import type { ExtractResult } from './extractResume';
import { estimatePageCount } from './extractResume';
import { parseResumeFilename } from './recognizeFormat';
import { lexicalMetrics, percentage, type LexicalMetrics } from './technicalAnalysis';

export type AuditItemStatus = 'pass' | 'fail';
export type AuditItem = { title: string; status: AuditItemStatus; lines: string[]; earned?: number; possible?: number };
export type AuditSections = { documentSynopsis: AuditItem[]; dataIdentification: AuditItem[]; lexicalAnalysis: AuditItem[]; semanticAnalysis: AuditItem[] };
export type FeedbackCard = { type: 'success' | 'error' | 'warning'; title: string; desc: string };
export type PdfSemanticCharts = { softLabels: string[]; hardLabels: string[]; softCount: number; hardCount: number; ratio: number; ratioInRange: boolean };
export type ScoreCategory = { name: string; earned: number; possible: number; explanation: string };
export type TechnicalMetrics = LexicalMetrics & {
  passages: number;
  actionPassages: number;
  uniqueActionVerbs: number;
  actionDensity: number;
  quantifiedDensity: number;
  appliedSkills: number;
  detectedSkills: number;
  evidenceCoverage: number;
  rawCharacters: number;
  clicheCount: number;
  roleAlignmentPct: number | null;
};
export type AuditReportPayload = {
  reportId: string;
  score: number;
  rawScore: number;
  scoreCap: number;
  fileName: string;
  targetRole: string | null;
  plainText: string;
  extractError: string | null;
  sections: AuditSections;
  feedback: FeedbackCard[];
  pdfSemantic: PdfSemanticCharts;
  categories: ScoreCategory[];
  wordCount: number;
  achievementCount: number;
  assessable: boolean;
  technical: TechnicalMetrics;
};

/** Max score for a general ATS audit. */
export const GENERAL_SCORE_CAP = 100;

const HARD = [
  // Software & Full-Stack
  'python', 'java', 'javascript', 'typescript', 'react', 'next.js', 'angular', 'vue', 'node.js',
  'express', 'spring boot', 'django', 'flask', 'fastapi', 'graphql', 'rest api', 'microservices',
  'sql', 'c++', 'c#', 'go', 'rust', 'html', 'css', 'git', 'unit testing', 'tdd', 'kafka', 'redis',
  // Cloud & DevOps
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'ansible', 'linux', 'ci/cd', 'jenkins',
  'github actions', 'prometheus', 'grafana',
  // Data & BI
  'mongodb', 'postgresql', 'mysql', 'snowflake', 'databricks', 'spark', 'hadoop', 'airflow', 'etl',
  'dbt', 'bigquery', 'redshift', 'excel', 'tableau', 'power bi', 'pandas', 'numpy', 'r',
  'data modeling', 'data warehousing', 'statistical analysis', 'a/b testing',
  // AI / ML
  'machine learning', 'deep learning', 'nlp', 'llm', 'generative ai', 'pytorch', 'tensorflow',
  'scikit-learn', 'hugging face', 'mlops', 'rag', 'computer vision', 'langchain',
  // Cybersecurity / SOC
  'splunk', 'siem', 'incident response', 'threat detection', 'vulnerability management',
  'iso 27001', 'nist', 'gdpr', 'soc 2', 'owasp', 'servicenow', 'bash', 'iam', 'zero trust',
  'penetration testing', 'cloud security',
  // Pharma / QC Chemist / Regulatory
  'hplc', 'gc', 'lc-ms', 'gmp', 'cgmp', 'fda', 'ich', 'usp', 'glp', 'capa', 'sop',
  'method validation', 'analytical chemistry', 'titration', 'data integrity', 'quality control',
  'quality assurance',
  // Healthcare / Clinical
  'patient care', 'hipaa', 'ehr', 'emr', 'medical coding', 'care coordination', 'epic', 'cerner',
  'icd-10', 'hl7', 'fhir', 'clinical data', 'nabh', 'sas', 'sdtm', 'adam',
  // Manufacturing / Mechanical
  'matlab', 'autocad', 'solidworks', 'creo', 'cad', 'pfmea', 'fmea', 'gd&t', 'spc', 'oee',
  'lean manufacturing', 'six sigma', 'dmaic', 'kaizen', 'iso 9001', 'as9100', 'iatf 16949',
  'root cause analysis', 'control plan', 'cnc',
  // Embedded / Firmware
  'embedded c', 'autosar', 'rtos', 'freertos', 'can', 'spi', 'i2c', 'uart', 'verilog', 'firmware',
  'jtag', 'microcontroller',
  // Product / Business / Finance
  'figma', 'jira', 'confluence', 'agile', 'scrum', 'salesforce', 'google analytics', 'seo', 'crm',
  'budgeting', 'forecasting', 'accounting', 'financial modeling', 'recruitment', 'supply chain',
  'inventory management', 'project management', 'requirements gathering', 'user stories', 'uat',
  'visio',
];

const SOFT = [
  'leadership', 'communication', 'collaboration', 'teamwork', 'mentoring', 'coaching',
  'negotiation', 'problem solving', 'problem-solving', 'stakeholder management',
  'customer service', 'cross-functional', 'conflict resolution', 'adaptability',
];

const ACTION_VERBS = [
  'achieved', 'analyzed', 'architected', 'automated', 'built', 'collaborated', 'conducted',
  'configured', 'coordinated', 'created', 'decreased', 'delivered', 'deployed', 'designed',
  'developed', 'diagnosed', 'documented', 'drove', 'eliminated', 'engineered', 'enhanced',
  'established', 'executed', 'expanded', 'facilitated', 'generated', 'implemented', 'improved',
  'increased', 'initiated', 'integrated', 'launched', 'led', 'maintained', 'managed', 'mentored',
  'migrated', 'modeled', 'monitored', 'optimized', 'orchestrated', 'performed', 'pioneered',
  'prepared', 'produced', 'reduced', 'refactored', 'resolved', 'saved', 'scaled', 'secured',
  'standardized', 'streamlined', 'strengthened', 'supported', 'tested', 'trained', 'validated',
];

const CLICHES = [
  'hardworking', 'hard-working', 'go-getter', 'synergy', 'self-starter', 'team player',
  'think outside the box', 'proven track record', 'results-driven', 'detail-oriented',
  'dynamic professional', 'passionate', 'motivated self', 'best-in-class', 'guru', 'ninja',
];

const ROLE_STOP = new Set(['sr', 'senior', 'jr', 'junior', 'lead', 'i', 'ii', 'iii', 'iv', 'and', 'the', 'for', 'of', 'in', 'with', 'copy', 'final', 'resume', 'cv']);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findSkills(text: string, list: string[]): string[] {
  return list.filter((skill) => {
    if (skill === 'go') return /\b(?:Go(?!-)|[Gg]olang)\b/.test(text);
    if (skill === 'can') return /\bCAN\b/.test(text);
    if (skill === 'r') return /\bR\b(?=\s*[,;|/)]|\s+for\b|\s+programming\b)/i.test(text);
    if (skill === 'gc') return /\bGC\b/.test(text);
    return new RegExp(`(?<![a-z0-9+#])${escape(skill)}(?![a-z0-9+#])`, 'i').test(text);
  });
}

const actionRegex = new RegExp(`\\b(?:${ACTION_VERBS.join('|')})\\b`, 'i');
const metricRegex = /(?:\b\d+(?:[,.]\d+)*\s*(?:%|percent\b|x\b|users\b|patients\b|customers\b|clients\b|hours\b|days\b|weeks\b|months\b|minutes\b|seconds\b|teams\b|projects\b|transactions\b|records\b|applications\b|devices\b|samples\b|batches\b|ms\b|tb\b|gb\b|k\b|m\b)|[$£€]\s*\d[\d,.]*)/i;

function extractUniqueActionVerbs(text: string): string[] {
  const lower = text.toLowerCase();
  return ACTION_VERBS.filter((verb) => new RegExp(`\\b${verb}\\b`, 'i').test(lower));
}

function findRoleAlignment(targetRole: string | null, text: string): { matched: string[]; total: number; pct: number | null } {
  if (!targetRole) return { matched: [], total: 0, pct: null };
  const cleaned = targetRole
    .replace(/\(([^)]+)\)/g, ' $1 ')
    .replace(/[/_-]+/g, ' ')
    .toLowerCase();
  const rawTokens = cleaned.match(/[a-z0-9]{2,}/g) ?? [];
  const tokens = [...new Set(rawTokens.filter((t) => !ROLE_STOP.has(t)))];
  if (!tokens.length) return { matched: [], total: 0, pct: null };

  // Handle common abbreviations in filename job roles
  const aliases: Record<string, string[]> = {
    ba: ['business analyst', 'business analysis'],
    qc: ['quality control', 'qc'],
    qa: ['quality assurance', 'qa'],
    ml: ['machine learning', 'ml'],
    ai: ['artificial intelligence', 'ai', 'machine learning'],
    soc: ['security operations', 'soc', 'siem'],
    swe: ['software engineer', 'software developer'],
    sde: ['software engineer', 'software developer'],
  };

  const lower = text.toLowerCase();
  const matched = tokens.filter((token) => {
    const candidates = aliases[token] ?? [token];
    return candidates.some((c) => new RegExp(`\\b${escape(c)}\\b`, 'i').test(lower));
  });
  return { matched, total: tokens.length, pct: Math.round((matched.length / tokens.length) * 100) };
}

export function buildAuditReport(file: File, extracted: ExtractResult, lexical?: LexicalMetrics): AuditReportPayload {
  const text = extracted.plainText.trim();
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const wordCount = words.length;
  const assessable = !extracted.extractError && wordCount >= 50 && text.length >= 150;

  const chunks = [...new Set(text.split(/\n+|[•●▪]|(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean))];
  const achievements = chunks.filter((s) => actionRegex.test(s) && metricRegex.test(s));
  const actionCount = chunks.filter((s) => actionRegex.test(s)).length;
  const uniqueVerbs = extractUniqueActionVerbs(text);

  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const headerSlice = text.slice(0, 350);
  const hasHiddenEmailLabel = !email && /\b(?:gmail|email|e-mail|outlook)\b/i.test(headerSlice);

  const phone = text.match(/(?:\+\d{1,3}[\s.-]*)?(?:\(\d{3}\)|\b\d{3})[\s.-]*\d{3}[\s.-]*\d{4}\b/)?.[0];
  const linkedinUrl = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[\w-]+/i)?.[0];
  const githubUrl = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i)?.[0];
  const hasProfileLabel = !linkedinUrl && !githubUrl && /\b(?:linkedin|github|portfolio)\b/i.test(headerSlice);

  const hasSummary = /\b(?:professional\s+summary|executive\s+summary|career\s+summary|summary|profile)\b/i.test(text);
  const hasEducation = /\b(?:education|academic\s+qualifications)\b/i.test(text);
  const hasExperience = /\b(?:professional\s+experience|work\s+experience|experience|employment|work\s+history)\b/i.test(text);
  const hasSkillsSection = /\b(?:technical\s+skills|core\s+competencies|skills|expertise)\b/i.test(text);

  const dateMatches = text.match(/\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|present|current))\b/gi) ?? [];
  const uniqueDateHits = new Set(dateMatches.map((d) => d.toLowerCase())).size;

  const pages = extracted.pageCount ?? estimatePageCount(wordCount);
  const hard = findSkills(text, HARD);
  const soft = findSkills(text, SOFT);
  const evidence = hard.filter((skill) => chunks.some((s) => actionRegex.test(s) && findSkills(s, [skill]).length > 0));

  const pronouns = (text.match(/\b(?:I|me|my|mine|myself)\b/g) ?? []).length;
  const longChunks = chunks.filter((s) => s.split(/\s+/).length > 55).length;
  const lowerText = text.toLowerCase();
  const clichesFound = CLICHES.filter((c) => lowerText.includes(c));

  const parsedFile = parseResumeFilename(file.name);
  const roleAlign = findRoleAlignment(parsedFile.targetRole, text);

  const supported = /\.(pdf|docx)$/i.test(file.name);
  const sizePts = file.size <= 2 * 1024 * 1024 ? 2 : file.size <= 5 * 1024 * 1024 ? 1 : 0;

  const item = (title: string, earned: number, possible: number, reason: string, fix: string): AuditItem => ({
    title,
    earned: assessable ? earned : 0,
    possible,
    status: assessable && earned === possible ? 'pass' : 'fail',
    lines: [assessable ? reason : 'Not assessed: insufficient readable text.', ...(earned < possible && assessable ? [fix] : [])],
  });

  // 1. Text & file (15 pts)
  const documentSynopsis: AuditItem[] = [
    item('Readable text', assessable ? 10 : 0, 10, `${wordCount} words extracted cleanly.`, 'Upload a text-based PDF or DOCX; scanned pages require OCR.'),
    item('Document format', supported ? 3 : 1, 3, `${file.name.split('.').pop()?.toUpperCase()} document.`, 'Use PDF or DOCX for optimal ATS parsing.'),
    item('Upload size', sizePts, 2, `${(file.size / 1024 / 1024).toFixed(2)} MB.`, 'Keep the file under 2 MB for fast ATS ingestion.'),
  ];

  // 2. Contact details (15 pts)
  const emailPts = email ? 7 : hasHiddenEmailLabel ? 6 : 0;
  const profilePts = linkedinUrl || githubUrl ? 3 : hasProfileLabel ? 3 : 0;
  const dataIdentification: AuditItem[] = [
    item(
      'Email address',
      emailPts,
      7,
      email
        ? `Detected plain-text email: ${email}`
        : hasHiddenEmailLabel
          ? 'Email contact label ("Gmail"/"Email") detected in the header.'
          : 'No email address detected.',
      'Tip: displaying your full email in plain text ensures every legacy ATS parser reads it.'
    ),
    item('Phone number', phone ? 5 : 0, 5, phone ? `Detected: ${phone}` : 'No phone number detected.', 'Include a phone number with standard formatting.'),
    item(
      'LinkedIn / Portfolio URL',
      profilePts,
      3,
      linkedinUrl || githubUrl
        ? `Detected profile URL: ${linkedinUrl || githubUrl}`
        : hasProfileLabel
          ? 'Profile link ("LinkedIn"/"GitHub") detected in header.'
          : 'No LinkedIn or GitHub URL detected.',
      'Add a LinkedIn or GitHub link in the contact header.'
    ),
    // 3. Structure (20 pts)
    item('Summary section', hasSummary ? 4 : 0, 4, hasSummary ? 'Summary heading detected.' : 'No Summary section found.', 'Add a concise 2–4 line Summary tailored to the target role.'),
    item('Experience section', hasExperience ? 5 : 0, 5, hasExperience ? 'Experience heading detected.' : 'Experience heading not found.', 'Use a standard heading like Professional Experience or Work Experience.'),
    item('Skills section', hasSkillsSection ? 4 : 0, 4, hasSkillsSection ? 'Skills heading detected.' : 'Skills heading not found.', 'Include a clearly labeled Technical Skills or Skills section.'),
    item('Education section', hasEducation ? 3 : 0, 3, hasEducation ? 'Education heading detected.' : 'Education heading not found.', 'Add your academic qualifications under Education.'),
    item(
      'Date consistency',
      uniqueDateHits >= 2 ? 4 : uniqueDateHits === 1 ? 2 : 0,
      4,
      `${uniqueDateHits} distinct date pattern(s) detected.`,
      'Use consistent Month Year – Present/Month Year ranges across every role and education entry.'
    ),
  ];

  // 4. Clarity (10 pts)
  const lengthPts = wordCount >= 450 && wordCount <= 950 ? 4 : wordCount >= 300 && wordCount <= 1150 ? 3 : 0;
  const concisePts = longChunks <= 1 && chunks.length >= 4 ? 3 : longChunks <= 3 ? 2 : 1;
  const tonePts = pronouns === 0 && clichesFound.length <= 2 ? 3 : pronouns === 0 ? 2 : 1;
  const lexicalAnalysis: AuditItem[] = [
    item('Resume length', lengthPts, 4, `${wordCount} words; ${extracted.pageCount === null ? 'estimated ' : ''}${pages} page${pages === 1 ? '' : 's'}.`, 'Target 450–950 words for balanced depth and recruiter scannability.'),
    item('Concise bullets', concisePts, 3, `${longChunks} passage(s) exceed 55 words.`, 'Keep each bullet focused and under 2 lines for recruiter readability.'),
    item(
      'Direct, cliché-free tone',
      tonePts,
      3,
      `${pronouns} first-person pronoun(s); ${clichesFound.length} generic cliché(s)${clichesFound.length ? ` (${clichesFound.slice(0, 3).join(', ')})` : ''}.`,
      'Avoid "I/my" and replace generic phrases (e.g. "results-driven", "proven track record") with concrete evidence.'
    ),
  ];

  // 5. Impact (25 pts) + 6. Skill evidence & role alignment (15 pts)
  const impactPts =
    achievements.length >= 6 ? 15 : achievements.length >= 4 ? 11 : achievements.length >= 2 ? 7 : achievements.length === 1 ? 3 : 0;
  const verbPts =
    uniqueVerbs.length >= 10 ? 10 : uniqueVerbs.length >= 7 ? 7 : uniqueVerbs.length >= 4 ? 4 : uniqueVerbs.length >= 1 ? 2 : 0;
  const hardPts =
    hard.length >= 8 ? 5 : hard.length >= 5 ? 4 : hard.length >= 3 ? 2 : hard.length >= 1 ? 1 : 0;
  const softPts = soft.length >= 1 ? 2 : 0;
  const evidencePts =
    evidence.length >= 5 ? 4 : evidence.length >= 3 ? 3 : evidence.length >= 2 ? 2 : evidence.length === 1 ? 1 : 0;
  const rolePts =
    roleAlign.pct === null ? 0 : roleAlign.pct >= 75 ? 4 : roleAlign.pct >= 50 ? 3 : roleAlign.pct > 0 ? 1 : 0;

  const semanticAnalysis: AuditItem[] = [
    item(
      'Measurable achievements',
      impactPts,
      15,
      `${achievements.length} passage(s) pair an action verb with a quantified outcome (target: 6+ for full marks).`,
      'Quantify more bullets with truthful metrics (%, $, time saved, volume, throughput).'
    ),
    item(
      'Interpersonal evidence',
      softPts,
      2,
      soft.length ? `Detected: ${soft.join(', ')}.` : 'No interpersonal skill terms detected.',
      'Weave interpersonal traits (e.g. stakeholder management, collaboration) into real outcomes.'
    ),
    item(
      'Domain & hard skills',
      hardPts,
      5,
      hard.length ? `Detected (${hard.length}): ${hard.slice(0, 12).join(', ')}${hard.length > 12 ? '…' : ''}.` : 'No recognized technical/domain skills found.',
      'Include 8+ relevant tools, frameworks, regulations, or domain methods across Summary, Skills, and Experience.'
    ),
    item(
      'Skills applied in context',
      evidencePts,
      4,
      `${evidence.length} recognized skill(s) appear inside action-oriented bullets (target: 5+).`,
      'Show each core tool/skill inside a bullet describing what you built, improved, or delivered.'
    ),
    item(
      'Action verb variety',
      verbPts,
      10,
      `${uniqueVerbs.length} unique strong action verb(s) across ${actionCount} action passage(s) (target: 10+ unique).`,
      'Diversify bullet openings instead of repeating the same few verbs.'
    ),
    item(
      'Filename role alignment',
      rolePts,
      4,
      parsedFile.targetRole
        ? `Target role "${parsedFile.targetRole}": ${roleAlign.matched.length}/${roleAlign.total} keyword(s) aligned (${roleAlign.pct ?? 0}%).`
        : 'Filename does not follow "Name of Person - Job Role".',
      'Name the file "Full Name - Target Job Role" and mirror key role terms in your Summary and Experience.'
    ),
  ];

  const sum = (items: AuditItem[]) => items.reduce((n, i) => n + (i.earned ?? 0), 0);
  const categories: ScoreCategory[] = [
    { name: 'Text & file', earned: sum(documentSynopsis), possible: 15, explanation: 'Readable content, standard format and upload size.' },
    { name: 'Contact details', earned: sum(dataIdentification.slice(0, 3)), possible: 15, explanation: 'Plain-text email, phone and visible LinkedIn/GitHub URL.' },
    { name: 'Structure', earned: sum(dataIdentification.slice(3)), possible: 20, explanation: 'Summary, Experience, Technical Skills, Education and date ranges.' },
    { name: 'Impact', earned: sum([semanticAnalysis[0], semanticAnalysis[4]]), possible: 25, explanation: 'Quantified outcomes (6+) and strong action verb variety (10+).' },
    { name: 'Clarity', earned: sum(lexicalAnalysis), possible: 10, explanation: 'Focused length, concise bullets and cliché-free tone.' },
    { name: 'Skill evidence & role fit', earned: sum([semanticAnalysis[1], semanticAnalysis[2], semanticAnalysis[3], semanticAnalysis[5]]), possible: 15, explanation: 'Domain skills, contextual usage and filename role alignment.' },
  ];

  const rawScore = categories.reduce((n, c) => n + c.earned, 0);
  const score = assessable ? Math.min(GENERAL_SCORE_CAP, rawScore) : 0;

  const all = [...documentSynopsis, ...dataIdentification, ...lexicalAnalysis, ...semanticAnalysis];
  const priorities = all
    .filter((i) => (i.earned ?? 0) < (i.possible ?? 0))
    .sort((a, b) => ((b.possible ?? 0) - (b.earned ?? 0)) - ((a.possible ?? 0) - (a.earned ?? 0)));

  const feedback: FeedbackCard[] = assessable
    ? priorities.slice(0, 3).map((i) => ({
        type: 'warning',
        title: i.title,
        desc: `${i.lines.join(' ')} (${i.earned}/${i.possible} points)`,
      }))
    : [{ type: 'error', title: 'Readable text needed', desc: extracted.extractError || 'We need at least 50 readable words before calculating a useful audit.' }];

  if (assessable && !priorities.length) {
    feedback.push({
      type: 'success',
      title: 'Outstanding resume quality',
      desc: 'All ATS audit checks passed with strong structure, quantified impact, and role alignment.',
    });
  }

  const ratio = soft.length ? hard.length / soft.length : hard.length;
  const technical: TechnicalMetrics = {
    ...(lexical ?? lexicalMetrics(text)),
    passages: chunks.length,
    actionPassages: actionCount,
    uniqueActionVerbs: uniqueVerbs.length,
    actionDensity: percentage(actionCount, chunks.length),
    quantifiedDensity: percentage(achievements.length, chunks.length),
    appliedSkills: evidence.length,
    detectedSkills: hard.length,
    evidenceCoverage: percentage(evidence.length, hard.length),
    rawCharacters: text.length,
    clicheCount: clichesFound.length,
    roleAlignmentPct: roleAlign.pct,
  };

  return {
    reportId: `RP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    score,
    rawScore,
    scoreCap: GENERAL_SCORE_CAP,
    fileName: file.name,
    targetRole: parsedFile.targetRole,
    plainText: text,
    extractError: extracted.extractError,
    assessable,
    wordCount,
    achievementCount: achievements.length,
    categories,
    technical,
    sections: { documentSynopsis, dataIdentification, lexicalAnalysis, semanticAnalysis },
    feedback,
    pdfSemantic: {
      softLabels: soft,
      hardLabels: hard,
      softCount: soft.length,
      hardCount: hard.length,
      ratio: Math.round(ratio * 100) / 100,
      ratioInRange: true,
    },
  };
}
