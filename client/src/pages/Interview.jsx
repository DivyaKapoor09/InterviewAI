import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { speak, useDictation } from '../speech.js';
import { useAuth } from '../main.jsx';
import Interviewer, { PEOPLE } from '../components/Interviewer.jsx';
import Report from '../components/Report.jsx';
import { Choice, useRoles } from './Practice.jsx';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const GOOD = ['That is a strong answer.', 'Very well explained.', 'Great, I like that.'];
const OKAY = ['Alright, thank you.', 'Okay, I see.', 'Thanks for explaining.'];
const WEAK = ['No problem, let us move on.', 'Okay. That one is worth revising later.'];
const BRIDGE = ['Next question.', 'Moving on.', 'Here is another one.', 'Let us talk about something else.'];

export default function Interview() {
  const { user } = useAuth();
  const { roles, role, setRole, error: loadError } = useRoles();
  const [who, setWho] = useState('female');
  const [count, setCount] = useState(5);
  const [muted, setMuted] = useState(false);
  const [attempt, setAttempt] = useState(null);
  const [stage, setStage] = useState('setup'); // setup | live | report
  const [state, setState] = useState('idle'); // idle | speaking | listening | thinking
  const [caption, setCaption] = useState('');
  const [text, setText] = useState('');
  const [index, setIndex] = useState(0);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [error, setError] = useState('');
  const [clock, setClock] = useState(0);
  const [report, setReport] = useState(null);

  const video = useRef(null);
  const stream = useRef(null);
  const token = useRef(0); // changes when the interview ends, so late callbacks do nothing
  const follow = useRef(null); // the first answer, while a follow-up is open
  const intro = useRef(false);
  const muteRef = useRef(muted);
  muteRef.current = muted;
  const mic = useDictation((said) => setText((t) => `${t} ${said}`.trim()));

  const stopMedia = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamOn(false);
  };
  const startCamera = async () => {
    setCamError('');
    if (stream.current) return;
    const mine = token.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      if (mine !== token.current || stream.current) { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s;
      setCamOn(true);
    } catch {
      setCamError('Camera is off. Allow camera access to see yourself. The interview works without it.');
    }
  };
  useEffect(() => { if (video.current) video.current.srcObject = stream.current; }, [camOn, stage]);
  useEffect(() => () => { token.current += 1; window.speechSynthesis?.cancel(); stopMedia(); }, []);
  useEffect(() => {
    if (stage !== 'live') return undefined;
    const t = setInterval(() => setClock((c) => c + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);

  // The interviewer talks, then it is the candidate's turn.
  const say = async (line, listen = true) => {
    const mine = token.current;
    mic.stop();
    setCaption(line);
    await speak(line, { gender: who, muted: muteRef.current, onStart: () => setState('speaking') });
    if (mine !== token.current) return false;
    setState(listen ? 'listening' : 'idle');
    if (listen) mic.start();
    return true;
  };

  const begin = async () => {
    setError('');
    try {
      const a = await api('/attempts', { role, count, mode: 'interview' });
      token.current += 1;
      setAttempt(a); setIndex(0); setText(''); setClock(0); setReport(null);
      intro.current = true; follow.current = null;
      setStage('live');
      startCamera();
      say(`Hello ${user.name.split(' ')[0]}, I am ${PEOPLE[who].name}. I will be interviewing you for the ${a.roleName} role. Before we begin, please introduce yourself briefly.`);
    } catch (e) { setError(e.message); }
  };

  const end = async () => {
    token.current += 1;
    window.speechSynthesis?.cancel();
    mic.stop();
    setState('thinking');
    try {
      const done = await api(`/attempts/${attempt.id}/finish`, {});
      stopMedia();
      setReport(done); setStage('report');
    } catch (e) { setError(e.message); setState('listening'); }
  };

  const send = async (skip = false) => {
    const answer = skip ? '' : text.trim();
    mic.stop();
    setError('');
    if (intro.current) { // warm-up, not scored
      intro.current = false;
      setText('');
      say(`Thank you. Let us start. ${attempt.items[0].text}`);
      return;
    }
    const item = attempt.items[index];
    const mine = token.current;
    setState('thinking');
    let result = null;
    try {
      const full = follow.current ? `${follow.current}. ${answer}` : answer;
      if (full) result = await api(`/attempts/${attempt.id}/answer`, { itemId: item.id, answer: full });
    } catch (e) { setError(e.message); setState('listening'); return; }
    if (mine !== token.current) return;
    setText('');

    // One follow-up when the answer is partly right.
    if (!skip && !follow.current && result && result.score >= 25 && result.score < 70 && result.missed.length) {
      follow.current = answer;
      say(`${pick(['Interesting.', 'Okay, go on.', 'I see.'])} Can you also tell me how "${result.missed[0]}" fits into this?`);
      return;
    }
    follow.current = null;
    const remark = !result || result.score < 35 ? pick(WEAK) : result.score >= 70 ? pick(GOOD) : pick(OKAY);
    if (index + 1 < attempt.items.length) {
      setIndex(index + 1);
      say(`${remark} ${pick(BRIDGE)} ${attempt.items[index + 1].text}`);
    } else if (await say(`${remark} That brings us to the end of the interview. Thank you for your time, and all the best.`, false)) {
      end();
    }
  };

  const toggleMute = () => { if (!muted) window.speechSynthesis?.cancel(); setMuted(!muted); };

  if (stage === 'report') {
    return <Report attempt={report}><button className="btn" onClick={() => setStage('setup')}>New interview</button></Report>;
  }

  if (stage === 'setup') {
    return (
      <section className="page">
        <h1>Face to face interview</h1>
        <p className="muted">Sit somewhere quiet. Your interviewer speaks each question, listens to your reply and may ask a follow-up. Video stays on your device and is never uploaded or recorded.</p>
        <div className="panel stack">
          <div className="people">
            {Object.entries(PEOPLE).map(([key, p]) => (
              <button key={key} aria-pressed={who === key} onClick={() => setWho(key)}>
                <Interviewer who={key} state="idle" /><b>{p.name}</b><small>{p.title}</small>
              </button>
            ))}
          </div>
          <Choice label="Role" value={role} onChange={setRole} options={roles.map((r) => [r.slug, `${r.icon} ${r.name}`])} />
          <Choice label="Length" value={count} onChange={setCount} options={[[3, 'Quick, 3 questions'], [5, '5 questions'], [10, 'Full, 10 questions']]} />
          {!mic.supported && <p className="notice">This browser cannot turn speech into text. Use Chrome or Edge to answer by voice, or type your answers.</p>}
          {(error || loadError) && <p className="error">{error || loadError}</p>}
          <button className="btn" disabled={!role} onClick={begin}>Join interview</button>
        </div>
      </section>
    );
  }

  const status = { speaking: 'Speaking', listening: 'Listening to you', thinking: 'Taking notes', idle: 'Ready' }[state];
  return (
    <section className="room">
      <div className="room-top">
        <b>{attempt.roleName} interview</b>
        <span>{intro.current ? 'Introduction' : `Question ${index + 1} of ${attempt.items.length}`}</span>
        <span className="timer">{String(Math.floor(clock / 60)).padStart(2, '0')}:{String(clock % 60).padStart(2, '0')}</span>
      </div>
      <div className="stage">
        <div className={`call big ${state}`}>
          <span className="call-tag">{PEOPLE[who].name}, {status.toLowerCase()}</span>
          <Interviewer who={who} state={state} />
          <p className="caption" aria-live="polite">{caption}</p>
        </div>
        <div className="self">
          {camOn ? <video ref={video} autoPlay muted playsInline /> : <div className="nocam">Camera off</div>}
          <span className="call-tag">You</span>
        </div>
      </div>
      <div className="reply">
        {(camError || mic.error || error) && <p className="notice">{error || mic.error || camError}</p>}
        <textarea rows="3" value={mic.interim ? `${text} ${mic.interim}` : text} onChange={(e) => setText(e.target.value)} placeholder={mic.supported ? 'Speak now. Your words appear here and you can edit them.' : 'Type your answer here.'} aria-label="Your answer" />
        <div className="row">
          <button className="btn amber" disabled={!text.trim() || state === 'thinking' || state === 'speaking'} onClick={() => send()}>Send answer</button>
          {mic.supported && <button className={`btn light ${mic.listening ? 'live' : ''}`} disabled={state === 'speaking'} onClick={mic.listening ? mic.stop : mic.start}>{mic.listening ? 'Mic on' : 'Mic off'}</button>}
          <button className="btn light" disabled={state !== 'listening'} onClick={() => say(caption)}>Repeat</button>
          <button className="btn light" disabled={state !== 'listening'} onClick={() => send(true)}>Skip</button>
          <button className="btn light" onClick={toggleMute}>{muted ? 'Voice off' : 'Voice on'}</button>
          <button className="btn danger" onClick={end}>End interview</button>
        </div>
      </div>
    </section>
  );
}
