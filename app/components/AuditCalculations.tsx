import type { AuditReportPayload } from '@/lib/auditAnalysis';

export function AuditCalculations({ report }: { report: AuditReportPayload }) {
  const t = report.technical;
  const metrics = [
    { name: 'Lexical diversity', value: t.tokens ? `${t.diversity}%` : '—', formula: `${t.uniqueTokens} unique tokens ÷ ${t.tokens} tokens × 100`, note: 'Type–token ratio; vocabulary variety, not a quality bonus.' },
    { name: 'Action verb variety', value: `${t.uniqueActionVerbs}`, formula: `${t.uniqueActionVerbs} unique verbs across ${t.actionPassages} action passages`, note: 'Rewards diverse strong openings instead of repeated verbs.' },
    { name: 'Quantified evidence density', value: t.passages ? `${t.quantifiedDensity}%` : '—', formula: `${report.achievementCount} metric passages ÷ ${t.passages} passages × 100`, note: 'An action and an outcome metric must appear together.' },
    { name: 'Skill evidence coverage', value: t.detectedSkills ? `${t.evidenceCoverage}%` : '—', formula: `${t.appliedSkills} contextual skills ÷ ${t.detectedSkills} detected skills × 100`, note: 'Recognized role skills used in action-oriented passages.' },
  ];
  return (
    <section className="technical-panel glass-panel">
      <div className="card-title">
        <div>
          <span className="kicker">CALCULATION TRACE</span>
          <h2>The mathematics behind the audit</h2>
        </div>
        <span className="model-chip">ATS MODEL / 3.1</span>
      </div>
      <div className="score-equation">
        <span>Weighted additive ATS score</span>
        <code>
          S = Σ(wᵢ × qᵢ) = <b>{report.score}</b> / 100
        </code>
        <p>wᵢ = category point allocation · qᵢ = earned points / available points</p>
      </div>
      <div className="contribution-trace">
        {report.categories.map((category, index) => (
          <span key={category.name}>
            {index > 0 && <i>+</i>}
            <span>
              <strong>{category.earned}<small> pts</small></strong>
              <small>{category.name} · {category.possible} max</small>
            </span>
          </span>
        ))}
        <span className="trace-total">
          <i>=</i>
          <strong>{report.score}%</strong>
        </span>
      </div>
      <div className="technical-grid">
        {metrics.map((metric) => (
          <article key={metric.name}>
            <h3>{metric.name}</h3>
            <strong>{metric.value}</strong>
            <code>{metric.formula}</code>
            <p>{metric.note}</p>
          </article>
        ))}
      </div>
      <details className="method-note">
        <summary>Method &amp; interpretation</summary>
        <p>
          The parser normalizes Unicode, segments non-empty passages, removes exact duplicate passages, checks contact details (plain text and hyperlink labels), validates filename role alignment (&ldquo;Name - Job Role&rdquo;), detects cliché phrases, and matches a multi-domain skill vocabulary.
        </p>
        <p>
          {t.rawCharacters.toLocaleString()} readable characters · {t.tokens.toLocaleString()} lexical tokens · {t.passages} unique passages · {t.clicheCount} cliché phrase(s)
          {t.roleAlignmentPct !== null ? ` · ${t.roleAlignmentPct}% filename role alignment` : ''}.
        </p>
      </details>
    </section>
  );
}
