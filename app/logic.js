// Scheduling for the companion. Pure functions: (plan, state, today) in, plain objects out.
// Dates are 'YYYY-MM-DD' strings in her local time. Nothing in here touches the page or storage.
(() => {
  const p2 = n => String(n).padStart(2, '0');
  const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const fromUtc = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };
  const add = (s, n) => fromUtc(utc(s) + n * 864e5);
  const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const dow = s => (new Date(utc(s)).getUTCDay() + 6) % 7; // Monday = 0
  const monday = s => add(s, -dow(s));
  const localDate = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && fromUtc(utc(s)) === s;
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dayName = s => DAYS[dow(s)];
  const dayNum = s => +s.slice(8);
  const monthName = s => MONTHS[+s.slice(5, 7) - 1];

  const CAP = 4;            // never more than this in a day
  const SUNDAY_CAP = 2;     // Sunday only catches up for about an hour
  const FIRST_DAY = '2027-01-01';
  const isBirthday = s => s.slice(5) === '12-31';

  const blank = () => ({ v: 1, ticks: {}, moves: {}, gone: {}, own: [], dsa: {}, daily: {}, rough: {}, joys: {}, goals: { done: {}, add: [], hide: [], own: [] }, seen: {} });
  // Accepts anything (old state, a pasted backup, rubbish) and returns a usable state.
  function tidy(x) {
    const b = blank(); if (!x || typeof x !== 'object') return b;
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    for (const k of ['ticks', 'moves', 'gone', 'dsa', 'daily', 'rough', 'joys', 'seen']) b[k] = { ...obj(x[k]) };
    for (const k of ['ticks', 'moves']) for (const id in b[k]) if (!isDate(b[k][id])) delete b[k][id];
    b.own = (Array.isArray(x.own) ? x.own : []).filter(o => o && o.id && typeof o.text === 'string' && isDate(o.date));
    const g = obj(x.goals), arr = v => Array.isArray(v) ? v : [];
    b.goals = { done: { ...obj(g.done) }, add: arr(g.add), hide: arr(g.hide), own: arr(g.own).filter(o => o && o.id && typeof o.text === 'string') };
    return b;
  }

  const weekStart = (plan, w) => add(plan.PLAN_START, (w - 1) * 7);
  const weekNo = (plan, date) => Math.floor(diff(plan.PLAN_START, date) / 7) + 1; // may be < 1 or > 26
  const phase = (plan, date) => {
    if (isBirthday(date)) return 'birthday';
    if (date < FIRST_DAY) return 'before';
    const w = weekNo(plan, date);
    return w > plan.WEEKS.length ? 'after' : plan.WEEKS[w - 1].exam ? 'exam' : 'plan';
  };

  // ---------- turning a week of her sheet into pieces of a day ----------
  const ORDER = { maths: 1, dsa: 2, cs: 3, set: 4, finance: 5, practice: 6, books: 7, project: 8, explain: 9, own: 10 };
  const LABEL = { maths: 'Maths', dsa: 'DSA', cs: 'Computer science', set: 'Maths', finance: 'Finance', practice: 'Practice', books: 'Books', project: 'Project', explain: 'Explain aloud', own: 'Yours' };
  const soften = s => s.replace(/Redo missed/i, 'Redo the tricky ones from');
  function firstThen(s) { // "Green Book 2.5 (p17). Wasserman ch 9" -> title + "Then ..."
    const [a, ...rest] = soften(s).split(/\. (?=[A-Z0-9])/);
    return { text: a, note: rest.length ? 'Then ' + rest.join('. ') : '' };
  }
  function splitMaths(s) {
    const lec = s.match(/^(.*lectures) (\d+)-(\d+)(.*)$/);
    if (lec) {
      const a = +lec[2], n = +lec[3] - a + 1, sizes = [Math.ceil(n / 3), Math.ceil((n - Math.ceil(n / 3)) / 2)];
      sizes.push(n - sizes[0] - sizes[1]);
      let at = a;
      return sizes.filter(Boolean).map(k => { const to = at + k - 1, t = `${k > 1 ? lec[1] : lec[1].replace('lectures', 'lecture')} ${k > 1 ? at + '-' + to : at}`; at = to + 1; return { text: t, note: '' }; });
    }
    if (/^(redo|timed)/i.test(s)) return [{ text: s, note: '' }];
    const two = s.split(/\. (?=[A-Z])/); if (two.length > 1) return two.map(text => ({ text, note: '' }));
    const m = s.match(/^([^:]+): (.+,.+)$/);
    if (m && !/^finish/.test(m[2])) return m[2].split(/, /).slice(0, 3).map(t => ({ text: `${m[1]}: ${t}`, note: '' }));
    return [{ text: s, note: 'First half' }, { text: s, note: 'Second half' }];
  }
  // tasks of one week with the weekday each belongs to. Ids depend on week + kind + part, never on wording.
  function weekTasks(plan, w) {
    const r = plan.WEEKS[w - 1]; if (!r || r.exam) return [];
    const out = [], put = (kind, day, t, part = 1) => t && t.text && out.push({ id: `w${w}:${kind}:${part}`, week: w, kind, day, text: t.text, note: t.note || '', order: ORDER[kind] });
    const [main, ps] = r.maths.split(/ \+ (?=problem set)/);
    splitMaths(main).forEach((t, i) => put('maths', [0, 1, 3][i], t, i + 1));
    if (ps) put('set', 4, { text: 'STAT 110 problem set', note: 'For ' + main.replace('STAT 110 ', '') });
    put('cs', 2, { text: r.cs });
    if (r.finance && !/15 min daily/.test(r.finance)) put('finance', 3, { text: r.finance });
    if (r.practice) put('practice', 4, firstThen(r.practice));
    if (r.books) put('books', 5, firstThen(r.books));
    const proj = r.project.split(', ').filter(x => !/^Zetamac/.test(x)).join(', ');
    if (proj) put('project', 5, firstThen(proj));
    if (r.explain) put('explain', 5, { text: r.explain });
    if (w === 1) { // the year starts on Friday 1 January, so week 1 is a soft landing
      const [a, b] = [out.find(t => t.id === 'w1:maths:1'), out.find(t => t.id === 'w1:maths:2')];
      const third = out.find(t => t.id === 'w1:maths:3'), num = t => t.text.match(/\d+(?!.*\d)/)[0];
      const lo = plan.WEEKS[0].maths.match(/(\d+)-(\d+)/);
      if (a && b && third && lo) { a.text = `STAT 110 lectures ${lo[1]}-${num(a)}`; b.text = `STAT 110 lectures ${+num(a) + 1}-${lo[2]}`; out.splice(out.indexOf(third), 1); a.day = 4; b.day = 5; }
      for (const t of out) if (!/w1:maths/.test(t.id)) t.day = t.kind === 'explain' ? 6 : null; // null: flows into week 2
    }
    return out;
  }
  const exp = p => ({ E: 0, M: 1, H: 2 })[p.level];
  const dsaWeek = (plan, w) => plan.DSA.filter(p => p.week === w);
  const dsaDate = (plan, w, i, n) => {
    if (w === 1) return add(FIRST_DAY, Math.min(i, 2));
    const per = Math.max(2, Math.ceil(n / 5));
    return add(weekStart(plan, w), Math.min(4, Math.floor(i / per)));
  };

  // where every plan task sits before she touches anything
  const cache = new WeakMap();
  function basePlan(plan) {
    if (cache.has(plan)) return cache.get(plan);
    const out = []; let carry = []; const count = {};
    const has = d => count[d] || 0, set = (t, d) => { count[d] = has(d) + 1; out.push({ ...t, date: d }); };
    for (let w = 1; w <= plan.WEEKS.length; w++) {
      if (plan.WEEKS[w - 1].exam) continue; // whatever is waiting skips over exams
      const start = weekStart(plan, w), open = d => !isBirthday(d) && d >= FIRST_DAY;
      const list = dsaWeek(plan, w).filter(p => !p.done);
      new Set(list.map((_, i) => dsaDate(plan, w, i, list.length))).forEach(d => count[d] = has(d) + 1);
      const over = [];
      for (const t of weekTasks(plan, w)) {
        const d = t.day == null ? null : add(start, t.day);
        if (d && open(d) && has(d) < CAP) set(t, d); else over.push(t);
      }
      const next = [];
      for (const t of [...carry, ...over]) {
        if (w === 1) { next.push(t); continue; }
        const days = [0, 1, 2, 3, 4, 5].map(i => add(start, i)).filter(d => open(d) && has(d) < CAP).sort((a, b) => has(a) - has(b) || (a < b ? -1 : 1));
        const sun = add(start, 6);
        if (days[0]) set(t, days[0]); else if (has(sun) < SUNDAY_CAP) set(t, sun); else next.push(t);
      }
      carry = next;
    }
    carry.forEach((t, i) => set(t, add(weekStart(plan, plan.WEEKS.length), 6)));
    cache.set(plan, out); return out;
  }

  // ---------- DSA state: her sheet first, her own ticks on top ----------
  function problem(plan, state, p, notes = {}) {
    const s = state.dsa[p.id] || {};
    return { ...p, done: s.done === undefined ? p.done : !!s.done, doneOn: isDate(s.done) ? s.done : null, help: s.help === undefined ? p.help : !!s.help, note: s.note === undefined ? (notes[p.id] || '') : s.note };
  }
  const problems = (plan, state, notes) => plan.DSA.map(p => problem(plan, state, p, notes));
  function dsaItems(plan, state) {
    const out = [];
    for (let w = 1; w <= plan.WEEKS.length; w++) {
      const start = weekStart(plan, w), exam = plan.WEEKS[w - 1].exam;
      // finished before the week began (in her sheet, or early): not scheduled. Finished during it: keeps its place.
      const list = dsaWeek(plan, w).map(p => problem(plan, state, p)).filter(p => !(p.done && (!p.doneOn || p.doneOn < start))).sort((a, b) => exp(a) - exp(b));
      list.forEach((p, i) => { if (!exam || state.moves[p.id]) out.push({ ...p, kind: 'dsa', order: ORDER.dsa, date: dsaDate(plan, w, i, list.length) }); });
    }
    return out;
  }

  // ---------- the real thing: what sits on which day, seen from today ----------
  function schedule(plan, state, today) {
    const days = {}, around = [], roll = [], rollDsa = [], maths = [];
    const day = d => days[d] ||= { tasks: [], dsa: [] };
    const size = d => { const x = days[d]; return x ? x.tasks.length + (x.dsa.length ? 1 : 0) : 0; };
    const off = d => isBirthday(d) || d < FIRST_DAY || !!state.rough[d];
    const items = [
      ...basePlan(plan).map(t => ({ ...t, doneOn: state.ticks[t.id] || null })),
      ...state.own.map(o => ({ id: o.id, kind: 'own', text: o.text, note: '', date: o.date, order: ORDER.own, doneOn: state.ticks[o.id] || null })),
      ...dsaItems(plan, state),
    ];
    const thisWeek = monday(today);
    for (const t of items) {
      const d = state.moves[t.id] || t.date, dsa = t.kind === 'dsa', put = x => (dsa ? day(x).dsa : day(x).tasks).push({ ...t, date: x, done: !!t.doneOn || !!t.done });
      if (t.doneOn || t.done) { put(t.doneOn && t.doneOn > d && monday(t.doneOn) === monday(d) ? t.doneOn : d); continue; }
      if (state.gone[t.id]) continue;
      if (t.kind === 'maths' && !state.moves[t.id] && monday(d) === thisWeek) maths.push({ ...t, date: d }); // lectures keep their order
      else if (d >= today && !off(d)) put(d);
      else if (monday(d) === thisWeek || d >= today) (dsa ? rollDsa : roll).push({ ...t, date: d });
      else around.push({ ...t, date: d, done: false });
    }
    const byAge = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order;
    const span = d0 => { const out = []; for (let d = d0; d <= add(monday(d0), 6); d = add(d, 1)) if (!off(d)) out.push(d); return out; };
    // one piece of maths a day, in order, never earlier than planned; what doesn't fit rolls like everything else
    let from = today;
    for (const t of maths.sort(byAge)) {
      const slot = span(t.date > from ? t.date : from).find(d => dow(d) !== 6 && size(d) < CAP && !(days[d]?.tasks || []).some(x => x.kind === 'maths'));
      if (slot) { day(slot).tasks.push({ ...t, date: slot, done: false }); from = slot; } else roll.push(t);
    }
    for (const t of rollDsa.sort(byAge)) {
      const slot = span(t.date > today ? t.date : today).find(d => (days[d]?.dsa.length || 0) < 2 && (days[d]?.dsa.length || size(d) < (dow(d) === 6 ? SUNDAY_CAP : CAP)));
      slot ? day(slot).dsa.push({ ...t, date: slot, done: false }) : around.push({ ...t, done: false });
    }
    for (const t of roll.sort(byAge)) {
      const free = span(t.date > today ? t.date : today);
      const slot = free.find(d => size(d) < (dow(d) === 6 ? 1 : 3)) || free.find(d => size(d) < (dow(d) === 6 ? SUNDAY_CAP : CAP));
      slot ? day(slot).tasks.push({ ...t, date: slot, done: false }) : around.push({ ...t, done: false });
    }
    const get = d => {
      const x = days[d]; if (!x || (isBirthday(d))) return [];
      const list = x.tasks.slice();
      if (x.dsa.length) list.push({ id: 'dsa:' + d, kind: 'dsa', order: ORDER.dsa, date: d, problems: x.dsa.slice().sort((a, b) => a.week - b.week || exp(a) - exp(b) || (a.id < b.id ? -1 : 1)), done: x.dsa.every(p => p.done) });
      return list.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
    };
    return { on: get, size: d => get(d).length, off, around: around.sort(byAge) };
  }

  const members = t => t.problems ? t.problems.filter(p => !p.done).map(p => p.id) : [t.id];
  // the next gentle day after `from` with room
  function freeDay(plan, state, today, from) {
    const s = schedule(plan, state, today);
    for (const cap of [3, CAP]) for (let i = 1; i <= (cap === 3 ? 7 : 28); i++) {
      const d = add(from, i);
      if (!s.off(d) && phase(plan, d) !== 'exam' && dow(d) !== 6 && s.size(d) < cap) return d;
    }
    return add(from, 7);
  }
  const canTake = (sched, d, task) => !sched.off(d) && (sched.size(d) < CAP || (task.kind === 'dsa' && sched.on(d).some(t => t.kind === 'dsa')));
  function moveTask(state, task, date) {
    const s = { ...state, moves: { ...state.moves }, gone: { ...state.gone } };
    for (const id of members(task)) { s.moves[id] = date; delete s.gone[id]; }
    return s;
  }
  // tomorrow if it has room, else the next gentle day. Returns [state, date].
  function moveOn(plan, state, today, task, from) {
    const next = add(from, 1), sched = schedule(plan, state, today);
    const d = canTake(sched, next, task) ? next : freeDay(plan, state, today, next);
    return [moveTask(state, task, d), d];
  }
  // adds her task; if the day would go over four, the last untouched plan task steps aside. Returns [state, movedTask, movedTo]
  function addOwn(plan, state, today, date, text, id) {
    let s = { ...state, own: [...state.own, { id, text, date }] };
    const list = schedule(plan, s, today).on(date);
    if (list.length <= CAP) return [s, null, null];
    const out = list.filter(t => !t.done && t.kind !== 'own' && !(t.problems || []).some(p => p.done)).pop();
    if (!out) return [s, null, null];
    const [s2, d] = moveOn(plan, s, today, out, date);
    return [s2, out, d];
  }

  // ---------- progress ----------
  function weekProgress(plan, state, w) {
    const t = weekTasks(plan, w).filter(x => !state.gone[x.id]), d = dsaWeek(plan, w).map(p => problem(plan, state, p)).filter(p => p.done || !state.gone[p.id]);
    const total = t.length + d.length, done = t.filter(x => state.ticks[x.id]).length + d.filter(p => p.done).length;
    return { done, total, part: total ? done / total : 0 };
  }

  // ---------- the week's joy ----------
  function joyFor(plan, state, joys, date) {
    const key = monday(date), saved = state.joys[key] || {}, n = joys.length;
    if (saved.done) return { ...(joys.find(j => j.id === saved.id) || {}), id: saved.id, text: saved.text || joys.find(j => j.id === saved.id)?.text || '', key, saved };
    if (!n) return null;
    const pick = joys.find(j => j.id === saved.id); if (pick) return { ...pick, key, saved };
    const used = new Set(Object.values(state.joys).filter(j => j.done).map(j => j.id)), at = ((weekNo(plan, date) - 1) % n + n) % n;
    const order = joys.map((_, i) => joys[(at + i) % n]);
    return { ...(order.find(j => !used.has(j.id)) || order[0]), key, saved };
  }
  const swapJoy = (joys, id) => joys[(joys.findIndex(j => j.id === id) + 1) % joys.length];

  const minutesText = m => m < 60 ? `${m} minutes` : m < 75 ? 'an hour' : m < 100 ? 'an hour and a half' : `${Math.round(m / 30) / 2} hours`.replace('.5', ' and a half');
  const pickLine = (list, date) => list && list.length ? list[((diff('2026-12-31', date) % list.length) + list.length) % list.length] : '';

  // ---------- tips, all worked out from what she has actually done ----------
  const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  function lectures(plan, w) { const m = plan.WEEKS[w - 1]?.maths.match(/lectures (\d+)-(\d+)/); return m ? +m[2] - +m[1] + 1 : 0; }
  function tips(plan, state, today, joys = []) {
    const w = weekNo(plan, today), ph = phase(plan, today), all = problems(plan, state), out = [], say = (id, text) => out.push({ id, text: text.replace(/'/g, '’') });
    const sched = schedule(plan, state, today), last = plan.WEEKS.length;
    if (ph === 'before' || ph === 'birthday') {
      const first = sched.on(FIRST_DAY).map(t => t.problems ? count(t.problems.length, 'problem') : t.text);
      say('start', `The plan starts on Friday 1 January, and gently: ${first.join(' and ')}. Until then there is nothing to do here.`);
      return out;
    }
    if (ph === 'exam') { say('exam', 'College exams come first. Zetamac if you want a warm-up, sleep if you don\'t. The rest of the plan will wait right where it is.'); return out; }
    const joy = joyFor(plan, state, joys, today), joyOpen = joy && !joy.saved.done;
    const examStart = plan.EXAM_WEEKS.length ? weekStart(plan, Math.min(...plan.EXAM_WEEKS)) : null;
    if (examStart && examStart > today && diff(today, examStart) <= 14) say('exams-soon', `College exams start in ${count(diff(today, examStart), 'day')}. This plan goes quiet for those two weeks, so give your evenings to college whenever you need to. No need to get ahead here.`);
    if (ph === 'after') {
      say('after', 'The 26 weeks are behind you. This page is for what you want next: one thing of your own a day is plenty.');
    } else {
      const ahead = all.filter(p => p.done && p.week > w), open = all.filter(p => !p.done && p.week < w && !state.gone[p.id]);
      const early = basePlan(plan).filter(t => state.ticks[t.id] && t.week > w).length;
      if (joyOpen && dow(today) >= 3) say('joy', `Nothing fun has happened on this page yet this week. “${joy.text}” takes about ${minutesText(joy.minutes || 60)}. ${dow(today) < 5 ? 'Saturday evening is free if you decide now.' : 'It counts more than one more problem.'}`);
      const needs = {}; for (const p of all) if (p.help) (needs[p.topic] ||= []).push(p);
      const top = Object.entries(needs).sort((a, b) => b[1].length - a[1].length)[0];
      if (open.length > 4) say('pace', `${open.length <= 12 ? open.length + ' problems from earlier weeks are' : 'Some problems from earlier weeks are'} still around. Do this week's first. If a day feels light, bring back one, and let the ones you don't need go.`);
      else if (ahead.length > open.length + 2 || early) say('ahead', `You're ahead: ${ahead.length ? count(ahead.length, 'problem') + ' from later weeks ' + (ahead.length === 1 ? 'is' : 'are') + ' already done' : count(early, 'task') + ' from later weeks already done'}. You can afford a slow evening this week.`);
      if (top && top[1].length > 1) say('help', `${top[1].length} of the problems where you needed help are ${top[0]}. Start one session this week by redoing ${top[1][0].name} without looking at your old answer.`);
      const load = i => { const r = plan.WEEKS[i - 1]; return !r || r.exam ? 0 : lectures(plan, i) + all.filter(p => p.week === i && !p.done).length; };
      if (w < last && load(w + 1) >= 12 && load(w + 1) > load(w)) say('heavy', `Next week is a full one: ${[lectures(plan, w + 1) && count(lectures(plan, w + 1), 'lecture'), count(all.filter(p => p.week === w + 1 && !p.done).length, 'problem')].filter(Boolean).join(' and ')}. If a day this week feels easy, borrow one from it.`);
      const left = []; for (let d = today; d <= add(monday(today), 5); d = add(d, 1)) { const n = sched.on(d).filter(t => !t.done).length; if (n) left.push([d, n]); }
      const full = left.slice().sort((a, b) => b[1] - a[1])[0], light = left.slice().sort((a, b) => a[1] - b[1])[0];
      if (full && light && full[1] > light[1]) say('shape', `${dayName(full[0])} is your fullest day with ${count(full[1], 'task')}; ${dayName(light[0])} has ${light[1]}. ${sched.on(full[0]).some(t => t.kind === 'maths' && !t.done) ? 'Do the maths first, while you\'re fresh, and leave the rest for the evening.' : 'Start with the one you like least, then it only gets easier.'}`);
      else if (full) say('even', `${count(full[1], 'task')} a day${left.length > 1 ? ' until ' + dayName(left[left.length - 1][0]) : ''}. Maths first, problems after a break, and stop when the list stops.`);
      else say('clear', 'The week is clear. You did that. Leave it clear.');
    }
    if (ph === 'after' && joyOpen) say('joy', `This week's idea: “${joy.text}”.`);
    return out;
  }

  // ---------- where to study ----------
  function resourceFor(plan, t) {
    const s = `${t.kind === 'dsa' ? 'DSA' : ''} ${t.text || ''} ${t.note || ''}`;
    const rules = [[/^DSA/, 'DSA'], [/STAT 110/, 'Probability'], [/C\+\+|OOP/, 'C++ and OOP'], [/\bOS\b/, 'OS'], [/DBMS|SQL/, 'DBMS and SQL'], [/Networks/, 'Networks'], [/Django/, 'Django'], [/Hull|Options|Greeks|Black-Scholes/i, 'Options (after June)'], [/Wasserman|econometrics|statistics/i, 'Statistics'], [/Green Book|Joshi|BrainStellar|QuantGuide/, 'Quant puzzles'], [/D\.E\. Shaw|Interview/, 'Interview reports'], [/probability|Bayes|variance/i, 'Probability']];
    const hit = rules.find(([re]) => re.test(s.trim())); return hit ? plan.RESOURCES.find(r => r.topic === hit[1]) || null : null;
  }
  const SLUGS = { 'Two Sum II': 'two-sum-ii-input-array-is-sorted', 'Pow(x, n)': 'powx-n', 'Sqrt(x)': 'sqrtx' };
  const leetcode = p => /^(Redo|Mock)\b/.test(p.name) ? null : `https://leetcode.com/problems/${SLUGS[p.name] || p.id}/`;
  const zetamacNote = (plan, w) => { const m = plan.WEEKS[w - 1]?.project.match(/Zetamac (?:target )?(\d+\+?)/); return m ? `aim for ${m[1]} this week` : ''; };

  globalThis.Logic = { add, diff, dow, monday, localDate, isDate, dayName, dayNum, monthName, DAYS, MONTHS, CAP, FIRST_DAY, LABEL, isBirthday, blank, tidy, weekStart, weekNo, phase, weekTasks, basePlan, problem, problems, schedule, members, freeDay, canTake, moveTask, moveOn, addOwn, weekProgress, joyFor, swapJoy, pickLine, tips, minutesText, resourceFor, leetcode, zetamacNote };
})();
