// Instant, offline scoring: concept coverage (70) + detail (20) + clarity (10).
const STOP = /^(a|an|the|is|are|was|it|to|of|and|or|in|on|for|with|that|this|i|we|you|be|can|which|when|as|by|my|so|have|has|from|not|but|if|they|will)$/;
const FILLER = /\b(um+|uh+|you know|basically|actually|sort of|kind of)\b/g;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

function has(text, term) {
  const t = norm(term);
  // Short terms must match a whole word; longer ones match as a stem ("encapsulat").
  const end = t.length <= 3 ? '(?![a-z0-9])' : '';
  return new RegExp(`(?<![a-z0-9])${esc(t)}${end}`).test(text);
}

// Keywords are often stems ("identif"), so show people a whole word.
const STEMS = {
  achiev: 'achievement', analy: 'analysis', anomal: 'anomalies', appl: 'application', asynchron: 'asynchronous', availab: 'availability', boundar: 'boundary', categor: 'categories', chang: 'change', classif: 'classification', communicat: 'communication', converg: 'convergence', coupl: 'coupling', cycl: 'cycles', depend: 'dependency', efficien: 'efficiency', empath: 'empathy', expir: 'expiry', feasib: 'feasibility', forg: 'forgery', generali: 'generalisation', homoscedast: 'homoscedasticity', hypothes: 'hypothesis', ideat: 'ideation', importan: 'importance', imput: 'imputation', inconsist: 'inconsistency', inflat: 'inflated', initiali: 'initialisation', investigat: 'investigation', librar: 'libraries', measur: 'measurable', minim: 'minimise', nurtur: 'nurturing', opportunit: 'opportunity', overrid: 'overriding', propert: 'properties', prototyp: 'prototyping', reachab: 'reachability', referenc: 'references', regulari: 'regularisation', reliab: 'reliability', solv: 'solving', symmetr: 'symmetry', unlabel: 'unlabelled', unreachab: 'unreachable', vot: 'voting', realloc: 'reallocation', oversampl: 'oversampling', undersampl: 'undersampling', underfit: 'underfitting', overfit: 'overfitting', interpret: 'interpreted', persist: 'persistence',
  accessib: 'accessibility', aggregat: 'aggregation', assum: 'assumptions', attribut: 'attributes', automat: 'automation',
  cach: 'caching', coerc: 'coercion', collaborat: 'collaboration', compar: 'comparison', compil: 'compilation', complet: 'completion',
  concurren: 'concurrency', consisten: 'consistency', contribut: 'contribution', creat: 'creation', decreas: 'decrease',
  demograph: 'demographics', deriv: 'derivation', distribut: 'distribution', encapsulat: 'encapsulation', evaluat: 'evaluation',
  execut: 'execution', explorat: 'exploration', flexib: 'flexibility', identif: 'identification', improv: 'improvement',
  incement: 'incremental', increment: 'incremental', independen: 'independence', influenc: 'influence', interactiv: 'interactivity',
  isolat: 'isolation', iterat: 'iteration', learn: 'learning', maint: 'maintenance', manipulat: 'manipulation', memo: 'memoization',
  minif: 'minification', modif: 'modification', motivat: 'motivation', observ: 'observation', organi: 'organisation',
  priorit: 'prioritisation', readab: 'readability', reconcil: 'reconciliation', redundan: 'redundancy', relevan: 'relevance',
  reproduc: 'reproduction', resolv: 'resolution', responsib: 'responsibility', retriev: 'retrieval', reusab: 'reusability',
  scal: 'scaling', schedul: 'scheduling', segreg: 'segregation', separat: 'separation', serial: 'serialisation',
  significan: 'significance', simplif: 'simplification', summar: 'summary', synchron: 'synchronisation', testab: 'testability',
  translat: 'translation', unregister: 'unregistered', urgen: 'urgency', validat: 'validation', verif: 'verification', visib: 'visibility',
};
const label = (term) => term.split(' ').map((w) => STEMS[w] || w).join(' ')
  .replace(/^(inherit|encrypt|encod|compress|hydrat|bubbl|authenticat|normali|standardi|sanitiz|escap|resiz)$/, (w) => ({
    inherit: 'inheritance', encrypt: 'encryption', encod: 'encoding', compress: 'compression', hydrat: 'hydration', bubbl: 'bubbling',
    authenticat: 'authentication', normali: 'normalisation', standardi: 'standardisation', sanitiz: 'sanitising', escap: 'escaping', resiz: 'resizing',
  })[w]);

export function scoreAnswer(answer, keywords, category) {
  const text = norm(answer);
  const words = text.split(' ').filter((w) => /[a-z0-9]/.test(w));
  const matched = [];
  const missed = [];
  for (const group of keywords) {
    const alts = group.split('/').filter(Boolean);
    (alts.some((a) => has(text, a)) ? matched : missed).push(label(alts[0]));
  }
  const empty = !words.length || /^(i )?(do not|don't|dont) know\.?$|^(skip|no idea|pass)\.?$/.test(text);
  if (empty) {
    return { score: 0, coverage: 0, detail: 0, clarity: 0, matched: [], missed,
      feedback: ['No answer given. Read the model answer, then try this one again.'] };
  }

  const needed = Math.max(1, Math.ceil(keywords.length * 0.8));
  const coverage = Math.round(Math.min(matched.length / needed, 1) * 70);
  const target = category === 'hr' ? 60 : 30;
  const unique = new Set(words).size;
  const detail = Math.round(Math.min(unique / (target * 0.75), 1) * 20);

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 8).length;
  const fillers = (text.match(FILLER) || []).length;
  let clarity = 4;
  if (sentences >= 2) clarity += 3;
  if (/\b(for example|for instance|such as|e\.g|when i|in my project)/.test(text)) clarity += 3;
  clarity = Math.max(0, clarity - fillers);

  let score = coverage + detail + clarity;
  const feedback = [];
  const stopRatio = words.filter((w) => STOP.test(w)).length / words.length;

  if (matched.length === 0) {
    score = Math.min(score, 10);
    feedback.push('The answer misses the main ideas of this question.');
  }
  if (words.length < 5) {
    score = Math.min(score, 25);
    feedback.push('Too short. Explain it in at least two full sentences.');
  } else if (words.length >= 8 && stopRatio < 0.12 && !/[,.;:]/.test(text)) {
    score = Math.min(score, 45);
    feedback.push('This reads like a list of keywords. Explain them in sentences.');
  }
  if (missed.length && matched.length) feedback.push(`Also cover: ${missed.slice(0, 4).join(', ')}.`);
  if (detail < 12 && words.length >= 5) feedback.push('Add more detail about how or why.');
  if (clarity < 8 && words.length >= 12) feedback.push('Give a short example to make it concrete.');
  if (fillers > 1) feedback.push('Cut filler words like "basically" and "um".');
  if (score >= 80) feedback.unshift('Strong answer. You covered the key points clearly.');

  return { score: Math.min(100, score), coverage, detail, clarity, matched, missed, feedback };
}
