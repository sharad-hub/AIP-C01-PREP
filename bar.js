/* Compact header + sticky filter bar toggle. Used on every page that has a .bar.
   "▴ Hide" shrinks the coloured header to the title and the bar to the search box;
   "▾ Filters" brings everything back (orange dot = a filter is active). Remembered per device. */
(() => {
  const bar = document.querySelector('.bar'); if (!bar) return;
  const KEY = 'aip_bar_mini';
  document.head.insertAdjacentHTML('beforeend', `<style>
body.hdr-mini header{padding-top:calc(8px + env(safe-area-inset-top))!important;padding-bottom:8px!important}
body.hdr-mini header p,body.hdr-mini header nav{display:none!important}
body.hdr-mini header h1{font-size:1.1rem!important;margin:0!important}
body.hdr-mini .bar{padding-top:6px!important;padding-bottom:6px!important;gap:6px!important;flex-wrap:nowrap!important}
body.hdr-mini .bar>*:not(input[type=search]):not(#barMin):not(#rdAll){display:none!important}
body.hdr-mini .bar input[type=search]{padding-top:6px;padding-bottom:6px;flex:1 1 80px!important;min-width:0!important;width:auto!important}
#barMin,#rdAll{flex:0 0 auto}
.bar #barMin{display:inline-block!important}
#barMin{border:1px solid #cbd5e1;background:#f1f5f9;border-radius:999px;padding:6px 12px;font-size:.84em;font-weight:600;cursor:pointer;white-space:nowrap;color:#0f172a}
#barMin .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#f97316;margin-left:4px;vertical-align:middle}
@media print{#barMin{display:none!important}}
</style>`);
  const tb = document.createElement('button'); tb.id = 'barMin'; tb.type = 'button';
  const q = bar.querySelector('input[type=search]');
  q && q.nextSibling ? bar.insertBefore(tb, q.nextSibling) : bar.insertBefore(tb, bar.firstChild);
  const active = () => [...bar.querySelectorAll('.seg')].some(g => { const on = g.querySelector('button.on'); return on && on.dataset.v !== 'all'; }) ||
    [...bar.querySelectorAll('select')].some(s => s.value && s.value !== 'all');
  const paint = () => {
    const m = document.body.classList.contains('hdr-mini');
    tb.innerHTML = m ? '▾ Filters' + (active() ? '<span class="dot"></span>' : '') : '▴ Hide';
    tb.title = m ? 'Show the header and all filters' : 'Shrink the header and filter bar';
  };
  const set = m => { document.body.classList.toggle('hdr-mini', m); paint(); };
  tb.onclick = () => { const m = !document.body.classList.contains('hdr-mini'); localStorage.setItem(KEY, m ? '1' : '0'); set(m); };
  bar.addEventListener('click', () => setTimeout(paint, 0));
  bar.addEventListener('change', () => setTimeout(paint, 0));
  const saved = localStorage.getItem(KEY);
  set(saved === null ? matchMedia('(max-width:760px)').matches : saved === '1');
})();
