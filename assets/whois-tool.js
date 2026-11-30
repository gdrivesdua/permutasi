/**
 * Browser client for /tools/whois/
 * Uses safe DOM creation (textContent only, zero raw HTML injection from API payloads)
 * and pure-JS client-side pre-validation before querying /api/whois.
 */
(function () {
  'use strict';

  var BASE = 36;
  var TMIN = 1;
  var TMAX = 26;
  var SKEW = 38;
  var DAMP = 700;
  var INITIAL_BIAS = 72;
  var INITIAL_N = 128;
  var ASCII_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

  var elForm = document.getElementById('whoisLookupForm');
  var elInput = document.getElementById('whoisDomainInput');
  var elClearBtn = document.getElementById('whoisClearBtn');
  var elSubmitBtn = document.getElementById('whoisSubmitBtn');
  var elSubmitLabel = document.getElementById('whoisSubmitLabel');
  var elError = document.getElementById('whoisErrorBanner');
  var elEmpty = document.getElementById('whoisEmptyState');
  var elLoading = document.getElementById('whoisLoadingState');
  var elResults = document.getElementById('whoisResultsArea');
  var pageLang = document.body.getAttribute('data-page-lang') || 'en';

  var T = {};
  try {
    var i18nEl = document.getElementById('whoisI18nData');
    if (i18nEl && i18nEl.textContent) {
      T = JSON.parse(i18nEl.textContent);
    }
  } catch (e) {
    T = {};
  }

  function txt(key, fallback) {
    return (T && typeof T[key] === 'string' && T[key]) ? T[key] : (fallback || key);
  }

  function errTxt(code, fallback) {
    if (T && T.errors && typeof T.errors[code] === 'string') {
      return T.errors[code];
    }
    return fallback || (T && T.errors && T.errors.INVALID_DOMAIN) || 'Invalid domain name.';
  }

  function adaptBias(delta, numPoints, firstTime) {
    var d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
    d += Math.floor(d / numPoints);
    var k = 0;
    while (d > (((BASE - TMIN) * TMAX) >> 1)) {
      d = Math.floor(d / (BASE - TMIN));
      k += BASE;
    }
    return Math.floor(k + ((BASE - TMIN + 1) * d) / (d + SKEW));
  }

  function encodeDigit(d) {
    return String.fromCharCode(d + 22 + 75 * (d < 26 ? 1 : 0));
  }

  function punycodeLabel(rawLabel) {
    var norm = String(rawLabel || '').normalize('NFC').toLowerCase();
    var cps = Array.from(norm).map(function (c) { return c.codePointAt(0); });
    if (cps.length === 0) return '';
    if (cps.every(function (cp) { return cp < 0x80; })) return norm;
    var output = [];
    for (var i = 0; i < cps.length; i += 1) {
      if (cps[i] < 0x80) output.push(String.fromCodePoint(cps[i]));
    }
    var basicLen = output.length;
    var handled = basicLen;
    if (basicLen > 0) output.push('-');
    var n = INITIAL_N;
    var delta = 0;
    var bias = INITIAL_BIAS;
    while (handled < cps.length) {
      var m = 0x10ffff;
      for (var j = 0; j < cps.length; j += 1) {
        if (cps[j] >= n && cps[j] < m) m = cps[j];
      }
      delta += (m - n) * (handled + 1);
      n = m;
      for (var k = 0; k < cps.length; k += 1) {
        var cp = cps[k];
        if (cp < n) {
          delta += 1;
        } else if (cp === n) {
          var q = delta;
          for (var step = BASE; ; step += BASE) {
            var t = step <= bias ? TMIN : (step >= bias + TMAX ? TMAX : step - bias);
            if (q < t) break;
            output.push(encodeDigit(t + ((q - t) % (BASE - t))));
            q = Math.floor((q - t) / (BASE - t));
          }
          output.push(encodeDigit(q));
          bias = adaptBias(delta, handled + 1, handled === basicLen);
          delta = 0;
          handled += 1;
        }
      }
      delta += 1;
      n += 1;
    }
    return 'xn--' + output.join('');
  }

  function preValidateClientInput(rawInput) {
    var raw = String(rawInput || '').trim();
    if (!raw) return { ok: false, code: 'EMPTY_INPUT' };
    if (raw.length > 512) return { ok: false, code: 'INPUT_TOO_LONG' };

    var candidate = raw;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
      try {
        candidate = new URL(candidate).hostname || '';
      } catch (e) {
        return { ok: false, code: 'INVALID_URL' };
      }
    } else if (/[/?#]/.test(candidate)) {
      candidate = candidate.split(/[/?#]/)[0].trim();
    }
    if (candidate.indexOf('@') !== -1) candidate = candidate.split('@').pop() || '';
    candidate = candidate.replace(/:\d{1,5}$/, '').replace(/^\.+|\.+$/g, '').trim();

    if (/^as\d{1,10}$/i.test(candidate)) return { ok: false, code: 'UNSUPPORTED_QUERY_TYPE' };
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(candidate) || (/^[0-9a-f:]+$/i.test(candidate.replace(/^\[|\]$/g, '')) && candidate.indexOf(':') !== -1)) {
      return { ok: false, code: 'UNSUPPORTED_QUERY_TYPE' };
    }
    if (/\s/.test(candidate)) return { ok: false, code: 'INVALID_DOMAIN' };

    var ascii = candidate.normalize('NFC').toLowerCase().split('.').map(punycodeLabel).join('.');
    if (!ascii || ascii.length > 253) return { ok: false, code: 'INVALID_DOMAIN' };
    var labels = ascii.split('.');
    if (labels.length < 2) return { ok: false, code: 'INVALID_DOMAIN' };
    for (var i = 0; i < labels.length; i += 1) {
      if (!ASCII_LABEL_RE.test(labels[i])) return { ok: false, code: 'INVALID_DOMAIN' };
    }
    var rootTld = labels[labels.length - 1];
    if (/^\d+$/.test(rootTld) || (rootTld.length < 2 && rootTld.indexOf('xn--') !== 0)) {
      return { ok: false, code: 'INVALID_TLD' };
    }
    return { ok: true, raw: raw, ascii: ascii };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function sanitizeHttpUrl(rawUrl) {
    if (!rawUrl) return null;
    try {
      var u = new URL(String(rawUrl).trim());
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        return u.toString();
      }
    } catch (e) {}
    return null;
  }

  function formatDateDisplay(iso) {
    if (!iso) return txt('notDisclosed', 'Not disclosed');
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    try {
      return new Intl.DateTimeFormat(pageLang || 'en', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        timeZone: 'UTC'
      }).format(d) + ' UTC';
    } catch (e) {
      return d.toISOString().slice(0, 10) + ' UTC';
    }
  }

  function formatIsoDayOnly(iso) {
    if (!iso) return '—';
    return String(iso).slice(0, 10);
  }

  function formatAgeText(age) {
    if (!age) return txt('ageUnknown', 'Creation date unavailable');
    return age.years + txt('unitYears', 'y') + ' ' + age.months + txt('unitMonths', 'm') + ' ' + age.days + txt('unitDays', 'd');
  }

  function showError(message) {
    elError.textContent = message;
    elError.classList.remove('hidden');
  }

  function hideError() {
    elError.textContent = '';
    elError.classList.add('hidden');
  }

  function setLoading(isLoading) {
    elSubmitBtn.disabled = isLoading;
    elSubmitLabel.textContent = isLoading ? txt('lookingUpBtn', 'Inspecting...') : txt('lookupBtn', 'Inspect Domain');
    elLoading.classList.toggle('hidden', !isLoading);
    if (isLoading) {
      elEmpty.classList.add('hidden');
      elResults.classList.add('hidden');
    }
  }

  function updateClearButton() {
    if (!elClearBtn || !elInput) return;
    elClearBtn.classList.toggle('hidden', !elInput.value.trim());
  }

  function buildStatusBadge(label, variant) {
    var styles = {
      green: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300',
      amber: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300',
      red: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300',
      blue: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300',
      neutral: 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
    };
    return el(
      'span',
      'inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs font-semibold ' + (styles[variant] || styles.neutral),
      label
    );
  }

  function buildMetaLine(data) {
    var meta = data.meta || {};
    var parts = [];
    parts.push(txt('metaSource', 'Source') + ': ' + (meta.source || 'RDAP'));
    if (meta.server) parts.push(txt('metaServer', 'Server') + ': ' + meta.server);
    if (typeof meta.latencyMs === 'number') parts.push(txt('metaLatency', 'Latency') + ': ' + meta.latencyMs + ' ms');
    if (meta.checkedAt) parts.push(txt('metaChecked', 'Checked') + ': ' + formatIsoDayOnly(meta.checkedAt));
    parts.push(meta.cached ? txt('metaCached', 'Cached') : txt('metaLive', 'Live'));
    return el('p', 'text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 break-all', parts.join('  ·  '));
  }

  function renderResults(data, currentQueryInput) {
    elResults.replaceChildren();
    elEmpty.classList.add('hidden');

    var domainInfo = data.domain || {};
    var statusVariant = data.lookupStatus === 'registered'
      ? 'green'
      : (data.lookupStatus === 'unregistered' ? 'blue' : 'amber');
    var statusLabel = data.lookupStatus === 'registered'
      ? txt('statusRegistered', 'Registered')
      : (data.lookupStatus === 'unregistered'
        ? txt('statusUnregistered', 'Not Registered / Available')
        : txt('statusFallback', 'RDAP Unavailable · Fallback Diagnostics'));

    // Top Summary Header Card + View Switcher Tabs
    var headerCard = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4');
    var topRow = el('div', 'flex flex-col sm:flex-row sm:items-start justify-between gap-3');
    var titleGroup = el('div', 'space-y-1.5 min-w-0');

    var domainHeadingRow = el('div', 'flex flex-wrap items-center gap-2.5');
    domainHeadingRow.appendChild(el('h2', 'text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white break-all', domainInfo.displayDomain || domainInfo.asciiDomain || ''));
    domainHeadingRow.appendChild(buildStatusBadge(statusLabel, statusVariant));
    titleGroup.appendChild(domainHeadingRow);

    if (domainInfo.isIdn && domainInfo.asciiDomain) {
      var idnLine = el('p', 'text-xs font-mono text-slate-600 dark:text-slate-300');
      idnLine.textContent = txt('idnLabel', 'Punycode (A-label):') + ' ' + domainInfo.asciiDomain;
      titleGroup.appendChild(idnLine);
    }
    if (domainInfo.extractedFromUrl && domainInfo.extractedHost) {
      var urlLine = el('p', 'text-xs font-mono text-slate-500 dark:text-slate-400');
      urlLine.textContent = txt('urlExtractedNote', 'Extracted domain from URL:') + ' ' + domainInfo.queriedDomain;
      titleGroup.appendChild(urlLine);
    }
    titleGroup.appendChild(buildMetaLine(data));

    var actionsWrap = el('div', 'flex items-center gap-2 shrink-0');
    var refreshBtn = el('button', 'min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors', txt('refreshBtn', 'Force Refresh'));
    refreshBtn.type = 'button';
    refreshBtn.addEventListener('click', function () {
      runLookup(currentQueryInput, true);
    });
    actionsWrap.appendChild(refreshBtn);

    topRow.appendChild(titleGroup);
    topRow.appendChild(actionsWrap);
    headerCard.appendChild(topRow);

    // Tab Navigation (Overview vs Raw RDAP Mode)
    var tabBar = el('div', 'flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800');
    var tabButtons = el('div', 'inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950');
    var btnOverview = el('button', 'min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm transition-colors', txt('tabOverview', 'Overview & Analysis'));
    btnOverview.type = 'button';
    var btnRaw = el('button', 'min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors', txt('tabRawRdap', 'RDAP Mode (Raw JSON)'));
    btnRaw.type = 'button';
    tabButtons.appendChild(btnOverview);
    tabButtons.appendChild(btnRaw);
    tabBar.appendChild(tabButtons);
    headerCard.appendChild(tabBar);
    elResults.appendChild(headerCard);

    // Tab Panels
    var overviewPane = el('div', 'space-y-5');
    var rawPane = el('section', 'hidden bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3');

    var activeTabCls = 'min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm transition-colors';
    var inactiveTabCls = 'min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors';

    btnOverview.addEventListener('click', function () {
      btnOverview.className = activeTabCls;
      btnRaw.className = inactiveTabCls;
      overviewPane.classList.remove('hidden');
      rawPane.classList.add('hidden');
    });
    btnRaw.addEventListener('click', function () {
      btnRaw.className = activeTabCls;
      btnOverview.className = inactiveTabCls;
      rawPane.classList.remove('hidden');
      overviewPane.classList.add('hidden');
    });

    // Populate Raw RDAP JSON Pane
    var rawTop = el('div', 'flex items-center justify-between gap-3');
    rawTop.appendChild(el('h3', 'text-sm font-bold text-slate-900 dark:text-white', txt('tabRawRdap', 'RDAP Mode (Raw JSON)')));
    var copyJsonBtn = el('button', 'min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors', txt('copyJsonBtn', 'Copy JSON'));
    copyJsonBtn.type = 'button';
    var jsonPayloadObj = data.rawRdap || data;
    var jsonPayloadStr = JSON.stringify(jsonPayloadObj, null, 2);
    copyJsonBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(jsonPayloadStr).then(function () {
          copyJsonBtn.textContent = txt('copiedJsonBtn', 'Copied');
          setTimeout(function () {
            copyJsonBtn.textContent = txt('copyJsonBtn', 'Copy JSON');
          }, 1800);
        }).catch(function () {});
      }
    });
    rawTop.appendChild(copyJsonBtn);
    rawPane.appendChild(rawTop);

    if (!data.rawRdap) {
      rawPane.appendChild(el('p', 'text-xs text-slate-500 dark:text-slate-400', txt('rawRdapEmpty', 'Raw RDAP JSON is unavailable for this lookup.')));
    }
    var pre = el('pre', 'p-4 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[520px] border border-slate-800');
    var code = el('code', '', jsonPayloadStr);
    pre.appendChild(code);
    rawPane.appendChild(pre);

    // Populate Overview Pane depending on lookupStatus
    if (data.lookupStatus === 'unregistered') {
      var unregCard = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-2');
      unregCard.appendChild(el('h3', 'text-base font-bold text-slate-900 dark:text-white', txt('unregisteredTitle', 'No registration record found in RDAP')));
      unregCard.appendChild(el('p', 'text-sm text-slate-600 dark:text-slate-300 leading-relaxed', txt('unregisteredDesc', '')));
      overviewPane.appendChild(unregCard);
    } else if (data.lookupStatus === 'fallback') {
      var fbCard = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-amber-900/70 p-5 sm:p-6 space-y-3');
      fbCard.appendChild(el('h3', 'text-base font-bold text-slate-900 dark:text-white', txt('fallbackTitle', 'Live RDAP query could not retrieve full record')));
      var diag = data.diagnostics || {};
      if (diag.edgePort43Unavailable) {
        fbCard.appendChild(el('p', 'text-sm text-slate-600 dark:text-slate-300 leading-relaxed', txt('fallbackEdgeNotice', '')));
      }
      var diagGrid = el('dl', 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs');
      if (diag.whoisServer) {
        var dt1 = el('div', 'space-y-0.5');
        dt1.appendChild(el('dt', 'text-slate-500 dark:text-slate-400 font-medium', txt('fallbackWhoisServerLabel', 'Designated WHOIS server')));
        dt1.appendChild(el('dd', 'font-mono font-semibold text-slate-900 dark:text-white', diag.whoisServer));
        diagGrid.appendChild(dt1);
      }
      if (diag.suggestedWhoisCommand) {
        var dt2 = el('div', 'space-y-0.5');
        dt2.appendChild(el('dt', 'text-slate-500 dark:text-slate-400 font-medium', txt('fallbackCommandLabel', 'CLI fallback check')));
        dt2.appendChild(el('dd', 'font-mono text-slate-900 dark:text-white', diag.suggestedWhoisCommand));
        diagGrid.appendChild(dt2);
      }
      fbCard.appendChild(diagGrid);
      var safeIana = sanitizeHttpUrl(diag.ianaRootZoneUrl);
      if (safeIana) {
        var ianaLink = el('a', 'inline-flex items-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline', txt('fallbackIanaLink', 'View TLD record on IANA Root Zone DB') + ' →');
        ianaLink.href = safeIana;
        ianaLink.target = '_blank';
        ianaLink.rel = 'nofollow noopener noreferrer';
        fbCard.appendChild(ianaLink);
      }
      overviewPane.appendChild(fbCard);
    } else {
      // Registered domain full analysis
      var summary = data.summary || {};
      var dates = data.dates || {};
      var locks = summary.locks || {};
      var dnssec = summary.dnssec || {};

      // 1. Domain Age & Expiration Metrics
      var metricsGrid = el('section', 'grid grid-cols-1 md:grid-cols-2 gap-4');

      var ageCard = el('div', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-2');
      ageCard.appendChild(el('p', 'text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400', txt('ageLabel', 'Domain Age')));
      ageCard.appendChild(el('p', 'text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white', formatAgeText(dates.age)));
      if (dates.age) {
        ageCard.appendChild(el('p', 'text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400', dates.age.totalDays.toLocaleString() + ' ' + txt('ageTotalDays', 'total days')));
      }
      metricsGrid.appendChild(ageCard);

      var expiryCard = el('div', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-2');
      expiryCard.appendChild(el('p', 'text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400', txt('daysUntilExpiryLabel', 'Days Until Expiration')));
      var expState = (dates.expiry && dates.expiry.state) || 'unknown';
      var expDays = dates.expiry ? dates.expiry.daysRemaining : null;
      var expValText = expDays === null
        ? '—'
        : (expDays < 0
          ? Math.abs(expDays) + ' ' + txt('daysPastExpiry', 'days past expiration')
          : expDays + ' ' + txt('daysRemainingUnit', 'days remaining'));
      var expBadgeVariant = expState === 'safe' ? 'green' : (expState === 'warning' ? 'amber' : (expState === 'expired' ? 'red' : 'neutral'));
      var expStateLabel = expState === 'safe'
        ? txt('expiryStateSafe', 'Safe (>30 days remaining)')
        : (expState === 'warning'
          ? txt('expiryStateWarning', 'Expiring Soon (≤30 days)')
          : (expState === 'expired' ? txt('expiryStateExpired', 'Expired') : txt('expiryStateUnknown', 'Expiration date undisclosed')));
      expiryCard.appendChild(el('p', 'text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white', expValText));
      expiryCard.appendChild(buildStatusBadge(expStateLabel, expBadgeVariant));
      metricsGrid.appendChild(expiryCard);
      overviewPane.appendChild(metricsGrid);

      // 2. Domain Summary, EPP Statuses, DNSSEC & 6 EPP Locks
      var lockSection = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5');
      var lockHead = el('div', 'flex flex-wrap items-center justify-between gap-3');
      lockHead.appendChild(el('h3', 'text-base font-bold text-slate-900 dark:text-white', txt('sectionSummary', 'Domain Summary & EPP Locks')));
      var dnssecVariant = dnssec.status === 'signed' ? 'green' : (dnssec.status === 'unsigned' ? 'neutral' : 'amber');
      var dnssecLabelText = dnssec.status === 'signed'
        ? txt('dnssecSigned', 'Signed (Active)')
        : (dnssec.status === 'unsigned' ? txt('dnssecUnsigned', 'Unsigned') : txt('dnssecUnknown', 'Not detected'));
      var dnssecWrap = el('div', 'inline-flex items-center gap-2 text-xs');
      dnssecWrap.appendChild(el('span', 'font-semibold text-slate-500 dark:text-slate-400', txt('dnssecLabel', 'DNSSEC') + ':'));
      dnssecWrap.appendChild(buildStatusBadge(dnssecLabelText, dnssecVariant));
      lockHead.appendChild(dnssecWrap);
      lockSection.appendChild(lockHead);

      // Meta row: Registry Domain ID + EPP status codes
      var subMeta = el('div', 'grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs');
      var regIdCol = el('div', 'md:col-span-4 space-y-1');
      regIdCol.appendChild(el('p', 'font-semibold text-slate-500 dark:text-slate-400', txt('registryIdLabel', 'Registry Domain ID')));
      regIdCol.appendChild(el('p', 'font-mono text-slate-900 dark:text-white break-all', summary.handle || txt('notDisclosed', 'Not disclosed')));
      subMeta.appendChild(regIdCol);

      var eppCol = el('div', 'md:col-span-8 space-y-1');
      eppCol.appendChild(el('p', 'font-semibold text-slate-500 dark:text-slate-400', txt('eppStatusesLabel', 'EPP Status Codes')));
      var eppList = Array.isArray(summary.statuses) ? summary.statuses : [];
      if (eppList.length === 0) {
        eppCol.appendChild(el('p', 'text-slate-500 dark:text-slate-400', txt('noStatusesLabel', 'No EPP status codes reported')));
      } else {
        eppCol.appendChild(el('p', 'font-mono text-slate-800 dark:text-slate-200 break-words', eppList.join(' · ')));
      }
      subMeta.appendChild(eppCol);
      lockSection.appendChild(subMeta);

      // 6 Explicit Lock Checks
      var lockKeys = [
        'clientTransferProhibited',
        'serverTransferProhibited',
        'clientUpdateProhibited',
        'serverUpdateProhibited',
        'clientDeleteProhibited',
        'serverDeleteProhibited'
      ];
      var lockGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3');
      var locksDict = T.locks || {};
      lockKeys.forEach(function (lockKey) {
        var isLocked = Boolean(locks[lockKey]);
        var lockMeta = locksDict[lockKey] || { title: lockKey, desc: '' };
        var tile = el('div', 'p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1.5');
        var row = el('div', 'flex items-center justify-between gap-2');
        row.appendChild(el('span', 'text-xs font-bold text-slate-900 dark:text-white', lockMeta.title));
        row.appendChild(buildStatusBadge(isLocked ? txt('lockLocked', 'Locked') : txt('lockUnlocked', 'Unlocked'), isLocked ? 'green' : 'neutral'));
        tile.appendChild(row);
        tile.appendChild(el('p', 'text-[11px] font-mono text-slate-500 dark:text-slate-400', lockKey));
        if (lockMeta.desc) {
          tile.appendChild(el('p', 'text-xs text-slate-600 dark:text-slate-300', lockMeta.desc));
        }
        lockGrid.appendChild(tile);
      });
      lockSection.appendChild(lockGrid);
      overviewPane.appendChild(lockSection);

      // 3. Domain Lifecycle Timeline
      var lifecycle = data.lifecycle || {};
      var milestones = lifecycle.milestones || {};
      var lifeSection = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5');
      lifeSection.appendChild(el('h3', 'text-base font-bold text-slate-900 dark:text-white', txt('sectionLifecycle', 'Domain Lifecycle Timeline')));

      var milestoneList = [
        { label: txt('milestoneRegistered', 'Registered'), date: milestones.registered && milestones.registered.date },
        { label: txt('milestoneLastChanged', 'Last changed'), date: milestones.lastChanged && milestones.lastChanged.date },
        { label: txt('milestoneToday', 'Today'), date: milestones.today && milestones.today.date, highlight: true },
        { label: txt('milestoneExpires', 'Expires'), date: milestones.expires && milestones.expires.date }
      ];
      var msGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3');
      milestoneList.forEach(function (ms) {
        var boxCls = ms.highlight
          ? 'p-3.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 space-y-1'
          : 'p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1';
        var box = el('div', boxCls);
        box.appendChild(el('p', 'text-xs font-semibold text-slate-500 dark:text-slate-400', ms.label));
        box.appendChild(el('p', 'text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white', formatDateDisplay(ms.date)));
        msGrid.appendChild(box);
      });
      lifeSection.appendChild(msGrid);

      if (lifecycle.projectedIfUnrenewed) {
        var proj = lifecycle.projectedIfUnrenewed;
        var projWrap = el('div', 'pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3');
        var projHeader = el('div', 'flex flex-wrap items-center justify-between gap-2');
        projHeader.appendChild(el('h4', 'text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200', txt('projectedTitle', 'Indicative Post-Expiration Phases (If Unrenewed)')));
        projHeader.appendChild(buildStatusBadge(txt('projectedBadge', 'Indicative Estimate'), 'amber'));
        projWrap.appendChild(projHeader);

        var phases = [
          {
            title: txt('phaseGrace', "Registrar's grace period"),
            range: txt('dayOffsetPrefix', 'Days +') + proj.gracePeriod.offsetDaysStart + '–' + proj.gracePeriod.offsetDaysEnd,
            datesText: formatIsoDayOnly(proj.gracePeriod.start) + ' → ' + formatIsoDayOnly(proj.gracePeriod.end)
          },
          {
            title: txt('phaseRedemption', 'Redemption period'),
            range: txt('dayOffsetPrefix', 'Days +') + proj.redemptionPeriod.offsetDaysStart + '–' + proj.redemptionPeriod.offsetDaysEnd,
            datesText: formatIsoDayOnly(proj.redemptionPeriod.start) + ' → ' + formatIsoDayOnly(proj.redemptionPeriod.end)
          },
          {
            title: txt('phasePendingDelete', 'Pending delete'),
            range: txt('dayOffsetPrefix', 'Days +') + proj.pendingDelete.offsetDaysStart + '–' + proj.pendingDelete.offsetDaysEnd,
            datesText: formatIsoDayOnly(proj.pendingDelete.start) + ' → ' + formatIsoDayOnly(proj.pendingDelete.end)
          },
          {
            title: txt('phaseFreeAgain', 'Estimated free again'),
            range: txt('dayOffsetPrefix', 'Days +') + proj.estimatedAvailable.offsetDays + '+',
            datesText: '~' + formatIsoDayOnly(proj.estimatedAvailable.date)
          }
        ];

        var projGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3');
        phases.forEach(function (ph) {
          var card = el('div', 'p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-950/40 space-y-1');
          card.appendChild(el('p', 'text-xs font-semibold text-slate-900 dark:text-white', ph.title));
          card.appendChild(el('p', 'text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-300', ph.range));
          card.appendChild(el('p', 'text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300', ph.datesText));
          projGrid.appendChild(card);
        });
        projWrap.appendChild(projGrid);
        lifeSection.appendChild(projWrap);
      }
      overviewPane.appendChild(lifeSection);

      // 4. Registrar, Registry, Nameservers & Contacts
      var infraSection = el('section', 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5');
      infraSection.appendChild(el('h3', 'text-base font-bold text-slate-900 dark:text-white', txt('sectionInfra', 'Registrar, Registry & Nameservers')));

      var registrar = data.registrar || {};
      var registry = data.registry || {};
      var contacts = data.contacts || {};
      var abuse = contacts.abuse || {};

      var infraGrid = el('dl', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs pt-2 border-t border-slate-200 dark:border-slate-800');
      var addField = function (label, value, isMono, safeLinkUrl) {
        var wrap = el('div', 'space-y-1');
        wrap.appendChild(el('dt', 'font-semibold text-slate-500 dark:text-slate-400', label));
        if (safeLinkUrl) {
          var a = el('a', 'inline-block font-mono text-blue-600 dark:text-blue-400 hover:underline break-all', value || safeLinkUrl);
          a.href = safeLinkUrl;
          a.target = '_blank';
          a.rel = 'nofollow noopener noreferrer';
          wrap.appendChild(a);
        } else {
          wrap.appendChild(el('dd', (isMono ? 'font-mono tabular-nums ' : '') + 'text-slate-900 dark:text-white break-words', value || txt('notDisclosed', 'Not disclosed')));
        }
        infraGrid.appendChild(wrap);
      };

      addField(txt('registrarLabel', 'Registrar'), registrar.name, false);
      addField(txt('ianaIdLabel', 'IANA ID'), registrar.ianaId, true);
      addField(txt('registryTldLabel', 'Registry TLD'), registry.tld, true);
      addField(txt('whoisServerLabel', 'WHOIS Server'), registry.whoisServer, true);
      addField(txt('rdapEndpointLabel', 'RDAP Server'), registry.rdapServer, true, sanitizeHttpUrl(registry.rdapServer));
      addField(txt('registrarUrlLabel', 'Registrar Portal'), registrar.url, true, sanitizeHttpUrl(registrar.url));

      infraSection.appendChild(infraGrid);

      // Nameservers & Abuse Contact row
      var nsAbuseGrid = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs');
      var nsCol = el('div', 'space-y-2');
      nsCol.appendChild(el('h4', 'font-semibold text-slate-700 dark:text-slate-200', txt('nameserversLabel', 'Authoritative Nameservers')));
      var nsList = Array.isArray(data.nameservers) ? data.nameservers : [];
      if (nsList.length === 0) {
        nsCol.appendChild(el('p', 'text-slate-500 dark:text-slate-400', txt('noNameserversLabel', 'No nameservers returned by registry')));
      } else {
        var ulNs = el('ul', 'space-y-1 font-mono text-slate-900 dark:text-slate-100');
        nsList.forEach(function (ns) {
          ulNs.appendChild(el('li', 'px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800', ns));
        });
        nsCol.appendChild(ulNs);
      }
      nsAbuseGrid.appendChild(nsCol);

      var abuseCol = el('div', 'space-y-2');
      abuseCol.appendChild(el('h4', 'font-semibold text-slate-700 dark:text-slate-200', txt('abuseContactLabel', 'Abuse Contact')));
      if (!abuse.email && !abuse.phone) {
        abuseCol.appendChild(el('p', 'text-slate-500 dark:text-slate-400', txt('noAbuseContactLabel', 'No public abuse email or phone disclosed')));
      } else {
        var abuseBox = el('div', 'p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono');
        if (abuse.email) abuseBox.appendChild(el('p', 'text-slate-900 dark:text-white break-all', abuse.email));
        if (abuse.phone) abuseBox.appendChild(el('p', 'text-slate-700 dark:text-slate-300', abuse.phone));
        abuseCol.appendChild(abuseBox);
      }
      abuseCol.appendChild(el('p', 'font-semibold text-slate-700 dark:text-slate-200 pt-2', txt('privacyStatusLabel', 'Registrant Privacy')));
      abuseCol.appendChild(el('p', 'text-slate-600 dark:text-slate-300', contacts.registrantRedacted ? txt('privacyRedacted', 'Redacted') : txt('privacyPublic', 'Public')));
      nsAbuseGrid.appendChild(abuseCol);
      infraSection.appendChild(nsAbuseGrid);

      // Contact Owner / ICANN RDRS / UDRP Guidance Box
      var guideBox = el('div', 'p-4 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2');
      guideBox.appendChild(el('h4', 'text-xs font-bold text-slate-900 dark:text-white', txt('contactGuideTitle', 'Contacting the Owner, Requesting Data & Disputes')));
      var guideUl = el('ul', 'list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed');
      guideUl.appendChild(el('li', '', txt('contactGuideOwner', '')));
      guideUl.appendChild(el('li', '', txt('contactGuideRdrs', '')));
      guideUl.appendChild(el('li', '', txt('contactGuideUdrp', '')));
      guideBox.appendChild(guideUl);

      var guideLinks = el('div', 'flex flex-wrap gap-3 pt-1 text-xs');
      var channels = contacts.contactChannels || {};
      var rdrsHref = sanitizeHttpUrl(channels.rdrsUrl || 'https://rdrs.icann.org/');
      var udrpHref = sanitizeHttpUrl(channels.udrpUrl || 'https://www.icann.org/resources/pages/help/dndr/udrp-en');
      if (rdrsHref) {
        var rdrsA = el('a', 'font-semibold text-blue-600 dark:text-blue-400 hover:underline', txt('rdrsLinkLabel', 'Open ICANN RDRS') + ' →');
        rdrsA.href = rdrsHref;
        rdrsA.target = '_blank';
        rdrsA.rel = 'nofollow noopener noreferrer';
        guideLinks.appendChild(rdrsA);
      }
      if (udrpHref) {
        var udrpA = el('a', 'font-semibold text-blue-600 dark:text-blue-400 hover:underline', txt('udrpLinkLabel', 'ICANN UDRP Policy') + ' →');
        udrpA.href = udrpHref;
        udrpA.target = '_blank';
        udrpA.rel = 'nofollow noopener noreferrer';
        guideLinks.appendChild(udrpA);
      }
      guideBox.appendChild(guideLinks);
      infraSection.appendChild(guideBox);

      overviewPane.appendChild(infraSection);
    }

    elResults.appendChild(overviewPane);
    elResults.appendChild(rawPane);
    elResults.classList.remove('hidden');
  }

  function syncUrlQueryParam(domainValue) {
    try {
      var u = new URL(window.location.href);
      if (domainValue) {
        u.searchParams.set('domain', domainValue);
      } else {
        u.searchParams.delete('domain');
      }
      window.history.replaceState(null, '', u.pathname + u.search);
    } catch (e) {}
  }

  function runLookup(rawValue, bypassCache) {
    hideError();
    var check = preValidateClientInput(rawValue);
    if (!check.ok) {
      showError(errTxt(check.code));
      return;
    }

    syncUrlQueryParam(check.raw);
    setLoading(true);

    var apiUrl = '/api/whois?domain=' + encodeURIComponent(check.raw) + (bypassCache ? '&refresh=1' : '');
    fetch(apiUrl, { headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.json().then(function (json) {
          return { status: res.status, json: json };
        });
      })
      .then(function (resp) {
        setLoading(false);
        if (!resp.json || resp.json.ok === false) {
          var code = (resp.json && resp.json.code) || 'INVALID_DOMAIN';
          showError(errTxt(code, resp.json && resp.json.error));
          return;
        }
        renderResults(resp.json, check.raw);
      })
      .catch(function () {
        setLoading(false);
        showError(errTxt('NETWORK_ERROR'));
      });
  }

  if (elForm) {
    elForm.addEventListener('submit', function (e) {
      e.preventDefault();
      runLookup(elInput ? elInput.value : '', false);
    });
  }

  if (elInput) {
    elInput.addEventListener('input', updateClearButton);
  }

  if (elClearBtn) {
    elClearBtn.addEventListener('click', function () {
      if (elInput) {
        elInput.value = '';
        elInput.focus();
      }
      updateClearButton();
      hideError();
      elResults.replaceChildren();
      elResults.classList.add('hidden');
      elEmpty.classList.remove('hidden');
      syncUrlQueryParam('');
    });
  }

  var sampleBtns = document.querySelectorAll('.whois-sample-btn');
  for (var i = 0; i < sampleBtns.length; i += 1) {
    sampleBtns[i].addEventListener('click', function () {
      var sample = this.getAttribute('data-sample-domain') || '';
      if (elInput) elInput.value = sample;
      updateClearButton();
      runLookup(sample, false);
    });
  }

  // Auto-run if ?domain= or ?q= is present in URL
  try {
    var params = new URLSearchParams(window.location.search);
    var initialDomain = (params.get('domain') || params.get('q') || '').trim();
    if (initialDomain && elInput) {
      elInput.value = initialDomain;
      updateClearButton();
      runLookup(initialDomain, false);
    }
  } catch (e) {}
})();
