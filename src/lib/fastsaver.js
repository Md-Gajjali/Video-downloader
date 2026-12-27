import axios from 'axios';
import { validateSafeMediaUrl } from '@/lib/security';

const PRIMARY_RAPIDAPI_HOST = 'instagram-tiktok-youtube-downloader.p.rapidapi.com';
const PRIMARY_RAPIDAPI_BASE = `https://${PRIMARY_RAPIDAPI_HOST}`;
const FASTSAVER_DIRECT_BASE = 'https://api.fastsaver.io/v1';

// Secondary fallback API (Download All In One – Ultimate on RapidAPI)
const FALLBACK_RAPIDAPI_HOST =
  process.env.FALLBACK_RAPIDAPI_HOST?.trim() || 'download-all-in-one-ultimate.p.rapidapi.com';
const FALLBACK_RAPIDAPI_URL = `https://${FALLBACK_RAPIDAPI_HOST}/autolink`;

const UPSTREAM_TIMEOUT_MS = 38000;

export const ALLOWED_YOUTUBE_FORMATS = new Set([
  '2160p',
  '1440p',
  '1080p',
  '720p',
  '480p',
  '360p',
  '240p',
  '144p',
  'audio',
  'mp3',
  'm4a',
]);

const DEFAULT_YOUTUBE_QUALITIES = [
  { format: '2160p', label: '4K Ultra HD', resolution: '2160p', badge: '4K', ext: 'mp4', kind: 'video' },
  { format: '1440p', label: '2K Quad HD', resolution: '1440p', badge: '2K', ext: 'mp4', kind: 'video' },
  { format: '1080p', label: 'Full HD', resolution: '1080p', badge: 'FHD', ext: 'mp4', kind: 'video' },
  { format: '720p', label: 'HD', resolution: '720p', badge: 'HD', ext: 'mp4', kind: 'video' },
  { format: '480p', label: 'Standard', resolution: '480p', badge: 'SD', ext: 'mp4', kind: 'video' },
  { format: '360p', label: 'Data Saver', resolution: '360p', badge: '360p', ext: 'mp4', kind: 'video' },
  { format: 'audio', label: 'MP3 Audio', resolution: 'MP3', badge: 'MP3', ext: 'mp3', kind: 'audio' },
];

export function isSafePublicUrl(urlString) {
  return validateSafeMediaUrl(urlString).ok;
}

export function detectPlatform(urlString) {
  try {
    const host = new URL(urlString).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('youtube.com') || host === 'youtu.be' || host === 'music.youtube.com') {
      return { id: 'youtube', name: 'YouTube' };
    }
    if (host.includes('instagram.com') || host.includes('ddinstagram.com') || host.includes('kkinstagram.com')) {
      return { id: 'instagram', name: 'Instagram' };
    }
    if (host.includes('tiktok.com') || host.includes('kktiktok.com')) {
      return { id: 'tiktok', name: 'TikTok' };
    }
    if (host.includes('facebook.com') || host === 'fb.watch' || host === 'fb.com' || host.endsWith('.fb.com')) {
      return { id: 'facebook', name: 'Facebook' };
    }
    if (host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com') || host.includes('fxtwitter.com') || host.includes('fixupx.com')) {
      return { id: 'x', name: 'X' };
    }
    if (host.includes('pinterest.') || host === 'pin.it') {
      return { id: 'pinterest', name: 'Pinterest' };
    }
    if (host.includes('rutube.')) {
      return { id: 'rutube', name: 'RuTube' };
    }
    if (host.includes('likee.')) {
      return { id: 'likee', name: 'Likee' };
    }
    return { id: 'other', name: host };
  } catch {
    return { id: 'other', name: 'Web' };
  }
}

export function extractYouTubeId(urlString) {
  try {
    const parsed = new URL(urlString);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && id.length === 11 ? id : null;
    }
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && v.length === 11) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live', 'v'].includes(parts[0]) && parts[1]?.length === 11) {
        return parts[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function formatDuration(duration) {
  if (duration === null || duration === undefined || duration === '') return null;
  if (typeof duration === 'string' && duration.includes(':')) return duration;
  const totalSeconds = Number(duration);
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return null;
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (typeof bytes === 'string' && /[a-zA-Z]/.test(bytes)) return bytes;
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return null;
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = n;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(val >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Returns all configured FastSaver-compatible providers in priority order:
 * 1. Direct FastSaver API (FASTSAVER_API_KEY)
 * 2. RapidAPI FastSaver ("Auto download all in one", RAPIDAPI_KEY)
 */
export function getFastSaverProviders() {
  const list = [];
  const fastsaverKey = process.env.FASTSAVER_API_KEY?.trim();
  if (fastsaverKey && fastsaverKey !== 'your_fastsaver_api_key_here') {
    list.push({
      id: 'fastsaver-direct',
      baseUrl: FASTSAVER_DIRECT_BASE,
      headers: {
        'X-Api-Key': fastsaverKey,
        'Content-Type': 'application/json',
      },
    });
  }

  const rapidApiKey = process.env.RAPIDAPI_KEY?.trim();
  if (rapidApiKey && rapidApiKey !== 'your_rapidapi_key_here') {
    list.push({
      id: 'rapidapi-fastsaver',
      baseUrl: PRIMARY_RAPIDAPI_BASE,
      headers: {
        'x-rapidapi-key': rapidApiKey,
        'x-rapidapi-host': PRIMARY_RAPIDAPI_HOST,
        'Content-Type': 'application/json',
      },
    });
  }

  return list;
}

/**
 * Returns Secondary Fallback API config ("Download All In One – Ultimate" on RapidAPI).
 */
export function getSecondaryFallbackConfig() {
  const key = process.env.FALLBACK_RAPIDAPI_KEY?.trim() || process.env.RAPIDAPI_KEY?.trim();
  if (!key || key === 'your_rapidapi_key_here') return null;

  return {
    id: 'rapidapi-ultimate-fallback',
    url: FALLBACK_RAPIDAPI_URL,
    headers: {
      'x-rapidapi-key': key,
      'x-rapidapi-host': FALLBACK_RAPIDAPI_HOST,
      'Content-Type': 'application/json',
    },
  };
}

/**
 * Calls FastSaver endpoints across all configured FastSaver providers with automatic failover.
 */
export async function callUpstream(path, { method = 'GET', params, data } = {}) {
  const providers = getFastSaverProviders();
  if (providers.length === 0) {
    return {
      ok: false,
      status: 503,
      error:
        'API key configured nei. .env.local-e RAPIDAPI_KEY (ba FASTSAVER_API_KEY) add koro.',
      code: 'MISSING_API_KEY',
    };
  }

  let lastResult = null;

  for (const provider of providers) {
    try {
      const response = await axios.request({
        method,
        url: `${provider.baseUrl}${path}`,
        params,
        data,
        headers: provider.headers,
        timeout: UPSTREAM_TIMEOUT_MS,
        validateStatus: () => true,
      });

      const payload = response.data;
      const succeeded = response.status < 400 && payload?.ok !== false;

      if (succeeded) {
        return {
          ok: true,
          status: response.status,
          data: payload,
          provider: provider.id,
        };
      }

      lastResult = {
        ok: true,
        status: response.status,
        data: payload,
        provider: provider.id,
      };
    } catch (err) {
      const isTimeout = err.code === 'ECONNABORTED';
      lastResult = {
        ok: false,
        status: isTimeout ? 504 : 502,
        error: isTimeout
          ? 'Platform response timeout. Abar try koro.'
          : 'API server connection failed.',
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      };
    }
  }

  return lastResult;
}

/**
 * Calls the secondary fallback API (Download All In One – Ultimate) and normalizes its response.
 */
export async function callSecondaryFallbackApi(videoUrl) {
  const fallback = getSecondaryFallbackConfig();
  if (!fallback) return null;

  try {
    const response = await axios.request({
      method: 'GET',
      url: fallback.url,
      params: { url: videoUrl },
      headers: fallback.headers,
      timeout: 22000,
      validateStatus: () => true,
    });

    if (response.status >= 400 || !response.data) return null;
    const raw = response.data;
    if (!Array.isArray(raw.medias) || raw.medias.length === 0) return null;

    return normalizeUltimateFallbackResponse(raw, videoUrl);
  } catch {
    return null;
  }
}

export function formatApiError(status, payload) {
  const detail =
    typeof payload?.detail === 'string'
      ? payload.detail
      : typeof payload?.message === 'string'
        ? payload.message
        : typeof payload?.error === 'string'
          ? payload.error
          : '';

  const lower = detail.toLowerCase();

  if (status === 401 || status === 403) {
    return 'API key invalid ba subscription active nei.';
  }
  if (status === 429) {
    return 'API rate limit ba credit sesh hoye geche.';
  }
  if (lower.includes('insufficient credits')) {
    return 'API credit sesh hoye geche.';
  }
  if (lower.includes('fetch.failed') || lower.includes('not.found')) {
    return 'Video-ti pawa jayni (private, deleted, ba unsupported link).';
  }
  if (lower.includes('fetch.timeout')) {
    return 'Request timeout hoyeche. Abar try koro.';
  }
  if (lower.includes('invalid url')) {
    return 'Supported platform-er valid video link dao.';
  }
  if (lower.includes('tunnel.not_found')) {
    return 'Download link expired. Abar click koro.';
  }
  if (status >= 500) {
    return 'API server-e shamoyik shomossha. Ektu por abar try koro.';
  }

  return detail || 'Media extract kora jayni.';
}

function inferExtension(type, url) {
  if (type === 'audio') return 'mp3';
  if (type === 'gif') return 'mp4';
  if (url) {
    try {
      const pathname = new URL(url).pathname.toLowerCase();
      if (pathname.endsWith('.m3u8')) return 'm3u8';
      if (pathname.endsWith('.webm')) return 'webm';
      if (pathname.endsWith('.png')) return 'png';
      if (pathname.endsWith('.webp')) return 'webp';
      if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'jpg';
      if (pathname.endsWith('.gif')) return 'gif';
      if (pathname.endsWith('.mp3')) return 'mp3';
      if (pathname.endsWith('.m4a')) return 'm4a';
      if (pathname.endsWith('.mp4')) return 'mp4';
    } catch {
      // ignore
    }
  }
  return type === 'image' ? 'jpg' : 'mp4';
}

function formatResolutionLabel(width, height, type) {
  if (type === 'image') {
    return width && height ? `Photo (${width}×${height})` : 'Original Photo';
  }
  if (type === 'gif') return 'Animated GIF';
  if (width && height) {
    const shortSide = Math.min(width, height);
    const qualityTag =
      shortSide >= 2160
        ? '4K UHD'
        : shortSide >= 1440
          ? '2K QHD'
          : shortSide >= 1080
            ? '1080p HD'
            : shortSide >= 720
              ? '720p HD'
              : `${shortSide}p`;
    return `${qualityTag} (${width}×${height})`;
  }
  return 'HD Video';
}

/**
 * Normalizes Download All In One – Ultimate fallback response (medias[]) into our unified schema.
 */
export function normalizeUltimateFallbackResponse(data, originalUrl) {
  const platform = detectPlatform(originalUrl);
  const videoId = platform.id === 'youtube' ? extractYouTubeId(originalUrl) : null;
  const thumbnail =
    data.thumbnail ||
    data.cover ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

  const videos = [];
  const audios = [];
  const images = [];

  (data.medias || []).forEach((item, idx) => {
    if (!item?.url) return;
    const ext = (item.extension || inferExtension(item.type, item.url)).toLowerCase();
    const q = (item.quality || '').toString();
    const qLower = q.toLowerCase();
    const typeLower = (item.type || '').toLowerCase();

    const isAudio =
      typeLower === 'audio' ||
      ['mp3', 'm4a', 'opus', 'aac', 'wav', 'ogg'].includes(ext) ||
      qLower.includes('audio') ||
      qLower.includes('kbps') ||
      qLower.includes('kb/s');

    const isImage = typeLower === 'image' || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

    if (isAudio) {
      audios.push({
        id: `fb_audio_${idx}`,
        type: 'audio',
        label: q || 'Audio MP3',
        badge: ext.toUpperCase(),
        ext: ext === 'm4a' ? 'm4a' : 'mp3',
        url: item.url,
        size: item.formattedSize || formatBytes(item.data_size),
      });
    } else if (isImage) {
      images.push({
        id: `fb_img_${idx}`,
        type: 'image',
        label: `Photo ${images.length + 1}`,
        badge: 'PHOTO',
        ext,
        url: item.url,
        thumbnail: item.thumbnail || item.url,
        size: item.formattedSize || null,
      });
    } else {
      const resMatch = qLower.match(/(\d{3,4})/);
      const height = resMatch ? parseInt(resMatch[1], 10) : null;
      const badge =
        height >= 2160
          ? '4K'
          : height >= 1440
            ? '2K'
            : height >= 1080
              ? 'FHD'
              : height >= 720
                ? 'HD'
                : ext.toUpperCase();

      videos.push({
        id: `fb_vid_${idx}`,
        type: 'video',
        label: q || 'HD Video',
        resolution: height ? `${height}p` : q || 'HD',
        badge,
        ext: ext === 'webm' ? 'webm' : 'mp4',
        url: item.url,
        thumbnail: item.thumbnail || thumbnail,
        size: item.formattedSize || formatBytes(item.data_size),
        isUltra: Boolean(height && height >= 1440),
      });
    }
  });

  // Sort videos highest resolution first
  videos.sort((a, b) => {
    const aNum = parseInt(a.resolution, 10) || 0;
    const bNum = parseInt(b.resolution, 10) || 0;
    return bNum - aNum;
  });

  return {
    mode: 'direct',
    providerUsed: 'fallback-api',
    platform,
    id: videoId || null,
    source: data.source || platform.name,
    mediaType: images.length > 1 && videos.length === 0 ? 'album' : 'video',
    title: data.title || `${platform.name} Video`,
    author: data.author || null,
    duration: formatDuration(data.duration),
    thumbnail,
    fallbackThumbnail: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null,
    originalUrl,
    youtubeEmbedUrl: videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1` : null,
    previewVideoUrl: videos[0]?.url || null,
    videos,
    images,
    audios,
  };
}

export function normalizeFetchResponse(data, originalUrl) {
  const platform = detectPlatform(originalUrl);
  const type = (data.type || 'video').toLowerCase();
  const videos = [];
  const images = [];
  const audios = [];

  const thumbnail =
    data.thumbnail_url ||
    data.thumbnail ||
    data.cover ||
    (Array.isArray(data.items)
      ? data.items.find((i) => i.thumbnail_url || i.download_url)?.thumbnail_url ||
        data.items.find((i) => i.type === 'image')?.download_url
      : null) ||
    null;

  if (type === 'album' && Array.isArray(data.items)) {
    data.items.forEach((item, index) => {
      const itemType = (item.type || 'image').toLowerCase();
      const dlUrl = item.download_url || item.url;
      if (!dlUrl) return;
      const ext = inferExtension(itemType, dlUrl);
      const entry = {
        id: `album_${index}`,
        type: itemType,
        label:
          itemType === 'video'
            ? `Slide ${index + 1} · ${formatResolutionLabel(item.width, item.height, 'video')}`
            : `Photo ${index + 1}`,
        resolution: item.height ? `${Math.min(item.width || item.height, item.height)}p` : 'HD',
        badge: itemType === 'video' ? 'VIDEO' : 'PHOTO',
        ext,
        url: dlUrl,
        thumbnail: item.thumbnail_url || (itemType === 'image' ? dlUrl : thumbnail),
        size: formatBytes(item.size || item.file_size),
        duration: formatDuration(item.duration),
      };
      if (itemType === 'video' || itemType === 'gif') {
        videos.push(entry);
      } else {
        images.push(entry);
      }
    });
  } else if (data.download_url) {
    const ext = inferExtension(type, data.download_url);
    const shortSide = data.width && data.height ? Math.min(data.width, data.height) : null;
    const entry = {
      id: 'primary_0',
      type,
      label:
        platform.id === 'tiktok' && type === 'video'
          ? `No Watermark · ${formatResolutionLabel(data.width, data.height, 'video')}`
          : formatResolutionLabel(data.width, data.height, type),
      resolution: shortSide ? `${shortSide}p` : 'HD',
      badge: ext === 'm3u8' ? 'HLS' : type === 'image' ? 'PHOTO' : type === 'gif' ? 'GIF' : 'HD MP4',
      ext,
      url: data.download_url,
      thumbnail: thumbnail || (type === 'image' ? data.download_url : null),
      size: formatBytes(data.size || data.file_size),
      duration: formatDuration(data.duration),
      isHls: ext === 'm3u8',
      isUltra: Boolean(shortSide && shortSide >= 1440),
    };
    if (type === 'image') {
      images.push(entry);
    } else {
      videos.push(entry);
    }
  }

  const musicUrl = data.music_url || data.music?.download_url;
  if (musicUrl) {
    audios.push({
      id: 'audio_music_0',
      type: 'audio',
      label: data.music?.title ? `${data.music.title}` : 'Original Sound (MP3)',
      badge: 'MP3',
      ext: 'mp3',
      url: musicUrl,
      size: formatBytes(data.music?.size),
      duration: formatDuration(data.music?.duration || data.duration),
    });
  }

  return {
    mode: 'direct',
    providerUsed: 'primary-api',
    platform,
    id: data.id || null,
    source: data.source || platform.name,
    mediaType: type,
    title: data.caption || data.title || `${platform.name} Media`,
    author: data.author || data.username || null,
    duration: formatDuration(data.duration),
    thumbnail: thumbnail || images[0]?.thumbnail || null,
    fallbackThumbnail: images[0]?.url || null,
    originalUrl,
    previewVideoUrl: videos.find((v) => !v.isHls && v.url)?.url || null,
    videos,
    images,
    audios,
  };
}

function extractYouTubeFormatMeta(data) {
  const map = new Map();
  const rawFormats = [
    ...(Array.isArray(data.formats) ? data.formats : []),
    ...(Array.isArray(data.video_formats) ? data.video_formats : []),
    ...(Array.isArray(data.audio_formats) ? data.audio_formats : []),
    ...(Array.isArray(data.qualities) ? data.qualities : []),
  ];

  if (data.formats && !Array.isArray(data.formats) && typeof data.formats === 'object') {
    Object.entries(data.formats).forEach(([key, val]) => {
      if (val && typeof val === 'object') {
        rawFormats.push({ format: key, ...val });
      } else {
        rawFormats.push({ format: key, size: val });
      }
    });
  }

  for (const item of rawFormats) {
    if (typeof item === 'string') {
      const key = item.toLowerCase();
      if (!map.has(key)) map.set(key, { available: true, size: null });
      continue;
    }
    if (!item || typeof item !== 'object') continue;

    const rawKey = (
      item.format ||
      item.quality ||
      item.resolution ||
      (item.height ? `${item.height}p` : '') ||
      (item.type === 'audio' ? 'audio' : '')
    )
      .toString()
      .toLowerCase()
      .trim();

    if (!rawKey) continue;

    const normalizedKey =
      rawKey.includes('audio') || rawKey === 'mp3' || rawKey === 'm4a'
        ? 'audio'
        : rawKey.match(/(\d{3,4}p)/)?.[1] || (item.height ? `${item.height}p` : rawKey);

    const size = formatBytes(
      item.filesize || item.file_size || item.size || item.size_bytes || item.filesize_approx || item.formattedSize
    );

    const existing = map.get(normalizedKey);
    if (!existing || (!existing.size && size)) {
      map.set(normalizedKey, { available: true, size });
    }
  }

  return map;
}

export function normalizeYouTubeInfoResponse(data, originalUrl) {
  const videoId = data.video_id || data.id || extractYouTubeId(originalUrl);
  const thumbnail =
    data.thumbnails?.max ||
    data.thumbnails?.high ||
    data.thumbnails?.low ||
    data.thumbnail_url ||
    data.thumbnail ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : null);

  const fallbackThumb =
    data.thumbnails?.low || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

  if (data.type === 'community_post' || (Array.isArray(data.images) && data.images.length > 0 && !videoId)) {
    const images = (data.images || []).map((img, i) => {
      const imgUrl = typeof img === 'string' ? img : img.download_url || img.url;
      return {
        id: `yt_post_${i}`,
        type: 'image',
        label: `Photo ${i + 1}`,
        badge: 'PHOTO',
        ext: inferExtension('image', imgUrl),
        url: imgUrl,
        thumbnail: imgUrl,
      };
    });
    return {
      mode: 'direct',
      providerUsed: 'primary-api',
      platform: { id: 'youtube', name: 'YouTube' },
      id: data.id || null,
      source: 'youtube.com',
      mediaType: 'album',
      title: data.text || data.title || 'YouTube Post',
      author: data.author || data.channel || null,
      duration: null,
      thumbnail: images[0]?.thumbnail || thumbnail,
      fallbackThumbnail: fallbackThumb,
      originalUrl,
      previewVideoUrl: null,
      videos: [],
      images,
      audios: [],
    };
  }

  const formatMeta = extractYouTubeFormatMeta(data);
  const hasExplicitFormats = formatMeta.size > 0;
  const anyVideoListed = Array.from(formatMeta.keys()).some((k) => k !== 'audio');

  const videoOptions = DEFAULT_YOUTUBE_QUALITIES.filter((q) => q.kind === 'video')
    .filter((q) => {
      if (!hasExplicitFormats || !anyVideoListed) return true;
      return formatMeta.has(q.format);
    })
    .map((q) => ({
      ...q,
      size: formatMeta.get(q.format)?.size || null,
      isUltra: q.format === '2160p' || q.format === '1440p',
    }));

  const audioOptions = DEFAULT_YOUTUBE_QUALITIES.filter((q) => q.kind === 'audio').map((q) => ({
    ...q,
    size: formatMeta.get('audio')?.size || null,
  }));

  return {
    mode: 'youtube',
    providerUsed: 'primary-api',
    platform: { id: 'youtube', name: 'YouTube' },
    id: videoId,
    source: 'youtube.com',
    mediaType: 'video',
    title: data.title || 'YouTube Video',
    author:
      typeof data.author === 'string'
        ? data.author
        : data.author?.name || data.channel || data.channel_name || null,
    duration: formatDuration(data.duration || data.length_seconds),
    thumbnail,
    fallbackThumbnail: fallbackThumb,
    originalUrl,
    youtubeEmbedUrl: videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1` : null,
    videos: videoOptions,
    images: [],
    audios: audioOptions,
  };
}

export function normalizeYouTubeSearchResponse(data) {
  const rawList = Array.isArray(data)
    ? data
    : data?.items || data?.results || data?.videos || data?.data || [];

  if (!Array.isArray(rawList)) return [];

  return rawList
    .map((item, idx) => {
      const videoId = item.video_id || item.id || extractYouTubeId(item.url || '');
      const url = item.url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);
      if (!url) return null;

      const thumb =
        item.thumbnail_url ||
        item.thumbnail ||
        item.thumbnails?.max ||
        item.thumbnails?.high ||
        item.thumbnails?.low ||
        (Array.isArray(item.thumbnails) ? item.thumbnails[item.thumbnails.length - 1]?.url : null) ||
        (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

      return {
        id: videoId || `search_${idx}`,
        title: item.title || 'Untitled Video',
        author:
          typeof item.author === 'string'
            ? item.author
            : item.author?.name || item.channel || item.channel_name || item.uploader || null,
        duration: formatDuration(item.duration || item.duration_text || item.length_seconds),
        thumbnail: thumb,
        url,
      };
    })
    .filter(Boolean);
}
