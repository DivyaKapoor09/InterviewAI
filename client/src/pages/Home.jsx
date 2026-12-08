import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Interviewer from '../components/Interviewer.jsx';

const LINES = ['Tell me about yourself.', 'What is the difference between a stack and a queue?', 'Why should we hire you?', 'How would you test a login page?'];

export default function Home() {
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState('');
  const [line, setLine] = useState(0);
  const [talking, setTalking] = useState(true);
  useEffect(() => { api('/roles').then(setRoles).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    setTalking(true);
    const quiet = setTimeout(() => setTalking(false), 2200);
    const next = setTimeout(() => setLine((l) => (l + 1) % LINES.length), 5500);
    return () => { clearTimeout(quiet); clearTimeout(next); };
  }, [line]);

  return (
    <>
      <section className="hero">
        <div>
          <h1>Rehearse the interview before it counts.</h1>
          <p>Answer real questions for {roles.length || 12} roles, get a score the moment you finish, or sit across from an interviewer who asks, listens and follows up.</p>
          <div className="row">
            <Link className="btn amber" to="/interview">Start face to face</Link>
            <Link className="btn light" to="/practice">Practice questions</Link>
          </div>
        </div>
        <figure className="call">
          <span className="call-tag">Priya Sharma, interviewer</span>
          <Interviewer state={talking ? 'speaking' : 'listening'} />
          <figcaption>{LINES[line]}</figcaption>
        </figure>
      </section>

      <section className="page">
        <h2>Pick your role</h2>
        {error && <p className="error">{error}</p>}
        <div className="roles">
          {roles.map((r) => (
            <Link key={r.slug} to={`/practice?role=${r.slug}`} className="role">
              <span aria-hidden="true">{r.icon}</span>
              <b>{r.name}</b>
              <small>{r.about}</small>
              <em>{r.questions} questions</em>
            </Link>
          ))}
        </div>

        <h2>How a session works</h2>
        <ol className="steps">
          <li><b>Choose</b> a role, difficulty and number of questions.</li>
          <li><b>Answer</b> by typing or speaking. The interview room uses your camera and microphone.</li>
          <li><b>Review</b> your score, missed points and a model answer, then watch your progress grow.</li>
        </ol>
      </section>
    </>
  );
}
