import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../main.jsx';

export default function Login() {
  const { user, signIn } = useAuth();
  const from = useLocation().state?.from || '/';
  const [isNew, setNew] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { signIn(await api(`/auth/${isNew ? 'register' : 'login'}`, form)); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  const field = (key, label, type) => (
    <label>{label}<input type={type} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );

  return (
    <section className="page narrow">
      <form className="panel stack" onSubmit={submit}>
        <h1>{isNew ? 'Create your account' : 'Sign in'}</h1>
        {isNew && field('name', 'Name', 'text')}
        {field('email', 'Email', 'email')}
        {field('password', 'Password', 'password')}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{isNew ? 'Create account' : 'Sign in'}</button>
        <button type="button" className="link" onClick={() => { setNew(!isNew); setError(''); }}>
          {isNew ? 'I already have an account' : 'New here? Create an account'}
        </button>
      </form>
    </section>
  );
}
