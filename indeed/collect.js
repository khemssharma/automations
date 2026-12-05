(() => {
  const P = 'ij_';
  const S = (k, d) => { try { return JSON.parse(localStorage.getItem(P + k)) ?? d } catch (e) { return d } };
  const W = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ZERO = { pages: 0, seen: 0, added: 0, dup: 0, filtered: 0 };
  const BLOCK_TITLE = /just a moment|additional verification|verification required|access denied|security check|are you a robot/i;
  const BLOCK_BODY = /captcha|verify you are human|unusual traffic/i;

  if (!/indeed\./i.test(location.hostname)) { alert('Run this on an Indeed search results page.'); return }

  const jobLinks = d => [...d.querySelectorAll('a.jcs-JobTitle[data-jk]')];
  const blocked = d => BLOCK_TITLE.test(d.title || '') || (!jobLinks(d).length && BLOCK_BODY.test((d.body.innerText || '').slice(0, 3000)));
  const nextUrl = d => (d.querySelector('a[data-testid="pagination-page-next"]') || d.querySelector('a[aria-label="Next Page"]'))?.href || null;
  const pageNo = u => { try { return Math.floor(+(new URL(u, location.href).searchParams.get('start') || 0) / 10) + 1 } catch (e) { return 1 } };
  const words = s => String(s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);

  const readJobs = (d, page) => jobLinks(d).map(a => {
    const card = a.closest('.job_seen_beacon') || a.closest('li') || a.parentElement;
    const txt = (card.innerText || card.textContent || '').replace(/\s+/g, ' ').trim();
    const q = s => (card.querySelector(s)?.textContent || '').trim();
    return {
      jk: a.getAttribute('data-jk'),
      title: (a.textContent || '').trim(),
      company: q('[data-testid="company-name"]'),
      location: q('[data-testid="text-location"]'),
      easy: /easily apply/i.test(txt),
      sponsored: (a.id || '').startsWith('sj_') || /\/pagead\//.test(a.getAttribute('href') || ''),
      page,
      txt
    };
  });

  const verdict = (j, o) => {
    const hay = (j.title + ' ' + j.company + ' ' + j.txt).toLowerCase();
    if (o.easy && !j.easy) return 'not Easily apply';
    if (o.noSp && j.sponsored) return 'sponsored';
    if (words(o.exc).some(w => hay.includes(w))) return 'excluded keyword';
    const inc = words(o.inc);
    if (inc.length && !inc.some(w => hay.includes(w))) return 'no keyword match';
    return null;
  };

  document.getElementById('ij_collect_panel')?.remove();
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e };
  const p = el('div', 'position:fixed;top:10px;left:100px;z-index:99999;width:460px;background:lightcyan;color:black;font:14px monospace;padding:10px;border:2px solid black;white-space:pre-wrap');
  p.id = 'ij_collect_panel';
  const start = el('button', 'width:440px;height:60px;font-size:18px;background:teal;color:white', 'START collecting jobs');
  const stop = el('button', 'width:440px;height:30px;margin-top:6px', 'STOP');
  const O = Object.assign({ inc: '', exc: '', max: 20, easy: true, noSp: false }, S('opts', {}));
  const inInc = el('input', 'width:436px;margin-top:6px'); inInc.placeholder = 'Keep only jobs mentioning (comma list: react, node, full stack)'; inInc.value = O.inc;
  const inExc = el('input', 'width:436px;margin-top:4px'); inExc.placeholder = 'Skip jobs mentioning (comma list: intern, sales, accountant)'; inExc.value = O.exc;
  const inMax = el('input', 'width:60px'); inMax.type = 'number'; inMax.min = 1; inMax.value = O.max;
  const mk = (label, on) => { const l = el('label', 'display:block;margin-top:4px'); const c = document.createElement('input'); c.type = 'checkbox'; c.checked = on; l.append(c, ' ' + label); return [l, c] };
  const [lEasy, cEasy] = mk('Only jobs marked "Easily apply"', O.easy);
  const [lSp, cSp] = mk('Skip sponsored jobs', O.noSp);
  const lMax = el('label', 'display:block;margin-top:4px'); lMax.append('Max pages per run: ', inMax);
  const tools = el('div', 'margin-top:6px');
  const copy = el('button', 'width:215px;height:28px', 'COPY job links');
  const over = el('button', 'width:215px;height:28px;margin-left:10px', 'START OVER (keep jobs)');
  tools.append(copy, over);
  const log = el('div', 'margin-top:6px');
  const box = el('div', 'max-height:200px;overflow:auto;margin-top:6px;padding-top:4px;border-top:1px solid black');
  p.append(start, stop, inInc, inExc, lEasy, lSp, lMax, tools, log, box);
  document.body.appendChild(p);

  const readOpts = () => ({ inc: inInc.value, exc: inExc.value, max: Math.max(1, +inMax.value || 20), easy: cEasy.checked, noSp: cSp.checked });

  const show = m => {
    const jobs = S('jobs', []), st = S('cstats', ZERO), cs = S('cstate', null);
    log.textContent = 'Saved jobs: ' + jobs.length + (cs ? '   (resume at page ' + cs.page + ')' : '') +
      '\nPages: ' + st.pages + '  Seen: ' + st.seen + '  New: ' + st.added + '  Dup: ' + st.dup + '  Filtered: ' + st.filtered + '\n' + (m || '');
    box.innerHTML = '';
    jobs.slice().reverse().forEach(j => {
      const a = el('a', 'display:block;color:#006064;text-decoration:underline;margin:3px 0', j.title + ' - ' + j.company);
      a.href = j.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; box.appendChild(a);
    });
  };

  let halt = false;
  stop.onclick = () => { halt = true; show('Stopping after current page...') };
  over.onclick = () => { W('cstate', null); W('cstats', ZERO); show('Reset. Saved jobs were kept.') };
  copy.onclick = async () => {
    const jobs = S('jobs', []);
    try { await navigator.clipboard.writeText(jobs.map(j => j.url).join('\n')); show('Copied ' + jobs.length + ' job links.') } catch (e) { show('The browser blocked copying.') }
  };

  const take = (d, page) => {
    const o = readOpts(), jobs = S('jobs', []), st = S('cstats', ZERO), have = new Set(jobs.map(j => j.jk));
    const list = readJobs(d, page);
    list.forEach(j => {
      st.seen++;
      if (have.has(j.jk)) { st.dup++; return }
      if (verdict(j, o)) { st.filtered++; return }
      have.add(j.jk);
      const { txt, ...keep } = j;
      jobs.push({ ...keep, url: location.origin + '/viewjob?jk=' + j.jk });
      st.added++;
    });
    st.pages++;
    W('jobs', jobs); W('cstats', st);
    return list.length;
  };

  const load = async (w, url) => {
    let old; try { old = w.document } catch (e) {}
    try { w.location.href = url } catch (e) { return { err: 'closed' } }
    await sleep(1200);
    let bk = 0;
    for (let k = 0; k < 50; k++) {
      await sleep(500);
      if (w.closed) return { err: 'closed' };
      let d; try { d = w.document } catch (e) { continue }
      if (!d || d === old || d.readyState !== 'complete' || !d.body) continue;
      if (blocked(d)) { if (++bk > 20) return { err: 'blocked' }; continue }
      if (jobLinks(d).length || /did not match any jobs|no jobs found|no results/i.test(d.body.innerText || '')) return { d };
    }
    return { err: 'timeout' };
  };

  const run = async () => {
    halt = false; start.disabled = true;
    const o = readOpts(); W('opts', o);
    const w = window.open('', 'ij_collect_worker', 'width=1000,height=800');
    if (!w) { show('Popup blocked - allow popups for ' + location.hostname); start.disabled = false; return }
    const cs = S('cstate', null);
    let page, d = null, url = null;
    if (cs && cs.next) { page = cs.page; url = cs.next }
    else {
      if (!jobLinks(document).length) { show('No job cards on this page - open an Indeed search results page first.'); start.disabled = false; w.close(); return }
      page = pageNo(location.href); d = document;
    }
    let n = 0, fails = 0;
    const visited = new Set([location.href]);
    while (!halt) {
      if (!d) {
        show('Opening page ' + page + '...');
        const r = await load(w, url);
        if (r.err === 'closed') { show('Popup closed - stopped. Press START to resume.'); break }
        if (r.err === 'blocked') { show('Indeed is asking for a verification check. Solve it in the popup, then press START.'); break }
        if (r.err) { if (++fails >= 2) { show('Page did not load - stopped. Press START to retry.'); break } show('Slow load - retrying...'); await sleep(3000); continue }
        fails = 0; d = r.d;
      }
      const found = take(d, page); n++;
      const next = nextUrl(d);
      if (next && visited.has(next)) { W('cstate', null); show('DONE - pagination looped back to a page already collected (page ' + page + ').'); try { w.close() } catch (e) {} break }
      if (!next) { W('cstate', null); show('DONE - last page reached (page ' + page + ').'); try { w.close() } catch (e) {} break }
      W('cstate', { next, page: page + 1 });
      show('Page ' + page + ' done (' + found + ' cards).');
      if (n >= o.max) { show('Page limit (' + o.max + ') reached. Press START to continue.'); break }
      page++; url = next; visited.add(next); d = null;
      await sleep(rnd(2500, 5000));
    }
    start.disabled = false;
    if (halt) show('Stopped. Press START to resume.');
  };

  start.onclick = run;
  show('Ready.');
})();
