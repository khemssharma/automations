(() => {
  if (!/(^|\.)indeed\.com$/i.test(location.hostname) || /^\/(viewjob|jobs|rc\/)/.test(location.pathname)) {
    alert('Run this on the Indeed Apply page (smartapply.indeed.com) - not on a job listing or search page.');
    return;
  }
  if (window.__ijFill && window.__ijFill.on) return;
  window.__ijFill = { on: true };

  const LABELS = ['Continue', 'Submit your application', 'Apply now'];
  const DONE = /application (has been )?submitted|your application (has been |was )?(sent|submitted)|thanks for applying|application sent/i;
  const r = (a, b) => a + Math.random() * (b - a);
  let on = true, steps = 0, same = 0, submitted = false, idleSince = 0, sigAtClick = null;

  const norm = e => (e.innerText || e.textContent || '').trim();
  const sig = () => location.pathname + '|' + norm(document.querySelector('h1,h2') || document.body).slice(0, 80) + '|' + document.querySelectorAll('input,select,textarea').length;
  const invalid = () => !!document.querySelector('[aria-invalid="true"]');
  const post = (status, extra) => { try { window.opener && window.opener.postMessage(Object.assign({ ijFill: 1, status, steps }, extra || {}), '*') } catch (e) {} };

  document.getElementById('ij_fill_panel')?.remove();
  const p = document.createElement('div');
  p.id = 'ij_fill_panel';
  p.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;width:300px;background:lightgreen;color:black;font:13px monospace;padding:8px;border:2px solid black;white-space:pre-wrap';
  const msg = document.createElement('div');
  const stopB = document.createElement('button');
  stopB.textContent = 'STOP';
  stopB.style.cssText = 'width:284px;height:28px;margin-top:6px';
  p.append(msg, stopB);
  document.body.appendChild(p);
  const say = (m, bg) => { msg.textContent = m; if (bg) p.style.background = bg };

  const finish = (status, extra) => {
    if (!on) return;
    on = false; window.__ijFill.on = false;
    stopB.remove();
    post(status, extra);
    const T = {
      applied: ['Submitted - application sent.', 'lightgreen'],
      'needs-input': ['NEEDS YOUR INPUT: answer the highlighted questions yourself, then click Continue.', 'salmon'],
      idle: ['No button found - stopped.', 'khaki'],
      error: ['Stopped: ' + ((extra && extra.why) || 'error'), 'khaki'],
      stopped: ['Stopped.', 'khaki']
    }[status] || ['Stopped.', 'khaki'];
    say(T[0], T[1]);
  };
  stopB.onclick = () => finish('stopped');
  window.__stopBot = () => finish('stopped');

  const find = () => {
    const b = [...document.querySelectorAll('button,a,[role="button"]')].find(e => LABELS.includes(norm(e)) && !e.disabled && e.getAttribute('aria-disabled') !== 'true');
    if (b) return { el: b, label: norm(b) };
    const e = [...document.querySelectorAll('span,div')].find(e => LABELS.includes(e.textContent.trim()));
    return e ? { el: e.closest('button,[role="button"],a') || e, label: e.textContent.trim() } : null;
  };

  const tick = () => {
    if (!on) return;
    const text = document.body.innerText || '';
    if (/postapply|post-apply|confirmation/i.test(location.pathname) || (submitted && DONE.test(text))) return finish('applied');
    const f = find();
    if (!f) {
      idleSince = idleSince || Date.now();
      if (Date.now() - idleSince > 25000) return finish(submitted ? 'applied' : 'idle', { assumed: submitted });
      return void setTimeout(tick, r(1000, 2000));
    }
    idleSince = 0;
    if (sigAtClick !== null) { if (sig() === sigAtClick) same++; else same = 0 }
    if (same >= (invalid() ? 2 : 3)) return finish('needs-input');
    if (steps >= 20) return finish('error', { why: 'too many steps' });
    setTimeout(() => {
      if (!on) return;
      const g = find() || f;
      sigAtClick = sig();
      g.el.click();
      steps++;
      if (g.label === 'Submit your application') submitted = true;
      say('Clicked: ' + g.label + ' (step ' + steps + ')', 'lightgreen');
      post('progress', { label: g.label });
      setTimeout(tick, Math.random() < 0.1 ? r(10000, 25000) : r(3000, 8000));
    }, r(800, 2500));
  };

  say('Auto-fill running...');
  post('started');
  tick();
})();
