import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

// Voice typing. Chrome and Edge support it; elsewhere `supported` is false.
export function useDictation(onText) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const rec = useRef(null);
  const wanted = useRef(false);
  const cb = useRef(onText);
  cb.current = onText;

  const stop = useCallback(() => {
    wanted.current = false;
    const r = rec.current;
    rec.current = null;
    if (r) { r.onresult = r.onend = r.onerror = null; r.abort(); }
    setListening(false);
    setInterim('');
  }, []);

  const start = useCallback(() => {
    if (!Recognition || wanted.current) return;
    setError('');
    wanted.current = true;
    const r = new Recognition();
    r.lang = 'en-IN';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said = e.results[i][0].transcript;
        if (e.results[i].isFinal) cb.current(said.trim()); else partial += said;
      }
      setInterim(partial);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      setError('Voice input is not available. Check microphone permission, or type your answer.');
      wanted.current = false;
    };
    // The browser stops after a pause; restart while the candidate is still answering.
    r.onend = () => { if (wanted.current) r.start(); else setListening(false); };
    rec.current = r;
    r.start();
    setListening(true);
  }, []);

  useEffect(() => stop, [stop]);
  return { supported: !!Recognition, listening, interim, error, start, stop };
}

export function pickVoice(gender) {
  const voices = window.speechSynthesis?.getVoices() || [];
  const names = gender === 'male' ? /(ravi|prabhat|david|mark|guy|daniel|male(?!.*fe))/i : /(heera|neerja|zira|aria|jenny|samantha|veena|female)/i;
  const english = voices.filter((v) => v.lang.startsWith('en'));
  return english.find((v) => v.lang === 'en-IN' && names.test(v.name))
    || english.find((v) => names.test(v.name))
    || english.find((v) => v.lang === 'en-IN') || english[0];
}

// Speaks text and always resolves, even if the browser never fires onend.
export function speak(text, { gender, muted, onStart } = {}) {
  return new Promise((resolve) => {
    onStart?.();
    const estimate = 1200 + text.split(' ').length * 380;
    const synth = window.speechSynthesis;
    if (muted || !synth) { setTimeout(resolve, estimate); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(gender);
    if (voice) u.voice = voice;
    u.rate = 0.98;
    u.pitch = gender === 'male' ? 0.9 : 1.05;
    let timer = setTimeout(done, voice ? estimate * 1.8 : estimate);
    function done() { clearTimeout(timer); resolve(); }
    u.onend = done;
    u.onerror = (e) => {
      if (e.error === 'canceled' || e.error === 'interrupted') { done(); return; }
      // Voice failed: leave the caption up long enough to read it.
      clearTimeout(timer);
      timer = setTimeout(done, estimate);
    };
    synth.speak(u);
  });
}
