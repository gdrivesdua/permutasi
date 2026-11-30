import { lookupWhoisRdap, parseLookupTarget } from '../../lib/whois-rdap.js';

function jsonResponse(payload, status = 200, cacheHeader = 'no-store') {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheHeader,
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

export async function onRequestGet(context) {
  try {
    const reqUrl = new URL(context.request.url);
    const rawDomain = (reqUrl.searchParams.get('domain') || reqUrl.searchParams.get('q') || '').trim();
    const bypassCache = reqUrl.searchParams.get('refresh') === '1';

    const parsed = parseLookupTarget(rawDomain);
    if (!parsed.ok) {
      return jsonResponse({
        ok: false,
        queryType: parsed.queryType,
        code: parsed.code,
        extractedHost: parsed.extractedHost || null,
        error: parsed.error
      }, 400, 'no-store');
    }

    const edgeCache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
    const cacheKeyUrl = new URL(reqUrl.origin);
    cacheKeyUrl.pathname = '/api/whois';
    cacheKeyUrl.searchParams.set('domain', parsed.asciiDomain);
    const cacheRequest = new Request(cacheKeyUrl.toString(), { method: 'GET' });

    if (edgeCache && !bypassCache) {
      try {
        const cachedResp = await edgeCache.match(cacheRequest);
        if (cachedResp) {
          const cachedJson = await cachedResp.json();
          cachedJson.meta = { ...(cachedJson.meta || {}), cached: true };
          return jsonResponse(cachedJson, cachedResp.status, 'public, max-age=300');
        }
      } catch {
        // Ignore edge cache read error
      }
    }

    const whoisProxyUrl = String(context.env?.WHOIS_PROXY_URL || '').trim();
    const result = await lookupWhoisRdap(rawDomain, {
      bypassCache,
      whoisProxyUrl: whoisProxyUrl || undefined
    });

    const ttlSeconds = Number(result.payload?.meta?.cacheTtlSeconds || 300);
    const cacheControl = result.statusCode === 200
      ? `public, max-age=${Math.min(1800, Math.max(120, ttlSeconds))}`
      : 'no-store';

    const response = jsonResponse(result.payload, result.statusCode, cacheControl);

    if (edgeCache && result.statusCode === 200) {
      const cacheableResponse = response.clone();
      if (typeof context.waitUntil === 'function') {
        context.waitUntil(edgeCache.put(cacheRequest, cacheableResponse).catch(() => {}));
      } else {
        edgeCache.put(cacheRequest, cacheableResponse).catch(() => {});
      }
    }

    return response;
  } catch {
    return jsonResponse({
      ok: false,
      code: 'LOOKUP_INTERNAL_ERROR',
      error: 'Unable to complete lookup at this time. Please retry shortly.'
    }, 500, 'no-store');
  }
}
