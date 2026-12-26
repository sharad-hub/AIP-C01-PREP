/* =============================================================================================
   READ ALOUD — uses the browser's built-in speech (Web Speech API). No server, no cost.
   Works with pages that render cards as .item inside section.topic (header .th).
   Adds: 🔊 per card, 🔊 per topic, "🔊 Read" in the filter bar, and a floating player
   (prev / play-pause / next / stop, speed, voice, continue to next topic).
   ============================================================================================= */
(() => {
  const SS = window.speechSynthesis;
  if (!SS || !window.SpeechSynthesisUtterance) return;
  const PKEY = 'aip_reader_prefs';
  let P = {rate: 1, voice: '', cont: true, ans: true};
  try { P = {...P, ...JSON.parse(localStorage.getItem(PKEY))}; } catch (e) {}
  const saveP = () => localStorage.setItem(PKEY, JSON.stringify(P));

  /* ---------- styles ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
.rd,.rdt{border:1px solid var(--line,#e2e8f0);background:#fff;border-radius:7px;font-size:14px;line-height:22px;padding:0 6px;cursor:pointer}
.rdt{font-size:.8em;line-height:20px;padding:1px 8px;border-radius:999px;white-space:nowrap}
.rd:hover,.rdt:hover{background:#f0fdfa;border-color:#5eead4}
.item.reading{outline:3px solid #14b8a6;outline-offset:2px;background:#f0fdfa!important}
#rdp{position:fixed;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));z-index:40;display:none;
 align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;max-width:min(96vw,680px);padding:7px 10px;border-radius:14px;
 background:#0f172a;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:13px}
#rdp.on{display:flex}
#rdp button{border:0;background:#1e293b;color:#fff;border-radius:9px;min-width:38px;height:34px;font-size:16px;cursor:pointer}
#rdp button#rdPlay{background:#14b8a6;min-width:46px}
#rdp select{background:#1e293b;color:#fff;border:1px solid #334155;border-radius:8px;height:32px;max-width:150px;font-size:12px}
#rdp label{display:flex;align-items:center;gap:3px;font-size:12px;white-space:nowrap}
#rdNow{flex:1 1 100%;text-align:center;font-size:12px;color:#99f6e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:760px){.rd{font-size:17px;line-height:26px}#rdp{left:8px;right:8px;transform:none;max-width:none;bottom:max(70px,calc(env(safe-area-inset-bottom) + 64px))}#rdp select{max-width:110px}}
@media print{.rd,.rdt,#rdp{display:none!important}}
</style>`);

  /* ---------- text extraction ---------- */
  const PAUSE = '\u0001';                       // marker → short silence (think time)
  const clean = s => s
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ')
    .replace(/\s*→\s*/g, ', then ').replace(/[✔✓]/g, ' ').replace(/[✘✗]/g, ' ')
    .replace(/[≤]/g, ' up to ').replace(/[≥]/g, ' at least ').replace(/</g, ' less than ').replace(/>/g, ' more than ')
    .replace(/\{\{(\w+)\}\}/g, ' $1 ').replace(/\s\/\s|\b\/\b/g, ' or ').replace(/\s\+\s/g, ' plus ').replace(/\s=\s/g, ' set to ').replace(/[_`|]/g, ' ').replace(/\s+/g, ' ').trim();

  function blockText(root) {
    const out = [];
    const walk = n => {
      if (n.nodeType === 3) { out.push(n.textContent); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (/^(BUTTON|INPUT|SCRIPT|STYLE|SVG)$/.test(tag) || n.classList.contains('ctl')) return;
      if (tag === 'TABLE') {
        const cell = c => clean(c.textContent.trim().replace(/^[✓✔]$/, 'yes').replace(/^[✗✘]$/, 'no'));
        const rows = [...n.rows], hr = rows[0] && rows[0].querySelector('th') && !rows[0].querySelector('td') ? [...rows[0].cells].map(cell) : null;
        rows.forEach((r, i) => {
          if (hr && i === 0) return;                                   // header row is used as labels instead
          const c = [...r.cells].map(cell);
          if (c.length < 2) { out.push(' ' + c.join('') + '. '); return; }
          const rest = hr && c.length >= 3 ? c.slice(1).map((x, j) => (hr[j + 1] ? hr[j + 1] + ', ' : '') + x).join('; ') : c.slice(1).join('; ');
          out.push(' ' + (c[0] ? c[0] + ': ' : '') + rest + '. ');
        });
        return;
      }
      if (n.classList && n.classList.contains('flow')) {
        out.push(' ' + [...n.querySelectorAll('span')].map(x => clean(x.textContent)).join(', then ') + '. ');
        return;
      }
      const blockish = /^(P|LI|DIV|H\d|TR|UL|OL|BR)$/.test(tag);
      if (blockish) out.push(' ');
      n.childNodes.forEach(walk);
      if (blockish && tag !== 'BR') out.push('. ');
    };
    walk(root);
    return out.join('');
  }

  function itemText(el) {
    const kind = el.querySelector('.kind'), h = el.querySelector('h3');
    const kt = kind ? kind.textContent.trim() : '', ht = h ? h.textContent.trim() : '';
    let t = (kt ? kt + '. ' : '') + (ht && ht !== kt ? ht + '. ' : '');
    const bd = el.querySelector('.bd');
    if (el.dataset.kind === 'pick' && bd) {
      const c = bd.cloneNode(true), ex = c.querySelector('.ex');
      if (ex) ex.remove();
      t += blockText(c);
      const ex0 = bd.querySelector('.ex');
      if (ex0) {
        t += ' Worked example. ' + clean(ex0.querySelector('p').textContent.replace(/Worked example\.?/i, '')) + '. ';
        const li = [...ex0.querySelectorAll('.opts li')];
        li.forEach(x => { const sp = x.querySelector('span'); t += 'Option ' + clean(x.textContent.replace(sp ? sp.textContent : '', '')) + '. '; });
        if (P.ans) {
          t += PAUSE + ' Answer: ' + li.filter(x => x.classList.contains('right')).map(x => x.querySelector('b').textContent.replace('.', '')).join(' and ') + '. ';
          li.forEach(x => { const sp = x.querySelector('span'); if (sp) t += x.querySelector('b').textContent + ' ' + clean(sp.textContent) + '. '; });
        }
      }
    } else if (bd) t += blockText(bd);
    const ans = el.querySelector('.ans');
    if (ans && P.ans) t += PAUSE + ' Answer: ' + blockText(ans);
    return clean(t.replace(/\.\s*(\.\s*)+/g, '. ').replace(/:\s*\./g, ':')).replace(/\s+\./g, '.');
  }

  function chunks(text) {
    const res = [];
    text.split(PAUSE).forEach((part, pi) => {
      if (pi > 0) res.push(PAUSE);
      const sents = part.match(/[^.!?;]+[.!?;]*/g) || [];
      let cur = '';
      sents.forEach(s => {
        s = s.trim(); if (!s) return;
        while (s.length > 220) {                       // split very long sentences at a comma/space
          let cut = s.lastIndexOf(',', 220); if (cut < 80) cut = s.lastIndexOf(' ', 220); if (cut < 1) cut = 220;
          if (cur) { res.push(cur); cur = ''; }
          res.push(s.slice(0, cut + 1)); s = s.slice(cut + 1).trim();
        }
        if ((cur + ' ' + s).length > 220) { if (cur) res.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s;
      });
      if (cur) res.push(cur);
    });
    return res.filter(x => x === PAUSE || /\w/.test(x));
  }

  /* ---------- player state ---------- */
  let queue = [], qi = 0, parts = [], pi = 0, playing = false, gen = 0, timer = 0, voices = [];
  const visible = el => el.style.display !== 'none' && (!el.closest('section') || el.closest('section').style.display !== 'none');
  const allItems = () => [...document.querySelectorAll('.item')].filter(visible);

  function loadVoices() {
    voices = SS.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang));
    const sel = document.getElementById('rdVoice'); if (!sel) return;
    const rank = v => (/natural|neural|premium|enhanced/i.test(v.name) ? 0 : /google|samantha|daniel|karen|serena|aria|jenny|guy/i.test(v.name) ? 1 : 2) + (v.localService ? 0 : .5);
    voices.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    sel.innerHTML = voices.map(v => `<option value="${v.voiceURI}">${v.name.replace(/Microsoft |Google /, '').slice(0, 28)} (${v.lang})</option>`).join('') || '<option>Default voice</option>';
    if (P.voice && voices.some(v => v.voiceURI === P.voice)) sel.value = P.voice;
  }

  function mark(el) {
    document.querySelectorAll('.item.reading').forEach(x => x.classList.remove('reading'));
    if (!el) return;
    el.classList.add('reading');
    const sec = el.closest('section'); if (sec) sec.classList.remove('collapsed');
    el.scrollIntoView({behavior: 'smooth', block: 'center'});
    const h = el.querySelector('h3'), sec2 = el.closest('section'), sh = sec2 && sec2.querySelector('.th h2');
    document.getElementById('rdNow').textContent = '🔊 ' + (sh ? sh.textContent.split(':')[0] + ' · ' : '') + (h ? h.textContent : '') + `  (${qi + 1}/${queue.length})`;
  }

  function speakPart() {
    clearTimeout(timer);
    if (!playing) return;
    if (pi >= parts.length) { nextItem(true); return; }
    const my = ++gen, txt = parts[pi];
    if (txt === PAUSE) { timer = setTimeout(() => { if (my === gen) { pi++; speakPart(); } }, 2500); return; }
    const u = new SpeechSynthesisUtterance(txt);
    u.rate = P.rate; u.lang = 'en-US';
    const v = voices.find(x => x.voiceURI === P.voice) || voices[0]; if (v) { u.voice = v; u.lang = v.lang; }
    u.onend = () => { if (my === gen && playing) { pi++; speakPart(); } };
    u.onerror = e => { if (my === gen && playing && e.error !== 'interrupted' && e.error !== 'canceled') { pi++; speakPart(); } };
    SS.speak(u);
  }

  function loadItem(i) {
    qi = i; const el = queue[qi];
    if (!el) { stop(); return; }
    parts = chunks(itemText(el)); pi = 0; mark(el);
  }

  function nextItem(auto) {
    const cur = queue[qi], nxt = queue[qi + 1];
    if (!nxt || (auto && !P.cont && cur && nxt.closest('section') !== cur.closest('section'))) { stop(); return; }
    SS.cancel(); loadItem(qi + 1); speakPart();
  }
  function prevItem() { SS.cancel(); loadItem(Math.max(0, pi > 1 ? qi : qi - 1)); if (playing) speakPart(); }

  function start(list, i = 0) {
    if (!list.length) return;
    SS.cancel(); gen++;
    queue = list; playing = true;
    document.getElementById('rdp').classList.add('on');
    setBtn(); loadItem(i); speakPart();
  }
  function pause() { playing = false; gen++; clearTimeout(timer); SS.cancel(); setBtn(); }
  function resume() { if (!queue.length) { readFromTop(); return; } playing = true; setBtn(); speakPart(); }
  function stop() {
    playing = false; gen++; clearTimeout(timer); SS.cancel(); queue = []; parts = [];
    mark(null); setBtn(); document.getElementById('rdp').classList.remove('on');
  }
  const setBtn = () => { const b = document.getElementById('rdPlay'); if (b) b.textContent = playing ? '⏸' : '▶'; };

  function readFromTop() {
    const list = allItems();
    // start at the first card that is on screen (so "Read" continues where you are)
    let i = list.findIndex(el => { const r = el.getBoundingClientRect(); return r.bottom > 80 && r.height > 0; });
    start(list, Math.max(0, i));
  }

  /* ---------- UI ---------- */
  document.body.insertAdjacentHTML('beforeend', `<div id="rdp" role="region" aria-label="Read aloud player">
<div id="rdNow"></div>
<button id="rdPrev" title="Previous card">⏮</button><button id="rdPlay" title="Play / pause">▶</button><button id="rdNext" title="Next card">⏭</button><button id="rdStop" title="Stop">⏹</button>
<select id="rdRate" title="Speed">${[0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2].map(r => `<option value="${r}">${r}×</option>`).join('')}</select>
<select id="rdVoice" title="Voice"></select>
<label title="Keep reading into the next topic"><input type="checkbox" id="rdCont"> next topic</label>
<label title="Read self-check answers (after a 2-second pause)"><input type="checkbox" id="rdAns"> answers</label>
</div>`);
  const $ = id => document.getElementById(id);
  $('rdRate').value = String(P.rate); $('rdCont').checked = P.cont; $('rdAns').checked = P.ans;
  $('rdPlay').onclick = () => playing ? pause() : resume();
  $('rdStop').onclick = stop;
  $('rdNext').onclick = () => { if (!queue[qi + 1]) return; SS.cancel(); gen++; clearTimeout(timer); loadItem(qi + 1); if (playing) speakPart(); };
  $('rdPrev').onclick = () => { if (queue.length) prevItem(); };
  $('rdRate').onchange = e => { P.rate = +e.target.value; saveP(); if (playing) { SS.cancel(); speakPart(); } };
  $('rdVoice').onchange = e => { P.voice = e.target.value; saveP(); if (playing) { SS.cancel(); speakPart(); } };
  $('rdCont').onchange = e => { P.cont = e.target.checked; saveP(); };
  $('rdAns').onchange = e => { P.ans = e.target.checked; saveP(); if (queue[qi]) { const was = playing; pause(); parts = chunks(itemText(queue[qi])); pi = 0; if (was) resume(); } };
  loadVoices(); if (SS.onvoiceschanged !== undefined) SS.onvoiceschanged = loadVoices;

  // 🔊 Read button in the filter bar
  const bar = document.querySelector('.bar');
  if (bar) {
    const b = document.createElement('button'); b.className = 'tool'; b.id = 'rdAll'; b.textContent = '🔊 Read';
    b.title = 'Read aloud from the first card on screen (follows the current filters)';
    const anchor = bar.querySelector('.prog'); anchor ? bar.insertBefore(b, anchor) : bar.appendChild(b);
    b.onclick = readFromTop;
  }
  // 🔊 per card + per topic
  document.querySelectorAll('.item').forEach(el => {
    const ctl = el.querySelector('.ctl'); if (!ctl) return;
    const b = document.createElement('button'); b.className = 'rd'; b.textContent = '🔊'; b.title = 'Read this card aloud (then continue)';
    ctl.insertBefore(b, ctl.firstChild);
  });
  document.querySelectorAll('section.topic > .th').forEach(th => {
    const b = document.createElement('button'); b.className = 'rdt'; b.textContent = '🔊 Read topic'; b.title = 'Read this topic aloud';
    const h2 = th.querySelector('h2'); h2 && h2.nextSibling ? th.insertBefore(b, h2.nextSibling) : th.appendChild(b);
  });
  // capture phase so the topic header doesn't collapse when 🔊 is tapped
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.classList.contains('rd')) {
      e.stopPropagation(); e.preventDefault();
      const list = allItems(), el = t.closest('.item');
      if (playing && queue[qi] === el) { pause(); return; }
      start(list, Math.max(0, list.indexOf(el)));
    } else if (t.classList.contains('rdt')) {
      e.stopPropagation(); e.preventDefault();
      const sec = t.closest('section'); sec.classList.remove('collapsed');
      const list = allItems(), first = list.findIndex(x => sec.contains(x));
      if (first >= 0) start(list, first);
    }
  }, true);
  // keyboard: Alt+R read/pause, Alt+→ next, Alt+← previous, Esc stop
  document.addEventListener('keydown', e => {
    if (e.altKey && e.key.toLowerCase() === 'r') { e.preventDefault(); playing ? pause() : resume(); }
    else if (e.altKey && e.key === 'ArrowRight' && queue.length) { e.preventDefault(); $('rdNext').click(); }
    else if (e.altKey && e.key === 'ArrowLeft' && queue.length) { e.preventDefault(); prevItem(); }
    else if (e.key === 'Escape' && queue.length) stop();
  });
  window.addEventListener('beforeunload', () => SS.cancel());
  window.AIPReader = {itemText, chunks};      // for testing
})();
