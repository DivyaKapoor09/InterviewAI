import { useEffect, useState } from 'react';
import { api, tone } from '../api.js';
import { useAuth } from '../main.jsx';
import { Choice, useRoles } from './Practice.jsx';

const EMPTY = { text: '', answer: '', keywords: '', difficulty: 'easy' };

function Questions() {
  const { roles, role, setRole } = useRoles();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [newRole, setNewRole] = useState('');
  const load = () => role && api(`/admin/questions?role=${role}`).then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { setForm(EMPTY); setList([]); load(); }, [role]);
  const act = async (fn) => { try { await fn(); } catch (e) { setMsg(e.message); } };

  const save = (e) => {
    e.preventDefault();
    act(async () => {
      await api(form._id ? `/admin/questions/${form._id}` : '/admin/questions', { ...form, role }, form._id ? 'PUT' : 'POST');
      setMsg(form._id ? 'Question saved.' : 'Question added.');
      setForm(EMPTY); await load();
    });
  };
  const remove = (q) => window.confirm(`Delete "${q.text}"?`) && act(async () => { await api(`/admin/questions/${q._id}`, null, 'DELETE'); setMsg('Question deleted.'); await load(); });
  const addRole = () => act(async () => { await api('/admin/roles', { name: newRole }); window.location.reload(); });
  const input = (key) => ({ value: form[key], required: true, onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <>
      <div className="panel stack">
        <Choice label="Role" value={role} onChange={setRole} options={roles.map((r) => [r.slug, r.name])} />
        <div className="row"><input className="grow" placeholder="New role name" value={newRole} onChange={(e) => setNewRole(e.target.value)} aria-label="New role name" /><button className="btn ghost" disabled={!newRole.trim()} onClick={addRole}>Add role</button></div>
      </div>
      <form className="panel stack" onSubmit={save}>
        <h2>{form._id ? 'Edit question' : 'Add a question'}</h2>
        <label>Question<input {...input('text')} /></label>
        <label>Model answer<textarea rows="3" {...input('answer')} /></label>
        <label>Keywords, separated by commas. Use / for alternatives, such as colour/color<input {...input('keywords')} /></label>
        <label>Difficulty<select {...input('difficulty')}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
        <div className="row"><button className="btn">{form._id ? 'Save question' : 'Add question'}</button>{form._id && <button type="button" className="link" onClick={() => setForm(EMPTY)}>Cancel</button>}<span role="status">{msg}</span></div>
      </form>
      <div className="panel">
        <input placeholder={`Search ${list.length} questions`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search questions" />
        {list.filter((q) => q.text.toLowerCase().includes(search.toLowerCase())).map((q) => (
          <div className="qrow" key={q._id}>
            <span>{q.text} <small className="chip">{q.difficulty}</small></span>
            <span className="row">
              <button className="link" onClick={() => { setForm({ ...q, keywords: q.keywords.join(', ') }); window.scrollTo(0, 0); }}>Edit</button>
              <button className="link red" onClick={() => remove(q)}>Delete</button>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [s, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = () => api('/admin/stats').then(setStats).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [tab]);
  const removeUser = async (p) => {
    if (!window.confirm(`Delete ${p.name} and all their sessions?`)) return;
    try { await api(`/admin/users/${p.id}`, null, 'DELETE'); await load(); } catch (e) { setError(e.message); }
  };
  return (
    <section className="page">
      <h1>Admin</h1>
      <Choice label="Section" value={tab} onChange={setTab} options={[['overview', 'Overview'], ['users', 'Users'], ['questions', 'Questions']]} />
      {error && <p className="error">{error}</p>}
      {tab === 'questions' && <Questions />}
      {tab === 'overview' && s && (
        <>
          <div className="panel stats"><div><b>{s.users}</b>users</div><div><b>{s.questions}</b>questions</div><div><b>{s.sessions}</b>finished sessions</div></div>
          <div className="panel scroll"><h2>Recent sessions</h2>
            {!s.recent.length ? <p>No sessions yet.</p> : <table><thead><tr><th>User</th><th>Role</th><th>Type</th><th>Score</th><th>Date</th></tr></thead>
              <tbody>{s.recent.map((r) => <tr key={r.id}><td>{r.user}</td><td>{r.roleName}</td><td>{r.mode}</td><td><b className={`pill ${tone(r.score)}`}>{r.score}</b></td><td>{new Date(r.date).toLocaleString('en-IN')}</td></tr>)}</tbody></table>}
          </div>
        </>
      )}
      {tab === 'users' && s && (
        <div className="panel scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Joined</th><th /></tr></thead>
          <tbody>{s.people.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.email}</td><td>{p.role}</td><td>{new Date(p.joined).toLocaleDateString('en-IN')}</td><td>{p.id !== user.id && <button className="link red" onClick={() => removeUser(p)}>Delete</button>}</td></tr>)}</tbody></table></div>
      )}
    </section>
  );
}
