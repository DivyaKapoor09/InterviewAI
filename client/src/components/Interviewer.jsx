import { useEffect, useRef, useState } from 'react';

export const PEOPLE = {
  female: { name: 'Priya Sharma', title: 'Senior HR Manager', skin: '#e3ae8a', shade: '#c98d6b', hair: '#241713', suit: '#1f3a5f', shirt: '#f4efe9', lip: '#a9504f' },
  male: { name: 'Arjun Mehta', title: 'Engineering Lead', skin: '#cf9674', shade: '#b07755', hair: '#1b1412', suit: '#2b3440', shirt: '#dfe9f2', lip: '#8f4d45' },
};

// An illustrated interviewer: blinks, breathes, glances, nods while listening, lip-syncs while speaking.
export default function Interviewer({ who = 'female', state = 'idle' }) {
  const p = PEOPLE[who];
  const [f, setF] = useState({ mouth: 0, blink: 0, gx: 0, gy: 0, tilt: 0, nod: 0, breath: 0 });
  const mode = useRef(state);
  mode.current = state;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf; let last = 0; let nextBlink = 1500; let nextGaze = 2000; let nextShape = 0;
    let mouth = 0; let target = 0; let gx = 0; let gy = 0; let tx = 0; let ty = 0;
    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 33) return;
      last = t;
      const s = mode.current;
      if (t > nextShape) { target = s === 'speaking' ? [0.1, 0.45, 0.8, 1, 0.3, 0.6, 0][Math.floor(Math.random() * 7)] : 0; nextShape = t + 90 + Math.random() * 80; }
      mouth += (target - mouth) * 0.55;
      if (t > nextGaze) {
        tx = s === 'thinking' ? 3 : (Math.random() - 0.5) * 3;
        ty = s === 'thinking' ? -3 : (Math.random() - 0.5) * 1.5;
        nextGaze = t + 1200 + Math.random() * 2200;
      }
      gx += (tx - gx) * 0.25; gy += (ty - gy) * 0.25;
      let blink = 0;
      if (t > nextBlink) { blink = 1; if (t > nextBlink + 130) nextBlink = t + 2200 + Math.random() * 3000; }
      setF({
        mouth, blink, gx, gy,
        tilt: Math.sin(t / 2300) * 1.1 + (s === 'speaking' ? Math.sin(t / 520) * 0.7 : 0),
        nod: s === 'listening' ? Math.max(0, Math.sin(t / 900)) ** 8 * 6 : 0,
        breath: Math.sin(t / 1100) * 1.5,
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const female = who === 'female';
  const open = f.mouth * 13;
  const brow = state === 'speaking' ? -f.mouth * 2 : state === 'thinking' ? -3 : 0;
  const eye = (cx) => (
    <g>
      <clipPath id={`eye${cx}`}><path d={`M${cx - 15} 178 Q${cx} 167 ${cx + 15} 178 Q${cx} 187 ${cx - 15} 178Z`} /></clipPath>
      <g clipPath={`url(#eye${cx})`}>
        <rect x={cx - 16} y="165" width="32" height="26" fill="#fbf7f3" />
        <circle cx={cx + f.gx} cy={178 + f.gy} r="7.5" fill="#4a2c1d" />
        <circle cx={cx + f.gx} cy={178 + f.gy} r="3.6" fill="#120a07" />
        <circle cx={cx + f.gx + 2.5} cy={175 + f.gy} r="1.8" fill="#fff" />
        <rect x={cx - 16} y="163" width="32" height={f.blink * 28} fill={p.skin} />
      </g>
      <path d={f.blink ? `M${cx - 15} 179 Q${cx} 185 ${cx + 15} 179` : `M${cx - 16} 178 Q${cx} 166 ${cx + 16} 178`} fill="none" stroke="#2a1712" strokeWidth={female ? 3 : 2.2} strokeLinecap="round" />
    </g>
  );

  return (
    <svg className="interviewer" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" role="img" aria-label={`${p.name}, your interviewer, is ${state}`}>
      <defs>
        <radialGradient id="face" cx="45%" cy="38%" r="68%"><stop offset="55%" stopColor={p.skin} /><stop offset="100%" stopColor={p.shade} /></radialGradient>
        <linearGradient id="suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.suit} /><stop offset="1" stopColor="#111c2e" /></linearGradient>
        <radialGradient id="blush"><stop offset="0" stopColor="#d9706a" stopOpacity=".35" /><stop offset="1" stopColor="#d9706a" stopOpacity="0" /></radialGradient>
      </defs>

      {female && <path transform={`translate(0 ${f.nod * 0.4})`} d="M200 55 C112 55 106 140 108 205 C110 270 86 300 112 332 C140 350 168 330 170 300 L232 300 C236 332 268 350 290 330 C316 298 290 268 292 205 C294 138 288 55 200 55Z" fill={p.hair} />}

      <g transform={`translate(0 ${f.breath})`}>
        <path d="M45 402 C52 322 105 303 164 289 L200 330 L236 289 C295 303 348 322 355 402Z" fill="url(#suit)" />
        <path d="M164 289 L200 372 L236 289 L218 280 L182 280Z" fill={p.shirt} />
        <path d="M172 240 L172 288 Q200 316 228 288 L228 240Z" fill={p.shade} />
        <path d="M164 289 L182 281 L202 324 L186 336Z M236 289 L218 281 L198 324 L214 336Z" fill={female ? p.shirt : '#fff'} />
        <path d="M164 288 L146 326 L166 334 L158 345 L200 395 L184 336Z M236 288 L254 326 L234 334 L242 345 L200 395 L216 336Z" fill={p.suit} stroke="#ffffff22" />
        {!female && <path d="M193 322 L207 322 L212 372 L200 390 L188 372Z" fill="#7a2e3a" />}
      </g>

      <g transform={`translate(0 ${f.nod + f.breath * 0.6}) rotate(${f.tilt} 200 270)`}>
        <ellipse cx="124" cy="190" rx="11" ry="19" fill={p.shade} />
        <ellipse cx="276" cy="190" rx="11" ry="19" fill={p.shade} />
        {female && <><circle cx="123" cy="214" r="4.5" fill="#e8c15a" /><circle cx="277" cy="214" r="4.5" fill="#e8c15a" /></>}
        <path d="M126 160 C126 100 157 78 200 78 C243 78 274 100 274 160 C274 205 262 235 240 256 C226 270 214 276 200 276 C186 276 174 270 160 256 C138 235 126 205 126 160Z" fill="url(#face)" />
        {!female && <path d="M138 215 C146 255 175 276 200 276 C225 276 254 255 262 215 C250 240 232 243 220 238 Q200 232 180 238 C168 243 150 240 138 215Z" fill={p.hair} opacity=".22" />}
        {female
          ? <path d="M122 190 C108 100 150 66 203 68 C262 68 294 108 278 192 C272 150 262 128 250 112 C225 140 175 152 142 140 C132 152 126 170 122 190Z" fill={p.hair} />
          : <path d="M124 168 C112 88 160 62 208 66 C262 66 290 102 276 168 C270 136 262 122 252 112 C220 122 176 118 152 104 C138 118 128 140 124 168Z" fill={p.hair} />}
        <path d="M150 100 Q195 72 248 94" fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="9" strokeLinecap="round" />

        <g transform={`translate(0 ${brow})`} stroke={p.hair} strokeWidth={female ? 4 : 6} fill="none" strokeLinecap="round">
          <path d="M148 161 Q164 152 183 159" /><path d="M217 159 Q236 152 252 161" />
        </g>
        {eye(167)}{eye(233)}
        {!female && <g fill="none" stroke="#222b38" strokeWidth="2.5"><rect x="144" y="164" width="46" height="30" rx="9" /><rect x="210" y="164" width="46" height="30" rx="9" /><path d="M190 175 Q200 170 210 175" /></g>}
        <path d="M200 180 Q197 200 192 213 Q200 220 209 213" fill="none" stroke={p.shade} strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="156" cy="214" rx="20" ry="13" fill="url(#blush)" /><ellipse cx="244" cy="214" rx="20" ry="13" fill="url(#blush)" />

        {open > 1.2 ? (
          <g>
            <path d={`M177 240 Q200 ${234 - open * 0.15} 223 240 Q200 ${244 + open * 1.5} 177 240Z`} fill="#3d1416" stroke={p.lip} strokeWidth="4" strokeLinejoin="round" />
            <path d="M184 240 Q200 238 216 240 L212 243.5 Q200 245 188 243.5Z" fill="#fff" />
          </g>
        ) : (
          <g fill={p.lip}>
            <path d="M177 241 Q190 232 200 237 Q210 232 223 241 Q200 245 177 241Z" />
            <path d="M177 241 Q200 245 223 241 Q200 258 177 241Z" opacity=".85" />
          </g>
        )}
      </g>
    </svg>
  );
}
