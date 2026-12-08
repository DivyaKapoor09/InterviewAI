import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, tone } from '../api.js';
import Report, { Bar, Dial } from '../components/Report.jsx';

function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api(path).then(setData).catch((e) => setError(e.message)); }, [path]);
  return [data, error];
}
const Wait = ({ error }) => <p className={`page ${error ? 'error' : ''}`}>{error || 'Loading…'}</p>;
const date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function Trend({ points }) {
  const W = 640; const H = 200;
  const x = (i) => 36 + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - 52);
  const y = (s) => 12 + (1 - s / 100) * (H - 40);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label="Scores over recent sessions">
      {[0, 50, 100].map((g) => <g key={g}><line x1="36" x2={W - 16} y1={y(g)} y2={y(g)} /><text x="4" y={y(g) + 4}>{g}</text></g>)}
      <polyline points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(' ')} />
      {points.map((p, i) => <circle key={p.id} cx={x(i)} cy={y(p.score)} r="5"><title>{`${p.roleName}: ${p.score} on ${date(p.date)}`}</title></circle>)}
      <text x="36" y={H - 6}>{date(points[0].date)}</text>
      <text x={W - 16} y={H - 6} textAnchor="end">{date(points.at(-1).date)}</text>
    </svg>
  );
}

export default function Progress() {
  const [p, error] = useLoad('/progress');
  if (!p) return <Wait error={error} />;
  if (!p.sessions) {
    return <section className="page"><h1>Progress report</h1><div className="panel"><p>No finished sessions yet. Complete one and your scores, trends and weak spots appear here.</p><Link className="btn" to="/practice">Start practicing</Link></div></section>;
  }
  return (
    <section className="page">
      <div className="row between"><h1>Progress report</h1><button className="btn ghost no-print" onClick={() => window.print()}>Save as PDF</button></div>
      <div className="panel stats">
        <Dial score={p.average} label="average" />
        <div><b>{p.sessions}</b>sessions</div>
        <div><b>{p.answered}</b>answers</div>
        <div><b>{p.best}</b>best score</div>
        <div><b>{p.streak}</b>day streak</div>
      </div>
      <div className="panel"><h2>Last {Math.min(20, p.history.length)} sessions</h2><Trend points={p.history.slice(-20)} /></div>
      <div className="two">
        <div className="panel"><h2>By role</h2>{p.byRole.map((r) => <Bar key={r.name} label={r.name} value={r.score} />)}</div>
        <div className="panel"><h2>By difficulty</h2>{p.byLevel.map((r) => <Bar key={r.name} label={r.name} value={r.score} />)}</div>
      </div>
      {p.gaps.length > 0 && <div className="panel"><h2>Points you miss most</h2><div className="chips">{p.gaps.map((g) => <span className="chip" key={g.word}>{g.word} ×{g.n}</span>)}</div></div>}
      <div className="panel scroll">
        <h2>History</h2>
        <table>
          <thead><tr><th>Date</th><th>Role</th><th>Type</th><th>Questions</th><th>Score</th><th /></tr></thead>
          <tbody>{[...p.history].reverse().map((h) => (
            <tr key={h.id}><td>{date(h.date)}</td><td>{h.roleName}</td><td>{h.mode}</td><td>{h.questions}</td><td><b className={`pill ${tone(h.score)}`}>{h.score}</b></td><td><Link to={`/session/${h.id}`}>Review</Link></td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

export function Session() {
  const { id } = useParams();
  const [a, error] = useLoad(`/attempts/${id}`);
  if (!a) return <Wait error={error} />;
  return <Report attempt={a}><Link className="btn" to="/progress">Back to progress</Link></Report>;
}

export function Leaderboard() {
  const [rows, error] = useLoad('/leaderboard');
  if (!rows) return <Wait error={error} />;
  return (
    <section className="page">
      <h1>Leaderboard</h1>
      <div className="panel scroll">
        {!rows.length ? <p>No scores yet. Finish a session to take first place.</p> : (
          <table>
            <thead><tr><th>Rank</th><th>Name</th><th>Sessions</th><th>Average score</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className={r.you ? 'you' : ''}><td>{['🥇', '🥈', '🥉'][i] || i + 1}</td><td>{r.name}{r.you && ' (you)'}</td><td>{r.sessions}</td><td><b className={`pill ${tone(r.average)}`}>{r.average}</b></td></tr>)}</tbody>
          </table>
        )}
      </div>
    </section>
  );
}
