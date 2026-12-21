import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../lib/recognizeFormat.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { recognizeFormat, applyFormatScore } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const filename = 'SAI LOKESH DUDDUKURU - Embedded Software Developer.pdf';
const legacyResume = 'Summary Experienced developer delivering reliable embedded applications and collaborating across engineering teams. Technical Skills C++ Python Professional Experience Embedded Software Developer, Dell Technologies. Project: Server Firmware Modernization. Technology Stack: C++, Python. Built firmware services and improved reliability. Education Bachelor of Technology.';
const modernResume = [
  'Akshat Bakliwal Software Engineer',
  'abakliw1@asu.edu | (602) 516-3577 | USA | LinkedIn | Portfolio',
  'Summary',
  'Versatile Software Engineer with 4+ years of experience in full-stack development, cloud computing, and modern software architectures.',
  'Technical Skills',
  'Programming & Backend: Python (FastAPI, Flask), Java (Spring Boot), Node.js',
  'Cloud & DevOps: AWS (Lambda, S3), Azure (AKS, Functions), Docker, Kubernetes',
  'Professional Experience',
  'Software Engineer, Neuralix.ai 04/2025 – Present | Remote, USA',
  'Engineered asynchronous Python microservices pipeline improving throughput fivefold.',
  'Education',
  'Arizona State University - Master of Science in Computer Science',
].join('\n');

// Legacy format still recognized above 90
const legacyMatch = recognizeFormat(filename, legacyResume, null);
assert.equal(legacyMatch.likelyMatch, true);
assert.ok(legacyMatch.score !== null && legacyMatch.score > 90 && legacyMatch.score <= 100);

// Real modern house format recognized above 90
const modernMatch = recognizeFormat('Akshat Bakliwal - Software Engineer.docx', modernResume, null);
assert.equal(modernMatch.likelyMatch, true);
assert.ok(modernMatch.score !== null && modernMatch.score > 90 && modernMatch.score <= 100);
assert.ok(applyFormatScore(78, true, modernMatch) > 90);

// Filename variants seen across real resumes
for (const name of [
  'Fahad Mateen Quadri Syed - Healthcare Coordinator.docx',
  'SRIYATEJASWI KATAKAMSETTY - AI-ML Engineer.pdf',
  'DEEP MALANI - Project Manager - NON IT.docx',
  '1- Anushka Suguna Akula - Product Analyst.docx',
  'AAYUSH PATEL - Software Developer-1[1].docx',
  'Aditya - Data Scientist.docx',
  'ALL OG - Khushbu Tyagi - Sr Software Engineer.docx',
]) {
  const res = recognizeFormat(name, modernResume, null);
  assert.equal(res.likelyMatch, true, `Expected match for ${name}`);
  assert.ok(res.score !== null && res.score > 90, `Expected >90 for ${name}`);
}

// Non-matching filenames and unreadable files
assert.equal(recognizeFormat('unrelated.pdf', modernResume, null).score, null);
assert.equal(recognizeFormat('John_Doe_Resume_2025.pdf', modernResume, null).score, null);
assert.equal(recognizeFormat('Updated Resume.docx', modernResume, null).score, null);
assert.equal(recognizeFormat('Resume - Jane Smith.docx', modernResume, null).score, null);
assert.equal(recognizeFormat(filename, '', null).score, null);
assert.equal(recognizeFormat(filename, modernResume, 'Parser failed').score, null);

// Non-matching format lowers final score well below 90
const nonMatch = recognizeFormat('John_Doe_Resume_2025.pdf', modernResume, null);
assert.ok(applyFormatScore(96, true, nonMatch) < 80);
assert.equal(applyFormatScore(50, false, modernMatch), 0);

console.log('All format recognition & score alignment checks passed.');
