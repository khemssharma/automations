// ==UserScript==
// @name         Indeed auto-apply: form filler
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Starts the Indeed Apply form-filler by itself when the indeed-auto-apply bookmarklet opens a job in its worker tab.
// @match        https://smartapply.indeed.com/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  let started = false;
  const start = () => {
    (() => {
      if (!/(^|\.)indeed\.com$/i.test(location.hostname) || /^\/(viewjob|jobs|rc\/)/.test(location.pathname)) {
        alert('Run this on the Indeed Apply page (smartapply.indeed.com) - not on a job listing or search page.');
        return;
      }
      if (window.__ijFill && window.__ijFill.on) return;
      window.__ijFill = { on: true };
    
      // ---- reporting layer (new): panel, messages to the apply script, done / stuck detection ----
      const DONE = /application (has been )?submitted|your application (has been |was )?(sent|submitted)|thanks for applying|application sent/i;
      let steps = 0, same = 0, submitted = false, idleSince = 0, sigAtClick = null;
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
    
      const t = ['Continue', 'Submit your application', 'Apply now'];   // original auto-apply labels
      const r = (a, b) => a + Math.random() * (b - a);
      let on = true;
    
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
        console.log('Stopped');
      };
      stopB.onclick = () => finish('stopped');
      window.__stopBot = () => finish('stopped');                      // original stop switch
    
      // true = the loop must not click this round
      const check = found => {
        if (/postapply|post-apply|confirmation/i.test(location.pathname) || (submitted && DONE.test(document.body.innerText || ''))) { finish('applied'); return true }
        if (!found) {
          idleSince = idleSince || Date.now();
          if (Date.now() - idleSince > (steps ? 25000 : 60000)) { finish(submitted ? 'applied' : 'idle', { assumed: submitted }); return true }
          return false;
        }
        idleSince = 0;
        if (sigAtClick !== null) { if (sig() === sigAtClick) same++; else same = 0 }
        if (same >= (invalid() ? 2 : 3)) { finish('needs-input'); return true }
        if (steps >= 20) { finish('error', { why: 'too many steps' }); return true }
        return false;
      };
    
      // ---- original auto-apply loop (unchanged apart from the three marked hooks) ----
      const loop = () => {
        if (!on) return;
        const e = [...document.querySelectorAll('span,div')].find(e => t.includes(e.textContent.trim()));
        if (check(!!e)) return;                                         // hook 1: done / stuck / idle
        if (!e) return void setTimeout(loop, r(1000, 3000));
        setTimeout(() => {
          if (!on) return;
          sigAtClick = sig();                                           // hook 2: remember the page before clicking
          const b = e.closest('button,[role="button"],a') || e;
          b.click();
          console.log('Clicked:', e.textContent.trim());
          steps++;                                                      // hook 3: report the click
          if (e.textContent.trim() === 'Submit your application') submitted = true;
          say('Clicked: ' + e.textContent.trim() + ' (step ' + steps + ')', 'lightgreen');
          post('progress', { label: e.textContent.trim() });
          const pause = Math.random() < 0.1 ? r(10000, 25000) : r(3000, 8000);
          setTimeout(loop, pause);
        }, r(800, 2500));
      };
    
      say('Auto-fill running...');
      post('started');
      loop();
    })();
  };
  // indeed-auto-apply sends {ijGo:1} to the worker tab it opened (postMessage works across sites).
  // Only that opener can start it, so applying by hand in a normal tab is never touched.
  window.addEventListener('message', e => {
    if (started || e.source !== window.opener || !e.data || !e.data.ijGo) return;
    try { if (!/(^|\.)indeed\.com$/i.test(new URL(e.origin).hostname)) return } catch (x) { return }
    started = true;
    start();
  });
})();
