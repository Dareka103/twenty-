(() => {
  'use strict';
  const L = Logic, P = PLAN, store = Gift.store;
  const $ = s => document.querySelector(s), view = $('#view'), sheet = $('#sheet'), toastBox = $('#toast'), tabs = $('#tabs');
  const sound = n => { try { globalThis.Sound?.play(n); } catch {} };

  // ---------- small DOM helper. Text always goes in as text. ----------
  function h(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') for (const p in v) el.style.setProperty(p, v[p]);
      else if (k in el && !/^(list|form)$/.test(k) && !k.includes('-')) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(9).filter(x => x != null && x !== false && x !== ''));
    return el;
  }
  function icon(d) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); p.setAttribute('pathLength', '1'); s.append(p); return s;
  }
  const CHECK = 'M5 12.8 10 17.6 19.2 6.8', DOTS = 'M5 12h.01M12 12h.01M19 12h.01';
  const out = (href, text, extra) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...extra }, text);

  // ---------- the day. ?date=2027-01-05 pretends; the clock still moves on from there. ----------
  const params = new URLSearchParams(location.search), pretend = L.isDate(params.get('date')) ? params.get('date') : null, opened = L.localDate();
  const now = () => pretend ? L.add(pretend, L.diff(opened, L.localDate())) : L.localDate();
  let today = now();
  if (params.has('from')) { params.delete('from'); const q = params.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); }

  // ---------- state ----------
  const read = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch { return d; } };
  let state = L.tidy(read('twenty.app')), hearts = [].concat(read('twenty.hearts', [])).filter(x => typeof x === 'string'), content = null, saving = true;
  const fresh = () => !store.get('twenty.app');
  function save() { const s = JSON.stringify(state); store.set('twenty.app', s); saving = store.get('twenty.app') === s; }
  let undoTimer;
  function toast(text, undo) {
    clearTimeout(undoTimer);
    toastBox.replaceChildren(h('span', null, text), undo ? h('button', { onclick: () => { state = undo; save(); toastBox.classList.remove('on'); render(); } }, 'Undo') : '');
    (sheet.open ? sheet : document.body).append(toastBox); // a dialog would cover it
    void toastBox.offsetWidth; toastBox.classList.add('on'); undoTimer = setTimeout(() => toastBox.classList.remove('on'), undo ? 6500 : 3500);
  }
  // every change goes through here: new state in, saved, redrawn, undoable when there is a message
  function change(next, message) { const before = state; state = next; save(); render(); if (message) toast(message, before); }
  const edit = fn => { const s = structuredClone(state); fn(s); return s; };

  const nick = () => { const n = content.nicknames; return n?.length ? n[((L.diff ? Math.abs(L.diff('2026-12-31', today)) : 0) % n.length)] : content.nickname || content.name; };
  const cap1 = s => s[0].toUpperCase() + s.slice(1);
  const dateText = d => `${L.dayNum(d)} ${L.monthName(d)}`;
  const whenText = d => d === today ? 'today' : d === L.add(today, 1) ? 'tomorrow' : L.diff(today, d) < 7 && d > today ? L.dayName(d) : `${L.dayName(d)} ${dateText(d)}`;
  const taskTitle = t => t.kind === 'explain' ? `Explain aloud: ${t.text}` : t.kind === 'dsa' ? (t.problems.length === 1 ? t.problems[0].name : `${t.problems.length} DSA problems`) : t.text;
  const sub = t => t.kind === 'explain' ? `To ${content.from}, on a call` : [L.LABEL[t.kind], t.note].filter(Boolean).join('. ');
  const LEVEL = { E: 'Easy', M: 'Medium', H: 'Hard' };

  // ---------- ticking ----------
  let just = null; // the tick that was pressed, so only that one moves
  function tick(id, label, done, onclick, small) {
    return h('button.tick' + (small ? '.small' : '') + (just === id ? '.just' : ''), { type: 'button', role: 'checkbox', 'aria-checked': String(!!done), 'aria-label': label, 'data-k': 'tick:' + id, onclick }, icon(CHECK));
  }
  const sched = () => L.schedule(P, state, today);
  const unitsOf = list => list.flatMap(t => t.problems || [t]);
  function toggle(id, isDone, apply) {
    const allBefore = unitsOf(sched().on(today)).every(t => t.done);
    just = id; state = edit(apply); save(); render(); just = null;
    const list = unitsOf(sched().on(today));
    sound(isDone ? 'tap' : list.length && !allBefore && list.every(t => t.done) ? 'done' : 'tick');
  }
  const toggleTask = t => toggle(t.id, t.done, s => { t.done ? delete s.ticks[t.id] : s.ticks[t.id] = today; });
  const toggleProblem = p => toggle(p.id, p.done, s => { s.dsa[p.id] = { ...s.dsa[p.id], done: p.done ? false : today }; });

  const dots = (t, label) => h('button.dots', { type: 'button', 'aria-label': `Options for ${label}`, 'data-k': 'more:' + t.id, onclick: () => taskSheet(t) }, icon(DOTS));
  function problemName(p) { const u = L.leetcode(p); return u ? out(u, p.name, { 'aria-label': `${p.name}, opens LeetCode` }) : h('span', null, p.name); }

  function taskRow(t, small) {
    if (t.kind === 'dsa') return h('li.task.pair' + (small ? '.small' : '') + (t.done ? '.done' : ''), null,
      h('ul', null, t.problems.map(p => h('li' + (p.done ? '.done' : ''), null, tick(p.id, p.name, p.done, () => toggleProblem(p), small),
        h('div.what', null, h('strong', null, problemName(p)), h('span', null, `DSA, ${LEVEL[p.level].toLowerCase()}, ${p.topic}`))))), dots(t, 'these problems'));
    const label = taskTitle(t);
    return h('li.task' + (small ? '.small' : '') + (t.done ? '.done' : ''), null, tick(t.id, label, t.done, () => toggleTask(t), small),
      h('div.what', null, h('strong', null, label), h('span', null, sub(t))), dots(t, label));
  }

  // ---------- Today ----------
  let lastFill = 0;
  function numeral(text, fill) {
    const n = h('div.num', { 'aria-hidden': 'true', style: { '--fill': lastFill } }, text);
    requestAnimationFrame(() => requestAnimationFrame(() => n.style.setProperty('--fill', fill))); lastFill = fill; return n;
  }
  const COLOURS = ['lilac', 'guava', 'marigold', 'lilac', 'guava', 'lilac', 'sky'];
  const greet = () => { const x = new Date().getHours(); return x < 5 ? 'Still up' : x < 12 ? 'Good morning' : x < 17 ? 'Good afternoon' : 'Good evening'; };
  const signed = (text, big) => h('figure.line' + (big ? '.big' : ''), null, h('blockquote', null, text), h('figcaption', null, content.from));

  function todayView() {
    const ph = L.phase(P, today), s = sched(), list = s.on(today), rough = state.rough[today];
    if (ph === 'birthday') {
      const y = +today.slice(0, 4), age = y - 2006, done = !!state.daily[today]?.b;
      document.body.dataset.colour = 'guava';
      return h('div.today.birthday', null,
        h('header.head', null, numeral(String(age), done ? 1 : 0), h('p.hello', null, `Happy birthday, ${nick()}`), h('h1', null, dateText(today)), signed(L.pickLine(content.daily, today))),
        h('section.body', { 'aria-label': 'Today' },
          h('ul.tasks', null, h('li.task' + (done ? '.done' : ''), null, tick('b', 'Be the birthday girl', done, () => { toggle('b', done, x => { x.daily[today] = { ...x.daily[today], b: !done }; }); if (!done) sound('confetti'); }),
            h('div.what', null, h('strong', null, 'Be the birthday girl'), h('span', null, 'The only thing on the list')))),
          h('p.say', null, done ? 'Perfect. That was the whole list.' : y === 2026 ? 'This page is yours for the year. It starts gently on Friday, and it has nothing to say about work today.' : 'No work today. The list picks up again whenever you do.'),
          installHint()));
    }
    document.body.dataset.colour = rough != null ? 'lilac' : COLOURS[L.dow(today)];
    if (rough != null) return h('div.rough', null,
      h('h1', null, 'Rough day'), signed(content.rough[rough % content.rough.length] || '', true),
      h('p.say', null, 'Today’s list has moved to other days. Nothing here needs you.'),
      h('div.buttons', null, h('button.solid', { type: 'button', 'data-k': 'back', onclick: () => change(edit(x => { delete x.rough[today]; })) }, 'Bring today’s list back'),
        content.rough.length > 1 && h('button.line-btn', { type: 'button', 'data-k': 'more', onclick: () => change(edit(x => { x.rough[today] = (rough + 1) % content.rough.length; })) }, 'Tell me something else')));

    const units = unitsOf(list), n = units.filter(t => t.done).length, all = units.length > 0 && n === units.length, d = state.daily[today] || {}, joy = L.joyFor(P, state, content.joys, today);
    const flip = k => () => toggle('d:' + k, d[k], x => { x.daily[today] = { ...x.daily[today], [k]: !d[k] }; });
    const zNote = L.zetamacNote(P, L.weekNo(P, today)), sunday = L.dow(today) === 6;
    const empty = ph === 'exam' ? ['Exams first.', 'Your plan is quiet this week and next. It waits exactly where you left it.']
      : ph === 'before' ? ['Nothing today.', today === '2026-12-30' ? 'Tomorrow is your birthday. The plan starts on Friday, and gently.' : 'The plan starts on Friday 1 January, and gently.']
      : ph === 'after' ? ['Your day.', 'The 26 weeks are behind you. Add anything you like, or nothing.']
      : sunday ? ['Rest.', 'It’s Sunday and nothing is waiting. Leave it that way.'] : ['Nothing on today.', 'Take the evening. You could borrow something from later in the week, but you don’t have to.'];
    return h('div.today' + (all ? '.all' : ''), null,
      h('header.head', null, numeral(String(L.dayNum(today)), units.length ? n / units.length : 1), h('p.hello', null, `${greet()}, ${nick()}`),
        h('h1', null, L.dayName(today)), signed(L.pickLine(content.daily, today))),
      h('section.body', { 'aria-label': 'Today’s tasks' },
        !saving && h('p.note', null, 'This browser isn’t saving anything, so ticks last only until you close the page. Opening it outside private browsing fixes that.'),
        all && h('div.finish', null, h('h2', null, 'That’s today done.'), h('p', null, joy && !joy.saved.done ? `Nothing else needs you. If you have the energy, there’s still this week’s joy: ${joy.text}.` : 'Nothing else needs you. Close the laptop.')),
        !units.length && h('div.finish', null, h('h2', null, empty[0]), h('p', null, empty[1])),
        sunday && units.length > 0 && !all && h('p.say', null, 'One catch-up hour, then rest.'),
        h('ul.tasks', null, list.map(t => taskRow(t))),
        addForm(today),
        ph !== 'before' && h('div.dailies', null, [['z', 'Zetamac', zNote], ['m', 'Markets, 15 min', ''], ['w', 'Water', content.water || '']].filter(x => ph !== 'exam' || x[0] !== 'm').map(([k, name, note]) =>
          h('div' + (d[k] ? '.done' : ''), null, tick('d:' + k, name, d[k], flip(k), true), h('span', null, k === 'z' ? out('https://arithmetic.zetamac.com/', name) : name, note && h('small', null, note))))),
        sunday && peek(),
        units.length > 0 && !all && h('button.line-btn.roughbtn', { type: 'button', 'data-k': 'rough', onclick: () => { sound('heart'); change(edit(x => { x.rough[today] = L.dayNum(today) % Math.max(1, content.rough.length); })); scrollTo(0, 0); } }, 'It’s a rough day'),
        installHint()));
  }
  function peek() {
    const w = L.weekNo(P, today) + 1, r = P.WEEKS[w - 1]; if (!r || w < 1) return null;
    const n = P.DSA.filter(p => p.week === w && !L.problem(P, state, p).done).length;
    return h('div.peek', null, h('h2', null, 'A peek at next week'), h('p', null, r.exam ? 'College exams. This plan goes quiet for you.' : [r.maths.replace(/ \+ problem set/, ''), r.cs, n && `${n} DSA ${n === 1 ? 'problem' : 'problems'}`].filter(Boolean).join(', then ') + '.'));
  }
  function addForm(date) {
    const input = h('input', { type: 'text', maxLength: 140, placeholder: 'Add something of your own', 'aria-label': `Add a task for ${whenText(date)}`, 'data-k': 'add:' + date, autocomplete: 'off', enterKeyHint: 'done' });
    return h('form.add', { onsubmit: e => {
      e.preventDefault(); const text = input.value.trim(); if (!text) return input.focus();
      const [s, moved, to] = L.addOwn(P, state, today, date, text, 'own' + Date.now().toString(36)); sound('pop'); input.value = '';
      change(s, moved ? `Added. ${taskTitle(moved)} moved to ${whenText(to)}, so the day stays at four.` : 'Added.');
    } }, input, h('button', { type: 'submit' }, 'Add'));
  }

  // ---------- moving things ----------
  function openSheet(...kids) {
    sheet.className = ''; sheet.replaceChildren(h('div.sheet', null, ...kids, h('button.line-btn.close', { type: 'button', onclick: () => sheet.close() }, 'Close')));
    if (!sheet.open) sheet.showModal();
  }
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => document.body.append(toastBox));
  function dayButtons(t, from) {
    const s = sched(), start = from > today ? from : today, days = [];
    for (let d = today; days.length < 9; d = L.add(d, 1)) days.push(d);
    if (start > days[8]) for (let i = 0; i < 7; i++) days.push(L.add(L.monday(start), i));
    return h('div.days', null, days.filter(d => d !== t.date && !s.off(d)).map(d => {
      const ok = L.canTake(s, d, t), n = s.size(d);
      return h('button', { type: 'button', disabled: !ok, onclick: () => { sheet.close(); sound('whoosh'); change(L.moveTask(state, t, d), `Moved to ${whenText(d)}.`); } },
        h('b', null, d === today ? 'Today' : d === L.add(today, 1) ? 'Tomorrow' : L.dayName(d).slice(0, 3) + ' ' + L.dayNum(d)), h('small', null, n >= L.CAP && !ok ? 'full' : n ? `${n} on it` : 'free'));
    }));
  }
  function study(t) {
    const r = L.resourceFor(P, t.kind === 'dsa' ? t : t); if (!r) return null;
    return h('div.study', null, h('h3', null, 'Where to study'), h('p', null, h('b', null, 'Learn: '), r.study), h('p', null, h('b', null, 'Practise: '), r.practise));
  }
  function taskSheet(t) {
    const undone = t.problems ? t.problems.filter(p => !p.done) : t.done ? [] : [t], next = L.add(today, 1);
    openSheet(h('h2', null, taskTitle(t)),
      undone.length > 0 && [h('h3', null, 'Move to'),
        t.date === today && h('button.solid', { type: 'button', onclick: () => { const [s, d] = L.moveOn(P, state, today, t, today); sheet.close(); sound('whoosh'); change(s, d === next ? 'Moved to tomorrow.' : `Tomorrow is full, so it’s on ${whenText(d)}.`); } }, 'Not today'),
        dayButtons(t, t.date)],
      t.problems && t.problems.map(p => [t.problems.length > 1 && h('h3', null, p.name), problemTools(p, () => taskSheet({ ...t, problems: t.problems.map(q => ({ ...L.problem(P, state, P.DSA.find(x => x.id === q.id)) })) }))]),
      study(t),
      t.kind === 'own' ? h('button.line-btn', { type: 'button', onclick: () => { sheet.close(); change(edit(s => { s.own = s.own.filter(o => o.id !== t.id); delete s.ticks[t.id]; delete s.moves[t.id]; }), 'Deleted.'); } }, 'Delete it')
        : undone.length > 0 && h('button.line-btn', { type: 'button', onclick: () => { sheet.close(); change(edit(s => { for (const id of L.members(t)) s.gone[id] = today; }), 'Let go.'); } }, 'Let it go'));
  }
  // "Needed help" and notes, the same wherever a problem appears
  function problemTools(p, after) {
    const live = L.problem(P, state, P.DSA.find(x => x.id === p.id), content.helpNotes);
    const note = h('textarea', { rows: 2, value: live.note, placeholder: 'A note to yourself', 'aria-label': `Note for ${p.name}`, 'data-k': 'note:' + p.id, onchange: e => { const v = e.target.value; state = edit(s => { s.dsa[p.id] = { ...s.dsa[p.id], note: v }; }); save(); } });
    return h('div.tools', null, h('button.chip', { type: 'button', 'aria-pressed': String(live.help), 'data-k': 'help:' + p.id, onclick: () => { sound('tap'); change(edit(s => { s.dsa[p.id] = { ...s.dsa[p.id], help: !live.help }; })); after?.(); } }, 'Needed help'), note);
  }

  // ---------- Week ----------
  let weekAt = null, aroundAll = false;
  function weekView() {
    const mon = weekAt || L.monday(today), w = L.weekNo(P, mon), s = sched(), mine = mon === L.monday(today), r = P.WEEKS[w - 1], days = [0, 1, 2, 3, 4, 5, 6].map(i => L.add(mon, i));
    const go = n => () => { weekAt = L.add(mon, n * 7); sound('tap'); render(); };
    const range = L.monthName(days[0]) === L.monthName(days[6]) ? `${L.dayNum(days[0])} to ${dateText(days[6])}` : `${dateText(days[0])} to ${dateText(days[6])}`;
    const tip = mine ? L.tips(P, state, today, content.joys) : [];
    return h('div.week', null,
      h('header', null, h('h1', null, mine ? 'This week' : r ? `Week ${w}` : cap1(range)), h('p', null, mine && r ? `Week ${w} of ${P.WEEKS.length}, ${range}` : r ? range : ''),
        h('div.buttons', null, h('button.line-btn', { type: 'button', 'data-k': 'prev', onclick: go(-1) }, 'Earlier'), !mine && h('button.line-btn', { type: 'button', 'data-k': 'this', onclick: () => { weekAt = null; render(); } }, 'This week'), h('button.line-btn', { type: 'button', 'data-k': 'next', onclick: go(1) }, 'Later'))),
      tip.length > 0 && h('section.tip', { 'aria-label': 'Tip for the week' }, h('h2', null, 'How to play it'), tip.slice(0, 2).map(t => h('p', null, t.text))),
      h('ol.seven', null, days.map((d, i) => {
        const list = s.on(d), isToday = d === today;
        const quiet = L.isBirthday(d) ? 'Your birthday. No work.' : d < L.FIRST_DAY ? 'Nothing yet' : r?.exam ? 'College exams' : state.rough[d] != null ? 'A rough day. You rested.' : i === 6 ? 'Rest' : d < today ? '' : 'Free';
        return h('li' + (isToday ? '.now' : '') + (d < today ? '.past' : ''), isToday ? { 'aria-current': 'date', 'data-colour': COLOURS[i] } : null, h('h3', null, h('span', null, L.dayName(d)), h('b', null, String(L.dayNum(d)))),
          list.length ? h('ul.tasks', null, list.map(t => taskRow(t, true))) : h('p.quiet', null, quiet));
      })),
      r?.exam && h('section.optional', null, h('h2', null, 'Only if you feel like it'), h('ul.tasks', null, P.DSA.filter(p => p.week === w).map(p => problemRow(L.problem(P, state, p, content.helpNotes))))),
      joyBlock(mon), !r?.exam && mine && aroundBlock(s));
  }
  const WHO = { us: () => `With ${content.from}`, out: () => 'Going out', me: () => 'Just you' };
  function joyBlock(mon) {
    const j = L.joyFor(P, state, content.joys, mon); if (!j) return null;
    const set = (x, m) => change(edit(s => { s.joys[mon] = { ...s.joys[mon], ...x }; }), m), saved = j.saved;
    const memory = h('input', { type: 'text', maxLength: 200, value: saved.memory || '', placeholder: 'One line to remember it by', 'aria-label': 'One line to remember it by', 'data-k': 'memory', autocomplete: 'off' });
    return h('section.joy', null, h('h2', null, 'This week’s joy'), h('p.idea', null, j.text), h('p', null, (WHO[j.who] || WHO.me)(), j.minutes ? `, about ${L.minutesText(j.minutes)}` : ''),
      saved.done ? h('form.add', { onsubmit: e => { e.preventDefault(); set({ memory: memory.value.trim() }, 'Kept. It’s in You.'); } }, memory, h('button', { type: 'submit' }, 'Keep')) : null,
      h('div.buttons', null, saved.done ? h('button.line-btn', { type: 'button', 'data-k': 'joyundo', onclick: () => set({ done: null }) }, 'Not done after all')
        : [h('button.solid', { type: 'button', 'data-k': 'joydone', onclick: () => { sound('heart'); set({ id: j.id, text: j.text, done: today }); $('[data-k=memory]')?.focus(); } }, 'We did it'.replace('We', j.who === 'us' ? 'We' : 'I')), content.joys.length > 1 && h('button.line-btn', { type: 'button', 'data-k': 'swap', onclick: () => { sound('whoosh'); set({ id: L.swapJoy(content.joys, j.id).id }); } }, 'Swap')]));
  }
  function aroundBlock(s) {
    if (!s.around.length) return null;
    const rows = [], byWeek = {}; // problems go in twos so the list stays short
    for (const t of s.around) if (t.kind === 'dsa') { const g = byWeek[t.week] ||= []; let last = g[g.length - 1]; if (!last || last.problems.length === 2) { last = { id: 'dsa-around:' + t.id, kind: 'dsa', date: '', problems: [] }; g.push(last); rows.push(last); } last.problems.push(t); } else rows.push({ ...t, date: '' });
    const some = aroundAll ? rows : rows.slice(0, 4);
    return h('section.around', null, h('h2', null, 'Still around'), h('p', null, 'From before. Pull one in when a day feels light, or let it go.'),
      h('ul', null, some.map(t => h('li', null, h('span', null, t.kind === 'dsa' ? t.problems.map(p => p.name).join(' and ') : taskTitle(t)),
        h('button.chip', { type: 'button', 'data-k': 'pull:' + t.id, onclick: () => pull(t) }, 'Pull in'), h('button.chip', { type: 'button', 'data-k': 'go:' + t.id, onclick: () => change(edit(x => { for (const id of L.members(t)) x.gone[id] = today; }), 'Let go.') }, 'Let go')))),
      h('div.buttons', null, rows.length > 4 && h('button.line-btn', { type: 'button', 'data-k': 'rest', onclick: () => { aroundAll = !aroundAll; render(); } }, aroundAll ? 'Show fewer' : 'Show the rest'),
        rows.length > 1 && h('button.line-btn', { type: 'button', 'data-k': 'goall', onclick: () => change(edit(x => { for (const t of s.around) x.gone[t.id] = today; }), 'All let go. Fresh start.') }, 'Let all of it go')));
  }
  function pull(t) { const s = sched(), d = L.canTake(s, today, t) ? today : L.freeDay(P, state, today, today); sound('pop'); change(L.moveTask(state, t, d), `It’s on ${whenText(d)}.`); }

  // ---------- Year ----------
  let weekOpen = null, query = '', filter = 'all'; const openTopics = new Set(), openNotes = new Set();
  function problemRow(p) {
    const open = openNotes.has(p.id);
    return h('li.prob' + (p.done ? '.done' : ''), null, tick(p.id, p.name, p.done, () => toggleProblem(p), true),
      h('div.what', null, h('strong', null, problemName(p)), h('span', null, `${LEVEL[p.level]}, week ${p.week}${p.help ? ', needed help' : ''}`), !open && p.note && h('em', null, p.note)),
      h('button.dots', { type: 'button', 'aria-label': `Help and notes for ${p.name}`, 'aria-expanded': String(open), 'data-k': 'open:' + p.id, onclick: () => { open ? openNotes.delete(p.id) : openNotes.add(p.id); render(); } }, icon(DOTS)), open && problemTools(p));
  }
  const wide = matchMedia('(min-width:900px)');
  function pathView(cur) {
    const n = P.WEEKS.length, cols = wide.matches ? 9 : 5, rows = Math.ceil((n + 1) / cols), at = i => { const r = Math.floor(i / cols), c = i % cols; return [r % 2 ? cols - 1 - c : c, r]; };
    const pts = P.WEEKS.map((_, i) => at(i).map(v => v + .5)), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${cols} ${rows}`); svg.setAttribute('aria-hidden', 'true');
    let d = ''; pts.forEach(([x, y], i) => { const q = pts[i - 1]; d += !q ? `M${x} ${y}` : q[1] !== y ? `C${q[0] + (x > cols / 2 ? .55 : -.55)} ${q[1]} ${x + (x > cols / 2 ? .55 : -.55)} ${y} ${x} ${y}` : `L${x} ${y}`; });
    const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('d', d); svg.append(p);
    const [ex, ey] = at(n);
    return h('div.path', { style: { '--cols': cols, '--rows': rows } }, svg, P.WEEKS.map((r, i) => {
      const w = i + 1, pr = L.weekProgress(P, state, w), [x, y] = at(i);
      return h('button.stop' + (r.exam ? '.exam' : '') + (w === cur ? '.cur' : ''), { type: 'button', style: { '--x': x, '--y': y, '--p': r.exam ? 0 : pr.part }, 'aria-pressed': String(w === weekOpen), 'aria-label': `Week ${w}${r.exam ? ', college exams' : `, ${pr.done} of ${pr.total} done`}${w === cur ? ', this week' : ''}`, 'data-k': 'stop:' + w, onclick: () => { sound('tap'); weekOpen = w; render(); if (!wide.matches) $('.weekdetail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, String(w));
    }), h('span.end', { style: { '--x': ex, '--y': ey } }, 'June'));
  }
  function yearView() {
    const cur = L.weekNo(P, today), n = P.WEEKS.length; weekOpen ||= Math.min(n, Math.max(1, cur));
    const all = L.problems(P, state, content.helpNotes), real = all.filter(p => !/^(Redo|Mock)\b/.test(p.name)), done = real.filter(p => p.done).length, r = P.WEEKS[weekOpen - 1], start = L.weekStart(P, weekOpen);
    const tasks = L.weekTasks(P, weekOpen).map(t => ({ ...t, done: !!state.ticks[t.id], date: '' }));
    const q = query.trim().toLowerCase(), match = p => (!q || (p.name + ' ' + p.topic).toLowerCase().includes(q)) && (filter === 'all' || (filter === 'done' ? p.done : filter === 'todo' ? !p.done : p.help));
    const topics = [...new Set(all.map(p => p.topic))].map(t => [t, all.filter(p => p.topic === t)]), searching = q || filter !== 'all', shown = topics.map(([t, l]) => [t, l, l.filter(match)]).filter(x => x[2].length);
    const search = h('input', { type: 'search', value: query, placeholder: 'Find a problem or topic', 'aria-label': 'Find a problem or topic', 'data-k': 'search', oninput: e => { query = e.target.value; render(); } });
    return h('div.year', null, h('header', null, h('h1', null, 'Road to June'), h('p', null, cur > n ? 'All 26 weeks are behind you.' : cur < 1 || today < L.FIRST_DAY ? 'Twenty-six weeks. It starts on Friday 1 January.' : r && P.WEEKS[cur - 1].exam ? 'College exams right now. The road waits.' : `You’re in week ${cur} of ${n}.`)),
      h('div.road', null, pathView(cur),
        h('section.weekdetail', null, h('h2', null, `Week ${weekOpen}`), h('p', null, `${dateText(start)} to ${dateText(L.add(start, 6))}`),
          r.exam && h('p', null, 'College exams. Zetamac and rest. Anything below is only if you feel like it.'),
          h('ul.tasks', null, tasks.map(t => h('li.task.small' + (t.done ? '.done' : ''), null, tick(t.id, taskTitle(t), t.done, () => toggleTask(t), true), h('div.what', null, h('strong', null, taskTitle(t)), h('span', null, sub(t))))),
            all.filter(p => p.week === weekOpen).map(problemRow)))),
      h('section.dsa', null, h('h2', null, `${done} of ${real.length} problems`), h('div.bar', { role: 'img', 'aria-label': `${done} of ${real.length} done`, style: { '--p': done / real.length } }),
        h('div.find', null, search, h('div.chips', { role: 'group', 'aria-label': 'Filter' }, [['all', 'All'], ['todo', 'To do'], ['done', 'Done'], ['help', 'Needed help']].map(([k, t]) => h('button.chip', { type: 'button', 'aria-pressed': String(filter === k), 'data-k': 'f:' + k, onclick: () => { filter = k; render(); } }, t)))),
        shown.length ? h('div.topics', null, shown.map(([t, l, m]) => { const dn = l.filter(p => p.done).length; return h('details', { open: !!searching || openTopics.has(t), ontoggle: e => { if (!searching) e.target.open ? openTopics.add(t) : openTopics.delete(t); } },
          h('summary', { 'data-k': 'topic:' + t }, h('b', null, t), h('span', null, `${dn} of ${l.length}`), h('div.bar', { style: { '--p': dn / l.length } })), h('ul.tasks', null, m.map(problemRow))); })) : h('p', null, 'Nothing matches that. Try a shorter word or a different filter.')),
      h('section.where', null, h('h2', null, 'Where to study'), h('dl', null, P.RESOURCES.map(x => h('div', null, h('dt', null, x.topic), h('dd', null, x.study), h('dd', null, `Then practise: ${x.practise}`))))));
  }

  // ---------- You ----------
  let addingGoals = false;
  function youView() {
    const g = state.goals, on = id => (hearts.includes(id) || g.add.includes(id)) && !g.hide.includes(id), goals = content.goals || [];
    const kept = goals.filter(x => on(x.id) || g.done[x.id]), rest = goals.filter(x => !kept.includes(x));
    // a goal she finished stays, even if its text is later taken out of the content
    const lost = Object.entries(g.done).filter(([id, x]) => x && !goals.some(y => y.id === id) && !g.own.some(y => y.id === id)).map(([id, x]) => ({ id, text: x.text || 'Something good' }));
    const mine = [...kept, ...g.own.map(x => ({ ...x, own: true })), ...lost];
    const flip = x => { const d = g.done[x.id]; just = 'g:' + x.id; change(edit(s => { if (d) delete s.goals.done[x.id]; else s.goals.done[x.id] = { on: today, text: x.text }; })); just = null; sound(d ? 'tap' : 'done'); };
    const drop = x => change(edit(s => { if (x.own) s.goals.own = s.goals.own.filter(y => y.id !== x.id); else { s.goals.add = s.goals.add.filter(y => y !== x.id); s.goals.hide.push(x.id); } }), 'Taken off your list.');
    const input = h('input', { type: 'text', maxLength: 140, placeholder: 'Add your own', 'aria-label': 'Add your own goal', 'data-k': 'goaladd', autocomplete: 'off' });
    const joys = Object.entries(state.joys).filter(([, j]) => j.done).sort((a, b) => a[0] < b[0] ? 1 : -1);
    return h('div.you', null, h('header', null, h('h1', null, 'Twenty things'), h('p', null, mine.length ? 'Yours for the year. Any order, no deadlines.' : 'Nothing picked yet. Choose a few you’d like this year to have.')),
      h('ul.goals', null, mine.map(x => { const d = g.done[x.id]; return h('li' + (d ? '.done' : ''), null, tick('g:' + x.id, x.text, d, () => flip(x)), h('div.what', null, h('strong', null, x.text), d?.on && h('span', null, `Done on ${dateText(d.on)}`)), !d && h('button.dots', { type: 'button', 'aria-label': `Take “${x.text}” off the list`, 'data-k': 'drop:' + x.id, onclick: () => drop(x) }, icon('M7 7l10 10M17 7 7 17'))); })),
      h('form.add', { onsubmit: e => { e.preventDefault(); const text = input.value.trim(); if (!text) return input.focus(); input.value = ''; sound('pop'); change(edit(s => { s.goals.own.push({ id: 'own' + Date.now().toString(36), text }); })); } }, input, h('button', { type: 'submit' }, 'Add')),
      rest.length > 0 && h('section.more', null, h('button.line-btn', { type: 'button', 'aria-expanded': String(addingGoals || !mine.length), 'data-k': 'ideas', onclick: () => { addingGoals = !addingGoals; render(); } }, addingGoals ? 'Hide the other ideas' : 'Show the other ideas'),
        (addingGoals || !mine.length) && h('ul', null, rest.map(x => h('li', null, h('button.idea', { type: 'button', 'data-k': 'pick:' + x.id, onclick: () => { sound('heart'); change(edit(s => { s.goals.hide = s.goals.hide.filter(y => y !== x.id); if (!hearts.includes(x.id) && !s.goals.add.includes(x.id)) s.goals.add.push(x.id); })); } }, x.text))))),
      h('section.kept', null, h('h2', null, 'Kept joys'), joys.length ? h('ul', null, joys.map(([, j]) => h('li', null, h('strong', null, j.memory || j.text), h('span', null, j.memory ? `${j.text}, ${dateText(j.done)}` : dateText(j.done))))) : h('p', null, 'When you do the week’s joy, it stays here with your one line about it.')),
      h('section.again', null, h('button.solid', { type: 'button', 'data-k': 'letter', onclick: letter }, `Read ${content.from}’s letter again`), h('a.line-btn', { href: '../index.html' }, 'Watch the story again'),
        globalThis.Sound && h('button.line-btn', { type: 'button', 'data-k': 'mute', onclick: () => { Sound.mute(!Sound.muted); render(); sound('tap'); } }, Sound.muted ? 'Turn sounds on' : 'Turn sounds off')),
      backup(), installHint(true));
  }
  function letter() {
    sheet.className = 'letter'; sheet.replaceChildren(h('div.sheet', null, (content.message || []).map(p => { if (!p.hidden) return h('p', null, p); const t = h('p', null, p.hidden), b = h('button.solid', { type: 'button', onclick: () => { t.hidden = !t.hidden; b.textContent = t.hidden ? p.label : 'Hide it, someone’s coming'; } }, p.label); t.hidden = true; return h('div', null, b, t); }), h('p.sign', null, content.from), h('button.solid', { type: 'button', onclick: () => sheet.close() }, 'Close')));
    if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; sound('reveal');
  }
  const pack = () => JSON.stringify({ kind: 'twenty-backup', saved: today, app: state, hearts });
  async function copyBackup() { const t = pack(); try { await navigator.clipboard.writeText(t); toast('Copied. Paste it somewhere safe, like a note to yourself.'); } catch { openSheet(h('h2', null, 'Copy this'), h('textarea', { rows: 6, readOnly: true, value: t, 'aria-label': 'Backup text', onfocus: e => e.target.select() })); } }
  function restore(text) {
    let x; try { x = JSON.parse(text); } catch {}
    if (!x || x.kind !== 'twenty-backup' || !x.app) return toast('That isn’t a backup from this page. It should start with {"kind":"twenty-backup".');
    if (Array.isArray(x.hearts)) { hearts = x.hearts.filter(i => typeof i === 'string'); store.set('twenty.hearts', JSON.stringify(hearts)); }
    if (sheet.open) sheet.close(); change(L.tidy(x.app), 'Everything is back.');
  }
  function pasteSheet() {
    const box = h('textarea', { rows: 5, placeholder: 'Paste the backup text here', 'aria-label': 'Backup text' });
    openSheet(h('h2', null, 'Bring back a backup'), h('p', null, 'This replaces what’s on this device now.'), box, h('button.solid', { type: 'button', onclick: () => restore(box.value) }, 'Bring it back'),
      h('label.file', null, 'Or choose the file', h('input', { type: 'file', accept: '.json,application/json,text/plain', onchange: async e => { const f = e.target.files[0]; if (f) restore(await f.text()); } })));
  }
  function backup() {
    return h('section.backup', null, h('h2', null, 'Backup'), h('p', null, 'Ticks, goals and memories are saved in this browser only. Clearing its data, or changing phones, loses them. A backup now and then keeps them safe.'),
      h('div.buttons', null, h('button.line-btn', { type: 'button', 'data-k': 'file', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([pack()], { type: 'application/json' })), download: `twenty-${today}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup saved as a file.'); } }, 'Save a file'),
        h('button.line-btn', { type: 'button', 'data-k': 'copy', onclick: copyBackup }, 'Copy as text'), h('button.line-btn', { type: 'button', 'data-k': 'paste', onclick: pasteSheet }, 'Bring back a backup')));
  }

  // ---------- keep it on the home screen ----------
  let installEvent = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (content) render(); });
  addEventListener('appinstalled', () => { installEvent = null; if (content) render(); });
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function installHint(always) {
    if (standalone()) return !state.seen.moved && !Object.keys(state.ticks).length && !hearts.length && !always ? h('aside.install', null, h('p', null, 'Already ticked things in the browser? This home screen version keeps its own list. Copy the backup there (You, Copy as text), then bring it here.'), h('div.buttons', null, h('button.line-btn', { type: 'button', onclick: pasteSheet }, 'Bring it here'), h('button.line-btn', { type: 'button', onclick: () => change(edit(s => { s.seen.moved = today; })) }, 'No need'))) : null;
    if (state.seen.install && !always) return null;
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), chrome = /Chrome|CriOS|Edg/.test(ua), mac = /Macintosh/.test(ua) && !ios, safari = !chrome && /Safari/.test(ua) && !/FxiOS|Firefox/.test(ua);
    const own = 'That copy starts empty, so copy your backup first and paste it there. It will ask for the word once more.';
    const steps = ios ? [safari ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open this page in Safari, tap Share, then Add to Home Screen.', own] : android ? ['In Chrome, open the three-dot menu, then tap Add to Home screen.'] : mac && safari ? ['In Safari, open the File menu, then choose Add to Dock.', own] : chrome ? ['In Chrome, click the install icon at the right of the address bar. If it isn’t there, use the menu: Cast, save and share, then Install page as app.'] : ['Bookmark this page, or open it in Chrome or Safari to install it as an app.'];
    return h('aside.install', null, h('h2', null, ios || android ? 'Keep it on your home screen' : 'Keep it one click away'), steps.map(x => h('p', null, x)),
      h('div.buttons', null, installEvent && h('button.line-btn', { type: 'button', onclick: () => { installEvent.prompt(); installEvent = null; } }, 'Install'), (ios || (mac && safari)) && h('button.line-btn', { type: 'button', onclick: copyBackup }, 'Copy my backup'), !always && h('button.line-btn', { type: 'button', 'data-k': 'hide', onclick: () => change(edit(s => { s.seen.install = today; })) }, 'Hide this')));
  }

  // ---------- drawing ----------
  const VIEWS = { today: todayView, week: weekView, year: yearView, you: youView }, FLAT = { week: 'white', year: 'sky', you: 'lilac' }, TITLE = { today: 'Today', week: 'Week', year: 'Year', you: 'You' };
  const current = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'today';
  const HEX = { marigold: '#ffb81c', lilac: '#ffc4e1', sky: '#9adcf5', guava: '#ff4d9d', white: '#fffdfb' };
  function render() {
    if (!content) return;
    const v = current(), act = document.activeElement, k = act?.dataset?.k, caret = act?.selectionStart, y = scrollY, same = view.dataset.v === v;
    const typed = {}; if (same) view.querySelectorAll('.add input').forEach(i => { if (i.dataset.k !== 'memory') typed[i.dataset.k] = i.value; });
    if (FLAT[v]) document.body.dataset.colour = FLAT[v];
    view.replaceChildren(VIEWS[v]()); view.dataset.v = v; document.title = TITLE[v] === 'Today' ? 'Twenty' : `${TITLE[v]}, Twenty`;
    view.querySelectorAll('.add input').forEach(i => { if (typed[i.dataset.k]) i.value = typed[i.dataset.k]; });
    tabs.hidden = false; tabs.querySelectorAll('a').forEach(a => a.dataset.tab === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('meta[name=theme-color]').content = HEX[document.body.dataset.colour] || HEX.marigold;
    if (same) { scrollTo(0, y); if (k && !sheet.open) { const el = view.querySelector(`[data-k="${CSS.escape(k)}"]`); if (el) { el.focus({ preventScroll: true }); if (caret != null && el.type !== 'checkbox') try { el.setSelectionRange(caret, caret); } catch {} } } }
  }
  addEventListener('hashchange', () => { lastFill = 0; weekAt = null; if (sheet.open) sheet.close(); render(); scrollTo(0, 0); view.focus({ preventScroll: true }); });
  tabs.addEventListener('click', e => { if (e.target.closest('a')) sound('tap'); });
  wide.addEventListener('change', render);
  addEventListener('storage', e => { if (e.key === 'twenty.app' || e.key === 'twenty.hearts' || e.key === null) { state = L.tidy(read('twenty.app')); hearts = [].concat(read('twenty.hearts', [])).filter(x => typeof x === 'string'); render(); } });
  // past midnight, or the laptop wakes up tomorrow: move to the new day
  const roll = () => { const t = now(); if (t !== today) { today = t; weekAt = null; weekOpen = null; lastFill = 0; if (sheet.open) sheet.close(); render(); } };
  setInterval(roll, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) roll(); }); addEventListener('pageshow', roll);

  // ---------- the door ----------
  function door() {
    document.body.dataset.colour = 'marigold';
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, 'aria-label': PUBLIC.hint, 'aria-describedby': 'doorsay', enterKeyHint: 'go' }), say = h('p', { id: 'doorsay', role: 'status' }), btn = h('button.solid', { type: 'submit' }, 'Open');
    view.replaceChildren(h('form.door', { onsubmit: async e => {
      e.preventDefault(); if (!input.value.trim() || btn.disabled) return input.focus();
      btn.disabled = true; say.textContent = 'Opening';
      try { content = await Gift.unlock(input.value); if (content) { sound('unlock'); return render(); } say.textContent = Gift.linkSay() || 'Not that one. Try again.'; sound('oops'); } catch { say.textContent = 'This couldn’t load. Check your connection and try again.'; }
      btn.disabled = false; input.select();
    } }, h('h1', null, '20'), h('label', null, h('span', null, PUBLIC.hint), input), btn, say));
    input.focus();
  }
  (async () => { try { content = await Gift.resume(); } catch {} content ? render() : door(); })();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
