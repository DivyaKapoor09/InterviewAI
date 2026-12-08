export async function api(path, body, method) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new Error('Cannot reach the server. Check that it is running.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { localStorage.removeItem('token'); window.location.assign('/login'); }
    throw new Error(data.error || 'Request failed. Is the server running?');
  }
  return data;
}
export const tone = (s) => (s >= 70 ? 'good' : s >= 40 ? 'mid' : 'low');
