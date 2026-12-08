import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { speak, useDictation } from '../speech.js';
import Report, { Feedback } from '../components/Report.jsx';

export function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </fieldset>
  );
}

export function useRoles(initial) {
  const [roles, setRoles] = useState([]);
  const [role, setRole] = useState(initial || '');
  const [error, setError] = useState('');
  useEffect(() => {
    api('/roles').then((list) => { setRoles(list); setRole((r) => (list.some((x) => x.slug === r) ? r : list[0]?.slug)); }).catch((e) => setError(e.message));
  }, []);
  return { roles, role, setRole, error };
}

export default function Practice() {
  const [params] = useSearchParams();
  const { roles, role, setRole, error: loadError } = useRoles(params.get('role'));
  const [difficulty, setDifficulty] = useState('all');
  const [count, setCount] = useState(5);
  const [attempt, setAttempt] = useState(null);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const mic = useDictation((said) => setText((t) => `${t} ${said}`.trim()));

  useEffect(() => {
    if (!attempt || result || done) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [attempt, result, done, index]);

  const run = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const reset = () => { setIndex(0); setText(''); setResult(null); setSeconds(0); };
  const start = () => run(async () => { setAttempt(await api('/attempts', { role, difficulty, count, mode: 'practice' })); setDone(null); reset(); });
  const submit = () => run(async () => { mic.stop(); setResult(await api(`/attempts/${attempt.id}/answer`, { itemId: attempt.items[index].id, answer: text })); });
  const finish = async () => setDone(await api(`/attempts/${attempt.id}/finish`, {}));
  const next = () => run(async () => {
    mic.stop();
    window.speechSynthesis?.cancel();
    if (index + 1 >= attempt.items.length) return finish();
    setIndex(index + 1); setText(''); setResult(null); setSeconds(0);
    return null;
  });

  if (done) return <Report attempt={done}><button className="btn" onClick={() => { setDone(null); setAttempt(null); }}>Practice again</button></Report>;

  if (!attempt) {
    return (
      <section className="page">
        <h1>Generate a question set</h1>
        <div className="panel stack">
          <Choice label="Role" value={role} onChange={setRole} options={roles.map((r) => [r.slug, `${r.icon} ${r.name}`])} />
          <Choice label="Difficulty" value={difficulty} onChange={setDifficulty} options={[['all', 'Mixed'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} />
          <Choice label="Number of questions" value={count} onChange={setCount} options={[[5, '5'], [10, '10'], [20, '20'], [30, 'All 30']]} />
          {(error || loadError) && <p className="error">{error || loadError}</p>}
          <button className="btn" disabled={!role || busy} onClick={start}>Generate questions</button>
        </div>
      </section>
    );
  }

  const q = attempt.items[index];
  return (
    <section className="page">
      <div className="row between">
        <b>{attempt.roleName}, question {index + 1} of {attempt.items.length}</b>
        <span className="timer">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      <div className="track slim"><i style={{ width: `${((index + (result ? 1 : 0)) / attempt.items.length) * 100}%` }} /></div>
      <div className="panel stack">
        <div className="row"><span className="chip">{q.difficulty}</span><button className="link" onClick={() => speak(q.text)}>Read aloud</button></div>
        <h2>{q.text}</h2>
        <textarea rows="7" value={text} disabled={!!result} onChange={(e) => setText(e.target.value)} placeholder="Type your answer in full sentences, or press Speak." aria-label="Your answer" />
        {mic.interim && <p className="muted">{mic.interim}</p>}
        {(error || mic.error) && <p className="error">{error || mic.error}</p>}
        {!result && (
          <div className="row">
            <button className="btn" disabled={!text.trim() || busy} onClick={submit}>Get my score</button>
            {mic.supported && <button className={`btn ghost ${mic.listening ? 'live' : ''}`} onClick={mic.listening ? mic.stop : mic.start}>{mic.listening ? 'Stop speaking' : 'Speak'}</button>}
            <button className="link" disabled={busy} onClick={next}>Skip question</button>
          </div>
        )}
      </div>
      {result && (
        <div className="panel">
          <Feedback item={result} />
          <button className="btn" disabled={busy} onClick={next}>{index + 1 >= attempt.items.length ? 'See my report' : 'Next question'}</button>
        </div>
      )}
      <button className="link" disabled={busy} onClick={() => run(async () => { mic.stop(); await finish(); })}>End session now</button>
    </section>
  );
}
