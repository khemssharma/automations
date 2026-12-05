(() => {
  const P = 'ij_';
  const S = (k, d) => { try { return JSON.parse(localStorage.getItem(P + k)) ?? d } catch (e) { return d } };
  const W = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const FILL_IDLE = 5 * 60 * 1000;
  const BLOCK_TITLE = /just a moment|additional verification|verification required|access denied|security check|are you a robot/i;
  const BLOCK_BODY = /captcha|verify you are human|unusual traffic/i;
  const MAIN = '[data-testid="viewjob-main-content"],[data-testid="primary-apply-action"]';

  if (!/indeed\./i.test(location.hostname)) { alert('Run this on an Indeed page (same site you collected the jobs on).'); return }

  const blocked = d => BLOCK_TITLE.test(d.title || '') || (!d.querySelector(MAIN) && BLOCK_BODY.test((d.body.innerText || '').slice(0, 3000)));
  const findApply = d => d.querySelector('[data-testid="viewjob-indeed-apply"]') ||
    [...d.querySelectorAll('a,button')].find(x => /^apply with indeed$/i.test((x.innerText || x.textContent || '').trim()));
  const whyNot = d => {
    const t = (d.querySelector('[data-testid="primary-apply-action"]')?.innerText || '').trim();
    const body = (d.body.innerText || '').slice(0, 4000);
    if (/applied/i.test(t)) return 'already applied';
    if (/closed or expired|no longer (available|accepting)|has expired/i.test(body)) return 'job closed';
    return 'no Indeed Apply button (company site or other method)';
  };

  const jobsAll = () => S('jobs', []);
  const stat = () => S('status', {});
  const setStat = (jk, s, why) => { const m = stat(); m[jk] = { s, why: why || '', t: Date.now() }; W('status', m) };
  const queue = () => { const m = stat(); return jobsAll().filter(j => !m[j.jk]) };

  document.getElementById('ij_apply_panel')?.remove();
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e };
  const p = el('div', 'position:fixed;top:10px;left:100px;z-index:99999;width:460px;background:moccasin;color:black;font:14px monospace;padding:10px;border:2px solid black;white-space:pre-wrap');
  p.id = 'ij_apply_panel';
  const start = el('button', 'width:440px;height:60px;font-size:18px;background:darkorange;color:white', 'START applying');
  const row = el('div', 'margin-top:6px');
  const skipB = el('button', 'width:215px;height:30px', 'SKIP this job');
  const stop = el('button', 'width:215px;height:30px;margin-left:10px', 'STOP');
  row.append(skipB, stop);
  const O = Object.assign({ max: 20, pause: false }, S('aopts', {}));
  const inMax = el('input', 'width:60px'); inMax.type = 'number'; inMax.min = 1; inMax.value = O.max;
  const lMax = el('label', 'display:block;margin-top:6px'); lMax.append('Max applications this run: ', inMax);
  const cPause = document.createElement('input'); cPause.type = 'checkbox'; cPause.checked = O.pause;
  const lPause = el('label', 'display:block;margin-top:4px'); lPause.append(cPause, ' Pause when a job needs my answers (else skip it)');
  const log = el('div', 'margin-top:6px');
  const box = el('div', 'max-height:240px;overflow:auto;margin-top:6px;padding-top:4px;border-top:1px solid black');
  p.append(start, row, lMax, lPause, log, box);
  document.body.appendChild(p);

  const TITLE0 = document.title;
  let halt = false, skip = false, msg = '';

  const LABEL = { input: 'NEEDS YOUR INPUT', failed: 'FAILED', skipped: 'Skipped', applied: 'Applied' };
  const show = m => {
    if (m != null) msg = m;
    const jobs = jobsAll(), st = stat(), cnt = { applied: 0, input: 0, skipped: 0, failed: 0 };
    Object.values(st).forEach(x => { if (cnt[x.s] != null) cnt[x.s]++ });
    const left = jobs.filter(j => !st[j.jk]).length;
    log.textContent = 'Queue: ' + left + ' left of ' + jobs.length + '\nApplied: ' + cnt.applied + '  Needs input: ' + cnt.input + '  Skipped: ' + cnt.skipped + '  Failed: ' + cnt.failed + '\n' + msg;
    box.innerHTML = '';
    ['input', 'failed', 'skipped', 'applied'].forEach(k => {
      const items = jobs.filter(j => st[j.jk] && st[j.jk].s === k);
      if (!items.length) return;
      box.appendChild(el('div', 'font-weight:bold;margin-top:6px', LABEL[k] + ' (' + items.length + ')'));
      items.forEach(j => {
        const a = el('a', 'display:block;color:#7a3e00;text-decoration:underline;margin:3px 0', j.title + ' - ' + j.company + (st[j.jk].why ? '  [' + st[j.jk].why + ']' : ''));
        a.href = j.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; box.appendChild(a);
      });
    });
    document.title = (halt ? '' : '[IJ] ') + (msg.split('\n')[0] || TITLE0).slice(0, 60);
  };

  stop.onclick = () => { halt = true; show('Stopping...') };
  skipB.onclick = () => { skip = true };

  const loadJob = async (w, url) => {
    let old; try { old = w.document } catch (e) {}
    try { w.location.href = url } catch (e) { return { err: 'closed' } }
    await sleep(1500);
    let bk = 0;
    for (let k = 0; k < 50; k++) {
      await sleep(500);
      if (w.closed) return { err: 'closed' };
      let d; try { d = w.document } catch (e) { continue }
      if (!d || d === old || d.readyState !== 'complete' || !d.body) continue;
      if (d.querySelector(MAIN)) return { d };
      if (blocked(d)) { if (++bk > 20) return { err: 'blocked' }; continue }
      if (/page not found|(job|posting) (has )?(been )?(removed|expired)|no longer (available|accepting)/i.test((d.body.innerText || '').slice(0, 2000))) return { d, gone: true };
    }
    return { err: 'timeout' };
  };

  const waitFiller = (w, job) => new Promise(res => {
    let last = Date.now(), t0 = last, started = false, steps = 0, label = '', fin = false;
    const end = r => { if (fin) return; fin = true; clearInterval(iv); removeEventListener('message', on); res(r) };
    const on = e => {
      if (e.source !== w || !e.data || !e.data.ijFill) return;
      try { if (!/(^|\.)indeed\.com$/i.test(new URL(e.origin).hostname)) return } catch (x) { return }
      last = Date.now();
      const m = e.data;
      if (m.status === 'started') started = true;
      else if (m.status === 'progress') { started = true; steps = m.steps; label = m.label }
      else end(m);
    };
    addEventListener('message', on);
    const iv = setInterval(() => {
      if (halt) return end({ status: 'halt' });
      if (skip) { skip = false; return end({ status: 'skipped-manual' }) }
      let closed = false; try { closed = w.closed } catch (x) {}
      if (closed) return end({ status: 'closed', early: Date.now() - t0 < 10000 });
      const idle = Date.now() - last;
      if (idle > FILL_IDLE) return end({ status: 'timeout' });
      const left = Math.round((FILL_IDLE - idle) / 1000);
      show(started
        ? 'Auto-fill running: step ' + steps + (label ? ' (' + label + ')' : '') + '\n' + job.title + ' @ ' + job.company
        : 'Indeed Apply is open in the worker tab.\nCLICK your "indeed-auto-fill" bookmarklet there (waiting ' + left + 's)\n' + job.title + ' @ ' + job.company);
    }, 1000);
  });

  const run = async () => {
    halt = false; skip = false; start.disabled = true;
    const o = { max: Math.max(1, +inMax.value || 20), pause: cPause.checked }; W('aopts', o);
    const q0 = queue();
    if (!q0.length) { show('Nothing to do - collect jobs first (or every saved job is already processed).'); start.disabled = false; return }
    let origin = ''; try { origin = new URL(q0[0].url).origin } catch (e) {}
    if (origin !== location.origin) { show('The saved jobs belong to ' + origin + '\nOpen that site and run this bookmarklet there.'); start.disabled = false; return }
    const w = window.open('', 'ij_apply_worker');
    if (!w) { show('Popup blocked - allow popups for ' + location.hostname); start.disabled = false; return }
    let done = 0, fails = 0;
    while (!halt) {
      const q = queue();
      if (!q.length) { show('ALL DONE - every saved job is processed.'); break }
      if (done >= o.max) { show('Run limit reached (' + o.max + ' applications). Press START to continue later.'); break }
      const job = q[0]; skip = false;
      show('Opening: ' + job.title + ' @ ' + job.company);
      const r = await loadJob(w, job.url);
      if (r.err === 'closed') { show('Worker tab closed - stopped. Press START to resume.'); break }
      if (r.err === 'blocked') { show('Indeed is asking for a verification check. Solve it in the worker tab, then press START.'); break }
      if (r.err) {
        setStat(job.jk, 'failed', 'job page did not load');
        if (++fails >= 3) { show('3 failures in a row - stopped. Press START later.'); break }
        await sleep(rnd(5000, 9000)); continue;
      }
      const d = r.d;
      let a = null;
      if (!r.gone) for (let k = 0; k < 12 && !a; k++) { a = findApply(d); if (!a) await sleep(500) }
      if (!a) {
        setStat(job.jk, 'skipped', r.gone ? 'job closed' : whyNot(d));
        fails = 0; show('Skipped: ' + job.title); await sleep(rnd(2500, 5000)); continue;
      }
      const href = a.href;
      a.click();
      await sleep(4000);
      try { if (w.document === d) w.location.href = href } catch (e) {}
      const res = await waitFiller(w, job);
      if (res.status === 'halt') { show('Stopped. Press START to resume.'); break }
      if (res.status === 'closed') {
        show(res.early
          ? 'The worker tab was detached right after Indeed Apply opened (browser isolation).\nAuto-advance cannot work here - see Troubleshooting in the README.'
          : 'Worker tab closed - stopped. Press START to resume.');
        break;
      }
      const M = {
        applied: ['applied', res.assumed ? 'submit clicked, confirmation not detected' : ''],
        'needs-input': ['input', 'needs your answers'],
        stopped: ['failed', 'stopped in the apply tab'],
        timeout: ['failed', 'no response from the apply tab (was the auto-fill bookmarklet clicked?)'],
        idle: ['failed', 'no button found'],
        error: ['failed', res.why || 'error'],
        'skipped-manual': ['skipped', 'skipped by you']
      };
      const [s, why] = M[res.status] || ['failed', 'unknown: ' + res.status];
      setStat(job.jk, s, why);
      if (s === 'applied') { done++; fails = 0 } else if (s === 'failed') fails++; else fails = 0;
      if (s === 'input' && o.pause) { show('Paused: answer the questions in the worker tab, then press START.'); break }
      if (fails >= 3) { show('3 failures in a row - stopped. Press START later.'); break }
      show('Done: ' + job.title + ' (' + s + '). Next job soon...');
      await sleep(rnd(12000, 25000));
    }
    start.disabled = false;
    if (halt) show('Stopped. Press START to resume.');
  };

  start.onclick = run;
  show('Ready. ' + queue().length + ' jobs in the queue.');
})();
