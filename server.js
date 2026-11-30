import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import net from 'node:net';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  STATIC_HTML_PAGES,
  SUPPORTED_LANGUAGES,
  ARTICLE_SECTIONS,
  ARTICLE_SLUG_REGEX,
  loadSiteConfig,
  loadArticleManifest,
  findPublishedArticleByRoute,
  getHubPath,
  getWhoisToolPath,
  loadPresetGuidesCatalog,
  getGuideHubPath,
  getPresetGuidePath,
  renderLocalizedPage,
  renderGuidePage,
  renderPresetGuidePage,
  renderFaqPage,
  renderArticleHubPage,
  renderArticlePage,
  renderWhoisToolPage,
  buildAdsTxt,
  buildRobotsTxt,
  buildSitemapXml
} from './scripts/site-builder.mjs';
import {
  ALL_LEXICON_KEYS,
  LEXICON_LANGS,
  buildMergedLexicon,
  readAllLexicons,
  readLexiconFile,
  validateLexiconEntry,
  writeLexiconFile
} from './lib/lexicon-store.js';
import { generateDomainTags } from './lib/domain-tagger.js';
import {
  checkLoginRateLimit,
  claimInitialAdminPassword,
  clearFailedLogins,
  getAdminAuthState,
  issueSessionToken,
  recordFailedLogin,
  requireAdminAuth,
  revokeSessionToken,
  verifyAdminPassword
} from './lib/admin-auth.js';
import {
  applyArticleDeleteToManifest,
  applyArticleSaveToManifest,
  validateAndNormalizeArticleSave
} from './lib/article-schema.js';
import {
  commitRepoFilesAtomic,
  getGitHubConfig,
  getRepoFileText,
  listRepoDirectoryFiles
} from './lib/github-articles.js';
import {
  buildSessionCookieHeader,
  parseCookieValue
} from './lib/worker-article-auth.js';
import { getLocalD1Database } from './lib/local-d1-adapter.js';
import {
  deleteAdminDomainRows,
  exportAdminDomains,
  getAdminDomainFacets,
  queryAdminDomains,
  updateAdminDomainRow
} from './lib/d1-admin-domains.js';
import {
  isSafeWhoisHostname,
  lookupWhoisRdap,
  parseLookupTarget
} from './lib/whois-rdap.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

function sendRenderedPage(res, pageFile, lang = 'en') {
  const srcPath = path.join(__dirname, pageFile);
  if (!fs.existsSync(srcPath)) {
    return res.status(404).end();
  }
  const config = loadSiteConfig(__dirname);
  const rawHtml = fs.readFileSync(srcPath, 'utf8');
  const html = renderLocalizedPage(rawHtml, pageFile, lang, config);
  res.type('html').send(html);
}

app.get('/', (req, res) => {
  const queryLang = String(req.query?.lang || '').toLowerCase();
  const lang = SUPPORTED_LANGUAGES.includes(queryLang) ? queryLang : 'en';
  return sendRenderedPage(res, 'index.html', lang);
});

for (const pageFile of STATIC_HTML_PAGES) {
  const cleanSlug = pageFile.replace(/\.html$/i, '');
  app.get([`/${pageFile}`, `/${cleanSlug}`], (req, res) => {
    const queryLang = String(req.query?.lang || '').toLowerCase();
    const lang = SUPPORTED_LANGUAGES.includes(queryLang) ? queryLang : 'en';
    return sendRenderedPage(res, pageFile, lang);
  });
}

app.get(['/en/guide', '/en/guide/', '/en/guide.html', '/en/guide/index.html'], (_req, res) => res.redirect(301, '/guide/'));
app.get(['/en/guide/:presetSlug', '/en/guide/:presetSlug/', '/en/guide/:presetSlug/index.html'], (req, res) => {
  const slug = String(req.params.presetSlug || '').trim().toLowerCase().replace(/\.html$/i, '');
  return res.redirect(301, `/guide/${encodeURIComponent(slug)}/`);
});

app.get(['/guide', '/guide/', '/guide.html', '/guide/index.html'], (req, res) => {
  const queryLang = String(req.query?.lang || '').toLowerCase();
  if (SUPPORTED_LANGUAGES.includes(queryLang) && queryLang !== 'en') {
    return res.redirect(301, getGuideHubPath(queryLang));
  }
  if (req.path !== '/guide/') {
    return res.redirect(301, '/guide/');
  }
  const config = loadSiteConfig(__dirname);
  return res.type('html').send(renderGuidePage(__dirname, 'en', config));
});

app.get(['/guide/:presetSlug', '/guide/:presetSlug/', '/guide/:presetSlug/index.html'], (req, res) => {
  const slug = String(req.params.presetSlug || '').trim().toLowerCase().replace(/\.html$/i, '');
  const presetCatalog = loadPresetGuidesCatalog(__dirname);
  if (!presetCatalog?.presets?.[slug]) {
    return res.status(404).end();
  }
  const canonicalPath = getPresetGuidePath(slug, 'en');
  if (req.path !== canonicalPath) {
    return res.redirect(301, canonicalPath);
  }
  const config = loadSiteConfig(__dirname);
  return res.type('html').send(renderPresetGuidePage(__dirname, slug, 'en', config, presetCatalog));
});

app.get(['/faq', '/faq.html'], (req, res) => {
  const queryLang = String(req.query?.lang || '').toLowerCase();
  const lang = SUPPORTED_LANGUAGES.includes(queryLang) ? queryLang : 'en';
  const config = loadSiteConfig(__dirname);
  return res.type('html').send(renderFaqPage(__dirname, lang, config));
});

app.get(['/en', '/en/'], (_req, res) => res.redirect(301, '/'));
app.get(['/en/faq', '/en/faq.html'], (_req, res) => res.redirect(301, '/faq.html'));
for (const pageFile of STATIC_HTML_PAGES) {
  const cleanSlug = pageFile.replace(/\.html$/i, '');
  const dest = pageFile === 'index.html' ? '/' : `/${pageFile}`;
  app.get([`/en/${pageFile}`, `/en/${cleanSlug}`], (_req, res) => res.redirect(301, dest));
}

for (const lang of SUPPORTED_LANGUAGES) {
  if (lang === 'en') continue;
  app.get([`/${lang}`, `/${lang}/`], (_req, res) => sendRenderedPage(res, 'index.html', lang));
  app.get([`/${lang}/guide`, `/${lang}/guide/`, `/${lang}/guide.html`, `/${lang}/guide/index.html`], (req, res) => {
    const canonicalPath = getGuideHubPath(lang);
    if (req.path !== canonicalPath) {
      return res.redirect(301, canonicalPath);
    }
    const config = loadSiteConfig(__dirname);
    return res.type('html').send(renderGuidePage(__dirname, lang, config));
  });
  app.get([`/${lang}/guide/:presetSlug`, `/${lang}/guide/:presetSlug/`, `/${lang}/guide/:presetSlug/index.html`], (req, res) => {
    const slug = String(req.params.presetSlug || '').trim().toLowerCase().replace(/\.html$/i, '');
    const presetCatalog = loadPresetGuidesCatalog(__dirname);
    if (!presetCatalog?.presets?.[slug]) {
      return res.status(404).end();
    }
    const canonicalPath = getPresetGuidePath(slug, lang);
    if (req.path !== canonicalPath) {
      return res.redirect(301, canonicalPath);
    }
    const config = loadSiteConfig(__dirname);
    return res.type('html').send(renderPresetGuidePage(__dirname, slug, lang, config, presetCatalog));
  });
  app.get([`/${lang}/faq`, `/${lang}/faq.html`], (_req, res) => {
    const config = loadSiteConfig(__dirname);
    return res.type('html').send(renderFaqPage(__dirname, lang, config));
  });
  for (const pageFile of STATIC_HTML_PAGES) {
    const cleanSlug = pageFile.replace(/\.html$/i, '');
    app.get([`/${lang}/${pageFile}`, `/${lang}/${cleanSlug}`], (_req, res) => {
      return sendRenderedPage(res, pageFile, lang);
    });
  }
}

app.get(['/en/tools/whois', '/en/tools/whois/', '/en/tools/whois/index.html'], (_req, res) => {
  return res.redirect(301, '/tools/whois/');
});

app.get(['/tools/whois', '/tools/whois/', '/tools/whois/index.html'], (req, res) => {
  const queryLang = String(req.query?.lang || '').toLowerCase();
  if (SUPPORTED_LANGUAGES.includes(queryLang) && queryLang !== 'en') {
    const qs = req.query?.domain ? `?domain=${encodeURIComponent(String(req.query.domain))}` : '';
    return res.redirect(301, `${getWhoisToolPath(queryLang)}${qs}`);
  }
  const canonicalPath = getWhoisToolPath('en');
  if (req.path !== canonicalPath) {
    return res.redirect(301, canonicalPath);
  }
  const config = loadSiteConfig(__dirname);
  return res.type('html').send(renderWhoisToolPage(__dirname, 'en', config));
});

for (const lang of SUPPORTED_LANGUAGES) {
  if (lang === 'en') continue;
  app.get([`/${lang}/tools/whois`, `/${lang}/tools/whois/`, `/${lang}/tools/whois/index.html`], (req, res) => {
    const canonicalPath = getWhoisToolPath(lang);
    if (req.path !== canonicalPath) {
      return res.redirect(301, canonicalPath);
    }
    const config = loadSiteConfig(__dirname);
    return res.type('html').send(renderWhoisToolPage(__dirname, lang, config));
  });
}

for (const section of ARTICLE_SECTIONS) {
  app.get([`/en/${section}`, `/en/${section}/`, `/en/${section}/index.html`], (_req, res) => {
    return res.redirect(301, getHubPath(section, 'en'));
  });
  app.get([`/en/${section}/:slug`, `/en/${section}/:slug/`, `/en/${section}/:slug/index.html`], (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    return res.redirect(301, `/${section}/${encodeURIComponent(slug)}/`);
  });

  app.get([`/${section}`, `/${section}/`, `/${section}/index.html`], (req, res) => {
    const canonicalPath = getHubPath(section, 'en');
    if (req.path !== canonicalPath) {
      return res.redirect(301, canonicalPath);
    }
    const config = loadSiteConfig(__dirname);
    const manifest = loadArticleManifest(__dirname);
    return res.type('html').send(renderArticleHubPage(__dirname, section, 'en', config, manifest));
  });

  app.get([`/${section}/:slug`, `/${section}/:slug/`, `/${section}/:slug/index.html`], (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const match = findPublishedArticleByRoute(__dirname, section, slug, 'en');
    if (!match) {
      return res.status(404).end();
    }
    const canonicalPath = `/${section}/${slug}/`;
    if (req.path !== canonicalPath) {
      return res.redirect(301, canonicalPath);
    }
    const config = loadSiteConfig(__dirname);
    return res.type('html').send(renderArticlePage(__dirname, match.article, 'en', config, match.manifest));
  });
}

for (const lang of SUPPORTED_LANGUAGES) {
  if (lang === 'en') continue;
  for (const section of ARTICLE_SECTIONS) {
    app.get([`/${lang}/${section}`, `/${lang}/${section}/`, `/${lang}/${section}/index.html`], (req, res) => {
      const canonicalPath = getHubPath(section, lang);
      if (req.path !== canonicalPath) {
        return res.redirect(301, canonicalPath);
      }
      const config = loadSiteConfig(__dirname);
      const manifest = loadArticleManifest(__dirname);
      return res.type('html').send(renderArticleHubPage(__dirname, section, lang, config, manifest));
    });

    app.get([`/${lang}/${section}/:slug`, `/${lang}/${section}/:slug/`, `/${lang}/${section}/:slug/index.html`], (req, res) => {
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const match = findPublishedArticleByRoute(__dirname, section, slug, lang);
      if (!match) {
        return res.status(404).end();
      }
      const canonicalPath = `/${lang}/${section}/${slug}/`;
      if (req.path !== canonicalPath) {
        return res.redirect(301, canonicalPath);
      }
      const config = loadSiteConfig(__dirname);
      return res.type('html').send(renderArticlePage(__dirname, match.article, lang, config, match.manifest));
    });
  }
}

app.get('/robots.txt', (_req, res) => {
  const config = loadSiteConfig(__dirname);
  if (!config.seo.generateRobotsTxt) {
    return res.status(404).end();
  }
  res.type('text/plain').send(buildRobotsTxt(config));
});

app.get('/sitemap.xml', (_req, res) => {
  const config = loadSiteConfig(__dirname);
  if (!config.seo.generateSitemapXml) {
    return res.status(404).end();
  }
  res.type('application/xml').send(buildSitemapXml(config, __dirname));
});

app.get('/ads.txt', (_req, res) => {
  const config = loadSiteConfig(__dirname);
  const adsTxt = buildAdsTxt(config);
  if (!adsTxt) {
    return res.status(404).type('text/plain').send('AdSense publisherId is not configured in site.config.json\n');
  }
  res.type('text/plain').send(adsTxt);
});

app.post('/api/log-available-domain', express.json({ limit: '8kb' }), (req, res) => {
  const domain = String(req.body?.domain || '').trim().toLowerCase();
  const status = String(req.body?.status || '').trim().toLowerCase();
  const lang = SUPPORTED_LANGUAGES.includes(String(req.body?.lang || '').trim().toLowerCase())
    ? String(req.body.lang).trim().toLowerCase()
    : 'en';
  if (status !== 'available' || !domain || domain.length > 25) {
    return res.status(400).json({ ok: false, logged: false, error: 'Only available domains <= 25 chars are accepted.' });
  }
  return res.status(202).json({
    ok: true,
    logged: false,
    skipped: true,
    domain,
    lang,
    reason: 'Local Express preview (persists to Cloudflare D1 via functions/api/log-available-domain.js in production)'
  });
});

app.get(['/admin-lexicon', '/admin-lexicon.html'], (_req, res) => {
  const adminPath = path.join(__dirname, 'admin-lexicon.html');
  if (!fs.existsSync(adminPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'no-store');
  res.type('html').send(fs.readFileSync(adminPath, 'utf8'));
});

app.get('/api/admin/auth/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const state = getExpressArticleAuthState();
  const session = verifyExpressArticleSession(req);
  res.json({ ok: true, ...state, authenticated: Boolean(session), expiresAt: session?.exp || null });
});

app.post('/api/admin/auth/setup', express.json({ limit: '4kb' }), (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const rate = checkLoginRateLimit(req.ip);
  if (!rate.allowed) {
    return res.status(429).json({ ok: false, error: `Too many attempts. Try again in ${rate.retryAfterSec}s.` });
  }
  const authState = getExpressArticleAuthState();
  if (!authState.needsSetup) {
    return res.status(409).json({ ok: false, error: 'Admin password is already configured.' });
  }
  const result = claimInitialAdminPassword(req.body?.password);
  if (!result.ok) {
    recordFailedLogin(req.ip);
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  clearFailedLogins(req.ip);
  const session = issueExpressArticleSession();
  res.setHeader('Set-Cookie', buildSessionCookieHeader(session.token, isExpressHttps(req), session.maxAgeSec));
  return res.json({ ok: true, token: session.token, expiresAt: session.expiresAt, mode: getExpressArticleAuthState().mode });
});

app.post('/api/admin/auth/login', express.json({ limit: '4kb' }), (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const rate = checkLoginRateLimit(req.ip);
  if (!rate.allowed) {
    return res.status(429).json({ ok: false, error: `Too many failed login attempts. Try again in ${rate.retryAfterSec}s.` });
  }
  const state = getExpressArticleAuthState();
  if (state.needsSetup) {
    return res.status(409).json({ ok: false, needsSetup: true, error: 'Admin password must be initialized first.' });
  }
  if (!verifyExpressArticlePassword(req.body?.password)) {
    recordFailedLogin(req.ip);
    return res.status(401).json({ ok: false, error: 'Invalid admin password.' });
  }
  clearFailedLogins(req.ip);
  const session = issueExpressArticleSession();
  res.setHeader('Set-Cookie', buildSessionCookieHeader(session.token, isExpressHttps(req), session.maxAgeSec));
  return res.json({ ok: true, token: session.token, expiresAt: session.expiresAt, mode: state.mode });
});

app.post('/api/admin/auth/logout', requireUnifiedAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  revokeExpressArticleSession(req);
  if (req.adminToken) {
    revokeSessionToken(req.adminToken);
  }
  res.setHeader('Set-Cookie', buildSessionCookieHeader('', isExpressHttps(req), 0));
  return res.json({ ok: true });
});

app.get('/api/admin/lexicon', requireUnifiedAdminAuth, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = readAllLexicons();
  return res.json({
    ok: true,
    langs: LEXICON_LANGS,
    keys: ALL_LEXICON_KEYS,
    shortExact: data.shortExact,
    byLang: data.byLang
  });
});

app.put('/api/admin/lexicon/:lang', requireUnifiedAdminAuth, express.json({ limit: '16kb' }), (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = String(req.params.lang || '').trim().toLowerCase();
  if (!ALL_LEXICON_KEYS.includes(key)) {
    return res.status(400).json({ ok: false, error: 'Invalid lexicon language key.' });
  }
  try {
    const { word, tuple } = validateLexiconEntry(key, req.body?.word, req.body);
    const current = readLexiconFile(key);
    const existed = Object.prototype.hasOwnProperty.call(current, word);
    current[word] = tuple;
    const saved = writeLexiconFile(key, current);
    return res.json({
      ok: true,
      key,
      word,
      entry: tuple,
      existed,
      count: Object.keys(saved).length
    });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Failed to save lexicon entry.' });
  }
});

app.delete('/api/admin/lexicon/:lang/:word', requireUnifiedAdminAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = String(req.params.lang || '').trim().toLowerCase();
  const word = String(req.params.word || '').trim().toLowerCase();
  if (!ALL_LEXICON_KEYS.includes(key)) {
    return res.status(400).json({ ok: false, error: 'Invalid lexicon language key.' });
  }
  const current = readLexiconFile(key);
  if (!Object.prototype.hasOwnProperty.call(current, word)) {
    return res.status(404).json({ ok: false, error: `Word "${word}" not found in ${key}.` });
  }
  delete current[word];
  const saved = writeLexiconFile(key, current);
  return res.json({
    ok: true,
    key,
    word,
    count: Object.keys(saved).length
  });
});

app.post('/api/admin/lexicon/test', requireUnifiedAdminAuth, express.json({ limit: '8kb' }), (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const domain = String(req.body?.domain || '').trim().toLowerCase();
  const uiLang = LEXICON_LANGS.includes(String(req.body?.uiLang || '').trim().toLowerCase())
    ? String(req.body.uiLang).trim().toLowerCase()
    : 'en';
  if (!domain || domain.length > 100) {
    return res.status(400).json({ ok: false, error: 'Provide a valid domain name (1-100 chars).' });
  }
  const { shortExact, byLang } = readAllLexicons();
  const merged = buildMergedLexicon(shortExact, byLang);
  const result = generateDomainTags({
    domain,
    uiLang,
    shortExactMap: merged.SHORT_EXACT,
    lexiconMap: merged.LEXICON_8LANG
  });
  return res.json({ ok: true, result });
});

const ARTICLES_ROOT_DIR = path.resolve(__dirname, 'content', 'articles');
const ARTICLE_COOKIE_NAME = 'dn_article_session';
const ARTICLE_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const EXPRESS_ARTICLE_SESSION_SECRET = process.env.ARTICLE_SESSION_SECRET
  ? Buffer.from(process.env.ARTICLE_SESSION_SECRET, 'utf8')
  : (process.env.ADMIN_SESSION_SECRET
    ? Buffer.from(process.env.ADMIN_SESSION_SECRET, 'utf8')
    : crypto.randomBytes(32));
const activeArticleSessions = new Map();

function isExpressHttps(req) {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (req.secure || xfProto === 'https') return true;
  const originOrReferer = String(req.headers.origin || req.headers.referer || '').trim().toLowerCase();
  return originOrReferer.startsWith('https://');
}

function verifyExpressSameOrigin(req) {
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0].trim().toLowerCase();
  const origin = String(req.headers.origin || '').trim();
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (expectedHost && parsed.host.toLowerCase() !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }
  const xrw = String(req.headers['x-requested-with'] || '').trim();
  if (!origin && !xrw) {
    return false;
  }
  return true;
}

function getExpressArticleAuthState() {
  const dedicated = String(process.env.ARTICLE_ADMIN_PASSWORD || '').trim();
  if (dedicated) {
    return { mode: 'env', configured: true, needsSetup: false };
  }
  return getAdminAuthState();
}

function verifyExpressArticlePassword(candidate) {
  const dedicated = String(process.env.ARTICLE_ADMIN_PASSWORD || '').trim();
  if (dedicated) {
    const supplied = String(candidate || '');
    if (!supplied) return false;
    const a = crypto.createHash('sha256').update(supplied).digest();
    const b = crypto.createHash('sha256').update(dedicated).digest();
    return crypto.timingSafeEqual(a, b);
  }
  return verifyAdminPassword(candidate);
}

function issueExpressArticleSession() {
  const jti = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const exp = now + ARTICLE_SESSION_TTL_MS;
  const payload = { sub: 'article-writer', jti, iat: now, exp };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', EXPRESS_ARTICLE_SESSION_SECRET).update(encoded).digest('base64url');
  activeArticleSessions.set(jti, exp);
  return { token: `${encoded}.${sig}`, jti, expiresAt: exp, maxAgeSec: Math.floor(ARTICLE_SESSION_TTL_MS / 1000) };
}

function verifyExpressArticleToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', EXPRESS_ARTICLE_SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.sub !== 'article-writer' || !payload.jti || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() >= payload.exp) {
      activeArticleSessions.delete(payload.jti);
      return null;
    }
    if (!activeArticleSessions.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function getExpressArticleRequestTokens(req) {
  const tokens = [];
  const cookieToken = parseCookieValue(req.headers.cookie, ARTICLE_COOKIE_NAME);
  if (cookieToken) tokens.push(cookieToken);
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken && bearerToken !== cookieToken) {
      tokens.push(bearerToken);
    }
  }
  return tokens;
}

function verifyExpressArticleSession(req) {
  for (const token of getExpressArticleRequestTokens(req)) {
    const payload = verifyExpressArticleToken(token);
    if (payload) return payload;
  }
  return null;
}

function revokeExpressArticleSession(req) {
  for (const token of getExpressArticleRequestTokens(req)) {
    const session = verifyExpressArticleToken(token);
    if (session?.jti) {
      activeArticleSessions.delete(session.jti);
    }
  }
}

function requireUnifiedAdminAuth(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && !verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const articleSession = verifyExpressArticleSession(req);
  if (articleSession) {
    req.adminSession = articleSession;
    return next();
  }
  return requireAdminAuth(req, res, next);
}

function resolveConfinedArticleFile(...segments) {
  const resolved = path.resolve(ARTICLES_ROOT_DIR, ...segments);
  if (!resolved.startsWith(ARTICLES_ROOT_DIR + path.sep)) {
    throw new Error('Invalid article file path.');
  }
  return resolved;
}

app.get(['/admin-articles', '/admin-articles/', '/admin-articles/index.html'], (req, res) => {
  if (req.path !== '/admin-articles/') {
    return res.redirect(301, '/admin-articles/');
  }
  const editorPath = path.join(__dirname, 'admin-articles.html');
  if (!fs.existsSync(editorPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.type('html').send(fs.readFileSync(editorPath, 'utf8'));
});

app.get(['/adsense-studio', '/adsense-studio/', '/adsense-studio/index.html', '/admin-adsense', '/admin-adsense/', '/admin-adsense.html'], (req, res) => {
  if (req.path !== '/adsense-studio/') {
    return res.redirect(301, '/adsense-studio/');
  }
  const studioPath = path.join(__dirname, 'admin-adsense.html');
  if (!fs.existsSync(studioPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.type('html').send(fs.readFileSync(studioPath, 'utf8'));
});

app.get(['/admin-data', '/admin-data/', '/admin-data/index.html', '/admin-data.html'], (req, res) => {
  if (req.path !== '/admin-data/') {
    return res.redirect(301, '/admin-data/');
  }
  const adminDataPath = path.join(__dirname, 'admin-data.html');
  if (!fs.existsSync(adminDataPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.type('html').send(fs.readFileSync(adminDataPath, 'utf8'));
});

app.get('/api/articles/auth', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const authState = getExpressArticleAuthState();
  const githubCfg = getGitHubConfig(process.env);
  const session = verifyExpressArticleSession(req);
  return res.json({
    ok: true,
    configured: authState.configured,
    needsSetup: authState.needsSetup,
    authenticated: Boolean(session),
    expiresAt: session?.exp || null,
    storageMode: githubCfg.configured ? 'github' : 'local',
    githubConfigured: githubCfg.configured,
    branch: githubCfg.branch
  });
});

app.post('/api/articles/auth', express.json({ limit: '4kb' }), (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }

  if (req.body?.action === 'logout') {
    revokeExpressArticleSession(req);
    res.setHeader('Set-Cookie', buildSessionCookieHeader('', isExpressHttps(req), 0));
    return res.json({ ok: true, authenticated: false });
  }

  const rate = checkLoginRateLimit(req.ip);
  if (!rate.allowed) {
    return res.status(429).json({ ok: false, error: `Too many failed attempts. Try again in ${rate.retryAfterSec}s.` });
  }

  const authState = getExpressArticleAuthState();
  if (req.body?.action === 'setup') {
    if (!authState.needsSetup) {
      return res.status(409).json({ ok: false, error: 'Password is already configured.' });
    }
    const setupRes = claimInitialAdminPassword(req.body?.password);
    if (!setupRes.ok) {
      recordFailedLogin(req.ip);
      return res.status(setupRes.status).json({ ok: false, error: setupRes.error });
    }
    clearFailedLogins(req.ip);
    const session = issueExpressArticleSession();
    const githubCfg = getGitHubConfig(process.env);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(session.token, isExpressHttps(req), session.maxAgeSec));
    return res.json({
      ok: true,
      authenticated: true,
      sessionToken: session.token,
      expiresAt: session.expiresAt,
      storageMode: githubCfg.configured ? 'github' : 'local',
      githubConfigured: githubCfg.configured,
      branch: githubCfg.branch
    });
  }

  if (authState.needsSetup) {
    return res.status(409).json({ ok: false, needsSetup: true, error: 'Initial admin password must be set first.' });
  }

  if (!verifyExpressArticlePassword(req.body?.password)) {
    recordFailedLogin(req.ip);
    return res.status(401).json({ ok: false, error: 'Invalid password.' });
  }

  clearFailedLogins(req.ip);
  const session = issueExpressArticleSession();
  const githubCfg = getGitHubConfig(process.env);
  res.setHeader('Set-Cookie', buildSessionCookieHeader(session.token, isExpressHttps(req), session.maxAgeSec));
  return res.json({
    ok: true,
    authenticated: true,
    sessionToken: session.token,
    expiresAt: session.expiresAt,
    storageMode: githubCfg.configured ? 'github' : 'local',
    githubConfigured: githubCfg.configured,
    branch: githubCfg.branch
  });
});

app.delete('/api/articles/auth', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  revokeExpressArticleSession(req);
  res.setHeader('Set-Cookie', buildSessionCookieHeader('', isExpressHttps(req), 0));
  return res.json({ ok: true, authenticated: false });
});

app.get('/api/articles', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized.' });
  }

  const githubCfg = getGitHubConfig(process.env);
  const articleId = String(req.query?.id || '').trim().toLowerCase();
  const lang = String(req.query?.lang || '').trim().toLowerCase();

  try {
    if (githubCfg.configured) {
      const manifestFile = await getRepoFileText(githubCfg, 'content/articles/manifest.json');
      const manifest = manifestFile
        ? JSON.parse(manifestFile.text)
        : { schemaVersion: 1, sections: [...ARTICLE_SECTIONS], articles: [] };

      if (!articleId) {
        const hubsFile = await getRepoFileText(githubCfg, 'content/articles/hubs.json');
        const hubs = hubsFile ? JSON.parse(hubsFile.text) : { sections: {} };
        return res.json({ ok: true, storageMode: 'github', branch: githubCfg.branch, manifest, hubs });
      }
      if (!ARTICLE_SLUG_REGEX.test(articleId)) {
        return res.status(400).json({ ok: false, error: 'Invalid article id.' });
      }
      const article = manifest.articles?.find((a) => a.id === articleId);
      if (!article) {
        return res.status(404).json({ ok: false, error: `Article "${articleId}" not found.` });
      }
      const targetLang = SUPPORTED_LANGUAGES.includes(lang) ? lang : 'en';
      const contentPath = `content/articles/${article.section}/${article.id}/${targetLang}.json`;
      const contentFile = await getRepoFileText(githubCfg, contentPath);
      return res.json({
        ok: true,
        storageMode: 'github',
        article,
        lang: targetLang,
        contentPath,
        content: contentFile ? JSON.parse(contentFile.text) : null
      });
    }

    const manifest = loadArticleManifest(__dirname);
    if (!articleId) {
      const hubsPath = resolveConfinedArticleFile('hubs.json');
      const hubs = fs.existsSync(hubsPath) ? JSON.parse(fs.readFileSync(hubsPath, 'utf8')) : { sections: {} };
      return res.json({ ok: true, storageMode: 'local', branch: 'local', manifest, hubs });
    }
    if (!ARTICLE_SLUG_REGEX.test(articleId)) {
      return res.status(400).json({ ok: false, error: 'Invalid article id.' });
    }
    const article = manifest.articles?.find((a) => a.id === articleId);
    if (!article || !ARTICLE_SECTIONS.includes(article.section)) {
      return res.status(404).json({ ok: false, error: `Article "${articleId}" not found.` });
    }
    const targetLang = SUPPORTED_LANGUAGES.includes(lang) ? lang : 'en';
    const contentFilePath = resolveConfinedArticleFile(article.section, article.id, `${targetLang}.json`);
    const content = fs.existsSync(contentFilePath) ? JSON.parse(fs.readFileSync(contentFilePath, 'utf8')) : null;
    return res.json({
      ok: true,
      storageMode: 'local',
      article,
      lang: targetLang,
      contentPath: `content/articles/${article.section}/${article.id}/${targetLang}.json`,
      content
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to load articles.' });
  }
});

app.post('/api/articles/save', express.json({ limit: '256kb' }), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Please sign in again.' });
  }

  const validation = validateAndNormalizeArticleSave(req.body);
  if (!validation.ok) {
    return res.status(400).json({ ok: false, error: validation.errors[0], errors: validation.errors });
  }

  const githubCfg = getGitHubConfig(process.env);
  try {
    if (githubCfg.configured) {
      const manifestFile = await getRepoFileText(githubCfg, 'content/articles/manifest.json');
      const existingManifest = manifestFile
        ? JSON.parse(manifestFile.text)
        : { schemaVersion: 1, sections: [...ARTICLE_SECTIONS], articles: [] };
      const merged = applyArticleSaveToManifest(existingManifest, validation.normalized);
      if (!merged.ok) {
        return res.status(409).json({ ok: false, error: merged.errors[0], errors: merged.errors });
      }
      const actionVerb = validation.normalized.localeMeta.published ? 'publish' : 'save draft';
      const commitMsg = `docs(articles): ${actionVerb} ${merged.article.section}/${merged.article.id} (${validation.normalized.lang})`;
      const commitResult = await commitRepoFilesAtomic(
        githubCfg,
        [
          { path: 'content/articles/manifest.json', content: JSON.stringify(merged.manifest, null, 2) + '\n' },
          { path: merged.contentRepoPath, content: JSON.stringify(merged.contentJson, null, 2) + '\n' }
        ],
        commitMsg
      );
      return res.json({
        ok: true,
        storageMode: 'github',
        article: merged.article,
        lang: validation.normalized.lang,
        contentPath: merged.contentRepoPath,
        content: merged.contentJson,
        commit: commitResult
      });
    }

    const existingManifest = loadArticleManifest(__dirname);
    const merged = applyArticleSaveToManifest(existingManifest, validation.normalized);
    if (!merged.ok) {
      return res.status(409).json({ ok: false, error: merged.errors[0], errors: merged.errors });
    }
    const manifestPath = resolveConfinedArticleFile('manifest.json');
    const contentPath = resolveConfinedArticleFile(
      merged.article.section,
      merged.article.id,
      `${validation.normalized.lang}.json`
    );
    fs.mkdirSync(path.dirname(contentPath), { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(merged.manifest, null, 2) + '\n', 'utf8');
    fs.writeFileSync(contentPath, JSON.stringify(merged.contentJson, null, 2) + '\n', 'utf8');

    return res.json({
      ok: true,
      storageMode: 'local',
      article: merged.article,
      lang: validation.normalized.lang,
      contentPath: merged.contentRepoPath,
      content: merged.contentJson,
      commit: null
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to save article.' });
  }
});

app.post('/api/articles/delete', express.json({ limit: '4kb' }), async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Please sign in again.' });
  }

  const githubCfg = getGitHubConfig(process.env);
  try {
    if (githubCfg.configured) {
      const manifestFile = await getRepoFileText(githubCfg, 'content/articles/manifest.json');
      const existingManifest = manifestFile
        ? JSON.parse(manifestFile.text)
        : { schemaVersion: 1, sections: [...ARTICLE_SECTIONS], articles: [] };
      const deleted = applyArticleDeleteToManifest(existingManifest, req.body?.id);
      if (!deleted.ok) {
        return res.status(deleted.status || 400).json({ ok: false, error: deleted.errors[0], errors: deleted.errors });
      }
      const articleDir = `content/articles/${deleted.deletedArticle.section}/${deleted.deletedArticle.id}`;
      const filesToDelete = await listRepoDirectoryFiles(githubCfg, articleDir);
      const changes = [
        { path: 'content/articles/manifest.json', content: JSON.stringify(deleted.manifest, null, 2) + '\n' },
        ...filesToDelete.map((filePath) => ({ path: filePath, delete: true }))
      ];
      const commitMsg = `docs(articles): delete ${deleted.deletedArticle.section}/${deleted.deletedArticle.id}`;
      const commitResult = await commitRepoFilesAtomic(githubCfg, changes, commitMsg);
      return res.json({
        ok: true,
        storageMode: 'github',
        deletedId: deleted.deletedArticle.id,
        section: deleted.deletedArticle.section,
        commit: commitResult
      });
    }

    const existingManifest = loadArticleManifest(__dirname);
    const deleted = applyArticleDeleteToManifest(existingManifest, req.body?.id);
    if (!deleted.ok) {
      return res.status(deleted.status || 400).json({ ok: false, error: deleted.errors[0], errors: deleted.errors });
    }
    const { section, id } = deleted.deletedArticle;
    if (!ARTICLE_SECTIONS.includes(section) || !ARTICLE_SLUG_REGEX.test(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid article section or ID.' });
    }
    const manifestPath = resolveConfinedArticleFile('manifest.json');
    const articleDir = resolveConfinedArticleFile(section, id);
    if (fs.existsSync(articleDir)) {
      fs.rmSync(articleDir, { recursive: true, force: true });
    }
    fs.writeFileSync(manifestPath, JSON.stringify(deleted.manifest, null, 2) + '\n', 'utf8');

    return res.json({
      ok: true,
      storageMode: 'local',
      deletedId: id,
      section,
      commit: null
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Failed to delete article.' });
  }
});

app.get('/api/admin-data', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Silakan login terlebih dahulu melalui /admin-articles/.' });
  }
  try {
    const config = loadSiteConfig(__dirname);
    const db = getLocalD1Database(__dirname);
    const includeFacets = String(req.query?.includeFacets || '') === '1';
    const result = await queryAdminDomains(db, req.query);
    const facets = includeFacets ? await getAdminDomainFacets(db) : undefined;
    return res.json({
      ok: true,
      storageMode: 'local-sqlite-d1',
      siteUrl: config.siteUrl,
      ...result,
      ...(facets ? { facets } : {})
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal membaca data D1.' });
  }
});

const handleExpressAdminDataUpdate = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Silakan login terlebih dahulu melalui /admin-articles/.' });
  }
  try {
    const db = getLocalD1Database(__dirname);
    const result = await updateAdminDomainRow(db, req.body);
    if (!result.ok) {
      return res.status(result.status || 400).json({ ok: false, error: result.error });
    }
    return res.json({ ok: true, storageMode: 'local-sqlite-d1', row: result.row });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal memperbarui row D1.' });
  }
};

app.post('/api/admin-data/update', express.json({ limit: '16kb' }), handleExpressAdminDataUpdate);
app.patch('/api/admin-data/update', express.json({ limit: '16kb' }), handleExpressAdminDataUpdate);

const handleExpressAdminDataDelete = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (!verifyExpressSameOrigin(req)) {
    return res.status(403).json({ ok: false, error: 'Invalid request origin.' });
  }
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Silakan login terlebih dahulu melalui /admin-articles/.' });
  }
  try {
    const db = getLocalD1Database(__dirname);
    const domainsInput = req.body?.domains ?? req.body?.domain ?? req.query?.domain ?? null;
    const result = await deleteAdminDomainRows(db, domainsInput);
    if (!result.ok) {
      return res.status(result.status || 400).json({ ok: false, error: result.error });
    }
    return res.json({ ok: true, storageMode: 'local-sqlite-d1', ...result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal menghapus row D1.' });
  }
};

app.post('/api/admin-data/delete', express.json({ limit: '32kb' }), handleExpressAdminDataDelete);
app.delete('/api/admin-data/delete', express.json({ limit: '32kb' }), handleExpressAdminDataDelete);

app.get('/api/admin-data/export', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const session = verifyExpressArticleSession(req);
  if (!session) {
    return res.status(401).json({ ok: false, error: 'Unauthorized. Silakan login terlebih dahulu melalui /admin-articles/.' });
  }
  try {
    const rawFormat = String(req.query?.format || 'csv').trim().toLowerCase();
    if (!['csv', 'xls', 'json', 'md', 'markdown'].includes(rawFormat)) {
      return res.status(400).json({ ok: false, error: 'Format export harus csv, xls, json, atau md.' });
    }
    const db = getLocalD1Database(__dirname);
    const exp = await exportAdminDomains(db, req.query, rawFormat);
    res.setHeader('Content-Type', exp.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exp.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(exp.body);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Gagal mengekspor data D1.' });
  }
});

function queryWhoisPort43Socket(whoisHost, asciiDomain) {
  return new Promise((resolve) => {
    if (!isSafeWhoisHostname(whoisHost) || !/^[a-z0-9.-]{1,253}$/.test(asciiDomain)) {
      return resolve({ ok: false, rawText: '' });
    }
    const socket = net.createConnection({ host: whoisHost, port: 43 });
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      const rawText = Buffer.concat(chunks).toString('utf8');
      resolve({ ok: Boolean(ok && rawText.trim()), rawText });
    };
    socket.setTimeout(6000);
    socket.on('connect', () => {
      const payload = whoisHost === 'whois.verisign-grs.com'
        ? `domain ${asciiDomain}\r\n`
        : `${asciiDomain}\r\n`;
      socket.write(payload);
    });
    socket.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes <= 131072) {
        chunks.push(chunk);
      } else {
        finish(true);
      }
    });
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
    socket.on('end', () => finish(true));
  });
}

async function whoisTcpLookupNode(whoisServer, asciiDomain) {
  const initial = await queryWhoisPort43Socket(whoisServer, asciiDomain);
  if (!initial.ok) return initial;
  const referralMatch = initial.rawText.match(/^\s*(?:Registrar WHOIS Server|Whois Server|Refer):\s*([a-z0-9.-]+)\s*$/im);
  if (referralMatch) {
    const refHost = String(referralMatch[1] || '').trim().toLowerCase();
    if (refHost && refHost !== whoisServer.toLowerCase() && isSafeWhoisHostname(refHost)) {
      const deeper = await queryWhoisPort43Socket(refHost, asciiDomain);
      if (deeper.ok && deeper.rawText.length > 80) {
        return {
          ok: true,
          rawText: `${initial.rawText}\n--- Referral (${refHost}) ---\n${deeper.rawText}`
        };
      }
    }
  }
  return initial;
}

app.get('/api/whois', async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const rawDomain = String(req.query?.domain || req.query?.q || '').trim();
    const bypassCache = String(req.query?.refresh || '') === '1';
    const parsed = parseLookupTarget(rawDomain);
    if (!parsed.ok) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(400).json({
        ok: false,
        queryType: parsed.queryType,
        code: parsed.code,
        extractedHost: parsed.extractedHost || null,
        error: parsed.error
      });
    }
    const result = await lookupWhoisRdap(rawDomain, {
      bypassCache,
      whoisTcpLookup: whoisTcpLookupNode,
      whoisProxyUrl: process.env.WHOIS_PROXY_URL || undefined
    });
    const ttlSeconds = Number(result.payload?.meta?.cacheTtlSeconds || 300);
    res.setHeader(
      'Cache-Control',
      result.statusCode === 200 ? `public, max-age=${Math.min(1800, Math.max(120, ttlSeconds))}` : 'no-store'
    );
    return res.status(result.statusCode).json(result.payload);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({
      ok: false,
      code: 'LOOKUP_INTERNAL_ERROR',
      error: 'Unable to complete lookup at this time. Please retry shortly.'
    });
  }
});

app.get(['/public/doku.writing.md', '/public/doku.article.md'], (req, res) => {
  const filename = path.basename(req.path);
  const filePath = path.join(__dirname, 'public', filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).type('text/plain; charset=utf-8').send('Not found');
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'no-store');
  return res.sendFile(filePath);
});

app.get(['/public/doku.writer.html', '/public/doku.adsense.html'], (req, res) => {
  const filename = path.basename(req.path);
  const filePath = path.join(__dirname, 'public', filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).type('text/plain; charset=utf-8').send('Not found');
  }
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store');
  return res.type('html').sendFile(filePath);
});

app.get(['/doku.writing.md', '/doku.article.md'], (req, res) => {
  return res.redirect(301, `/public${req.path}`);
});

app.use(['/lib', '/functions', '/migrations', '/scripts', '/content', '/templates'], (_req, res) => res.status(404).end());
app.use(express.static(path.join(__dirname), { index: false, dotfiles: 'deny' }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
});
