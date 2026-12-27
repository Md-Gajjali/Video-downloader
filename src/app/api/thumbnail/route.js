import {
  checkRateLimit,
  getClientIp,
  isSafeMediaContentType,
  validateSafeMediaUrl,
} from '@/lib/security';

/**
 * GET /api/thumbnail?url=...
 * Secure image proxy so Instagram, TikTok, Facebook, and YouTube thumbnails
 * always display cleanly without CDN Referer/CORS blocking (blocks SVG/HTML/executables).
 */
export async function GET(req) {
  try {
    const rate = checkRateLimit(getClientIp(req), { limit: 120, windowMs: 60_000 });
    if (!rate.allowed) {
      return new Response('Too many requests', { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const validation = validateSafeMediaUrl(searchParams.get('url'));
    if (!validation.ok) {
      return new Response('Invalid thumbnail URL', { status: 400 });
    }

    const imgRes = await fetch(validation.url, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    if (!imgRes.ok || !imgRes.body) {
      return new Response('Thumbnail unavailable', { status: 502 });
    }

    const contentType = imgRes.headers.get('content-type') || '';
    if (!isSafeMediaContentType(contentType, { imageOnly: true })) {
      return new Response('Blocked non-image content', { status: 415 });
    }

    return new Response(imgRes.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=1800',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Thumbnail error', { status: 500 });
  }
}
