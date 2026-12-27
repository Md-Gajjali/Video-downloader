import { NextResponse } from 'next/server';
import {
  callSecondaryFallbackApi,
  callUpstream,
  detectPlatform,
  formatApiError,
  normalizeFetchResponse,
  normalizeYouTubeInfoResponse,
} from '@/lib/fastsaver';
import {
  checkRateLimit,
  getClientIp,
  isSafeMediaContentType,
  sanitizeDownloadFilename,
  validateSafeMediaUrl,
} from '@/lib/security';

const MIME_MAP = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  m3u8: 'application/vnd.apple.mpegurl',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/**
 * POST /api/download
 * Extracts video thumbnail & available qualities with strict SQLi/XSS/SSRF filtering
 * and automatic Dual-API failover (Primary API -> Secondary Fallback API).
 */
export async function POST(req) {
  try {
    const rate = checkRateLimit(getClientIp(req), { limit: 45, windowMs: 60_000 });
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: `Too many requests. Wait ${rate.retryAfter}s and try again.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validation = validateSafeMediaUrl(body?.videoUrl);
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const videoUrl = validation.url;
    const platform = detectPlatform(videoUrl);

    // 1. Try Primary API (FastSaver Direct / RapidAPI FastSaver)
    let primaryError = null;
    let primaryStatus = 500;

    if (platform.id === 'youtube') {
      const upstream = await callUpstream('/youtube/info', {
        method: 'GET',
        params: { url: videoUrl },
      });

      if (upstream?.ok && upstream.status < 400 && upstream.data?.ok !== false) {
        const normalized = normalizeYouTubeInfoResponse(upstream.data, videoUrl);
        return NextResponse.json({ success: true, data: normalized });
      }

      primaryStatus = upstream?.status || 502;
      primaryError = upstream?.ok ? formatApiError(upstream.status, upstream.data) : upstream?.error;
    } else {
      const upstream = await callUpstream('/fetch', {
        method: 'GET',
        params: { url: videoUrl },
      });

      if (upstream?.ok && upstream.status < 400 && upstream.data?.ok !== false) {
        const normalized = normalizeFetchResponse(upstream.data, videoUrl);
        if (
          normalized.videos.length > 0 ||
          normalized.images.length > 0 ||
          normalized.audios.length > 0
        ) {
          return NextResponse.json({ success: true, data: normalized });
        }
      }

      primaryStatus = upstream?.status || 502;
      primaryError = upstream?.ok ? formatApiError(upstream.status, upstream.data) : upstream?.error;
    }

    // 2. Automatic Failover to Secondary API (Download All In One – Ultimate)
    const fallbackData = await callSecondaryFallbackApi(videoUrl);
    if (
      fallbackData &&
      (fallbackData.videos.length > 0 ||
        fallbackData.images.length > 0 ||
        fallbackData.audios.length > 0)
    ) {
      return NextResponse.json({ success: true, data: fallbackData });
    }

    return NextResponse.json(
      { success: false, error: primaryError || 'Media extract kora jayni.' },
      { status: primaryStatus >= 400 ? primaryStatus : 400 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Request process korte shomossha hoyeche.' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/download?url=...&ext=mp4&filename=...
 * Hardened streaming media download proxy (blocks HTML, scripts, executables, and SSRF).
 */
export async function GET(req) {
  try {
    const rate = checkRateLimit(getClientIp(req), { limit: 60, windowMs: 60_000 });
    if (!rate.allowed) {
      return new Response('Rate limit exceeded', { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const validation = validateSafeMediaUrl(searchParams.get('url'));
    if (!validation.ok) {
      return new Response(validation.error, { status: 400 });
    }

    const { ext, filename } = sanitizeDownloadFilename(
      searchParams.get('filename'),
      searchParams.get('ext')
    );

    const mediaResponse = await fetch(validation.url, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
    });

    if (!mediaResponse.ok || !mediaResponse.body) {
      const msg =
        mediaResponse.status === 403 || mediaResponse.status === 404 || mediaResponse.status === 410
          ? 'Download link expired. Please fetch the video again.'
          : 'Media fetch failed.';
      return new Response(msg, { status: mediaResponse.status || 502 });
    }

    const upstreamContentType = mediaResponse.headers.get('content-type') || '';
    if (!isSafeMediaContentType(upstreamContentType)) {
      return new Response('Blocked unsafe file type.', { status: 415 });
    }

    const contentType = MIME_MAP[ext] || upstreamContentType || 'application/octet-stream';
    const headers = new Headers({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });

    const contentLength = mediaResponse.headers.get('content-length');
    if (contentLength) {
      headers.set('Content-Length', contentLength);
    }

    return new Response(mediaResponse.body, {
      status: 200,
      headers,
    });
  } catch {
    return new Response('Download error occurred', { status: 500 });
  }
}