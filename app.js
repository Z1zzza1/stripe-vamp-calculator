import { LEAD_CONFIG } from './config.js';

const PRESETS = {
  ls_micro: { settled: 350, confused: 2, aov: 99, enumAttempts: 15, rdr: false },
  b2b_rdr: { settled: 600, confused: 3, aov: 149, enumAttempts: 20, rdr: true },
  holiday_spike: { settled: 280, confused: 3, aov: 199, enumAttempts: 10, rdr: false },
  bot_enum: { settled: 400, confused: 1, aov: 49, enumAttempts: 140, rdr: false },
};

const LOOKUP_SCENARIOS = {
  apple_annual: {
    plan: 'CloudFlow Pro — Annual Renewal',
    amount: '149.00',
    card: 'VISA •••• 4242',
    maskedEmail: 'k***8@privaterelay.appleid.com',
    method: 'Sign in with Apple (Hide My Email)',
    usage: '2 actions since renewal (2 days ago)',
    verdictBadge: '<span class="badge badge-green">✓ Auto-Approved by 7-Day Cooling-Off Guardrail</span>',
    actionLabel: '⚡ Instant 100% Refund ($149.00) & Cancel Subscription',
    outcomeText:
      '✓ Refunded $149.00 via Stripe Refund API in 190ms! Cardholder never opened Chase/Revolut dispute flow → 0 TC40 logged, 0 TC15 logged, $45 in dispute/RDR fees saved.',
  },
  teammate_card: {
    plan: 'CloudFlow Team (5 Seats) — Monthly',
    amount: '49.00',
    card: 'VISA •••• 8819',
    maskedEmail: 'm***n@n***s.io',
    method: 'Google Workspace SSO (Northstar Design)',
    usage: '19 exports this week',
    verdictBadge: '<span class="badge badge-green">✓ Teammate Identified — Revenue Retained!</span>',
    actionLabel: '📧 Email Tax Invoice to m***n@n***s.io & Keep Active',
    outcomeText:
      '✓ Founder recognized their designer’s SSO account immediately! Full $49.00 MRR retained + 0 bank chargebacks.',
  },
  heavy_abuse: {
    plan: 'CloudFlow Scale API — Monthly',
    amount: '199.00',
    card: 'VISA •••• 5104',
    maskedEmail: 'o***s@v***t.co',
    method: 'Email + Password',
    usage: '148 heavy API jobs post-charge (11 days ago)',
    verdictBadge: '<span class="badge badge-amber">🛡️ Blocked 100% Cash-Out (High Post-Charge Usage)</span>',
    actionLabel: '🤝 Offer Instant 50% Goodwill Credit ($99.50) & Cancel Next Renewal',
    outcomeText:
      '✓ Anti-abuse guardrail blocked full free-riding while deflecting an angry bank dispute with an instant 50% prorated settlement ($99.50 retained, 0 VAMP strikes!).',
  },
};

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str ?? '';
  return d.innerHTML;
}

let lastCalculatedDiagnosis = null;

export function computeVampState({ settled, confused, aov, enumAttempts, rdr }) {
  const tc40 = confused;
  const tc15 = rdr ? 0 : confused;
  const strikes = tc40 + tc15;
  const ratioPct = settled > 0 ? (strikes / settled) * 100 : 0;

  const totalAuths = settled + enumAttempts;
  const enumPct = totalAuths > 0 ? (enumAttempts / totalAuths) * 100 : 0;

  const maxSafeFor070 = Math.floor(0.007 * settled);
  const strikesLeft = Math.max(0, maxSafeFor070 - strikes + 1);
  const customersLeft = rdr ? strikesLeft : Math.ceil(strikesLeft / 2);

  // Annualized cost comparison
  const monthlyGmv = settled * aov;
  const doNothingAnnualFees = confused * 15 * 12;
  const rdrAnnualCost = confused * 30 * 12;
  // MoR ~5% + $0.50 vs Stripe ~2.9% + $0.30 => net ~2.1% + $0.20 extra margin tax
  const morExtraAnnualTax = Math.round((monthlyGmv * 0.021 + settled * 0.2) * 12);
  // Assuming VampGuard /lookup deflects ~80% of confused friendly-fraud users BEFORE bank tap:
  const remainingAfterDeflect = Math.max(0, Math.round(confused * 0.2));
  const vampGuardRatioPct = settled > 0 ? (remainingAfterDeflect / settled) * 100 : 0;
  const vampGuardAnnualCost = LEAD_CONFIG.FOUNDING_PRICE_USD * 12;

  return {
    settled,
    confused,
    aov,
    tc40,
    tc15,
    strikes,
    ratioPct,
    enumPct,
    strikesLeft,
    customersLeft,
    doNothingAnnualFees,
    rdrAnnualCost,
    morExtraAnnualTax,
    vampGuardRatioPct,
    vampGuardAnnualCost,
  };
}

function updateCalculator() {
  const settled = Number(document.getElementById('settledSlider').value);
  const confused = Number(document.getElementById('confusedSlider').value);
  const aov = Number(document.getElementById('aovSlider').value);
  const enumAttempts = Number(document.getElementById('enumSlider').value);
  const rdr = document.getElementById('rdrToggle').checked;

  document.getElementById('settledVal').textContent = `${settled.toLocaleString()} txns`;
  document.getElementById('confusedVal').textContent = `${confused} customer${confused === 1 ? '' : 's'}`;
  document.getElementById('aovVal').textContent = `$${aov}`;
  document.getElementById('enumVal').textContent = `${enumAttempts} attempts`;

  const s = computeVampState({ settled, confused, aov, enumAttempts, rdr });
  lastCalculatedDiagnosis = s;

  document.getElementById('vampPctText').textContent = `${s.ratioPct.toFixed(2)}%`;
  document.getElementById('vampFormulaText').textContent =
    `(${s.tc40} TC40 + ${s.tc15} TC15 = ${s.strikes} strikes) / ${s.settled} txns`;

  const verdictBox = document.getElementById('verdictBox');
  const verdictBadge = document.getElementById('verdictBadge');
  const meterBar = document.getElementById('vampMeterBar');
  const explain = document.getElementById('verdictExplain');

  meterBar.style.width = `${Math.min(100, (s.ratioPct / 1.5) * 100)}%`;

  if (s.ratioPct >= 1.5) {
    verdictBox.className = 'verdict-box verdict-danger';
    verdictBadge.className = 'badge badge-red';
    verdictBadge.textContent = 'BREACHED 1.50% VISA CEILING';
    meterBar.style.backgroundColor = '#f43f5e';
    explain.textContent =
      'CRITICAL: Exceeds both Stripe’s 0.70% acquirer portfolio limit and Visa’s 1.50% Excessive Merchant ceiling. High probability of automated account termination & 120-day reserve hold.';
  } else if (s.ratioPct >= 0.7) {
    verdictBox.className = 'verdict-box verdict-danger';
    verdictBadge.className = 'badge badge-red';
    verdictBadge.textContent = 'ABOVE 0.70% STRIPE FREEZE LINE';
    meterBar.style.backgroundColor = '#f43f5e';
    explain.textContent = rdr
      ? `Even with RDR/EFW auto-refunds enabled, your ${s.tc40} TC40 issuer fraud reports alone put you at ${s.ratioPct.toFixed(2)}% — above Visa’s 0.70% Acquirer Portfolio Excessive line where processors freeze small SaaS accounts.`
      : `Double-counting (${s.confused} customers = ${s.strikes} VAMP strikes) pushes you past the 0.70% acquirer portfolio red line! Intercepting those ${s.confused} users BEFORE they tap "Report Fraud" drops this near 0%.`;
  } else if (s.ratioPct >= 0.5) {
    verdictBox.className = 'verdict-box verdict-watch';
    verdictBadge.className = 'badge badge-amber';
    verdictBadge.textContent = '0.50%–0.70% PORTFOLIO WATCH';
    meterBar.style.backgroundColor = '#f59e0b';
    explain.textContent = `Razor-thin buffer: just ${s.customersLeft} more confused annual-renewal customer${s.customersLeft === 1 ? '' : 's'} will push your account past 0.70% into automated freeze review.`;
  } else {
    verdictBox.className = 'verdict-box verdict-healthy';
    verdictBadge.className = 'badge badge-green';
    verdictBadge.textContent = 'HEALTHY (< 0.50%)';
    meterBar.style.backgroundColor = '#10b981';
    explain.textContent = `Currently safe — you have a buffer of ${s.customersLeft} unrecognized-charge customer${s.customersLeft === 1 ? '' : 's'} this month before crossing the 0.70% danger line.`;
  }

  const enumEl = document.getElementById('enumStatusText');
  enumEl.textContent = `${s.enumPct.toFixed(1)}% (${s.enumPct >= 20 ? 'BREACHED ≥20% VAAI!' : 'SAFE <20%'})`;
  enumEl.style.color = s.enumPct >= 20 ? '#fb7185' : '#34d399';

  document.getElementById('comparisonBody').innerHTML = `
    <tr>
      <td>Do Nothing (Double-Counted)</td>
      <td class="mono" style="color: #fb7185;">${((confused * 2 / settled) * 100).toFixed(2)}%</td>
      <td class="mono">$${s.doNothingAnnualFees.toLocaleString()}/yr + Freeze Risk</td>
    </tr>
    <tr>
      <td>Ethoca / Verifi RDR ($30/alert)</td>
      <td class="mono" style="color: #fbbf24;">${((confused / settled) * 100).toFixed(2)}% (TC40 stays!)</td>
      <td class="mono">$${s.rdrAnnualCost.toLocaleString()}/yr</td>
    </tr>
    <tr>
      <td>Switch to MoR (5% + $0.50)</td>
      <td class="mono">Pooled on MoR</td>
      <td class="mono">+$${s.morExtraAnnualTax.toLocaleString()}/yr extra cut</td>
    </tr>
    <tr class="highlight-row">
      <td><strong>VampGuard Pre-TC40 Lookup</strong></td>
      <td class="mono" style="color: #34d399;"><strong>~${s.vampGuardRatioPct.toFixed(2)}% (0 TC40 on deflected)</strong></td>
      <td class="mono" style="color: #34d399;"><strong>$${s.vampGuardAnnualCost}/yr ($19/mo flat)</strong></td>
    </tr>
  `;
}

function updateDescriptorAudit() {
  const prefix = document.getElementById('descPrefix').value.trim().toUpperCase();
  const suffix = document.getElementById('descSuffix').value.trim().toUpperCase();
  const combined = suffix ? `${prefix}* ${suffix}` : prefix;
  const rendered = combined.slice(0, 22) || 'UNSET DESCRIPTOR';

  const issues = [];
  const warnings = [];
  const forbidden = /[<>\\'"*]/;

  if (prefix.length < 2 || prefix.length > 10) {
    issues.push('Shortened prefix must be 2–10 characters when paired with a dynamic suffix.');
  }
  if (forbidden.test(prefix) || forbidden.test(suffix)) {
    issues.push('Contains characters forbidden by Visa/Stripe (< > \\ \' " *).');
  }
  if (combined.length < 5) {
    issues.push('Total statement descriptor must be at least 5 characters.');
  }
  if (combined.length > 22) {
    issues.push(
      `Exceeds 22 characters (${combined.length} chars) — banks truncate it to "${rendered}", breaking your URL!`
    );
  }
  if (!/\.[A-Z]{2,6}$/.test(suffix) && !/\.[A-Z]{2,6}$/.test(combined)) {
    warnings.push(
      'No lookup domain detected (e.g. BILL.APP.IO). Customers who forgot their login email have no self-refund path and will tap "Report Fraud" in their bank app.'
    );
  }
  if (/\b(LLC|INC|LTD|GMBH|HOLDINGS)\b/.test(combined)) {
    warnings.push(
      'Corporate entity suffix (LLC/HOLDINGS) triggers "unrecognized merchant" panic on consumer cards.'
    );
  }

  const score = Math.max(0, 100 - issues.length * 35 - warnings.length * 20);
  const pill = document.getElementById('descScorePill');
  pill.textContent = `${score} / 100`;
  pill.className = `badge ${issues.length > 0 ? 'badge-red' : warnings.length > 0 ? 'badge-amber' : 'badge-green'}`;

  document.getElementById('descCharCounter').textContent = `${combined.length} / 22 chars`;

  const alertsHtml = [
    ...issues.map(
      (m) => `<li class="alert-li" style="background: var(--rose-bg); border: 1px solid var(--rose-border); color: #fecdd3;">✕ ${esc(m)}</li>`
    ),
    ...warnings.map(
      (m) => `<li class="alert-li" style="background: var(--amber-bg); border: 1px solid var(--amber-border); color: #fde68a;">⚠ ${esc(m)}</li>`
    ),
  ];
  if (alertsHtml.length === 0) {
    alertsHtml.push(
      `<li class="alert-li" style="background: var(--emerald-bg); border: 1px solid var(--emerald-border); color: #a7f3d0;">✓ 100% Visa/Stripe compliant (${combined.length}/22 chars) with visible self-lookup URL.</li>`
    );
  }
  document.getElementById('descAlerts').innerHTML = alertsHtml.join('');

  document.getElementById('stripeCodeSnippet').textContent =
    `// Copy-paste into stripe.checkout.sessions.create / paymentIntents.create:\npayment_intent_data: {\n  statement_descriptor_suffix: "${suffix.slice(0, Math.max(0, 22 - prefix.length - 2))}" // Renders as: "${rendered}"\n}`;

  const banks = [
    { name: 'Chase Mobile (iOS)', sub: 'Pending • Card Ending 4242 • Recurring Software' },
    { name: 'American Express', sub: 'Online Subscription • Tap to dispute or recognize' },
    { name: 'Revolut', sub: 'Card Payment • Instant notification' },
  ];
  document.getElementById('bankPreviewCards').innerHTML = banks
    .map(
      (b) => `
      <div class="phone-card">
        <div>
          <div class="phone-bank">${esc(b.name)}</div>
          <div class="phone-desc">${esc(rendered)}</div>
          <div class="phone-sub">${esc(b.sub)}</div>
        </div>
        <div class="mono" style="font-weight: 800; font-size: 1rem;">-$149.00</div>
      </div>
    `
    )
    .join('');
}

function renderLookupDemo(key) {
  const item = LOOKUP_SCENARIOS[key];
  const area = document.getElementById('lookupDemoArea');
  area.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.8rem;">
      <div>
        <strong style="font-size: 1.02rem;">${esc(item.plan)}</strong>
        <div class="mono" style="font-size: 0.78rem; color: var(--text-muted);">${esc(item.card)}</div>
      </div>
      ${item.verdictBadge}
    </div>
    <div class="kv-row">
      <div class="kv-cell">
        <span>Account Email Used (Masked PII)</span>
        <strong class="mono">${esc(item.maskedEmail)}</strong>
      </div>
      <div class="kv-cell">
        <span>Original Sign-Up Method</span>
        <strong>${esc(item.method)}</strong>
      </div>
      <div class="kv-cell">
        <span>Post-Charge Product Activity</span>
        <strong>${esc(item.usage)}</strong>
      </div>
      <div class="kv-cell">
        <span>Charge Amount</span>
        <strong class="mono">$${esc(item.amount)} USD</strong>
      </div>
    </div>
    <button id="demoExecuteBtn" type="button" class="btn btn-emerald" style="width: 100%;">
      ${esc(item.actionLabel)}
    </button>
    <div id="demoActionResult" style="margin-top: 0.75rem; display: none;" class="alert-li"></div>
  `;

  document.getElementById('demoExecuteBtn').addEventListener('click', () => {
    const resEl = document.getElementById('demoActionResult');
    resEl.style.display = 'block';
    resEl.style.background = 'var(--emerald-bg)';
    resEl.style.border = '1px solid var(--emerald-border)';
    resEl.style.color = '#a7f3d0';
    resEl.textContent = item.outcomeText;
  });
}

function wireEvents() {
  ['settledSlider', 'confusedSlider', 'aovSlider', 'enumSlider', 'rdrToggle'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
      updateCalculator();
    });
  });

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const p = PRESETS[btn.getAttribute('data-preset')];
      document.getElementById('settledSlider').value = p.settled;
      document.getElementById('confusedSlider').value = p.confused;
      document.getElementById('aovSlider').value = p.aov;
      document.getElementById('enumSlider').value = p.enumAttempts;
      document.getElementById('rdrToggle').checked = p.rdr;
      updateCalculator();
    });
  });

  ['descPrefix', 'descSuffix'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateDescriptorAudit);
  });

  document.getElementById('loadBadDescBtn').addEventListener('click', () => {
    document.getElementById('descPrefix').value = 'ZYX HOLDINGS';
    document.getElementById('descSuffix').value = 'LLC*SUBSCRIPTION99';
    updateDescriptorAudit();
  });

  document.querySelectorAll('[data-lookup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-lookup]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderLookupDemo(btn.getAttribute('data-lookup'));
    });
  });

  document.getElementById('waitlistForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawId = document.getElementById('leadIdentifier').value.trim();
    const volume = document.getElementById('leadVolume').value;
    const context = document.getElementById('leadContext').value;
    const out = document.getElementById('waitlistOutcome');
    const diag = lastCalculatedDiagnosis ?? { ratioPct: 0, settled: 350 };

    // Mask email if user entered an email address so public GitHub fallback never leaks raw email!
    const safePublicDomain = rawId.includes('@')
      ? `domain:${rawId.split('@')[1]}`
      : rawId;

    if (LEAD_CONFIG.WAITLIST_WEBHOOK_URL) {
      try {
        const resp = await fetch(LEAD_CONFIG.WAITLIST_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            contact: rawId,
            volume,
            context,
            calculatedVampPct: Number(diag.ratioPct.toFixed(2)),
            settledMonthlyTxns: diag.settled,
            submittedAt: new Date().toISOString(),
          }),
        });
        if (resp.ok) {
          out.innerHTML = `<div class="alert-li" style="background: var(--emerald-bg); border: 1px solid var(--emerald-border); color: #a7f3d0;">✓ Founding $19/mo spot reserved for <strong>${esc(rawId)}</strong>! We'll send your onboarding invite within 24 hours.</div>`;
          return;
        }
      } catch {
        // Fall through to zero-backend GitHub reservation
      }
    }

    const issueTitle = encodeURIComponent(
      `[Founding $19/mo Access] ${safePublicDomain} (${volume})`
    );
    const issueBody = encodeURIComponent(
      `### VampGuard Founding Cohort Reservation ($19/mo Lock-In)\n\n` +
        `- **Project / Domain**: \`${safePublicDomain}\`\n` +
        `- **Monthly Stripe Volume Tier**: \`${volume}\`\n` +
        `- **Primary Pain Point**: \`${context}\`\n` +
        `- **Calculator Snapshot**: \`${diag.ratioPct.toFixed(2)}% VAMP Ratio @ ${diag.settled} monthly CNP txns\`\n\n` +
        `*(Note: Do not paste private API keys or personal emails here — maintainer will reach out via your GitHub profile / project domain.)*`
    );
    const ghUrl = `https://github.com/${LEAD_CONFIG.GITHUB_REPO}/issues/new?title=${issueTitle}&body=${issueBody}`;

    out.innerHTML = `
      <div class="alert-li" style="background: var(--emerald-bg); border: 1px solid var(--emerald-border); color: #ecfdf5; display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;">
        <div>
          <strong>✓ Diagnostic Pass Ready (${diag.ratioPct.toFixed(2)}% VAMP @ ${diag.settled} txns/mo):</strong>
          <div style="font-size: 0.8rem; color: #a7f3d0; margin-top: 0.15rem;">
            Click to confirm your $19/mo Founding Spot ticket on GitHub (your email is automatically redacted for privacy):
          </div>
        </div>
        <a href="${ghUrl}" target="_blank" rel="noopener" class="btn btn-emerald">
          Confirm Spot via GitHub (1-Click) ↗
        </a>
      </div>
    `;
  });
}

if (typeof document !== 'undefined') {
  wireEvents();
  updateCalculator();
  updateDescriptorAudit();
  renderLookupDemo('apple_annual');
}
