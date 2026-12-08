import { tone } from '../api.js';

export function Dial({ score, size = 112, label = 'out of 100' }) {
  return (
    <div className={`dial ${tone(score)}`} style={{ '--p': score, width: size, height: size }} role="img" aria-label={`Score ${score} out of 100`}>
      <div><b style={{ fontSize: size / 3.4 }}>{score}</b><small>{label}</small></div>
    </div>
  );
}

export const Bar = ({ label, value, max = 100, note }) => (
  <div className="bar">
    <span>{label}</span>
    <div className="track"><i className={tone((value / max) * 100)} style={{ width: `${(value / max) * 100}%` }} /></div>
    <em>{note ?? value}</em>
  </div>
);

export function Feedback({ item }) {
  return (
    <div className="feedback" aria-live="polite">
      <div className="feedback-top">
        <Dial score={item.score} />
        <div className="grow">
          <Bar label="Key points" value={item.coverage || 0} max={70} note={`${item.coverage || 0}/70`} />
          <Bar label="Detail" value={item.detail || 0} max={20} note={`${item.detail || 0}/20`} />
          <Bar label="Clarity" value={item.clarity || 0} max={10} note={`${item.clarity || 0}/10`} />
        </div>
      </div>
      <ul>{item.feedback.map((f) => <li key={f}>{f}</li>)}</ul>
      <div className="chips">
        {item.matched?.map((k) => <span key={k} className="chip good">✓ {k}</span>)}
        {item.missed?.map((k) => <span key={k} className="chip">✗ {k}</span>)}
      </div>
      <p className="model"><b>Model answer.</b> {item.modelAnswer}</p>
    </div>
  );
}

export default function Report({ attempt, children }) {
  const answered = attempt.items.filter((i) => i.answer).length;
  const verdict = attempt.score >= 70 ? 'You are interview ready for this set.' : attempt.score >= 40 ? 'A good base. Tighten the missed points.' : 'Study the model answers and try again.';
  return (
    <section className="page">
      <div className="panel report-head">
        <Dial score={attempt.score} size={150} />
        <div>
          <h1>{attempt.roleName} {attempt.mode} report</h1>
          <p>{verdict} You answered {answered} of {attempt.items.length} questions.</p>
          <div className="row no-print">{children}<button className="btn ghost" onClick={() => window.print()}>Save as PDF</button></div>
        </div>
      </div>
      {attempt.items.map((i, n) => (
        <details className="panel" key={i.id} open={n === 0}>
          <summary><span>{n + 1}. {i.text}</span><b className={`pill ${tone(i.score)}`}>{i.score}</b></summary>
          <p className="yours"><b>Your answer.</b> {i.answer || 'Skipped'}</p>
          <Feedback item={i} />
        </details>
      ))}
    </section>
  );
}
