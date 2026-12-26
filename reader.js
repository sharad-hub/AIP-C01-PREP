/* =============================================================================================
   READ ALOUD — "teacher mode". Uses the browser's built-in speech (Web Speech API): no server, no cost.
   Works with pages that render cards as .item inside section.topic (header .th).
   - Real pauses: after headings, sentences, list items, table rows, key points, cards and topics.
   - Teacher phrases: introduces topics ("why I missed it"), cards, traps, rules.
   - Interactive: self-checks pause for you to think (or wait until you tap Reveal);
     worked examples ask "which option?", you tap A–E (in the player or on the card), it says
     right / not quite, then explains every option. After a self-check: 👍 Got it (ticks ✓) / 🔁 Revisit (★★).
   - The sentence/row being read is highlighted inside the card.
   ============================================================================================= */
(() => {
  const SS = window.speechSynthesis;
  if (!SS || !window.SpeechSynthesisUtterance) return;
  const PKEY = 'aip_reader_prefs';
  let P = {rate: 1, voice: '', cont: true, ans: true, teach: true, wait: true, think: 6, min: false, pos: null, bar: null};
  try { P = {...P, ...JSON.parse(localStorage.getItem(PKEY))}; } catch (e) {}
  const saveP = () => localStorage.setItem(PKEY, JSON.stringify(P));

  /* ---------- styles ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
.rd,.rdt{border:1px solid var(--line,#e2e8f0);background:#fff;border-radius:7px;font-size:14px;line-height:22px;padding:0 6px;cursor:pointer}
.rdt{font-size:.8em;line-height:20px;padding:1px 8px;border-radius:999px;white-space:nowrap}
.rd:hover,.rdt:hover{background:#f0fdfa;border-color:#5eead4}
.reading{outline:3px solid #14b8a6!important;outline-offset:2px}
.rd-cur{background:#fef08a!important;box-shadow:0 0 0 3px #fef08a;border-radius:4px}
tr.rd-cur td,main tr.row td.rd-cur{background:#fef08a!important}
.item th.sn,.item td.sn{width:1.8em;text-align:center;color:#64748b;font-weight:700;padding-left:3px;padding-right:3px}
.item.reading .bd tr,.item.reading .bd li,.item.reading .bd p{cursor:pointer}
.item.quizzing .opts li{cursor:pointer}.item.quizzing .opts li:hover{border-color:#14b8a6}
.opts li.rd-pick{outline:2px solid #6366f1}
#rdp{position:fixed;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));z-index:40;display:none;
 flex-direction:column;gap:6px;width:min(96vw,640px);padding:8px 10px;border-radius:14px;
 background:#0f172a;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:13px}
#rdp.on{display:flex}body.rd-on{padding-bottom:240px}
#rdp .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center}
#rdp button{border:0;background:#1e293b;color:#fff;border-radius:9px;min-width:38px;height:34px;font-size:16px;cursor:pointer;padding:0 9px}
#rdp button#rdPlay{background:#14b8a6;min-width:50px}
#rdp select{background:#1e293b;color:#fff;border:1px solid #334155;border-radius:8px;height:32px;max-width:170px;font-size:12px}
#rdp label{display:flex;align-items:center;gap:4px;font-size:12px;white-space:nowrap}
#rdTop{display:flex;align-items:center;gap:6px}
#rdGrip{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;color:#94a3b8;font-size:18px;line-height:1;padding:4px 6px;border-radius:6px;background:#1e293b}
#rdGrip:active{cursor:grabbing}
#rdp button#rdMin{min-width:30px;height:28px;font-size:14px;background:#334155}
#rdTop #rdNow{flex:1;min-width:0}
#rdp.min{width:auto!important;right:auto!important;padding:6px 8px;gap:4px}
#rdSay:empty{display:none}
#rdp.min #rdNow,#rdp.min #rdSet,#rdp.min #rdRate,#rdp.min #rdGear,#rdp.min #rdStop,#rdp.min #rdUp,#rdp.min #rdPrev{display:none!important}
#rdp.min #rdSay:empty{display:none}
#rdp.min{flex-direction:row;align-items:center}
#rdp.min .row{flex-wrap:nowrap}
#rdp.moved{transform:none!important;right:auto!important;bottom:auto!important}
#rdWake{font-size:11px;color:#94a3b8;text-align:center}
#rdNow{text-align:center;font-size:12px;color:#99f6e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rdSay{text-align:center;font-size:13px;color:#fde68a;min-height:1em}
#rdQ{display:none}#rdQ.on{display:flex}
#rdQ button{background:#4f46e5;font-weight:700;font-size:15px}#rdQ button.sel{background:#a5b4fc;color:#1e1b4b}
#rdQ button.ok{background:#16a34a}#rdQ button.alt{background:#334155;font-weight:400;font-size:13px}
#rdSet{display:none}#rdSet.on{display:flex}
@media(max-width:760px){#rdp button{min-width:34px;padding:0 7px}.rd{font-size:17px;line-height:26px}#rdp{left:8px;right:8px;width:auto;transform:none;bottom:max(70px,calc(env(safe-area-inset-bottom) + 64px))}#rdp.moved:not(.min){width:calc(100vw - 16px)}#rdp select{max-width:130px}}
@media print{.rd,.rdt,#rdp{display:none!important}}
</style>`);

  /* ---------- text helpers ---------- */
  const clean = s => s
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ')
    .replace(/\be\.g\.,?/gi, 'for example,').replace(/\bi\.e\.,?/gi, 'that is,').replace(/\bvs\.?(?=\s)/gi, 'versus').replace(/\betc\./gi, 'and so on.')
    .replace(/≈\s*/g, 'about ').replace(/~(?=\d)/g, 'about ').replace(/×/g, ' times ').replace(/\s&\s|&amp;/g, ' and ').replace(/…/g, '')
    .replace(/\b(us|eu|apac|global|jp|au|ca)\.(?=[\s/),])/g, '$1 dot').replace(/\bw\/\s/g, 'with ')
    .replace(/\bKBs\b/g, 'knowledge bases').replace(/\bKB\b/g, 'knowledge base').replace(/\bFMs\b/g, 'foundation models').replace(/\bFM\b/g, 'foundation model')
    .replace(/\ban (foundation|knowledge)/gi, 'a $1').replace(/\bIaC\b/g, 'infrastructure as code').replace(/\bTTFT\b/g, 'time to first token').replace(/\bPOC\b/g, 'proof of concept')
    .replace(/\(\+\s*/g, '(plus ').replace(/([\w)])\s*\+\s*(?=[\w(])/g, '$1 plus ')
    .replace(/\band\/or\b/g, 'and or').replace(/\s*→\s*(then\s+)?/g, ', then ').replace(/[✔✓✘✗]/g, ' ')
    .replace(/≤/g, ' up to ').replace(/≥/g, ' at least ').replace(/\s<\s?/g, ' less than ').replace(/\s>\s?/g, ' more than ')
    .replace(/\{\{(\w+)\}\}/g, ' $1 ').replace(/\s\/\s|\b\/\b/g, ' or ').replace(/\s\+\s/g, ' plus ').replace(/\s=\s/g, ': ')
    .replace(/[_`|]/g, ' ').replace(/\s+/g, ' ').trim();
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const BLOCK = 'p,ul,ol,table,div,li,tr,h2,h3,h4,h5,pre';
  const isLeaf = el => !el.querySelector(BLOCK);
  function sentences(text) {
    const out = [];
    text.split(/(?<=[.!?;])\s+/).forEach(s => {
      s = s.trim(); if (!/\w/.test(s)) return;
      while (s.length > 200) { let c = s.lastIndexOf(',', 200); if (c < 60) c = s.lastIndexOf(' ', 200); if (c < 1) c = 200; out.push(s.slice(0, c + 1)); s = s.slice(c + 1).trim(); }
      if (s) out.push(s);
    });
    return out;
  }

  /* ---------- lesson builder: item → steps ---------- */
  // step types: say{text,el,after} · wait{ms} · think · quiz · reveal · rate
  const INTRO = {
    concept: ['Let\'s understand this.', 'Here\'s the idea.', 'First, the concept.'],
    remember: ['Remember this.', 'Note this down.', 'This one is worth remembering.'],
    rule: ['Here\'s the rule that picks the answer.', 'Now, the decision rule.'],
    trap: ['Careful. These are the traps.', 'Watch out for these traps.'],
    lab: ['Hands-on lab time. Here are the steps.', 'Let\'s practise this hands-on.'],
    pick: ['Now let\'s practise picking the answer.', 'Let\'s see how to pick the right option.'],
    check: ['Quick check.', 'Let\'s test you.', 'Time for a quick question.'],
    svc: ['Next service.', 'Let\'s look at this service.'], s: ['Next service.', 'Let\'s look at this service.'],
    c: ['Here\'s a concept.', 'Let\'s understand this.'], cmp: ['Let\'s compare.', 'Here\'s a comparison.'], mm: ['Here\'s a memory hook.', 'An easy way to remember this.'],
    d: ['Look at this diagram.', 'Picture this.'], dia: ['Look at this diagram.', 'Let\'s picture the big picture.'],
  };
  function say(S, text, el, after = 700) {
    const ss = sentences(clean(text));
    ss.forEach((t, i) => S.push({t: 'say', text: t, el, after: i === ss.length - 1 ? after : 320}));
  }
  const cellsOf = tr => [...tr.cells].filter(c => !c.classList.contains('sn'));
  const cellText = c => clean(c.textContent.trim().replace(/^[✓✔]$/, 'yes').replace(/^[✗✘]$/, 'no')).replace(/[.;,…]+$/, '');
  function tableSteps(S, table) {
    const rows = [...table.rows];
    const hasHead = rows[0] && rows[0].querySelector('th') && !rows[0].querySelector('td');
    const hr = hasHead ? cellsOf(rows[0]).map(c => clean(c.textContent).replace(/[.…:]+$/, '')) : null;
    const data = hasHead ? rows.slice(1) : rows;
    if (P.teach && data.length > 1) S.push({t: 'say', text: `A table with ${data.length} rows.`, el: table, after: 600});
    data.forEach((r, n) => {
      const c = cellsOf(r).map(cellText);
      c.forEach((x, j) => {
        if (!x) return;
        const label = hr && hr[j] ? hr[j] + ': ' : '';
        say(S, (j === 0 ? `Row ${n + 1}. ` : '') + label + x + '.', r, j === c.length - 1 ? 900 : 450);
      });
    });
    S.push({t: 'wait', ms: 500});
  }
  function walk(S, root) {
    if (isLeaf(root)) { say(S, root.textContent, root, 700); return; }
    let inline = '';
    const flush = () => { if (/\w/.test(inline)) say(S, inline, root, 600); inline = ''; };
    root.childNodes.forEach(n => {
      if (n.nodeType === 3) { inline += n.textContent; return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (n.classList.contains('dgw')) {
        const labels = [...n.querySelectorAll('text')].map(t => { const ts = t.querySelectorAll('tspan'); return clean(ts.length ? [...ts].map(x => x.textContent).join(' ') : t.textContent); }).filter(x => /\w/.test(x));
        const uniq = [...new Set(labels)].slice(0, 14);
        if (uniq.length) say(S, 'The diagram shows: ' + uniq.join(', ') + '.', n, 1000);
        return;
      }
      if (tag === 'PRE') { say(S, 'There is a code example on screen.', n, 700); return; }
      if (/^(BUTTON|INPUT|SCRIPT|STYLE|svg|SVG)$/.test(tag) || n.classList.contains('ctl')) return;
      if (!n.matches(BLOCK) && isLeaf(n)) { inline += n.textContent; return; }
      flush();
      if (tag === 'TABLE') {
        tableSteps(S, n);
      } else if (n.classList.contains('flow')) {
        say(S, 'The flow is: ' + [...n.querySelectorAll('span')].map(x => clean(x.textContent)).join(', then ') + '.', n, 1000);
      } else if (n.classList.contains('mn')) {
        say(S, (P.teach ? pick(['Key point: ', 'Remember: ', 'The memory hook: ']) : '') + n.textContent, n, 1300);
      } else if (n.classList.contains('ex')) {
        example(S, n);
      } else if (tag === 'UL' || tag === 'OL') {
        [...n.children].forEach(li => isLeaf(li) ? say(S, li.textContent, li, 650) : walk(S, li));
        S.push({t: 'wait', ms: 300});
      } else if (/^H\d$/.test(tag)) {
        say(S, n.textContent + '.', n, 600);
      } else walk(S, n);
    });
    flush();
  }
  function example(S, ex) {
    const item = ex.closest('.item'), qp = ex.querySelector('p'), lis = [...ex.querySelectorAll('.opts li')];
    const letter = li => li.querySelector('b').textContent.replace('.', '').trim();
    const optText = li => { const sp = li.querySelector('span'); return li.textContent.replace(sp ? sp.textContent : '', '').replace(/^\s*[A-E]\.\s*/, ''); };
    const right = lis.map((li, i) => li.classList.contains('right') ? i : -1).filter(i => i >= 0);
    if (P.teach) S.push({t: 'say', text: 'Let\'s try an example question.', el: qp, after: 700});
    say(S, qp.textContent.replace(/Worked example\.?/i, ''), qp, 900);
    lis.forEach(li => say(S, 'Option ' + letter(li) + ': ' + optText(li), li, 750));
    if (!P.ans) return;
    S.push({t: 'quiz', item, lis, right, letters: lis.map(letter)});
    S.push({t: 'reveal', item});
    lis.forEach(li => { const sp = li.querySelector('span'); if (sp) say(S, letter(li) + ': ' + sp.textContent, li, 800); });
  }
  function topicIntro(S, sec, idx) {
    const h = sec.querySelector('.th h2, .lh h2'), n = sec.querySelector('.th .n, .lh .num'), why = sec.querySelector('.miss,.intro,.lb > p.small'), q = sec.querySelector('.lh .q');
    const num = n && /\w/.test(n.textContent) ? (MM ? 'Layer ' : 'Topic ') + n.textContent.trim() + '. ' : '';
    S.push({t: 'say', text: (idx ? 'Next topic. ' : '') + num + clean(h ? h.textContent : '') + '.', el: h, after: 1100});
    if (q) say(S, 'The question it answers: ' + q.textContent, q, 1000);
    if (why && P.teach) say(S, why.textContent, why, 1200);
  }
  function lesson(el, newTopic, idx) {
    const S = [], kind = el.dataset.kind, sec = el.closest('section');
    if (newTopic && sec) topicIntro(S, sec, idx);
    if (MM) { mmLesson(el, S); S.push({t: 'wait', ms: 1100}); return S; }
    const h = el.querySelector('h3'), kl = el.querySelector('.kind');
    const ht = h ? clean(h.textContent) : '', kt = kl ? kl.textContent.trim() : '';
    if (P.teach && INTRO[kind]) S.push({t: 'say', text: pick(INTRO[kind]), el: kl || h, after: 450});
    else if (!P.teach && kt && kt !== ht) S.push({t: 'say', text: kt + '.', el: kl, after: 300});
    if (ht && ht !== kt && !/^self-check$/i.test(ht)) S.push({t: 'say', text: ht + '.', el: h, after: 900});
    const bd = el.querySelector('.bd'); if (bd) walk(S, bd);
    const ans = el.querySelector('.ans');
    if (ans && P.ans) {
      S.push({t: 'think', item: el});
      S.push({t: 'reveal', item: el});
      say(S, (P.teach ? 'Here\'s the answer. ' : 'Answer: ') + ans.textContent, ans, 900);
      if (P.teach) S.push({t: 'rate', item: el});
    }
    S.push({t: 'wait', ms: 1300});
    return S;
  }

  /* ---------- page mode ---------- */
  const MM = !!document.querySelector('main section.layer');            // mental-models page
  const UNIT = MM ? 'main .ladder, main .row, main .tip' : 'main .item';
  const isUnit = el => el && el.matches && el.matches(UNIT);

  /* mental-models lessons: ladder · scenario row · phrase · pair · drill card · tip */
  const txt = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('.ctl,.sn,button').forEach(x => x.remove()); return c.textContent.trim(); };
  function mmLesson(el, S) {
    const sn = el.querySelector('.sn'), n = sn ? sn.textContent.replace(/\D/g, '') : '';
    if (el.classList.contains('ladder')) {
      const t = el.querySelector('.t');
      if (P.teach) S.push({t: 'say', text: 'Let\'s start with the decision ladder.', el: t, after: 450});
      S.push({t: 'say', text: 'Ask these questions in order, and stop at the first yes.', el: t, after: 900});
      [...el.querySelectorAll('li')].forEach((li, i) => {
        const svc = li.querySelector('.svc'), qn = li.textContent.replace(svc ? svc.textContent : '', '').replace(/→/g, '');
        say(S, `Question ${i + 1}. ${qn}`, li, 700);
        if (svc) say(S, `If yes, pick: ${svc.textContent}.`, li, 1000);
      });
    } else if (el.tagName === 'TR') {
      const tbl = el.closest('table'), first = tbl && tbl.querySelector('tr.row') === el;
      if (first && P.teach) S.push({t: 'say', text: 'Now the scenario table. Each row gives the clue words, the pick, the reason, and the trap to avoid.', el: tbl.rows[0], after: 900});
      const get = c => { const x = el.querySelector('.' + c); return x ? clean(x.textContent).replace(/[.;,]+$/, '') : ''; };
      say(S, `Scenario ${n}. If the scenario says: ${get('cue')}.`, el.querySelector('.cue'), 800);
      say(S, `Pick: ${get('pick')}.`, el.querySelector('.pick'), 600);
      say(S, `Why: ${get('why')}.`, el.querySelector('.why'), 600);
      say(S, `Avoid: ${get('avoid')}.`, el.querySelector('.avoid'), 900);
    } else if (el.classList.contains('pair')) {
      const h = el.querySelector('h3');
      if (P.teach && n === '1') S.push({t: 'say', text: 'Now the confusable pairs. These are the distractors the exam loves.', el: h, after: 800});
      say(S, `Pair ${n}. ${txt(h)}.`, h, 800);
      el.querySelectorAll('.vs > div').forEach(d => { const b = d.querySelector('b'); say(S, (b ? b.textContent + ': ' + d.textContent.replace(b.textContent, '') : d.textContent), d, 700); });
      const r = el.querySelector('.rule'); if (r) say(S, 'The rule: ' + r.textContent, r, 1000);
    } else if (el.classList.contains('card')) {
      const tag = el.querySelector('.tag'), q = el.querySelector('p'), ans = el.querySelector('.ans');
      if (P.teach) S.push({t: 'say', text: pick(['Quick check.', 'Let\'s test you.', 'Your turn.']), el: tag, after: 450});
      if (tag) say(S, `Drill ${(q.textContent.match(/^\s*(\d+)/) || ['', ''])[1]}, on ${txt(tag)}.`, tag, 500);
      say(S, txt(q).replace(/^\s*\d+\.\s*/, ''), q, 900);
      if (ans && P.ans) {
        S.push({t: 'think', item: el}); S.push({t: 'reveal', item: el});
        const b = ans.querySelector('b'), no = ans.querySelector('.no');
        if (b) say(S, (P.teach ? 'Here\'s the answer. ' : 'Answer: ') + b.textContent, b, 700);
        const why = ans.textContent.replace(b ? b.textContent : '', '').replace(no ? no.textContent : '', '');
        if (/\w/.test(why)) say(S, why, ans, 700);
        if (no) say(S, 'Not: ' + no.textContent, no, 900);
        if (P.teach) S.push({t: 'rate', item: el});
      }
    } else if (el.classList.contains('tip')) {
      say(S, (P.teach ? 'And a final tip. ' : 'Tip. ') + txt(el), el, 1000);
    } else {                                                   // phrase rows
      const b = el.querySelector('b');
      if (P.teach && n === '1') S.push({t: 'say', text: 'Let\'s decode the common exam phrases.', el, after: 700});
      const rest = txt(el).replace(b ? b.textContent : '', '').replace(/^\s*→\s*/, '');
      say(S, `Phrase ${n}. ${b ? b.textContent : ''}`, el, 500);
      say(S, `It means: ${rest}`, el, 1000);
    }
  }

  /* ---------- player state ---------- */
  let queue = [], qi = 0, steps = [], si = 0, playing = false, gen = 0, timer = 0, tick = 0, voices = [], quiz = null, startFresh = true;
  const $ = id => document.getElementById(id);
  const visible = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (n.style && n.style.display === 'none') return false; return true; };
  const allItems = () => [...document.querySelectorAll(UNIT)].filter(visible);
  const status = t => { $('rdSay').textContent = t || ''; };

  function loadVoices() {
    voices = SS.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang));
    const sel = $('rdVoice'); if (!sel) return;
    const rank = v => (/natural|neural|premium|enhanced/i.test(v.name) ? 0 : /google|samantha|daniel|karen|serena|aria|jenny|guy/i.test(v.name) ? 1 : 2) + (v.localService ? 0 : .5);
    voices.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    sel.innerHTML = voices.map(v => `<option value="${v.voiceURI}">${v.name.replace(/Microsoft |Google /, '').slice(0, 30)} (${v.lang})</option>`).join('') || '<option>Default voice</option>';
    if (P.voice && voices.some(v => v.voiceURI === P.voice)) sel.value = P.voice;
  }
  function hl(el) {
    document.querySelectorAll('.rd-cur').forEach(x => x.classList.remove('rd-cur'));
    if (el && el !== queue[qi]) el.classList.add('rd-cur');
  }
  function markItem(el) {
    document.querySelectorAll('.reading').forEach(x => x.classList.remove('reading', 'quizzing'));
    hl(null);
    if (!el) return;
    el.classList.add('reading');
    const sec = el.closest('section'); if (sec) sec.classList.remove('collapsed');
    el.scrollIntoView({behavior: 'smooth', block: 'center'});
    const sh = sec && sec.querySelector('.th h2, .lh h2');
    const lab = MM ? (el.classList.contains('ladder') ? 'Decision ladder' : el.classList.contains('tip') ? 'Tip' : (el.querySelector('.cue, h3, b, p') || el).textContent)
      : (el.querySelector('h3') || el).textContent;
    $('rdNow').textContent = '🔊 ' + (sh ? sh.textContent.split(':')[0] + ' · ' : '') + lab.trim().slice(0, 90) + `  (${qi + 1}/${queue.length})`;
  }
  const scale = ms => Math.round(ms * (P.teach ? 1 : 0.45) / Math.max(0.75, P.rate));
  function speak(text, my, done) {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = P.rate; u.lang = 'en-US';
    const v = voices.find(x => x.voiceURI === P.voice) || voices[0]; if (v) { u.voice = v; u.lang = v.lang; }
    u.onend = () => { if (my === gen && playing) done(); };
    u.onerror = e => { if (my === gen && playing && e.error !== 'interrupted' && e.error !== 'canceled') done(); };
    SS.speak(u);
  }
  const later = (ms, my, fn) => { clearTimeout(timer); timer = setTimeout(() => { if (my === gen && playing) fn(); }, ms); };
  const next = () => { si++; run(); };
  function countdown(sec, my, label, fn) {
    clearInterval(tick); let left = sec;
    status(`${label} ${left}`);
    tick = setInterval(() => {
      if (my !== gen || !playing) { clearInterval(tick); return; }
      left--; status(left > 0 ? `${label} ${left}` : '');
      if (left <= 0) { clearInterval(tick); fn(); }
    }, 1000);
  }
  function qButtons(html) { $('rdQ').innerHTML = html; $('rdQ').classList.toggle('on', !!html); }

  function run() {
    clearTimeout(timer); clearInterval(tick);
    if (!playing) return;
    if (si >= steps.length) { nextItem(true); return; }
    const my = ++gen, s = steps[si];
    if (s.t === 'say') {
      hl(s.el);
      speak(s.text, my, () => later(scale(s.after), my, next));
    } else if (s.t === 'wait') {
      later(scale(s.ms), my, next);
    } else if (s.t === 'reveal') {
      s.item.classList.add('open'); s.item.classList.remove('quizzing');
      const b = s.item.querySelector('.reveal, .show'); if (b) b.textContent = 'Hide answer';
      next();
    } else if (s.t === 'think') {
      hl(null);
      if (!P.teach) { later(2500, my, next); return; }
      qButtons(`<button class="ok" data-a="reveal">👀 Reveal answer</button>`);
      speak(pick(['Think about it. Answer in your head.', 'Take a moment and think.', 'What would you answer?']) + (P.wait ? ' Tap reveal when you\'re ready.' : ''), my, () => {
        if (P.wait) status('🤔 Your turn. Tap “Reveal answer” when ready');
        else countdown(P.think, my, '🤔 Think…', () => { qButtons(''); next(); });
      });
    } else if (s.t === 'quiz') {
      hl(null);
      if (!P.teach) { later(2500, my, () => { steps.splice(si + 1, 0, {t: 'say', text: 'Answer: ' + s.right.map(i => s.letters[i]).join(' and ') + '.', after: 700}); next(); }); return; }
      quiz = {s, chosen: []};
      s.item.classList.add('quizzing');
      const many = s.right.length;
      qButtons(s.letters.map((L, i) => `<button data-q="${i}">${L}</button>`).join('') + `<button class="alt" data-a="skip">Show me</button>`);
      speak(many > 1 ? `Which ${many} options would you pick?` : pick(['Which option would you pick?', 'Which one is right?', 'What\'s your answer?']), my, () => {
        if (P.wait) status(`🤔 Tap ${many > 1 ? many + ' letters' : 'a letter'}, here or on the card`);
        else countdown(Math.round(P.think * 1.5), my, '🤔 Pick…', () => answerQuiz(null));
      });
    } else if (s.t === 'rate') {
      if (!P.wait) { next(); return; }
      qButtons(`<button class="ok" data-a="got">👍 Got it</button><button data-a="again" style="background:#b45309">🔁 Revisit</button><button class="alt" data-a="skip2">Skip</button>`);
      speak('Did you get it?', my, () => status('Tick ✓ if you got it, or star it to revisit'));
    }
  }
  function answerQuiz(choice) {
    if (!quiz) return;
    const {s} = quiz, many = s.right.length;
    if (choice !== null) {
      if (choice < 0 || quiz.chosen.includes(choice)) return;
      quiz.chosen.push(choice);
      s.lis[choice].classList.add('rd-pick');
      const qb = $('rdQ').querySelector(`[data-q="${choice}"]`); if (qb) qb.classList.add('sel');
      if (quiz.chosen.length < many) { status(`Pick ${many - quiz.chosen.length} more`); return; }
    }
    const ch = quiz.chosen, ans = s.right.map(i => s.letters[i]).join(' and ');
    const ok = choice !== null && ch.length === many && ch.every(i => s.right.includes(i));
    const msg = choice === null ? `The answer is ${ans}. Here's why.`
      : ok ? pick(['Correct! Well done.', 'Yes, that\'s right!', 'Spot on.']) + ` It's ${ans}. Here's why.`
      : `Not quite. You chose ${ch.map(i => s.letters[i]).join(' and ')}. The answer is ${ans}. Let's see why.`;
    s.lis.forEach(li => li.classList.remove('rd-pick'));
    quiz = null; qButtons(''); status(choice === null ? '' : ok ? '✅ Correct' : '❌ Not quite');
    steps.splice(si + 1, 0, {t: 'say', text: msg, after: 700});
    gen++; SS.cancel(); clearInterval(tick);
    if (!playing) { playing = true; setBtn(); }
    next();
  }
  function loadItem(i) {
    qi = i; const el = queue[qi];
    if (!el) { finish(); return false; }
    const prev = queue[qi - 1];
    const newTopic = startFresh || !prev || prev.closest('section') !== el.closest('section');
    steps = lesson(el, newTopic, startFresh ? 0 : 1); startFresh = false; si = 0; quiz = null; qButtons(''); status('');
    markItem(el); return true;
  }
  function nextItem(auto) {
    const cur = queue[qi], nxt = queue[qi + 1];
    if (!nxt || (auto && !P.cont && cur && nxt.closest('section') !== cur.closest('section'))) { finish(); return; }
    SS.cancel(); if (loadItem(qi + 1)) run();
  }
  function finish() {
    if (playing && P.teach) {
      const my = ++gen; status('');
      speak(pick(['That\'s the end. Great work!', 'All done for now. Nice work.']), my, stop);
    } else stop();
  }
  function start(list, i = 0) {
    if (!list.length) return;
    SS.cancel(); gen++;
    queue = list; playing = true; startFresh = true; wakeOn();
    $('rdp').classList.add('on'); document.body.classList.add('rd-on');
    setBtn(); if (loadItem(i)) run();
  }
  /* keep the screen on while reading (Screen Wake Lock API: Safari 16.4+, Chrome, Edge) */
  let wake = null;
  async function wakeOn() {
    if (!('wakeLock' in navigator) || wake || document.visibilityState !== 'visible') { wakeNote(); return; }
    try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; wakeNote(); }); } catch (e) { wake = null; }
    wakeNote();
  }
  function wakeOff() { if (wake) { wake.release().catch(() => {}); wake = null; } wakeNote(); }
  function wakeNote() {
    const w = $('rdWake'); if (!w) return;
    w.textContent = !('wakeLock' in navigator) ? '⚠️ This browser can\'t keep the screen on. Set Auto-Lock to Never while listening.'
      : wake ? '☀️ Screen stays on while reading' : '';
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && playing) {
      wakeOn();
      // the browser may have dropped speech while hidden: restart the current line
      if (!SS.speaking && steps[si] && (steps[si].t === 'say' || steps[si].t === 'wait')) { gen++; SS.cancel(); run(); }
    }
  });
  function pause() { wakeOff(); playing = false; gen++; clearTimeout(timer); clearInterval(tick); SS.cancel(); setBtn(); status('⏸ Paused'); }
  function resume() { if (!queue.length) { readFromTop(); return; } playing = true; wakeOn(); setBtn(); status(''); run(); }
  function stop() {
    wakeOff(); playing = false; gen++; clearTimeout(timer); clearInterval(tick); SS.cancel(); queue = []; steps = []; quiz = null;
    markItem(null); qButtons(''); status(''); setBtn(); $('rdp').classList.remove('on'); document.body.classList.remove('rd-on');
  }
  const setBtn = () => { const b = $('rdPlay'); if (b) b.textContent = playing ? '⏸' : '▶'; };
  function readFromTop() {
    const list = allItems();
    const i = list.findIndex(el => { const r = el.getBoundingClientRect(); return r.bottom > 80 && r.height > 0; });
    start(list, Math.max(0, i));
  }
  function jump(d) {
    if (!queue.length) return;
    const t = d < 0 ? (si > 3 ? qi : Math.max(0, qi - 1)) : qi + 1;
    if (!queue[t]) return;
    SS.cancel(); gen++; clearTimeout(timer); clearInterval(tick);
    if (loadItem(t) && playing) run();
  }
  function goStep(k) {
    if (k < 0 || k >= steps.length) return;
    SS.cancel(); gen++; clearTimeout(timer); clearInterval(tick);
    si = k; quiz = null; qButtons(''); status('');
    if (playing) run(); else if (steps[k].t === 'say') hl(steps[k].el);
  }
  const elAt = k => { for (; k >= 0; k--) if (steps[k] && steps[k].t === 'say') return steps[k].el; return null; };
  function groupStart(k) { const e = steps[k].el; while (k > 0 && steps[k - 1].t === 'say' && steps[k - 1].el === e) k--; return k; }
  function lineJump(d) {
    if (!queue.length || !steps.length) return;
    const cur = elAt(Math.min(si, steps.length - 1));
    if (d > 0) {
      let k = si + 1;
      while (k < steps.length && !((steps[k].t === 'say' && steps[k].el !== cur) || /^(quiz|think|rate)$/.test(steps[k].t))) k++;
      if (k >= steps.length) { jump(1); return; }
      goStep(k);
    } else {
      let k = Math.min(si, steps.length - 1);
      while (k > 0 && steps[k].t !== 'say') k--;
      const g = steps[k].t === 'say' ? groupStart(k) : 0;
      if (si - g > 1 && steps[k].el === cur) { goStep(g); return; }   // mid-line → restart this line
      let p = g - 1;
      while (p >= 0 && steps[p].t !== 'say') p--;
      if (p < 0) { goStep(0); return; }
      goStep(groupStart(p));
    }
  }
  function relesson() { if (!queue[qi]) return; const was = playing; pause(); steps = lesson(queue[qi], false, 1); si = 0; if (was) resume(); }

  /* ---------- UI ---------- */
  document.body.insertAdjacentHTML('beforeend', `<div id="rdp" role="region" aria-label="Read aloud player">
<div id="rdTop"><span id="rdGrip" title="Drag to move">⠿</span><div id="rdNow"></div><button id="rdMin" title="Minimise / expand">▁</button></div><div id="rdSay" aria-live="polite"></div>
<div class="row" id="rdQ"></div>
<div class="row">
<button id="rdPrev" title="Previous card (Alt+←)">⏮</button><button id="rdPlay" title="Play / pause (Alt+R)">▶</button><button id="rdNext" title="Next card (Alt+→)">⏭</button><button id="rdStop" title="Stop (Esc)">⏹</button>
<button id="rdUp" title="Previous line / table row (Alt+↑)">⤴ line</button><button id="rdDown" title="Next line / table row (Alt+↓)">line ⤵</button>
<select id="rdRate" title="Speed">${[0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map(r => `<option value="${r}">${r}×</option>`).join('')}</select>
<button id="rdGear" title="Settings">⚙️</button>
</div>
<div class="row" id="rdSet">
<select id="rdVoice" title="Voice"></select>
<label title="Teacher phrases, longer pauses, questions and feedback"><input type="checkbox" id="rdTeach"> 🧑‍🏫 teacher</label>
<label title="Wait until I answer / tap Reveal (otherwise a countdown)"><input type="checkbox" id="rdWait"> ⏳ wait for me</label>
<label title="Countdown when not waiting">think <select id="rdThink">${[3, 5, 6, 8, 12].map(s => `<option value="${s}">${s}s</option>`).join('')}</select></label>
<label title="Read self-check answers and quiz examples"><input type="checkbox" id="rdAns"> answers</label>
<label title="Keep going into the next topic"><input type="checkbox" id="rdCont"> next topic</label>
<div id="rdWake"></div>
</div>
</div>`);
  $('rdRate').value = String(P.rate); $('rdThink').value = String(P.think);
  $('rdCont').checked = P.cont; $('rdAns').checked = P.ans; $('rdTeach').checked = P.teach; $('rdWait').checked = P.wait;
  $('rdPlay').onclick = () => playing ? pause() : resume();
  $('rdStop').onclick = stop;
  $('rdNext').onclick = () => jump(1);
  $('rdPrev').onclick = () => jump(-1);
  $('rdUp').onclick = () => lineJump(-1);
  $('rdDown').onclick = () => lineJump(1);
  $('rdGear').onclick = () => $('rdSet').classList.toggle('on');
  const restartSay = () => { if (playing && steps[si] && steps[si].t === 'say') { gen++; SS.cancel(); run(); } };
  $('rdRate').onchange = e => { P.rate = +e.target.value; saveP(); restartSay(); };
  $('rdVoice').onchange = e => { P.voice = e.target.value; saveP(); restartSay(); };
  $('rdThink').onchange = e => { P.think = +e.target.value; saveP(); };
  $('rdCont').onchange = e => { P.cont = e.target.checked; saveP(); };
  $('rdWait').onchange = e => { P.wait = e.target.checked; saveP(); };
  $('rdTeach').onchange = e => { P.teach = e.target.checked; saveP(); relesson(); };
  $('rdAns').onchange = e => { P.ans = e.target.checked; saveP(); relesson(); };
  $('rdQ').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q !== undefined) { answerQuiz(+b.dataset.q); return; }
    const a = b.dataset.a, item = queue[qi];
    if (a === 'skip') { answerQuiz(null); return; }
    qButtons(''); status(''); gen++; SS.cancel(); clearInterval(tick);
    if (!playing) { playing = true; setBtn(); }
    if (a === 'got' && item) { const cb = item.querySelector('.done, .mem'); if (cb && !cb.checked) cb.click(); steps.splice(si + 1, 0, {t: 'say', text: pick(['Great.', 'Nice.', 'Good job.']), after: 500}); }
    if (a === 'again' && item) { const st = item.querySelector('.stars b[data-n="2"], .flag'); if (st && !st.classList.contains('on')) st.click(); steps.splice(si + 1, 0, {t: 'say', text: MM ? 'Okay, I\'ve flagged it for revision.' : 'Okay, I\'ve starred it for revision.', after: 500}); }
    next();
  });
  loadVoices(); if (SS.onvoiceschanged !== undefined) SS.onvoiceschanged = loadVoices;

  // minimise + drag the player
  const rdp = $('rdp');
  function clampPos() {
    if (!rdp.classList.contains('moved')) return;
    const r = rdp.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const x = Math.min(Math.max(4, r.left), Math.max(4, W - r.width - 4)), y = Math.min(Math.max(4, r.top), Math.max(4, H - r.height - 4));
    rdp.style.left = x + 'px'; rdp.style.top = y + 'px';
  }
  function setMin(m) { P.min = m; saveP(); rdp.classList.toggle('min', m); $('rdMin').textContent = m ? '⤢' : '▁'; requestAnimationFrame(clampPos); }
  $('rdMin').onclick = () => setMin(!P.min);
  setMin(!!P.min);
  if (P.pos) { rdp.classList.add('moved'); rdp.style.left = P.pos[0] + 'px'; rdp.style.top = P.pos[1] + 'px'; }
  let drag = null;
  $('rdGrip').addEventListener('pointerdown', e => {
    const r = rdp.getBoundingClientRect();
    drag = {dx: e.clientX - r.left, dy: e.clientY - r.top};
    rdp.classList.add('moved'); rdp.style.left = r.left + 'px'; rdp.style.top = r.top + 'px';
    e.target.setPointerCapture(e.pointerId); e.preventDefault();
  });
  $('rdGrip').addEventListener('pointermove', e => {
    if (!drag) return;
    rdp.style.left = (e.clientX - drag.dx) + 'px'; rdp.style.top = (e.clientY - drag.dy) + 'px'; clampPos();
  });
  const endDrag = () => { if (!drag) return; drag = null; clampPos(); P.pos = [parseFloat(rdp.style.left), parseFloat(rdp.style.top)]; saveP(); };
  $('rdGrip').addEventListener('pointerup', endDrag); $('rdGrip').addEventListener('pointercancel', endDrag);
  $('rdGrip').addEventListener('dblclick', () => { P.pos = null; saveP(); rdp.classList.remove('moved'); rdp.style.left = rdp.style.top = ''; });
  addEventListener('resize', clampPos);

  // # column on every table inside a card
  document.querySelectorAll('.item table').forEach(t => {
    if (t.querySelector('.sn')) return;
    let n = 0;
    [...t.rows].forEach((r, i) => {
      const head = i === 0 && r.querySelector('th') && !r.querySelector('td');
      const c = document.createElement(head ? 'th' : 'td'); c.className = 'sn'; c.textContent = head ? '#' : String(++n);
      r.insertBefore(c, r.firstChild);
    });
  });
  document.querySelectorAll('.item').forEach(el => {
    if (el.dataset.orig === undefined) return;
    const bd = el.querySelector('.bd'), h = el.querySelector('h3');
    if (bd && h) el.dataset.orig = bd.innerHTML + '\u0000' + h.innerHTML;
  });
  // 🔊 Read button in the filter bar
  const bar = document.querySelector('.bar');
  if (bar) {
    const b = document.createElement('button'); b.className = 'tool'; b.id = 'rdAll'; b.textContent = '🔊 Read';
    b.title = 'Read aloud from the first card on screen (follows the current filters)';
    const anchor = bar.querySelector('.prog'); anchor ? bar.insertBefore(b, anchor) : bar.appendChild(b);
    b.onclick = readFromTop;
  }
  // 🔊 per card + per topic
  document.querySelectorAll(UNIT).forEach(el => {
    const ctl = el.querySelector('.ctl'); if (!ctl) return;
    const b = document.createElement('button'); b.className = 'rd'; b.textContent = '🔊'; b.title = 'Read this aloud (then continue)';
    ctl.insertBefore(b, ctl.firstChild);
    if (MM && el.dataset.orig !== undefined) el.dataset.orig = el.innerHTML;
  });
  document.querySelectorAll('section.topic > .th, main section > .lh').forEach(th => {
    const b = document.createElement('button'); b.className = 'rdt'; b.textContent = '🔊 Read topic'; b.title = 'Read this topic aloud';
    const h2 = th.querySelector('h2'); h2 && h2.nextSibling ? th.insertBefore(b, h2.nextSibling) : th.appendChild(b);
  });
  // capture phase: 🔊 buttons and quiz taps on the card shouldn't trigger the page's own handlers
  document.addEventListener('click', e => {
    const t = e.target;
    if (quiz && t.closest('.item.quizzing .opts li')) {
      e.stopPropagation(); e.preventDefault();
      answerQuiz(quiz.s.lis.indexOf(t.closest('li'))); return;
    }
    const cur = queue[qi];
    if (cur && cur.contains(t) && !t.closest('.ctl,button,input,label,a,.opts')) {
      for (let n = t; n && n !== cur; n = n.parentElement) {
        const k = steps.findIndex(s => s.t === 'say' && s.el === n);
        if (k >= 0) { e.stopPropagation(); e.preventDefault(); if (!playing) { playing = true; setBtn(); } goStep(groupStart(k)); return; }
      }
    }
    if (t.classList.contains('rd')) {
      e.stopPropagation(); e.preventDefault();
      const list = allItems(), el = t.closest(UNIT.replace(/main /g, ''));
      if (playing && queue[qi] === el) { pause(); return; }
      start(list, Math.max(0, list.indexOf(el)));
    } else if (t.classList.contains('rdt')) {
      e.stopPropagation(); e.preventDefault();
      const sec = t.closest('section'); sec.classList.remove('collapsed');
      const list = allItems(), first = list.findIndex(x => sec.contains(x));
      if (first >= 0) start(list, first);
    }
  }, true);
  // keyboard: Alt+R play/pause, Alt+→/← next/previous card, Esc stop, A–E answer a quiz
  document.addEventListener('keydown', e => {
    if (e.target.matches && e.target.matches('input[type=search],input[type=text],textarea')) return;
    if (e.altKey && e.key.toLowerCase() === 'r') { e.preventDefault(); playing ? pause() : resume(); }
    else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); jump(1); }
    else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); jump(-1); }
    else if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); lineJump(-1); }
    else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); lineJump(1); }
    else if (e.key === 'Escape' && queue.length) stop();
    else if (quiz && /^[a-e]$/i.test(e.key)) { const i = quiz.s.letters.indexOf(e.key.toUpperCase()); if (i >= 0) answerQuiz(i); }
  });
  window.addEventListener('beforeunload', () => SS.cancel());
  window.AIPReader = {lesson};      // for testing
})();
