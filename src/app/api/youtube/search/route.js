import { NextResponse } from 'next/server';
import {
  callUpstream,
  formatApiError,
  normalizeYouTubeSearchResponse,
} from '@/lib/fastsaver';
import { checkRateLimit, getClientIp, sanitizeSearchQuery } from '@/lib/security';

/**
 * GET /api/youtube/search?q=...
 * Sanitizes search input against SQLi/XSS and searches YouTube videos via FastSaver/RapidAPI.
 */
export async function GET(req) {
  try {
    const rate = checkRateLimit(getClientIp(req), { limit: 35, windowMs: 60_000 });
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: `Too many requests. Wait ${rate.retryAfter}s.` },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get('q') || searchParams.get('query') || '';
    const sanitized = sanitizeSearchQuery(rawQuery);
    if (!sanitized.ok) {
      return NextResponse.json({ success: false, error: sanitized.error }, { status: 400 });
    }

    let upstream = await callUpstream('/youtube/search', {
      method: 'GET',
      params: { query: sanitized.value },
    });

    if (upstream?.ok && upstream.status === 422) {
      upstream = await callUpstream('/youtube/search', {
        method: 'GET',
        params: { q: sanitized.value },
      });
    }

    if (!upstream?.ok) {
      return NextResponse.json(
        { success: false, error: upstream?.error || 'Search failed.', code: upstream?.code },
        { status: upstream?.status || 502 }
      );
    }

    const payload = upstream.data;
    if (upstream.status >= 400 || payload?.ok === false) {
      return NextResponse.json(
        { success: false, error: formatApiError(upstream.status, payload) },
        { status: upstream.status >= 400 ? upstream.status : 400 }
      );
    }

    const results = normalizeYouTubeSearchResponse(payload);
    return NextResponse.json({ success: true, data: results });
  } catch {
    return NextResponse.json(
      { success: false, error: 'YouTube search korte shomossha hoyeche.' },
      { status: 500 }
    );
  }
}
