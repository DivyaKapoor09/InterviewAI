import React, { createContext, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Practice from './pages/Practice.jsx';
import Interview from './pages/Interview.jsx';
import Progress, { Session, Leaderboard } from './pages/Progress.jsx';
import Admin from './pages/Admin.jsx';
import './styles.css';

export const Auth = createContext(null);
export const useAuth = () => useContext(Auth);

function Private({ children, adminOnly }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function Nav() {
  const { user, signOut } = useAuth();
  const go = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('theme', dark ? 'dark' : 'light'); }, [dark]);
  return (
    <header className="nav no-print">
      <Link to="/" className="logo"><i />InterviewAI</Link>
      <nav>
        <NavLink to="/practice">Practice</NavLink>
        <NavLink to="/interview">Face to face</NavLink>
        <NavLink to="/progress">Progress</NavLink>
        <NavLink to="/leaderboard">Leaderboard</NavLink>
        {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
      </nav>
      <div className="row">
        <button className="btn ghost small" onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'}</button>
        {user
          ? <button className="btn ghost small" onClick={() => { signOut(); go('/'); }}>Sign out</button>
          : <Link className="btn small" to="/login">Sign in</Link>}
      </div>
    </header>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem('token'));
  useEffect(() => { if (!ready) api('/auth/me').then(setUser).catch(() => {}).finally(() => setReady(true)); }, []);
  const signIn = (data) => { localStorage.setItem('token', data.token); setUser(data.user); };
  const signOut = () => { localStorage.removeItem('token'); setUser(null); };
  if (!ready) return <p className="page">Loading…</p>;
  return (
    <Auth.Provider value={{ user, signIn, signOut }}>
      <BrowserRouter>
        <Nav />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/practice" element={<Private><Practice /></Private>} />
            <Route path="/interview" element={<Private><Interview /></Private>} />
            <Route path="/progress" element={<Private><Progress /></Private>} />
            <Route path="/session/:id" element={<Private><Session /></Private>} />
            <Route path="/leaderboard" element={<Private><Leaderboard /></Private>} />
            <Route path="/admin" element={<Private adminOnly><Admin /></Private>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </BrowserRouter>
    </Auth.Provider>
  );
}

createRoot(document.getElementById('root')).render(<App />);
