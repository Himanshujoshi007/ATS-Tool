import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../lib/recognizeFormat.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { recognizeFormat, parseResumeFilename } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const filename = 'SAI LOKESH DUDDUKURU - Embedded Software Developer.pdf';
const resume = 'Summary Experienced developer delivering reliable embedded applications and collaborating across engineering teams. Technical Skills C++ Python Professional Experience Embedded Software Developer, Dell Technologies. Project: Server Firmware Modernization. Technology Stack: C++, Python. Built firmware services and improved reliability. Education Bachelor of Technology. Certifications AWS Certified.';

const parsedFull = parseResumeFilename(filename);
assert.equal(parsedFull.matches, true);
assert.equal(parsedFull.candidateName, 'SAI LOKESH DUDDUKURU');
assert.equal(parsedFull.targetRole, 'Embedded Software Developer');

assert.equal(parseResumeFilename('Bandaru Narendar Kumar-Data Analyst.docx').matches, true);
assert.equal(parseResumeFilename('1- Anushka Suguna Akula - Product Analyst - Copy.docx').targetRole, 'Product Analyst');
assert.equal(parseResumeFilename('(01) SANDHYA YADAVALLI - Cyber Security Analyst (1).docx').matches, true);
assert.equal(parseResumeFilename('unrelated.pdf').matches, false);

const full = recognizeFormat(filename, resume, null);
assert.equal(full.likelyMatch, true);
assert.ok(full.score !== null && full.score >= 90);

assert.equal(recognizeFormat('unrelated.pdf', resume, null).score, null);
assert.equal(recognizeFormat(filename, '', null).score, null);
assert.equal(recognizeFormat(filename, resume, 'Parser failed').score, null);

for (const name of ['Fahad Mateen Quadri Syed - Healthcare Coordinator.docx', 'SRIYATEJASWI KATAKAMSETTY - AI-ML Engineer.pdf']) {
  const res = recognizeFormat(name, resume, null);
  assert.equal(res.likelyMatch, true);
  assert.ok(res.score !== null && res.score >= 90);
}
console.log('Format recognition checks passed.');
