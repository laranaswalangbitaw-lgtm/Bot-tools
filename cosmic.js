/* ═══════════════════════════════════════════════════════════════════
   Cosmic Tools V15 — Client-Side Logic
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

/* ── Sidebar toggle ──────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.querySelector('.sidebar');
  const hamburger = document.querySelector('.hamburger');
  const overlay = document.getElementById('sidebarOverlay');

  if (hamburger && sidebar) {
    hamburger.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('active');
    });
  }
  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      overlay.classList.remove('active');
    });
  }

  // Flash message dismiss
  document.querySelectorAll('.flash').forEach(el => {
    el.addEventListener('click', () => el.remove());
    setTimeout(() => el?.remove(), 5000);
  });

  // Fade-in on scroll
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));

  // Tab switcher
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const group = btn.dataset.tabGroup || 'default';
      const target = btn.dataset.tab;
      document.querySelectorAll(`[data-tab-group="${group}"]`).forEach(p => p.hidden = true);
      document.querySelectorAll(`[data-tab][data-tab-group="${group}"]`).forEach(b => b.classList.remove('active'));
      document.querySelector(`[data-tab-panel="${target}"]`)?.removeAttribute('hidden');
      btn.classList.add('active');
    });
  });

  // Plan buy confirm
  document.querySelectorAll('.plan-buy-form').forEach(form => {
    form.addEventListener('submit', e => {
      const name = form.dataset.planName || 'this plan';
      const cost = form.dataset.planCost || '?';
      if (!confirm(`Buy ${name} for ◈${cost} coins?`)) e.preventDefault();
    });
  });

  // Init tools based on page markers
  if (document.getElementById('comboInput'))   initGarenaChecker();
  if (document.getElementById('proxyInput'))   initProxyChecker();
  if (document.getElementById('comboCleanInput')) initComboCleaner();
  if (document.getElementById('hashInput'))    initHashTool();
  if (document.getElementById('ipInput'))      initIpLookup();
  if (document.getElementById('emailInput'))   initEmailValidator();
});


/* ── Utility helpers ─────────────────────────────────────────────── */
function apiFetch(url, opts = {}) {
  return fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
    body: opts.body ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : undefined,
  });
}

function setLoading(btn, loading, label) {
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn._origText = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span> ${label || 'Working…'}`;
  } else {
    btn.innerHTML = btn._origText || label || 'Done';
  }
}

function showAlert(msg, type = 'info') {
  const stack = document.querySelector('.flash-stack') || (() => {
    const s = document.createElement('div');
    s.className = 'flash-stack';
    document.body.appendChild(s);
    return s;
  })();
  const el = document.createElement('div');
  el.className = `flash flash-${type}`;
  el.textContent = msg;
  el.style.cursor = 'pointer';
  el.addEventListener('click', () => el.remove());
  stack.prepend(el);
  setTimeout(() => el?.remove(), 5000);
}

function timestamp() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

function termLog(termEl, msg, cls = '') {
  if (!termEl) return;
  const line = document.createElement('span');
  if (cls) line.className = cls;
  line.textContent = `[${timestamp()}] ${msg}\n`;
  termEl.appendChild(line);
  termEl.scrollTop = termEl.scrollHeight;
}

function copyText(text) {
  navigator.clipboard?.writeText(text)
    .then(() => showAlert('Copied to clipboard!', 'success'))
    .catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showAlert('Copied!', 'success');
    });
}


/* ── Garena / FreeFire Checker ───────────────────────────────────── */
function initGarenaChecker() {
  const startBtn   = document.getElementById('startChecker');
  const comboInput = document.getElementById('comboInput');
  const threads    = document.getElementById('threads');
  const region     = document.getElementById('region');
  const terminal   = document.getElementById('terminal');
  const progFill   = document.getElementById('progressFill');
  const progPct    = document.getElementById('progressPct');
  const statValid  = document.getElementById('statValid');
  const statInvalid= document.getElementById('statInvalid');
  const statClean  = document.getElementById('statClean');
  const statTotal  = document.getElementById('statTotal');

  if (!startBtn) return;

  let jobId    = null;
  let polling  = null;
  let running  = false;

  function resetStats() {
    if (statValid)   statValid.textContent   = '0';
    if (statInvalid) statInvalid.textContent = '0';
    if (statClean)   statClean.textContent   = '0';
    if (statTotal)   statTotal.textContent   = '0';
    if (progFill)    progFill.style.width    = '0%';
    if (progPct)     progPct.textContent     = '0%';
  }

  startBtn.addEventListener('click', async () => {
    if (running) {
      clearInterval(polling);
      running = false;
      setLoading(startBtn, false, '▶ Start Checker');
      termLog(terminal, 'Checker stopped by user.', 'result-error');
      return;
    }

    const combo = comboInput?.value?.trim();
    if (!combo) { showAlert('Paste combo lines first.', 'error'); return; }

    if (terminal) terminal.innerHTML = '';
    resetStats();
    running = true;
    setLoading(startBtn, true, '■ Stop Checker');

    try {
      const res  = await apiFetch('/api/checker/garena', {
        method: 'POST',
        body: JSON.stringify({
          combo,
          threads: parseInt(threads?.value || '5'),
          region:  region?.value || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        showAlert(data.error || 'Server error.', 'error');
        running = false;
        setLoading(startBtn, false, '▶ Start Checker');
        return;
      }
      jobId = data.job_id;
      if (statTotal) statTotal.textContent = data.total;
      termLog(terminal, `Job #${jobId} queued — ${data.total} accounts`, 'result-info');
      pollCheckerJob();
    } catch (e) {
      showAlert('Network error: ' + e.message, 'error');
      running = false;
      setLoading(startBtn, false, '▶ Start Checker');
    }
  });

  function pollCheckerJob() {
    polling = setInterval(async () => {
      if (!jobId) return;
      try {
        const res  = await apiFetch(`/api/checker/job/${jobId}`);
        const data = await res.json();

        if (statValid)   statValid.textContent   = data.valid_count   || 0;
        if (statInvalid) statInvalid.textContent = data.invalid_count || 0;
        if (statClean)   statClean.textContent   = data.clean_count   || 0;

        const done  = data.processed || 0;
        const total = data.total_lines || 1;
        const pct   = Math.round((done / total) * 100);
        if (progFill) progFill.style.width = pct + '%';
        if (progPct)  progPct.textContent  = pct + '%';

        // Print new results
        if (data.results?.results) {
          const shown = parseInt(terminal?.dataset.shown || '0');
          const newItems = data.results.results.slice(shown);
          newItems.forEach(r => {
            const cls = r.status === 'valid' ? 'result-valid' :
                        r.status === 'error' ? 'result-error' : 'result-invalid';
            const msg = r.status === 'valid'
              ? `✔ VALID   ${r.account} | UID:${r.uid}`
              : `✘ ${r.status.toUpperCase().padEnd(7)} ${r.line} | ${r.reason || ''}`;
            termLog(terminal, msg, cls);
          });
          if (terminal) terminal.dataset.shown = data.results.results.length;
        }

        if (data.status === 'done') {
          clearInterval(polling);
          running = false;
          setLoading(startBtn, false, '▶ Start Checker');
          const s = data.results?.summary || {};
          termLog(terminal, `── Finished: ${s.valid || 0} valid / ${s.invalid || 0} invalid ──`, 'result-info');
        }
      } catch (e) {
        // Network blip, keep polling
      }
    }, 1500);
  }

  // Copy valid button
  document.getElementById('copyValid')?.addEventListener('click', async () => {
    if (!jobId) return;
    const res  = await apiFetch(`/api/checker/job/${jobId}`);
    const data = await res.json();
    const valid = (data.results?.results || [])
      .filter(r => r.status === 'valid')
      .map(r => r.line)
      .join('\n');
    if (valid) copyText(valid);
    else showAlert('No valid accounts yet.', 'info');
  });
}


/* ── Proxy Checker ───────────────────────────────────────────────── */
function initProxyChecker() {
  const startBtn    = document.getElementById('startProxy');
  const proxyInput  = document.getElementById('proxyInput');
  const protocol    = document.getElementById('protocol');
  const testUrlEl   = document.getElementById('testUrl');
  const terminal    = document.getElementById('proxyTerminal');
  const progFill    = document.getElementById('proxyProgress');
  const statAlive   = document.getElementById('statAlive');
  const statDead    = document.getElementById('statDead');

  if (!startBtn) return;

  let jobId   = null;
  let polling = null;
  let running = false;

  startBtn.addEventListener('click', async () => {
    if (running) {
      clearInterval(polling);
      running = false;
      setLoading(startBtn, false, '▶ Start Check');
      termLog(terminal, 'Stopped.', 'result-error');
      return;
    }

    const proxies = proxyInput?.value?.trim();
    if (!proxies) { showAlert('Paste proxy list first.', 'error'); return; }

    if (terminal) terminal.innerHTML = '';
    if (statAlive) statAlive.textContent = '0';
    if (statDead)  statDead.textContent  = '0';
    if (progFill)  progFill.style.width  = '0%';

    running = true;
    setLoading(startBtn, true, '■ Stop');

    try {
      const res  = await apiFetch('/api/proxy/check', {
        method: 'POST',
        body: JSON.stringify({
          proxies:  proxies,
          protocol: protocol?.value || 'http',
          test_url: testUrlEl?.value?.trim() || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        showAlert(data.error || 'Error.', 'error');
        running = false;
        setLoading(startBtn, false, '▶ Start Check');
        return;
      }
      jobId = data.job_id;
      termLog(terminal, `Job #${jobId} — testing ${data.total} proxies`, 'result-info');
      pollProxyJob();
    } catch (e) {
      showAlert('Network error: ' + e.message, 'error');
      running = false;
      setLoading(startBtn, false, '▶ Start Check');
    }
  });

  function pollProxyJob() {
    let shownCount = 0;
    polling = setInterval(async () => {
      if (!jobId) return;
      try {
        const res  = await apiFetch(`/api/proxy/job/${jobId}`);
        const data = await res.json();

        const done  = data.processed || 0;
        const total = data.total      || 1;
        const pct   = Math.round((done / total) * 100);
        if (progFill) progFill.style.width = pct + '%';
        if (statAlive) statAlive.textContent = data.alive || 0;
        if (statDead)  statDead.textContent  = data.dead  || 0;

        const all = data.results?.results || [];
        const newItems = all.slice(shownCount);
        newItems.forEach(r => {
          const cls = r.status === 'alive' ? 'result-valid' : 'result-invalid';
          const msg = r.status === 'alive'
            ? `✔ ALIVE  ${r.proxy}  ${r.ms}ms  [${r.ip}]`
            : `✘ DEAD   ${r.proxy}  ${r.reason || ''}`;
          termLog(terminal, msg, cls);
        });
        shownCount = all.length;

        if (data.status === 'done') {
          clearInterval(polling);
          running = false;
          setLoading(startBtn, false, '▶ Start Check');
          termLog(terminal, `── Done: ${data.alive || 0} alive / ${data.dead || 0} dead ──`, 'result-info');

          // Populate alive output textarea if present
          const output = document.getElementById('proxyOutput');
          if (output) {
            output.value = all.filter(r => r.status === 'alive').map(r => r.proxy).join('\n');
          }
        }
      } catch (e) { /* keep polling */ }
    }, 1500);
  }

  document.getElementById('copyAlive')?.addEventListener('click', async () => {
    if (!jobId) return;
    const res  = await apiFetch(`/api/proxy/job/${jobId}`);
    const data = await res.json();
    const alive = (data.results?.results || []).filter(r => r.status === 'alive').map(r => r.proxy).join('\n');
    if (alive) copyText(alive);
    else showAlert('No alive proxies yet.', 'info');
  });
}


/* ── Combo Cleaner ───────────────────────────────────────────────── */
function initComboCleaner() {
  const cleanBtn = document.getElementById('cleanCombo');
  const input    = document.getElementById('comboCleanInput');
  const output   = document.getElementById('comboCleanOutput');
  const stats    = document.getElementById('cleanStats');
  const copyBtn  = document.getElementById('copyClean');

  if (!cleanBtn) return;

  cleanBtn.addEventListener('click', () => {
    const raw   = input?.value || '';
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    const valid = lines.filter(l => /^[^:]+:.+$/.test(l));
    const uniq  = [...new Set(valid)];

    if (output) output.value = uniq.join('\n');
    if (stats) {
      stats.innerHTML = `
        <span class="result-info">Total: ${lines.length}</span> &nbsp;|&nbsp;
        <span class="result-valid">Valid: ${valid.length}</span> &nbsp;|&nbsp;
        <span class="result-valid">Unique: ${uniq.length}</span> &nbsp;|&nbsp;
        <span class="result-error">Removed: ${lines.length - uniq.length}</span>
      `;
    }
  });

  copyBtn?.addEventListener('click', () => {
    if (output?.value) copyText(output.value);
    else showAlert('Nothing to copy.', 'info');
  });
}


/* ── Hash Tool ───────────────────────────────────────────────────── */
function initHashTool() {
  const hashBtn  = document.getElementById('hashBtn');
  const input    = document.getElementById('hashInput');
  const output   = document.getElementById('hashOutput');
  const algoSel  = document.getElementById('hashAlgo');

  if (!hashBtn) return;

  hashBtn.addEventListener('click', async () => {
    const text = input?.value || '';
    if (!text) { showAlert('Enter text to hash.', 'error'); return; }
    const algo = algoSel?.value || 'SHA-256';

    try {
      const enc  = new TextEncoder().encode(text);
      const buf  = await crypto.subtle.digest(algo, enc);
      const hex  = Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      if (output) output.value = hex;
    } catch (e) {
      showAlert('Hash error: ' + e.message, 'error');
    }
  });

  document.getElementById('copyHash')?.addEventListener('click', () => {
    if (output?.value) copyText(output.value);
    else showAlert('Nothing to copy.', 'info');
  });

  // Radio-style algo buttons
  document.querySelectorAll('.hash-algo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.hash-algo-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      if (algoSel) algoSel.value = btn.dataset.algo;
    });
  });
}


/* ── IP Lookup ───────────────────────────────────────────────────── */
function initIpLookup() {
  const lookupBtn = document.getElementById('lookupBtn');
  const input     = document.getElementById('ipInput');
  const result    = document.getElementById('ipResult');

  if (!lookupBtn) return;

  lookupBtn.addEventListener('click', async () => {
    const ip = input?.value?.trim();
    setLoading(lookupBtn, true, 'Looking up…');
    if (result) result.innerHTML = '<span class="result-info">Fetching…</span>';

    try {
      const target = ip ? `https://ipapi.co/${ip}/json/` : 'https://ipapi.co/json/';
      const res    = await fetch(target);
      const data   = await res.json();

      if (data.error) {
        if (result) result.innerHTML = `<span class="result-error">Error: ${data.reason || 'Invalid IP'}</span>`;
      } else {
        if (result) result.innerHTML = `
          <div class="result-item">🌐 IP: <strong>${data.ip}</strong></div>
          <div class="result-item">🏙️ City: ${data.city || '—'}, ${data.region || '—'}</div>
          <div class="result-item">🌍 Country: ${data.country_name || '—'} (${data.country || '—'})</div>
          <div class="result-item">🏢 ASN: ${data.org || '—'}</div>
          <div class="result-item">📍 Lat/Lon: ${data.latitude || '—'}, ${data.longitude || '—'}</div>
          <div class="result-item">🕰️ Timezone: ${data.timezone || '—'}</div>
          <div class="result-item">📮 Postal: ${data.postal || '—'}</div>
          <div class="result-item" style="margin-top:8px;font-size:.72rem;color:var(--text-faint);">Data via ipapi.co</div>
        `.replace(/class="result-item"/g, 'style="margin-bottom:6px;font-size:.84rem;color:var(--text-secondary);"');
      }
    } catch (e) {
      if (result) result.innerHTML = `<span class="result-error">Network error: ${e.message}</span>`;
    } finally {
      setLoading(lookupBtn, false, 'Lookup');
    }
  });
}


/* ── Email Validator ─────────────────────────────────────────────── */
function initEmailValidator() {
  const validateBtn = document.getElementById('validateBtn');
  const input       = document.getElementById('emailInput');
  const result      = document.getElementById('emailResult');
  const copyBtn     = document.getElementById('copyValidEmails');

  if (!validateBtn) return;

  let validEmails = [];

  validateBtn.addEventListener('click', () => {
    const raw    = input?.value || '';
    const emails = raw.split(/[\n,;]/).map(e => e.trim()).filter(Boolean);
    const regex  = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    validEmails = [];
    const invalid = [];

    emails.forEach(e => {
      if (regex.test(e)) validEmails.push(e);
      else invalid.push(e);
    });

    if (result) {
      result.innerHTML = [
        `<div style="margin-bottom:10px;font-size:.8rem;color:var(--text-muted);">
          Total: ${emails.length} &nbsp;·&nbsp;
          <span class="result-valid">Valid: ${validEmails.length}</span> &nbsp;·&nbsp;
          <span class="result-error">Invalid: ${invalid.length}</span>
        </div>`,
        ...validEmails.map(e => `<div class="result-valid" style="font-family:var(--mono);font-size:.8rem;">✔ ${e}</div>`),
        ...invalid.map(e => `<div class="result-invalid" style="font-family:var(--mono);font-size:.78rem;opacity:.6;">✘ ${e}</div>`),
      ].join('');
    }
  });

  copyBtn?.addEventListener('click', () => {
    if (validEmails.length) copyText(validEmails.join('\n'));
    else showAlert('No valid emails yet.', 'info');
  });
}


/* ── Coin package selector ───────────────────────────────────────── */
function selectPackage(pkgId, pkgName, pkgCoins) {
  const select = document.getElementById('packageSelect');
  if (select) select.value = pkgId;

  document.querySelectorAll('.coin-pkg').forEach(el => el.classList.remove('selected'));
  document.querySelector(`.coin-pkg[data-pkg="${pkgId}"]`)?.classList.add('selected');

  const display = document.getElementById('selectedPackageDisplay');
  if (display) display.textContent = `${pkgName} — ◈${pkgCoins.toLocaleString()} coins`;
}


/* ── Proxy scraper helper (proxy-scraper page) ───────────────────── */
async function startScraper(proto, country) {
  const btn      = document.getElementById('scrapeBtn');
  const terminal = document.getElementById('scrapeTerminal');
  const output   = document.getElementById('scrapeOutput');
  const stat     = document.getElementById('scrapeCount');

  setLoading(btn, true, 'Scraping…');
  if (terminal) terminal.innerHTML = '';
  termLog(terminal, `Scraping ${proto.toUpperCase()} proxies…`, 'result-info');

  try {
    const res  = await apiFetch('/api/proxy/scrape', {
      method: 'POST',
      body: JSON.stringify({ protocol: proto, country }),
    });
    const data = await res.json();

    if (data.error) {
      termLog(terminal, 'Error: ' + data.error, 'result-error');
      showAlert(data.error, 'error');
    } else {
      if (output) output.value = data.proxies.join('\n');
      if (stat)   stat.textContent = data.count;
      termLog(terminal, `Scraped ${data.count} proxies.`, 'result-valid');
      data.proxies.slice(0, 20).forEach(p => termLog(terminal, p, 'result-item'));
      if (data.count > 20) termLog(terminal, `…and ${data.count - 20} more in output box.`, 'result-info');
    }
  } catch (e) {
    termLog(terminal, 'Network error: ' + e.message, 'result-error');
  } finally {
    setLoading(btn, false, '▶ Scrape Proxies');
  }
}
