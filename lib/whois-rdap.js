/**
 * Shared Domain / IDN Punycode / RDAP-First & WHOIS Fallback Engine.
 * Runtime-agnostic ESM (zero Node built-in imports) for Cloudflare Pages Functions + Node.js server.
 */

const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;

const ASCII_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DOMAIN_CHAR_CAP = 253;
const RDAP_TIMEOUT_MS = 8000;
const IANA_BOOTSTRAP_URL = 'https://data.iana.org/rdap/dns.json';
const IANA_BOOTSTRAP_TTL_MS = 12 * 60 * 60 * 1000;
const RESULT_CACHE_SUCCESS_TTL_MS = 30 * 60 * 1000;
const RESULT_CACHE_MISS_TTL_MS = 3 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

export const MULTI_LEVEL_SUFFIXES = [
  // Indonesia (.id)
  'web.id', 'my.id', 'co.id', 'biz.id', 'or.id', 'ac.id', 'sch.id', 'net.id', 'go.id', 'mil.id', 'ponpes.id', 'desa.id',
  // UK (.uk)
  'co.uk', 'org.uk', 'me.uk', 'ac.uk', 'gov.uk', 'ltd.uk', 'plc.uk', 'net.uk', 'sch.uk',
  // Japan (.jp)
  'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp', 'ad.jp', 'ed.jp', 'gr.jp', 'lg.jp',
  // Australia & New Zealand
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'asn.au', 'id.au',
  'co.nz', 'org.nz', 'net.nz', 'govt.nz', 'ac.nz', 'maori.nz', 'school.nz',
  // Brazil, Mexico, Argentina, Colombia, Spain
  'com.br', 'net.br', 'org.br', 'edu.br', 'gov.br', 'art.br', 'blog.br', 'dev.br',
  'com.mx', 'org.mx', 'net.mx', 'edu.mx', 'gob.mx',
  'com.ar', 'org.ar', 'net.ar', 'edu.ar', 'gob.ar',
  'com.co', 'org.co', 'net.co', 'edu.co', 'gov.co',
  'com.es', 'org.es', 'nom.es', 'edu.es', 'gob.es',
  // Asia-Pacific & Europe multi-level ccTLDs
  'com.sg', 'org.sg', 'net.sg', 'edu.sg', 'gov.sg',
  'com.my', 'net.my', 'org.my', 'edu.my', 'gov.my',
  'com.hk', 'org.hk', 'net.hk', 'edu.hk', 'gov.hk',
  'com.tw', 'org.tw', 'net.tw', 'edu.tw', 'gov.tw',
  'co.kr', 'or.kr', 'ne.kr', 're.kr', 'pe.kr', 'go.kr',
  'co.in', 'org.in', 'net.in', 'firm.in', 'gen.in', 'ind.in', 'ac.in', 'gov.in',
  'co.za', 'org.za', 'net.za', 'web.za', 'ac.za', 'gov.za',
  'co.th', 'in.th', 'ac.th', 'or.th', 'go.th',
  'com.tr', 'org.tr', 'net.tr', 'gen.tr', 'biz.tr', 'info.tr',
  'com.vn', 'net.vn', 'org.vn', 'edu.vn', 'gov.vn',
  'com.ph', 'org.ph', 'net.ph', 'edu.ph', 'gov.ph',
  'co.il', 'org.il', 'net.il', 'ac.il', 'gov.il',
  'com.sa', 'net.sa', 'org.sa', 'edu.sa',
  'com.eg', 'edu.eg', 'gov.eg',
  'com.ng', 'org.ng', 'edu.ng', 'gov.ng',
  'co.ke', 'or.ke', 'ac.ke', 'go.ke',
  'com.ua', 'org.ua', 'net.ua', 'kiev.ua',
  'com.pl', 'net.pl', 'org.pl', 'waw.pl',
  'eu.com', 'uk.com', 'us.com', 'de.com', 'jpn.com', 'co.com'
].sort((a, b) => b.length - a.length || a.localeCompare(b));

/**
 * Curated custom RDAP endpoints for ccTLDs / gTLDs that have official RDAP services
 * (also checked alongside/before IANA bootstrap so multi-level ccTLDs and key registries resolve fast).
 */
export const CUSTOM_RDAP_SERVERS = {
  id: 'https://rdap.pandi.id/rdap/',
  'web.id': 'https://rdap.pandi.id/rdap/',
  'my.id': 'https://rdap.pandi.id/rdap/',
  'co.id': 'https://rdap.pandi.id/rdap/',
  'biz.id': 'https://rdap.pandi.id/rdap/',
  'or.id': 'https://rdap.pandi.id/rdap/',
  'ac.id': 'https://rdap.pandi.id/rdap/',
  'sch.id': 'https://rdap.pandi.id/rdap/',
  'net.id': 'https://rdap.pandi.id/rdap/',
  'go.id': 'https://rdap.pandi.id/rdap/',
  com: 'https://rdap.verisign.com/com/v1/',
  net: 'https://rdap.verisign.com/net/v1/',
  org: 'https://rdap.publicinterestregistry.org/rdap/',
  de: 'https://rdap.denic.de/',
  uk: 'https://rdap.nominet.uk/uk/',
  'co.uk': 'https://rdap.nominet.uk/uk/',
  'org.uk': 'https://rdap.nominet.uk/uk/',
  'me.uk': 'https://rdap.nominet.uk/uk/',
  'ltd.uk': 'https://rdap.nominet.uk/uk/',
  'plc.uk': 'https://rdap.nominet.uk/uk/',
  jp: 'https://rdap.jprs.jp/rdap/',
  'co.jp': 'https://rdap.jprs.jp/rdap/',
  'ne.jp': 'https://rdap.jprs.jp/rdap/',
  'or.jp': 'https://rdap.jprs.jp/rdap/',
  fr: 'https://rdap.nic.fr/',
  br: 'https://rdap.registro.br/',
  'com.br': 'https://rdap.registro.br/',
  'net.br': 'https://rdap.registro.br/',
  'org.br': 'https://rdap.registro.br/',
  au: 'https://rdap.auda.org.au/',
  'com.au': 'https://rdap.auda.org.au/',
  'net.au': 'https://rdap.auda.org.au/',
  'org.au': 'https://rdap.auda.org.au/',
  ca: 'https://rdap.ca.fury.ca/rdap/',
  nl: 'https://rdap.sidn.nl/',
  eu: 'https://rdap.eu/',
  ch: 'https://rdap.nic.ch/',
  li: 'https://rdap.nic.ch/',
  se: 'https://rdap.iis.se/',
  nu: 'https://rdap.iis.se/',
  no: 'https://rdap.norid.no/',
  nz: 'https://rdap.nzrs.net.nz/',
  'co.nz': 'https://rdap.nzrs.net.nz/',
  sg: 'https://rdap.sgnic.sg/rdap/',
  'com.sg': 'https://rdap.sgnic.sg/rdap/',
  ar: 'https://rdap.nic.ar/',
  'com.ar': 'https://rdap.nic.ar/',
  io: 'https://rdap.identitydigital.services/rdap/',
  ai: 'https://rdap.identitydigital.services/rdap/',
  co: 'https://rdap.registry.co/rdap/',
  dev: 'https://pubapi.registry.google/rdap/',
  app: 'https://pubapi.registry.google/rdap/',
  page: 'https://pubapi.registry.google/rdap/'
};

/**
 * Fallback WHOIS port-43 servers for root TLDs (used when RDAP is unavailable or fails).
 */
export const WHOIS_SERVER_MAP = {
  com: 'whois.verisign-grs.com',
  net: 'whois.verisign-grs.com',
  org: 'whois.pir.org',
  info: 'whois.nic.info',
  biz: 'whois.nic.biz',
  io: 'whois.nic.io',
  ai: 'whois.nic.ai',
  co: 'whois.registry.co',
  me: 'whois.nic.me',
  dev: 'whois.nic.google',
  app: 'whois.nic.google',
  xyz: 'whois.nic.xyz',
  id: 'whois.id',
  us: 'whois.nic.us',
  uk: 'whois.nic.uk',
  ca: 'whois.cira.ca',
  au: 'whois.auda.org.au',
  nz: 'whois.irs.net.nz',
  de: 'whois.denic.de',
  fr: 'whois.nic.fr',
  es: 'whois.nic.es',
  pt: 'whois.dns.pt',
  br: 'whois.registro.br',
  mx: 'whois.mx',
  ar: 'whois.nic.ar',
  nl: 'whois.domain-registry.nl',
  eu: 'whois.eu',
  ch: 'whois.nic.ch',
  se: 'whois.iis.se',
  no: 'whois.norid.no',
  ru: 'whois.tcinet.ru',
  su: 'whois.tcinet.ru',
  'xn--p1ai': 'whois.tcinet.ru',
  jp: 'whois.jprs.jp',
  sg: 'whois.sgnic.sg',
  my: 'whois.mynic.my',
  in: 'whois.registry.in',
  kr: 'whois.kr',
  tw: 'whois.twnic.net.tw',
  hk: 'whois.hkirc.hk',
  pl: 'whois.dns.pl',
  it: 'whois.nic.it',
  tr: 'whois.trabis.gov.tr',
  edu: 'whois.educause.edu',
  gov: 'whois.dotgov.gov'
};

const EPP_STATUS_CANONICAL = {
  active: 'active',
  ok: 'ok',
  inactive: 'inactive',
  'client hold': 'clientHold',
  clienthold: 'clientHold',
  'server hold': 'serverHold',
  serverhold: 'serverHold',
  'client transfer prohibited': 'clientTransferProhibited',
  clienttransferprohibited: 'clientTransferProhibited',
  'server transfer prohibited': 'serverTransferProhibited',
  servertransferprohibited: 'serverTransferProhibited',
  'client update prohibited': 'clientUpdateProhibited',
  clientupdateprohibited: 'clientUpdateProhibited',
  'server update prohibited': 'serverUpdateProhibited',
  serverupdateprohibited: 'serverUpdateProhibited',
  'client delete prohibited': 'clientDeleteProhibited',
  clientdeleteprohibited: 'clientDeleteProhibited',
  'server delete prohibited': 'serverDeleteProhibited',
  serverdeleteprohibited: 'serverDeleteProhibited',
  'client renew prohibited': 'clientRenewProhibited',
  clientrenewprohibited: 'clientRenewProhibited',
  'server renew prohibited': 'serverRenewProhibited',
  serverrenewprohibited: 'serverRenewProhibited',
  'pending create': 'pendingCreate',
  pendingcreate: 'pendingCreate',
  'pending delete': 'pendingDelete',
  pendingdelete: 'pendingDelete',
  'pending renew': 'pendingRenew',
  pendingrenew: 'pendingRenew',
  'pending transfer': 'pendingTransfer',
  pendingtransfer: 'pendingTransfer',
  'pending update': 'pendingUpdate',
  pendingupdate: 'pendingUpdate',
  'redemption period': 'redemptionPeriod',
  redemptionperiod: 'redemptionPeriod',
  'auto renew period': 'autoRenewPeriod',
  autorenewperiod: 'autoRenewPeriod',
  'add period': 'addPeriod',
  addperiod: 'addPeriod',
  'renew period': 'renewPeriod',
  renewperiod: 'renewPeriod',
  'transfer period': 'transferPeriod',
  transferperiod: 'transferPeriod'
};

let ianaBootstrapCache = {
  expiresAt: 0,
  map: null
};

const lookupResultCache = new Map();

function adaptBias(delta, numPoints, firstTime) {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > (((BASE - TMIN) * TMAX) >> 1)) {
    d = Math.floor(d / (BASE - TMIN));
    k += BASE;
  }
  return Math.floor(k + ((BASE - TMIN + 1) * d) / (d + SKEW));
}

function encodeDigit(d) {
  return String.fromCharCode(d + 22 + 75 * (d < 26 ? 1 : 0));
}

function decodeDigit(cp) {
  if (cp - 48 < 10) return cp - 22;
  if (cp - 65 < 26) return cp - 65;
  if (cp - 97 < 26) return cp - 97;
  return BASE;
}

/**
 * Pure-JS RFC 3492 Punycode encode for a single domain label.
 */
export function punycodeEncodeLabel(rawLabel) {
  const input = Array.from(String(rawLabel || '').normalize('NFC').toLowerCase()).map((ch) => ch.codePointAt(0));
  if (input.length === 0) return '';
  if (input.every((cp) => cp < 0x80)) {
    return String.fromCodePoint(...input);
  }

  const output = [];
  for (const cp of input) {
    if (cp < 0x80) {
      output.push(String.fromCodePoint(cp));
    }
  }
  const basicLength = output.length;
  let handled = basicLength;
  if (basicLength > 0) {
    output.push('-');
  }

  let n = INITIAL_N;
  let delta = 0;
  let bias = INITIAL_BIAS;

  while (handled < input.length) {
    let minCp = 0x10ffff;
    for (const cp of input) {
      if (cp >= n && cp < minCp) {
        minCp = cp;
      }
    }

    delta += (minCp - n) * (handled + 1);
    n = minCp;

    for (const cp of input) {
      if (cp < n) {
        delta += 1;
      } else if (cp === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : (k >= bias + TMAX ? TMAX : k - bias);
          if (q < t) break;
          const digit = t + ((q - t) % (BASE - t));
          output.push(encodeDigit(digit));
          q = Math.floor((q - t) / (BASE - t));
        }
        output.push(encodeDigit(q));
        bias = adaptBias(delta, handled + 1, handled === basicLength);
        delta = 0;
        handled += 1;
      }
    }

    delta += 1;
    n += 1;
  }

  return `xn--${output.join('')}`;
}

/**
 * Pure-JS RFC 3492 Punycode decode for a single A-label (xn--...).
 */
export function punycodeDecodeLabel(rawLabel) {
  const label = String(rawLabel || '').trim().toLowerCase();
  if (!label.startsWith('xn--')) return label;
  const encoded = label.slice(4);
  if (!encoded) return label;

  const output = [];
  const delimIdx = encoded.lastIndexOf('-');
  let iStart = 0;
  if (delimIdx > -1) {
    for (let j = 0; j < delimIdx; j += 1) {
      const cp = encoded.charCodeAt(j);
      if (cp >= 0x80) return label;
      output.push(cp);
    }
    iStart = delimIdx + 1;
  }

  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;

  for (let idx = iStart; idx < encoded.length;) {
    const oldi = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (idx >= encoded.length) return label;
      const digit = decodeDigit(encoded.charCodeAt(idx));
      idx += 1;
      if (digit >= BASE) return label;
      i += digit * w;
      const t = k <= bias ? TMIN : (k >= bias + TMAX ? TMAX : k - bias);
      if (digit < t) break;
      w *= BASE - t;
    }
    const outLen = output.length + 1;
    bias = adaptBias(i - oldi, outLen, oldi === 0);
    n += Math.floor(i / outLen);
    i %= outLen;
    if (n < 0 || n > 0x10ffff) return label;
    output.splice(i, 0, n);
    i += 1;
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return label;
  }
}

export function toAsciiDomain(rawDomain) {
  const clean = String(rawDomain || '').normalize('NFC').trim().toLowerCase().replace(/\.+$/, '');
  if (!clean) return '';
  return clean.split('.').map((part) => punycodeEncodeLabel(part)).join('.');
}

export function toUnicodeDomain(rawDomain) {
  const clean = String(rawDomain || '').trim().toLowerCase().replace(/\.+$/, '');
  if (!clean) return '';
  return clean.split('.').map((part) => punycodeDecodeLabel(part)).join('.');
}

function isIpv4Literal(str) {
  const m = String(str || '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  return [m[1], m[2], m[3], m[4]].every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
}

function isIpv6Literal(str) {
  const clean = String(str || '').replace(/^\[|\]$/g, '');
  return /^[0-9a-f:]+$/i.test(clean) && clean.includes(':');
}

function isAsnLiteral(str) {
  return /^as\d{1,10}$/i.test(String(str || '').trim());
}

/**
 * Matches multi-level public suffixes longest-first, falling back to single TLD label.
 */
export function parseTldFromDomain(asciiDomain) {
  const clean = String(asciiDomain || '').trim().toLowerCase().replace(/\.+$/, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length < 2) {
    return { tld: '', rootTld: '', isMultiLevelTld: false, registrableDomain: clean, sld: clean };
  }

  for (const suffix of MULTI_LEVEL_SUFFIXES) {
    const suffixDot = `.${suffix}`;
    if (clean.endsWith(suffixDot) && clean.length > suffixDot.length) {
      const prefix = clean.slice(0, clean.length - suffixDot.length);
      const prefixParts = prefix.split('.').filter(Boolean);
      const sld = prefixParts[prefixParts.length - 1] || '';
      const suffixParts = suffix.split('.');
      return {
        tld: suffix,
        rootTld: suffixParts[suffixParts.length - 1],
        isMultiLevelTld: true,
        sld,
        registrableDomain: sld ? `${sld}.${suffix}` : clean
      };
    }
  }

  const rootTld = parts[parts.length - 1];
  const sld = parts[parts.length - 2];
  return {
    tld: rootTld,
    rootTld,
    isMultiLevelTld: false,
    sld,
    registrableDomain: `${sld}.${rootTld}`
  };
}

/**
 * Validates and normalizes user lookup input.
 * Structured to allow future support for IP address, ASN, and URL queries cleanly.
 */
export function parseLookupTarget(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) {
    return { ok: false, queryType: 'unknown', code: 'EMPTY_INPUT', error: 'Please enter a domain name.' };
  }
  if (input.length > 512) {
    return { ok: false, queryType: 'unknown', code: 'INPUT_TOO_LONG', error: 'Input exceeds maximum allowed length.' };
  }

  // Strip surrounding brackets/whitespace and inspect URL if supplied
  let candidate = input;
  let extractedFromUrl = false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      candidate = parsed.hostname || '';
      extractedFromUrl = true;
    } catch {
      return { ok: false, queryType: 'url', code: 'INVALID_URL', error: 'Unable to parse host from URL.' };
    }
  } else if (/[/?#]/.test(candidate)) {
    // Handle bare host/path input like example.com/about
    const beforeDelim = candidate.split(/[/?#]/)[0].trim();
    if (beforeDelim) {
      candidate = beforeDelim;
      extractedFromUrl = true;
    }
  }

  // Strip userinfo@ or :port if pasted
  if (candidate.includes('@')) {
    candidate = candidate.split('@').pop() || '';
  }
  if (!isIpv6Literal(candidate)) {
    candidate = candidate.replace(/:\d{1,5}$/, '');
  }
  candidate = candidate.replace(/^\.+|\.+$/g, '').trim();

  if (isAsnLiteral(candidate)) {
    return {
      ok: false,
      queryType: 'asn',
      code: 'UNSUPPORTED_QUERY_TYPE',
      extractedHost: candidate.toUpperCase(),
      error: 'ASN lookups are not enabled yet. Enter a domain name (e.g. example.com).'
    };
  }
  if (isIpv4Literal(candidate) || isIpv6Literal(candidate)) {
    return {
      ok: false,
      queryType: 'ip',
      code: 'UNSUPPORTED_QUERY_TYPE',
      extractedHost: candidate,
      error: 'IP address lookups are not enabled yet. Enter a domain name (e.g. example.com).'
    };
  }

  if (/\s/.test(candidate)) {
    return { ok: false, queryType: 'domain', code: 'INVALID_DOMAIN', error: 'Domain names cannot contain spaces.' };
  }

  const normalizedDisplay = candidate.normalize('NFC').toLowerCase();
  const asciiDomain = toAsciiDomain(normalizedDisplay);
  if (!asciiDomain || asciiDomain.length > DOMAIN_CHAR_CAP) {
    return { ok: false, queryType: 'domain', code: 'INVALID_DOMAIN', error: 'Domain exceeds RFC 1035 253-character limit.' };
  }

  const labels = asciiDomain.split('.');
  if (labels.length < 2) {
    return { ok: false, queryType: 'domain', code: 'INVALID_DOMAIN', error: 'Include a valid extension (e.g. .com, .web.id, .de).' };
  }
  for (const label of labels) {
    if (!ASCII_LABEL_RE.test(label)) {
      return { ok: false, queryType: 'domain', code: 'INVALID_DOMAIN', error: 'Domain contains invalid characters or label format per RFC 1035.' };
    }
  }
  const rootLabel = labels[labels.length - 1];
  if (/^\d+$/.test(rootLabel) || (rootLabel.length < 2 && !rootLabel.startsWith('xn--'))) {
    return { ok: false, queryType: 'domain', code: 'INVALID_TLD', error: 'Top-level domain extension is invalid.' };
  }

  const tldInfo = parseTldFromDomain(asciiDomain);
  const queriedDomain = tldInfo.registrableDomain || asciiDomain;
  const displayDomain = toUnicodeDomain(queriedDomain);
  const isIdn = queriedDomain !== displayDomain || queriedDomain.includes('xn--');

  return {
    ok: true,
    queryType: 'domain',
    rawInput: input,
    extractedFromUrl,
    extractedHost: asciiDomain,
    queriedDomain,
    asciiDomain: queriedDomain,
    displayDomain,
    isIdn,
    sld: tldInfo.sld,
    tld: tldInfo.tld,
    rootTld: tldInfo.rootTld,
    isMultiLevelTld: tldInfo.isMultiLevelTld
  };
}

function isDisallowedHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  if (h.includes(':')) {
    if (h === '::1' || h === '::' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

/**
 * SSRF guard for any dynamically discovered RDAP base URL or optional HTTPS WHOIS proxy URL.
 */
export function isSafeExternalHttpsUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isDisallowedHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeWhoisHostname(host) {
  const h = String(host || '').trim().toLowerCase().replace(/\.+$/, '');
  if (!h || h.length > 253 || !h.includes('.')) return false;
  if (isDisallowedHost(h)) return false;
  const labels = h.split('.');
  return labels.every((lbl) => ASCII_LABEL_RE.test(lbl));
}

function ensureTrailingSlash(url) {
  return url.endsWith('/') ? url : `${url}/`;
}

async function fetchWithTimeout(fetchFn, url, init = {}, timeoutMs = RDAP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      ...init,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch & cache IANA RDAP DNS bootstrap JSON (`https://data.iana.org/rdap/dns.json`).
 */
export async function getIanaRdapBootstrap(fetchFn = globalThis.fetch) {
  const now = Date.now();
  if (ianaBootstrapCache.map && ianaBootstrapCache.expiresAt > now) {
    return ianaBootstrapCache.map;
  }

  try {
    const res = await fetchWithTimeout(fetchFn, IANA_BOOTSTRAP_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DomainName-RDAP-Lookup/1.0 (+https://domainname.web.id/tools/whois/)'
      }
    }, 7000);
    if (!res || !res.ok) {
      return ianaBootstrapCache.map || new Map();
    }
    const json = await res.json();
    const map = new Map();
    const services = Array.isArray(json?.services) ? json.services : [];
    for (const entry of services) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const tlds = Array.isArray(entry[0]) ? entry[0] : [];
      const urls = Array.isArray(entry[1]) ? entry[1] : [];
      const validHttpsUrl = urls.find((u) => isSafeExternalHttpsUrl(u));
      if (!validHttpsUrl) continue;
      const normalizedBase = ensureTrailingSlash(validHttpsUrl);
      for (const rawTld of tlds) {
        const t = String(rawTld || '').trim().toLowerCase().replace(/^\.+|\.+$/g, '');
        if (t) {
          map.set(t, normalizedBase);
        }
      }
    }
    ianaBootstrapCache = {
      expiresAt: now + IANA_BOOTSTRAP_TTL_MS,
      map
    };
    return map;
  } catch {
    return ianaBootstrapCache.map || new Map();
  }
}

export async function resolveRdapBaseUrl(tldInfo, fetchFn = globalThis.fetch) {
  const tld = String(tldInfo?.tld || '').toLowerCase();
  const rootTld = String(tldInfo?.rootTld || '').toLowerCase();

  if (tld && CUSTOM_RDAP_SERVERS[tld] && isSafeExternalHttpsUrl(CUSTOM_RDAP_SERVERS[tld])) {
    return { baseUrl: ensureTrailingSlash(CUSTOM_RDAP_SERVERS[tld]), discovery: 'custom' };
  }
  const bootstrapMap = await getIanaRdapBootstrap(fetchFn);
  if (tld && bootstrapMap.has(tld)) {
    return { baseUrl: bootstrapMap.get(tld), discovery: 'iana-bootstrap' };
  }
  if (rootTld && bootstrapMap.has(rootTld)) {
    return { baseUrl: bootstrapMap.get(rootTld), discovery: 'iana-bootstrap' };
  }
  if (rootTld && CUSTOM_RDAP_SERVERS[rootTld] && isSafeExternalHttpsUrl(CUSTOM_RDAP_SERVERS[rootTld])) {
    return { baseUrl: ensureTrailingSlash(CUSTOM_RDAP_SERVERS[rootTld]), discovery: 'custom' };
  }
  return { baseUrl: null, discovery: 'none' };
}

export function normalizeEppStatuses(rawStatuses) {
  const list = Array.isArray(rawStatuses) ? rawStatuses : [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const raw = String(item || '').trim();
    if (!raw) continue;
    const lowered = raw.toLowerCase().replace(/\s+/g, ' ');
    const compact = lowered.replace(/[^a-z]/g, '');
    const canonical = EPP_STATUS_CANONICAL[lowered] || EPP_STATUS_CANONICAL[compact] || raw;
    if (!seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
  }
  return out;
}

export function extractDomainLocks(statuses) {
  const set = new Set((statuses || []).map((s) => String(s).toLowerCase()));
  return {
    clientTransferProhibited: set.has('clienttransferprohibited'),
    serverTransferProhibited: set.has('servertransferprohibited'),
    clientUpdateProhibited: set.has('clientupdateprohibited'),
    serverUpdateProhibited: set.has('serverupdateprohibited'),
    clientDeleteProhibited: set.has('clientdeleteprohibited'),
    serverDeleteProhibited: set.has('serverdeleteprohibited')
  };
}

function parseIsoDateSafe(rawDate) {
  if (!rawDate) return null;
  const d = new Date(String(rawDate).trim());
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function calculateDateAge(startIso, nowDate = new Date()) {
  if (!startIso) return null;
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return null;
  const end = nowDate instanceof Date ? nowDate : new Date(nowDate);
  if (end.getTime() < start.getTime()) {
    return { years: 0, months: 0, days: 0, totalDays: 0 };
  }

  let years = end.getUTCFullYear() - start.getUTCFullYear();
  let months = end.getUTCMonth() - start.getUTCMonth();
  let days = end.getUTCDate() - start.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0));
    days += prevMonthEnd.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 86400000));
  return { years, months, days, totalDays };
}

export function calculateDaysRemaining(expiresIso, nowDate = new Date()) {
  if (!expiresIso) {
    return { daysRemaining: null, state: 'unknown' };
  }
  const exp = new Date(expiresIso);
  if (Number.isNaN(exp.getTime())) {
    return { daysRemaining: null, state: 'unknown' };
  }
  const nowMs = (nowDate instanceof Date ? nowDate : new Date(nowDate)).getTime();
  const diffDays = Math.ceil((exp.getTime() - nowMs) / 86400000);
  if (diffDays < 0) {
    return { daysRemaining: diffDays, state: 'expired' };
  }
  if (diffDays <= 30) {
    return { daysRemaining: diffDays, state: 'warning' };
  }
  return { daysRemaining: diffDays, state: 'safe' };
}

function addDaysIso(baseIso, days) {
  const d = new Date(baseIso);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export function buildLifecycleData(registeredAt, updatedAt, expiresAt, nowDate = new Date()) {
  const todayIso = (nowDate instanceof Date ? nowDate : new Date(nowDate)).toISOString();
  const milestones = {
    registered: { date: registeredAt || null, available: Boolean(registeredAt) },
    lastChanged: { date: updatedAt || null, available: Boolean(updatedAt) },
    today: { date: todayIso },
    expires: { date: expiresAt || null, available: Boolean(expiresAt) }
  };

  let projectedIfUnrenewed = null;
  if (expiresAt) {
    projectedIfUnrenewed = {
      indicative: true,
      gracePeriod: {
        start: addDaysIso(expiresAt, 1),
        end: addDaysIso(expiresAt, 30),
        offsetDaysStart: 1,
        offsetDaysEnd: 30
      },
      redemptionPeriod: {
        start: addDaysIso(expiresAt, 31),
        end: addDaysIso(expiresAt, 60),
        offsetDaysStart: 31,
        offsetDaysEnd: 60
      },
      pendingDelete: {
        start: addDaysIso(expiresAt, 61),
        end: addDaysIso(expiresAt, 65),
        offsetDaysStart: 61,
        offsetDaysEnd: 65
      },
      estimatedAvailable: {
        date: addDaysIso(expiresAt, 66),
        offsetDays: 66
      }
    };
  }

  return { milestones, projectedIfUnrenewed };
}

function parseVcardEntityDetails(entity) {
  const vcard = Array.isArray(entity?.vcardArray) && Array.isArray(entity.vcardArray[1])
    ? entity.vcardArray[1]
    : [];
  let fn = '';
  let org = '';
  let email = '';
  let tel = '';

  for (const prop of vcard) {
    if (!Array.isArray(prop) || prop.length < 4) continue;
    const key = String(prop[0] || '').toLowerCase();
    const val = prop[3];
    if (key === 'fn' && typeof val === 'string' && !fn) {
      fn = val.trim();
    } else if (key === 'org' && !org) {
      if (typeof val === 'string') org = val.trim();
      else if (Array.isArray(val) && typeof val[0] === 'string') org = val[0].trim();
    } else if (key === 'email' && typeof val === 'string' && !email) {
      const cleaned = val.replace(/^mailto:/i, '').trim();
      if (cleaned.includes('@') && cleaned.length <= 200) {
        email = cleaned;
      }
    } else if (key === 'tel' && !tel) {
      const rawTel = typeof val === 'string' ? val : (Array.isArray(val) ? String(val[0] || '') : '');
      const cleanedTel = rawTel.replace(/^tel:/i, '').trim();
      if (cleanedTel && cleanedTel.length <= 60) {
        tel = cleanedTel;
      }
    }
  }

  let url = '';
  if (Array.isArray(entity?.links)) {
    const link = entity.links.find((l) => typeof l?.href === 'string' && /^https?:\/\//i.test(l.href));
    if (link) url = link.href.trim();
  }

  return { fn, org, email, tel, url };
}

function sanitizePublicContactValue(val) {
  const clean = String(val || '').trim();
  if (!clean) return '';
  if (/redacted|privacy|not disclosed|data protected|gdpr/i.test(clean)) return '';
  return clean;
}

function extractRdapEntitiesInfo(entities, topUrl = '') {
  const list = Array.isArray(entities) ? entities : [];
  let registrar = { name: '', ianaId: '', url: '' };
  let abuse = { email: '', phone: '', url: '' };
  let hasRegistrantPersonalData = false;
  let registrantRedactedNotice = false;

  const visit = (ent, parentIsRegistrar = false) => {
    if (!ent || typeof ent !== 'object') return;
    const roles = Array.isArray(ent.roles) ? ent.roles.map((r) => String(r).toLowerCase()) : [];
    const details = parseVcardEntityDetails(ent);

    if (roles.includes('registrar')) {
      const nameCandidate = details.fn || details.org || String(ent.handle || '').trim();
      if (nameCandidate && !registrar.name) registrar.name = nameCandidate;
      if (details.url && !registrar.url) registrar.url = details.url;
      if (Array.isArray(ent.publicIds)) {
        const ianaEntry = ent.publicIds.find((pid) => /iana/i.test(String(pid?.type || '')));
        if (ianaEntry?.identifier && !registrar.ianaId) {
          registrar.ianaId = String(ianaEntry.identifier).trim();
        }
      }
    }

    if (roles.includes('abuse')) {
      const em = sanitizePublicContactValue(details.email);
      const ph = sanitizePublicContactValue(details.tel);
      if (em && !abuse.email) abuse.email = em;
      if (ph && !abuse.phone) abuse.phone = ph;
      if (details.url && !abuse.url) abuse.url = details.url;
    }

    if (roles.includes('registrant')) {
      const candidateName = details.fn || details.org || details.email;
      if (/redacted|privacy|data protected|gdpr|not disclosed/i.test(candidateName)) {
        registrantRedactedNotice = true;
      } else if (candidateName) {
        hasRegistrantPersonalData = true;
      }
    }

    if (Array.isArray(ent.entities)) {
      for (const child of ent.entities) {
        visit(child, parentIsRegistrar || roles.includes('registrar'));
      }
    }
  };

  for (const entity of list) {
    visit(entity, false);
  }

  if (!registrar.url && topUrl && /^https?:\/\//i.test(topUrl)) {
    registrar.url = topUrl;
  }

  return {
    registrar,
    abuse,
    hasRegistrantPersonalData,
    registrantRedactedNotice
  };
}

/**
 * Normalizes a valid RDAP JSON domain response into a unified analysis structure.
 */
export function analyzeRdapRecord(rdapJson, targetInfo, context = {}) {
  const nowDate = context.nowDate || new Date();
  const statuses = normalizeEppStatuses(rdapJson?.status);
  const locks = extractDomainLocks(statuses);

  // Dates from RDAP events
  let registeredAt = null;
  let updatedAt = null;
  let expiresAt = null;
  const events = Array.isArray(rdapJson?.events) ? rdapJson.events : [];
  for (const ev of events) {
    const action = String(ev?.eventAction || '').toLowerCase();
    const iso = parseIsoDateSafe(ev?.eventDate);
    if (!iso) continue;
    if ((action === 'registration' || action === 'registered') && !registeredAt) {
      registeredAt = iso;
    } else if ((action === 'last changed' || action === 'last update of rdap database' || action === 'changed') && !updatedAt) {
      if (action === 'last changed' || !updatedAt) updatedAt = iso;
    } else if ((action === 'expiration' || action === 'expires') && !expiresAt) {
      expiresAt = iso;
    }
  }

  // DNSSEC
  const secureDns = rdapJson?.secureDNS;
  let dnssecStatus = 'unknown';
  let delegationSigned = null;
  const dsCount = Array.isArray(secureDns?.dsData) ? secureDns.dsData.length : 0;
  const keyCount = Array.isArray(secureDns?.keyData) ? secureDns.keyData.length : 0;
  if (secureDns && typeof secureDns.delegationSigned === 'boolean') {
    delegationSigned = secureDns.delegationSigned;
    dnssecStatus = secureDns.delegationSigned ? 'signed' : 'unsigned';
  } else if (dsCount > 0 || keyCount > 0) {
    delegationSigned = true;
    dnssecStatus = 'signed';
  }

  // Nameservers
  const nsSet = new Set();
  if (Array.isArray(rdapJson?.nameservers)) {
    for (const ns of rdapJson.nameservers) {
      const name = String(ns?.ldhName || ns?.unicodeName || '').trim().toLowerCase().replace(/\.+$/, '');
      if (name) nsSet.add(name);
    }
  }

  // Entities & redaction notices
  const topRelatedLink = Array.isArray(rdapJson?.links)
    ? (rdapJson.links.find((l) => l?.rel === 'related' && /^https?:\/\//i.test(String(l?.href || '')))?.href || '')
    : '';
  const entityInfo = extractRdapEntitiesInfo(rdapJson?.entities, topRelatedLink);
  const noticesText = Array.isArray(rdapJson?.notices)
    ? rdapJson.notices.map((n) => `${n?.title || ''} ${(n?.description || []).join(' ')}`).join(' ')
    : '';
  const hasRedactedField = Array.isArray(rdapJson?.redacted) && rdapJson.redacted.length > 0;
  const registrantRedacted = Boolean(
    hasRedactedField ||
    entityInfo.registrantRedactedNotice ||
    !entityInfo.hasRegistrantPersonalData ||
    /redacted|gdpr|privacy/i.test(noticesText)
  );

  const port43Server = String(rdapJson?.port43 || '').trim().toLowerCase();
  const whoisServer = port43Server || WHOIS_SERVER_MAP[targetInfo.rootTld] || '';

  return {
    ok: true,
    queryType: 'domain',
    lookupStatus: 'registered',
    registered: true,
    domain: {
      input: targetInfo.rawInput,
      extractedHost: targetInfo.extractedHost,
      extractedFromUrl: targetInfo.extractedFromUrl,
      queriedDomain: targetInfo.queriedDomain,
      asciiDomain: targetInfo.asciiDomain,
      displayDomain: targetInfo.displayDomain,
      isIdn: targetInfo.isIdn,
      sld: targetInfo.sld,
      tld: targetInfo.tld,
      rootTld: targetInfo.rootTld,
      isMultiLevelTld: targetInfo.isMultiLevelTld
    },
    meta: {
      source: 'RDAP',
      discovery: context.discovery || 'iana-bootstrap',
      server: context.serverHost || '',
      rdapUrl: context.rdapUrl || '',
      whoisServer,
      latencyMs: Number(context.latencyMs || 0),
      checkedAt: new Date(nowDate).toISOString(),
      cached: Boolean(context.cached),
      cacheTtlSeconds: Math.round(RESULT_CACHE_SUCCESS_TTL_MS / 1000)
    },
    summary: {
      handle: String(rdapJson?.handle || '').trim() || null,
      statuses,
      locks,
      dnssec: {
        status: dnssecStatus,
        delegationSigned,
        dsCount,
        keyCount,
        maxSigLife: typeof secureDns?.maxSigLife === 'number' ? secureDns.maxSigLife : null
      }
    },
    dates: {
      registeredAt,
      updatedAt,
      expiresAt,
      age: calculateDateAge(registeredAt, nowDate),
      expiry: calculateDaysRemaining(expiresAt, nowDate)
    },
    lifecycle: buildLifecycleData(registeredAt, updatedAt, expiresAt, nowDate),
    registrar: {
      name: entityInfo.registrar.name || null,
      ianaId: entityInfo.registrar.ianaId || null,
      url: entityInfo.registrar.url || null,
      whoisServer: whoisServer || null
    },
    registry: {
      tld: `.${targetInfo.tld}`,
      whoisServer: whoisServer || null,
      rdapServer: context.rdapBaseUrl || null
    },
    nameservers: Array.from(nsSet).sort(),
    contacts: {
      abuse: {
        email: entityInfo.abuse.email || null,
        phone: entityInfo.abuse.phone || null,
        url: entityInfo.abuse.url || null
      },
      registrantRedacted,
      contactChannels: {
        registrarUrl: entityInfo.registrar.url || null,
        rdrsUrl: 'https://rdrs.icann.org/',
        udrpUrl: 'https://www.icann.org/resources/pages/help/dndr/udrp-en'
      }
    },
    rawRdap: rdapJson
  };
}

/**
 * Best-effort WHOIS plain-text parser when RDAP is unavailable and Node TCP WHOIS fallback succeeds.
 */
export function analyzeWhoisText(rawText, targetInfo, context = {}) {
  const nowDate = context.nowDate || new Date();
  const text = String(rawText || '');
  const lower = text.toLowerCase();

  const notFoundRe = /\b(no match for|not found|no entries found|domain not found|status:\s*free|no object found|nothing found|is free|available for registration)\b/i;
  if (notFoundRe.test(lower) && !/domain name:\s*[a-z0-9.-]+/i.test(text)) {
    return buildUnregisteredResult(targetInfo, {
      ...context,
      source: 'WHOIS',
      whoisServer: context.whoisServer || ''
    });
  }

  const pickFirstMatch = (regex) => {
    const m = text.match(regex);
    return m && m[1] ? m[1].trim() : null;
  };

  const statusMatches = [];
  const statusRe = /(?:^|\n)\s*(?:Domain\s+)?Status:\s*([^\r\n]+)/gi;
  let sm;
  while ((sm = statusRe.exec(text)) !== null) {
    const rawVal = sm[1].trim().split(/\s+https?:\/\//i)[0].trim();
    if (rawVal) statusMatches.push(rawVal);
  }
  const statuses = normalizeEppStatuses(statusMatches);
  const locks = extractDomainLocks(statuses);

  const registeredAt = parseIsoDateSafe(
    pickFirstMatch(/(?:Creation Date|Created On|Created|Registration Time|Registered on):\s*([^\r\n]+)/i)
  );
  const updatedAt = parseIsoDateSafe(
    pickFirstMatch(/(?:Updated Date|Last Updated On|Last Modified|Changed):\s*([^\r\n]+)/i)
  );
  const expiresAt = parseIsoDateSafe(
    pickFirstMatch(/(?:Registry Expiry Date|Registrar Registration Expiration Date|Expiration Date|Expires On|Expiry date|Paid-till):\s*([^\r\n]+)/i)
  );

  const nsSet = new Set();
  const nsRe = /(?:^|\n)\s*(?:Name Server|Nserver|Nameservers?):\s*([^\r\n]+)/gi;
  let nm;
  while ((nm = nsRe.exec(text)) !== null) {
    const host = nm[1].trim().split(/\s+/)[0].toLowerCase().replace(/\.+$/, '');
    if (host && host.includes('.')) nsSet.add(host);
  }

  const dnssecLine = pickFirstMatch(/(?:DNSSEC):\s*([^\r\n]+)/i) || '';
  let dnssecStatus = 'unknown';
  let delegationSigned = null;
  if (/signeddelegation|signed|yes/i.test(dnssecLine) && !/unsigned/i.test(dnssecLine)) {
    dnssecStatus = 'signed';
    delegationSigned = true;
  } else if (/unsigned|no/i.test(dnssecLine)) {
    dnssecStatus = 'unsigned';
    delegationSigned = false;
  }

  const registrarName = pickFirstMatch(/(?:Registrar|Sponsoring Registrar):\s*([^\r\n]+)/i);
  const registrarIanaId = pickFirstMatch(/(?:Registrar IANA ID):\s*(\d+)/i);
  const registrarUrl = pickFirstMatch(/(?:Registrar URL):\s*(https?:\/\/[^\s\r\n]+)/i);
  const abuseEmail = sanitizePublicContactValue(pickFirstMatch(/(?:Registrar Abuse Contact Email|Abuse Email):\s*([^\s\r\n]+@[^\s\r\n]+)/i));
  const abusePhone = sanitizePublicContactValue(pickFirstMatch(/(?:Registrar Abuse Contact Phone|Abuse Phone):\s*([^\r\n]+)/i));
  const handle = pickFirstMatch(/(?:Registry Domain ID|Domain ID):\s*([^\r\n]+)/i);

  return {
    ok: true,
    queryType: 'domain',
    lookupStatus: 'registered',
    registered: true,
    domain: {
      input: targetInfo.rawInput,
      extractedHost: targetInfo.extractedHost,
      extractedFromUrl: targetInfo.extractedFromUrl,
      queriedDomain: targetInfo.queriedDomain,
      asciiDomain: targetInfo.asciiDomain,
      displayDomain: targetInfo.displayDomain,
      isIdn: targetInfo.isIdn,
      sld: targetInfo.sld,
      tld: targetInfo.tld,
      rootTld: targetInfo.rootTld,
      isMultiLevelTld: targetInfo.isMultiLevelTld
    },
    meta: {
      source: 'WHOIS',
      discovery: 'whois-port43',
      server: context.whoisServer || '',
      rdapUrl: context.rdapUrl || '',
      whoisServer: context.whoisServer || '',
      latencyMs: Number(context.latencyMs || 0),
      checkedAt: new Date(nowDate).toISOString(),
      cached: Boolean(context.cached),
      cacheTtlSeconds: Math.round(RESULT_CACHE_SUCCESS_TTL_MS / 1000)
    },
    summary: {
      handle: handle || null,
      statuses,
      locks,
      dnssec: {
        status: dnssecStatus,
        delegationSigned,
        dsCount: 0,
        keyCount: 0,
        maxSigLife: null
      }
    },
    dates: {
      registeredAt,
      updatedAt,
      expiresAt,
      age: calculateDateAge(registeredAt, nowDate),
      expiry: calculateDaysRemaining(expiresAt, nowDate)
    },
    lifecycle: buildLifecycleData(registeredAt, updatedAt, expiresAt, nowDate),
    registrar: {
      name: registrarName || null,
      ianaId: registrarIanaId || null,
      url: registrarUrl || null,
      whoisServer: context.whoisServer || null
    },
    registry: {
      tld: `.${targetInfo.tld}`,
      whoisServer: context.whoisServer || null,
      rdapServer: context.rdapBaseUrl || null
    },
    nameservers: Array.from(nsSet).sort(),
    contacts: {
      abuse: {
        email: abuseEmail || null,
        phone: abusePhone || null,
        url: null
      },
      registrantRedacted: true,
      contactChannels: {
        registrarUrl: registrarUrl || null,
        rdrsUrl: 'https://rdrs.icann.org/',
        udrpUrl: 'https://www.icann.org/resources/pages/help/dndr/udrp-en'
      }
    },
    rawRdap: null,
    rawWhoisText: text.slice(0, 64000)
  };
}

function buildUnregisteredResult(targetInfo, context = {}) {
  const nowDate = context.nowDate || new Date();
  return {
    ok: true,
    queryType: 'domain',
    lookupStatus: 'unregistered',
    registered: false,
    domain: {
      input: targetInfo.rawInput,
      extractedHost: targetInfo.extractedHost,
      extractedFromUrl: targetInfo.extractedFromUrl,
      queriedDomain: targetInfo.queriedDomain,
      asciiDomain: targetInfo.asciiDomain,
      displayDomain: targetInfo.displayDomain,
      isIdn: targetInfo.isIdn,
      sld: targetInfo.sld,
      tld: targetInfo.tld,
      rootTld: targetInfo.rootTld,
      isMultiLevelTld: targetInfo.isMultiLevelTld
    },
    meta: {
      source: context.source || 'RDAP',
      discovery: context.discovery || 'iana-bootstrap',
      server: context.serverHost || context.whoisServer || '',
      rdapUrl: context.rdapUrl || '',
      whoisServer: context.whoisServer || WHOIS_SERVER_MAP[targetInfo.rootTld] || '',
      latencyMs: Number(context.latencyMs || 0),
      checkedAt: new Date(nowDate).toISOString(),
      cached: Boolean(context.cached),
      cacheTtlSeconds: Math.round(RESULT_CACHE_MISS_TTL_MS / 1000)
    },
    summary: null,
    dates: null,
    lifecycle: null,
    registrar: null,
    registry: {
      tld: `.${targetInfo.tld}`,
      whoisServer: context.whoisServer || WHOIS_SERVER_MAP[targetInfo.rootTld] || null,
      rdapServer: context.rdapBaseUrl || null
    },
    nameservers: [],
    contacts: null,
    rawRdap: context.rawRdap || null
  };
}

function buildFallbackDiagnosticsResult(targetInfo, context = {}) {
  const nowDate = context.nowDate || new Date();
  const whoisServer = WHOIS_SERVER_MAP[targetInfo.rootTld] || '';
  return {
    ok: true,
    queryType: 'domain',
    lookupStatus: 'fallback',
    registered: null,
    domain: {
      input: targetInfo.rawInput,
      extractedHost: targetInfo.extractedHost,
      extractedFromUrl: targetInfo.extractedFromUrl,
      queriedDomain: targetInfo.queriedDomain,
      asciiDomain: targetInfo.asciiDomain,
      displayDomain: targetInfo.displayDomain,
      isIdn: targetInfo.isIdn,
      sld: targetInfo.sld,
      tld: targetInfo.tld,
      rootTld: targetInfo.rootTld,
      isMultiLevelTld: targetInfo.isMultiLevelTld
    },
    meta: {
      source: 'FALLBACK',
      discovery: context.discovery || 'none',
      server: context.serverHost || whoisServer || 'iana.org',
      rdapUrl: context.rdapUrl || '',
      whoisServer,
      latencyMs: Number(context.latencyMs || 0),
      checkedAt: new Date(nowDate).toISOString(),
      cached: Boolean(context.cached),
      cacheTtlSeconds: Math.round(RESULT_CACHE_MISS_TTL_MS / 1000)
    },
    diagnostics: {
      reason: context.reason || 'RDAP_UNAVAILABLE',
      rdapStatus: context.rdapStatus || null,
      edgePort43Unavailable: Boolean(context.edgePort43Unavailable),
      whoisServer: whoisServer || null,
      suggestedWhoisCommand: `whois ${targetInfo.asciiDomain}`,
      ianaRootZoneUrl: `https://www.iana.org/domains/root/db/${encodeURIComponent(targetInfo.rootTld)}.html`
    },
    registry: {
      tld: `.${targetInfo.tld}`,
      whoisServer: whoisServer || null,
      rdapServer: context.rdapBaseUrl || null
    },
    rawRdap: null
  };
}

function readMemoryCache(cacheKey) {
  const entry = lookupResultCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    lookupResultCache.delete(cacheKey);
    return null;
  }
  return entry.value;
}

function writeMemoryCache(cacheKey, value, ttlMs) {
  if (lookupResultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = lookupResultCache.keys().next().value;
    if (oldestKey !== undefined) {
      lookupResultCache.delete(oldestKey);
    }
  }
  lookupResultCache.set(cacheKey, {
    expiresAt: Date.now() + ttlMs,
    value
  });
}

/**
 * Full RDAP-first + WHOIS fallback lookup orchestrator.
 */
export async function lookupWhoisRdap(rawInput, options = {}) {
  const fetchFn = options.fetch || globalThis.fetch;
  const parsed = parseLookupTarget(rawInput);
  if (!parsed.ok) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        queryType: parsed.queryType,
        code: parsed.code,
        extractedHost: parsed.extractedHost || null,
        error: parsed.error
      }
    };
  }

  const cacheKey = parsed.asciiDomain;
  if (!options.bypassCache) {
    const cachedVal = readMemoryCache(cacheKey);
    if (cachedVal) {
      return {
        statusCode: 200,
        payload: {
          ...cachedVal,
          meta: {
            ...cachedVal.meta,
            cached: true
          }
        }
      };
    }
  }

  const startedAt = Date.now();
  const { baseUrl, discovery } = await resolveRdapBaseUrl(parsed, fetchFn);
  const fallbackWhoisHost = WHOIS_SERVER_MAP[parsed.rootTld] || '';

  let rdapUrl = '';
  let rdapServerHost = '';
  let rdapHttpStatus = null;
  let rdapFailureReason = baseUrl ? '' : 'NO_RDAP_BOOTSTRAP_SERVER';

  if (baseUrl) {
    rdapUrl = `${baseUrl}domain/${encodeURIComponent(parsed.asciiDomain)}`;
    try {
      rdapServerHost = new URL(baseUrl).hostname;
    } catch {
      rdapServerHost = '';
    }

    if (isSafeExternalHttpsUrl(rdapUrl)) {
      try {
        const res = await fetchWithTimeout(fetchFn, rdapUrl, {
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'DomainName-RDAP-Lookup/1.0 (+https://domainname.web.id/tools/whois/)'
          },
          redirect: 'follow'
        }, RDAP_TIMEOUT_MS);

        rdapHttpStatus = res.status;
        const latencyMs = Date.now() - startedAt;

        if (res.status === 200) {
          const rdapJson = await res.json();
          const analyzed = analyzeRdapRecord(rdapJson, parsed, {
            discovery,
            serverHost: rdapServerHost,
            rdapBaseUrl: baseUrl,
            rdapUrl,
            latencyMs,
            cached: false
          });
          writeMemoryCache(cacheKey, analyzed, RESULT_CACHE_SUCCESS_TTL_MS);
          return { statusCode: 200, payload: analyzed };
        }

        if (res.status === 404) {
          let raw404 = null;
          try {
            raw404 = await res.json();
          } catch {
            raw404 = null;
          }
          const unreg = buildUnregisteredResult(parsed, {
            source: 'RDAP',
            discovery,
            serverHost: rdapServerHost,
            rdapBaseUrl: baseUrl,
            rdapUrl,
            whoisServer: fallbackWhoisHost,
            latencyMs,
            cached: false,
            rawRdap: raw404
          });
          writeMemoryCache(cacheKey, unreg, RESULT_CACHE_MISS_TTL_MS);
          return { statusCode: 200, payload: unreg };
        }

        rdapFailureReason = res.status === 429 ? 'RDAP_RATE_LIMITED' : `RDAP_HTTP_${res.status}`;
      } catch (err) {
        rdapFailureReason = err?.name === 'AbortError' ? 'RDAP_TIMEOUT' : 'RDAP_NETWORK_ERROR';
      }
    } else {
      rdapFailureReason = 'RDAP_UNSAFE_URL';
    }
  }

  // Fallback 1: Node TCP port-43 WHOIS helper when provided (local Express runtime)
  if (typeof options.whoisTcpLookup === 'function' && fallbackWhoisHost && isSafeWhoisHostname(fallbackWhoisHost)) {
    try {
      const whoisRes = await options.whoisTcpLookup(fallbackWhoisHost, parsed.asciiDomain);
      if (whoisRes?.ok && whoisRes.rawText) {
        const latencyMs = Date.now() - startedAt;
        const analyzedWhois = analyzeWhoisText(whoisRes.rawText, parsed, {
          whoisServer: fallbackWhoisHost,
          rdapUrl,
          rdapBaseUrl: baseUrl,
          latencyMs,
          cached: false
        });
        const ttl = analyzedWhois.registered === false ? RESULT_CACHE_MISS_TTL_MS : RESULT_CACHE_SUCCESS_TTL_MS;
        writeMemoryCache(cacheKey, analyzedWhois, ttl);
        return { statusCode: 200, payload: analyzedWhois };
      }
    } catch {
      // Fall through to HTTP gateway or structured diagnostic fallback
    }
  }

  // Fallback 2: Optional HTTPS WHOIS proxy gateway (only if explicitly configured & HTTPS-safe)
  if (options.whoisProxyUrl && isSafeExternalHttpsUrl(options.whoisProxyUrl)) {
    try {
      const proxyUrl = new URL(options.whoisProxyUrl);
      proxyUrl.searchParams.set('domain', parsed.asciiDomain);
      const proxyRes = await fetchWithTimeout(fetchFn, proxyUrl.toString(), {
        headers: { Accept: 'application/json, text/plain' }
      }, 6000);
      if (proxyRes.ok) {
        const contentType = String(proxyRes.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('json')) {
          const proxyJson = await proxyRes.json();
          if (proxyJson?.rawText) {
            const analyzedProxy = analyzeWhoisText(proxyJson.rawText, parsed, {
              whoisServer: proxyJson.server || fallbackWhoisHost,
              rdapUrl,
              rdapBaseUrl: baseUrl,
              latencyMs: Date.now() - startedAt,
              cached: false
            });
            writeMemoryCache(cacheKey, analyzedProxy, RESULT_CACHE_SUCCESS_TTL_MS);
            return { statusCode: 200, payload: analyzedProxy };
          }
        }
      }
    } catch {
      // Fall through to structured diagnostic fallback
    }
  }

  // Fallback 3: Transparent diagnostic payload (e.g., Cloudflare Pages without raw TCP port 43)
  const fallbackResult = buildFallbackDiagnosticsResult(parsed, {
    discovery,
    serverHost: rdapServerHost || fallbackWhoisHost,
    rdapBaseUrl: baseUrl,
    rdapUrl,
    rdapStatus: rdapHttpStatus,
    reason: rdapFailureReason || 'RDAP_UNAVAILABLE',
    edgePort43Unavailable: typeof options.whoisTcpLookup !== 'function',
    latencyMs: Date.now() - startedAt,
    cached: false
  });
  writeMemoryCache(cacheKey, fallbackResult, RESULT_CACHE_MISS_TTL_MS);
  return { statusCode: 200, payload: fallbackResult };
}
