import { NextResponse } from 'next/server';
import {
  ALLOWED_YOUTUBE_FORMATS,
  callSecondaryFallbackApi,
  callUpstream,
  formatApiError,
} from '@/lib/fastsaver';
import { checkRateLimit, getClientIp, validateSafeMediaUrl } from '@/lib/security';

/**
 * POST /api/youtube/download
 * Requests a merged YouTube video (144p–4K) or MP3 audio link with automatic secondary API failover.
 */
export async function POST(req) {
  try {
    const rate = checkRateLimit(getClientIp(req), { limit: 35, windowMs: 60_000 });
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: `Too many requests. Wait ${rate.retryAfter}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validation = validateSafeMediaUrl(body?.url);
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const format = (body?.format || '1080p').toString().trim().toLowerCase();
    if (!ALLOWED_YOUTUBE_FORMATS.has(format)) {
      return NextResponse.json(
        { success: false, error: `Unsupported format: ${format}` },
        { status: 400 }
      );
    }

    const isAudio = format === 'audio' || format === 'mp3' || format === 'm4a';
    const ext = isAudio ? 'mp3' : 'mp4';

    // 1. Primary API (FastSaver Direct / RapidAPI FastSaver)
    const upstream = await callUpstream('/youtube/download', {
      method: 'POST',
      data: { url: validation.url, format },
    });

    if (upstream?.ok && upstream.status < 400 && upstream.data?.ok !== false && upstream.data?.download_url) {
      const payload = upstream.data;
      return NextResponse.json({
        success: true,
        data: {
          downloadUrl: payload.download_url,
          filename: payload.filename || `youtube_${payload.video_id || Date.now()}_${format}.${ext}`,
          ext,
          duration: payload.duration || null,
          videoId: payload.video_id || null,
          thumbnails: payload.thumbnails || null,
          provider: upstream.provider,
        },
      });
    }

    // 2. Automatic Failover to Secondary API (picks closest matching quality/audio)
    const fallback = await callSecondaryFallbackApi(validation.url);
    if (fallback) {
      const target = isAudio
        ? fallback.audios?.[0]
        : fallback.videos?.find((v) => v.resolution?.toLowerCase() === format) || fallback.videos?.[0];

      if (target?.url) {
        return NextResponse.json({
          success: true,
          data: {
            downloadUrl: target.url,
            filename: `youtube_${fallback.id || Date.now()}_${format}.${target.ext || ext}`,
            ext: target.ext || ext,
            duration: fallback.duration || null,
            videoId: fallback.id || null,
            provider: 'fallback-api',
          },
        });
      }
    }

    const errMsg = upstream?.ok ? formatApiError(upstream.status, upstream.data) : upstream?.error;
    return NextResponse.json(
      { success: false, error: errMsg || 'YouTube download link generate kora jayni.' },
      { status: upstream?.status >= 400 ? upstream.status : 400 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'YouTube download link generate korte shomossha hoyeche.' },
      { status: 500 }
    );
  }
}
