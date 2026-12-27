'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Download,
  Link as LinkIcon,
  Music,
  Video,
  Image as ImageIcon,
  Loader2,
  ClipboardPaste,
  Search,
  Play,
  X,
  Layers,
  ExternalLink,
  Clock,
} from 'lucide-react';
import ToastStack from '@/components/ToastStack';
import VideoPreviewModal from '@/components/VideoPreviewModal';

const PLATFORMS = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'x', label: 'X' },
  { id: 'pinterest', label: 'Pinterest' },
];

// Client-side SQLi / XSS / dangerous scheme guard (mirrored server-side in src/lib/security.js)
const CLIENT_UNSAFE_RX =
  /(<\s*\/?\s*(script|iframe|svg|img|object|embed)\b|javascript:|vbscript:|data:text|on(?:error|load|click)=|\bunion\b\s+\bselect\b|\bdrop\b\s+\btable\b|;\s*(drop|select|delete|insert)\b|['"`]\s*or\s*['"`\d]\s*=\s*['"`\d]|--\s|\$\{|`|\0)/i;

function PlatformIcon({ id }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (id) {
    case 'youtube':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19.3 6.7a4.9 4.9 0 0 1-3.3-1.3A4.9 4.9 0 0 1 14.4 2h-3.2v13.6a2.6 2.6 0 1 1-1.8-2.5V9.8a5.9 5.9 0 1 0 5 5.8V8.8a8.1 8.1 0 0 0 4.9 1.6V6.7z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3z" />
        </svg>
      );
    case 'x':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.6 19.3c0-.8 0-1.8.2-2.6l1.3-5.4s-.3-.7-.3-1.7c0-1.6.9-2.8 2.1-2.8 1 0 1.5.7 1.5 1.6 0 1-.6 2.4-1 3.8-.3 1.1.6 2 1.7 2 2 0 3.4-2.6 3.4-5.7 0-2.4-1.6-4.1-4.5-4.1-3.3 0-5.3 2.5-5.3 5.2 0 .9.3 1.6.7 2.1.2.2.2.3.1.5l-.3 1.1c0 .2-.2.3-.4.2-1.4-.6-2.1-2.2-2.1-4 0-3 2.5-6.6 7.5-6.6 4 0 6.7 2.9 6.7 6.1 0 4.1-2.3 7.2-5.7 7.2-1.1 0-2.2-.6-2.6-1.3l-.7 2.8c-.3 1-.9 2-1.4 2.7A10 10 0 1 0 12 2z" />
        </svg>
      );
  }
}

function parseSupportedUrl(inputUrl) {
  const trimmed = inputUrl.trim();
  if (!trimmed || trimmed.length > 2048 || CLIENT_UNSAFE_RX.test(trimmed)) return null;
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const hasPath = parsed.pathname.length > 1 || parsed.search.length > 1;
    if (!hasPath) return null;

    if (host.includes('youtube.com') || host === 'youtu.be') return { platform: 'YouTube', url: parsed.toString() };
    if (host.includes('instagram.com')) return { platform: 'Instagram', url: parsed.toString() };
    if (host.includes('tiktok.com')) return { platform: 'TikTok', url: parsed.toString() };
    if (host.includes('facebook.com') || host === 'fb.watch' || host === 'fb.com') return { platform: 'Facebook', url: parsed.toString() };
    if (host === 'x.com' || host.includes('twitter.com')) return { platform: 'X', url: parsed.toString() };
    if (host.includes('pinterest.') || host === 'pin.it') return { platform: 'Pinterest', url: parsed.toString() };
    if (host.includes('rutube.')) return { platform: 'RuTube', url: parsed.toString() };
    if (host.includes('likee.')) return { platform: 'Likee', url: parsed.toString() };
    return null;
  } catch {
    return null;
  }
}

/**
 * Proxies social CDN thumbnails through /api/thumbnail so Referer/CORS never breaks preview images.
 */
function buildThumbSrc(rawUrl) {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/api/thumbnail')) return rawUrl;
  return `/api/thumbnail?url=${encodeURIComponent(rawUrl)}`;
}

export default function DownloaderApp() {
  const [activeTab, setActiveTab] = useState('url');
  const [url, setUrl] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [mediaData, setMediaData] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState(null);
  const [searchResults, setSearchResults] = useState([]);

  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [readyYoutubeLinks, setReadyYoutubeLinks] = useState({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [toasts, setToasts] = useState([]);

  const lastAutoFetchedUrl = useRef('');
  const parsedInput = useMemo(() => parseSupportedUrl(url), [url]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const triggerProxyDownload = useCallback((targetUrl, ext, filename) => {
    const params = new URLSearchParams({
      url: targetUrl,
      ext: ext || 'mp4',
    });
    if (filename) params.set('filename', filename);
    const a = document.createElement('a');
    a.href = `/api/download?${params.toString()}`;
    a.setAttribute('download', filename || `velosave_${Date.now()}.${ext || 'mp4'}`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const triggerDirectCdnDownload = useCallback((directUrl, filename) => {
    const a = document.createElement('a');
    a.href = directUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (filename) a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const fetchMediaByUrl = useCallback(
    async (rawUrl) => {
      const trimmed = rawUrl.trim();
      if (!trimmed) return;

      if (CLIENT_UNSAFE_RX.test(trimmed)) {
        pushToast('Unsafe input blocked.', 'error');
        return;
      }

      const cleanUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      lastAutoFetchedUrl.current = cleanUrl;

      setLoading(true);
      setMediaData(null);
      setSelectedQuality(null);
      setReadyYoutubeLinks({});
      setThumbFailed(false);

      try {
        const res = await axios.post('/api/download', { videoUrl: cleanUrl });
        if (res.data?.success && res.data?.data) {
          const data = res.data.data;
          setMediaData(data);
          // Pre-select the best default resolution so user can either change quality or click Download immediately
          if (data.mode === 'youtube' && data.videos?.length > 0) {
            const preferred = data.videos.find((v) => v.format === '1080p') || data.videos[0];
            setSelectedQuality(preferred.format);
          } else if (data.videos?.length > 0) {
            setSelectedQuality(data.videos[0].id);
          } else if (data.audios?.length > 0) {
            setSelectedQuality(data.audios[0].id);
          }
        } else {
          pushToast(res.data?.error || 'Video extract kora jayni.', 'error');
        }
      } catch (err) {
        pushToast(err?.response?.data?.error || 'Server-e shomossha hoyeche.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [pushToast]
  );

  // Auto-fetch video thumbnail & resolution options as soon as a valid supported link is pasted/typed
  useEffect(() => {
    if (activeTab !== 'url' || !parsedInput) return;
    if (parsedInput.url === lastAutoFetchedUrl.current) return;

    const timer = setTimeout(() => {
      fetchMediaByUrl(parsedInput.url);
    }, 450);

    return () => clearTimeout(timer);
  }, [activeTab, parsedInput, fetchMediaByUrl]);

  const handleUrlChange = (e) => {
    const val = e.target.value;
    if (CLIENT_UNSAFE_RX.test(val)) {
      pushToast('Unsafe input blocked.', 'error');
      return;
    }
    setUrl(val);
    if (!val.trim()) {
      lastAutoFetchedUrl.current = '';
      setMediaData(null);
      setSelectedQuality(null);
    }
  };

  const handleUrlSubmit = async (e) => {
    e.preventDefault();
    if (!url.trim()) {
      pushToast('Video link paste koro.', 'error');
      return;
    }
    await fetchMediaByUrl(url);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text?.trim() || '';
      if (!cleaned) {
        pushToast('Clipboard khali.', 'info');
        return;
      }
      if (CLIENT_UNSAFE_RX.test(cleaned)) {
        pushToast('Unsafe input blocked.', 'error');
        return;
      }
      setUrl(cleaned);
      // Immediately fetch when pasted via button
      await fetchMediaByUrl(cleaned);
    } catch {
      pushToast('Ctrl+V diye link paste koro.', 'info');
    }
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      pushToast('Search keyword likho.', 'error');
      return;
    }
    if (CLIENT_UNSAFE_RX.test(q)) {
      pushToast('Unsafe search input blocked.', 'error');
      return;
    }

    setSearching(true);
    setSearchResults([]);
    try {
      const res = await axios.get('/api/youtube/search', { params: { q } });
      if (res.data?.success) {
        const list = res.data.data || [];
        setSearchResults(list);
        if (list.length === 0) pushToast('Kono video pawa jayni.', 'info');
      } else {
        pushToast(res.data?.error || 'Search fail hoyeche.', 'error');
      }
    } catch (err) {
      pushToast(err?.response?.data?.error || 'Search korte shomossha hoyeche.', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchVideo = async (video) => {
    setUrl(video.url);
    setActiveTab('url');
    await fetchMediaByUrl(video.url);
  };

  const handleDirectDownload = (item, key) => {
    if (item.isHls) {
      navigator.clipboard?.writeText(item.url).catch(() => {});
      pushToast('Stream link copied.', 'info');
      return;
    }
    setDownloadingKey(key);
    const safeTitle = (mediaData?.title || 'velosave').slice(0, 50).replace(/[^\w\s-]/g, '').trim();
    triggerProxyDownload(item.url, item.ext, `${safeTitle || 'media'}_${key}.${item.ext}`);
    pushToast('Download started.', 'success');
    setTimeout(() => setDownloadingKey(null), 1500);
  };

  const handleYouTubeQualityDownload = async (option) => {
    const key = `yt_${option.format}`;
    if (!mediaData?.originalUrl) return;
    setSelectedQuality(option.format);

    const cached = readyYoutubeLinks[option.format];
    if (cached?.downloadUrl) {
      triggerDirectCdnDownload(cached.downloadUrl, cached.filename);
      pushToast(`${option.resolution} download started.`, 'success');
      return;
    }

    setDownloadingKey(key);
    try {
      const res = await axios.post('/api/youtube/download', {
        url: mediaData.originalUrl,
        format: option.format,
      });

      if (res.data?.success && res.data?.data?.downloadUrl) {
        const result = res.data.data;
        setReadyYoutubeLinks((prev) => ({ ...prev, [option.format]: result }));
        triggerDirectCdnDownload(result.downloadUrl, result.filename);
        pushToast(`${option.resolution} download started.`, 'success');
      } else {
        pushToast(res.data?.error || 'Download link pawa jayni.', 'error');
      }
    } catch (err) {
      pushToast(err?.response?.data?.error || 'Download fail hoyeche.', 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadThumbnail = () => {
    const thumbUrl = mediaData?.thumbnail || mediaData?.fallbackThumbnail;
    if (!thumbUrl) return;
    setDownloadingKey('thumb');
    const safeTitle = (mediaData?.title || 'thumbnail').slice(0, 40).replace(/[^\w\s-]/g, '').trim();
    triggerProxyDownload(thumbUrl, 'jpg', `${safeTitle || 'thumbnail'}_hd.jpg`);
    pushToast('Thumbnail download started.', 'success');
    setTimeout(() => setDownloadingKey(null), 1200);
  };

  const handleDownloadAllAlbum = () => {
    const allItems = [...(mediaData?.videos || []), ...(mediaData?.images || [])].filter(
      (i) => i.url && !i.isHls
    );
    if (allItems.length === 0) return;
    pushToast(`Downloading ${allItems.length} slides...`, 'info');
    allItems.forEach((item, idx) => {
      setTimeout(() => {
        triggerProxyDownload(item.url, item.ext, `slide_${idx + 1}.${item.ext}`);
      }, idx * 700);
    });
  };

  const canPreview = Boolean(mediaData?.youtubeEmbedUrl || mediaData?.previewVideoUrl);
  const proxiedThumb = mediaData?.thumbnail ? buildThumbSrc(mediaData.thumbnail) : null;

  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-white text-slate-900">
      {/* Studio White Canvas + Subtle Ruby Halo */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-halo-main" />
      </div>

      {/* Minimal Toast Notifications */}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Video Preview Modal */}
      <VideoPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={mediaData?.title}
        videoUrl={mediaData?.previewVideoUrl}
        youtubeEmbedUrl={mediaData?.youtubeEmbedUrl}
        originalUrl={mediaData?.originalUrl}
      />

      {/* Balanced Clean Studio Workspace */}
      <main className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 flex-1 flex flex-col justify-center">
        {/* Clean Brand Lockup + Balanced Hero Typography */}
        <section className="text-center mb-7">
          <div className="inline-flex items-center gap-2.5 mb-4">
            <img
              src="/velosave-icon.png"
              alt="VeloSave 4K"
              className="w-9 h-9 rounded-xl shadow-md shadow-rose-500/20"
            />
            <span className="text-base font-bold tracking-tight text-slate-900">
              VeloSave <span className="text-rose-600">4K</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.1] text-slate-900 mb-3">
            Download Any Video in <span className="text-rose-600">4K Quality</span>
          </h1>
          <p className="text-slate-500 text-sm sm:text-[15px] max-w-xl mx-auto leading-relaxed mb-5">
            Fast, free video &amp; MP3 downloads from YouTube, Instagram, TikTok, Facebook &amp; X.
          </p>

          {/* Compact Mode Switch */}
          <div className="flex justify-center">
            <div
              role="tablist"
              aria-label="Mode"
              className="segmented-track inline-flex items-center p-1 rounded-full"
            >
              <button
                id="tab-paste-url"
                role="tab"
                aria-selected={activeTab === 'url'}
                type="button"
                onClick={() => setActiveTab('url')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'url' ? 'segmented-active' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5 text-rose-600" />
                <span>Paste Link</span>
              </button>

              <button
                id="tab-youtube-search"
                role="tab"
                aria-selected={activeTab === 'search'}
                type="button"
                onClick={() => setActiveTab('search')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'search' ? 'segmented-active' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-rose-600" />
                <span>YouTube Search</span>
              </button>
            </div>
          </div>
        </section>

        {/* Auto-Fetch Command Bar */}
        {activeTab === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="mb-5">
            <div className="command-shell rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex items-center flex-1 min-w-0">
                <span className="pl-3 pr-2 text-rose-500 shrink-0">
                  {loading ? (
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  ) : (
                    <LinkIcon className="w-4.5 h-4.5" />
                  )}
                </span>

                <input
                  id="video-url-input"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste video link to load quality options..."
                  value={url}
                  onChange={handleUrlChange}
                  className="w-full bg-transparent border-none text-slate-900 placeholder-slate-400 focus:outline-none py-2.5 pr-2 text-sm sm:text-[15px]"
                />

                {parsedInput?.platform && (
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/80 shrink-0 mr-1">
                    {parsedInput.platform}
                  </span>
                )}

                {url && (
                  <button
                    id="btn-clear-url"
                    type="button"
                    onClick={() => {
                      setUrl('');
                      lastAutoFetchedUrl.current = '';
                      setMediaData(null);
                      setSelectedQuality(null);
                    }}
                    aria-label="Clear"
                    className="p-1.5 text-slate-400 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  id="btn-paste-clipboard"
                  type="button"
                  onClick={handlePaste}
                  disabled={loading}
                  className="btn-soft-glass px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex-1 sm:flex-none"
                >
                  <ClipboardPaste className="w-4 h-4" />
                  <span>Paste</span>
                </button>

                <button
                  id="btn-extract-media"
                  type="submit"
                  disabled={loading}
                  className="btn-red-glass px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex-1 sm:flex-none"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{loading ? 'Loading...' : 'Download'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSearchSubmit} className="mb-5">
            <div className="command-shell rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex items-center flex-1 min-w-0">
                <span className="pl-3 pr-2 text-rose-500 shrink-0">
                  {searching ? (
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                  ) : (
                    <Search className="w-4.5 h-4.5" />
                  )}
                </span>
                <input
                  id="youtube-search-input"
                  type="text"
                  autoComplete="off"
                  placeholder="Search YouTube videos or songs by name..."
                  value={searchQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (CLIENT_UNSAFE_RX.test(v)) {
                      pushToast('Unsafe input blocked.', 'error');
                      return;
                    }
                    setSearchQuery(v);
                  }}
                  className="w-full bg-transparent border-none text-slate-900 placeholder-slate-400 focus:outline-none py-2.5 pr-2 text-sm sm:text-[15px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear"
                    className="p-1.5 text-slate-400 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                id="btn-youtube-search"
                type="submit"
                disabled={searching}
                className="btn-red-glass px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shrink-0"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>
            </div>
          </form>
        )}

        {/* Crisp Labeled Platform Strip */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mb-8 text-slate-500">
          {PLATFORMS.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors"
            >
              <PlatformIcon id={p.id} />
              <span>{p.label}</span>
            </span>
          ))}
        </div>

        {/* Clean Compact 3-Column Highlights (Only when idle) */}
        {!mediaData && searchResults.length === 0 && (
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="soft-card rounded-2xl p-4 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Video className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">4K UHD &amp; MP3</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Pick any resolution up to 2160p with merged audio.
                </p>
              </div>
            </div>

            <div className="soft-card rounded-2xl p-4 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">No Watermark</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Clean TikTok clips, Instagram reels, stories &amp; albums.
                </p>
              </div>
            </div>

            <div className="soft-card rounded-2xl p-4 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Download className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Dual-API Backup</h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  Auto failover with built-in input security shield.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* YouTube Search Results */}
        {activeTab === 'search' && searchResults.length > 0 && (
          <section className="soft-card rounded-3xl p-4 sm:p-5 space-y-3 animate-fade-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {searchResults.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => handleSelectSearchVideo(video)}
                  className="flex gap-3 p-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-rose-300 hover:bg-rose-50/30 transition-all text-left cursor-pointer group"
                >
                  {video.thumbnail && (
                    <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-slate-200 shrink-0">
                      <img
                        src={buildThumbSrc(video.thumbnail)}
                        referrerPolicy="no-referrer"
                        alt={video.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== video.thumbnail) {
                            e.currentTarget.src = video.thumbnail;
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {video.duration && (
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-mono text-white">
                          {video.duration}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <h3 className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug group-hover:text-rose-600 transition-colors">
                      {video.title}
                    </h3>
                    {video.author && (
                      <p className="text-[11px] text-slate-500 truncate mt-1">{video.author}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Auto-Loaded Media Thumbnail + Quality Selector Card */}
        {mediaData && (
          <section className="soft-card rounded-3xl p-5 sm:p-6 space-y-5 animate-fade-up">
            {/* Crisp Video Thumbnail + Title Header */}
            <div className="flex flex-col sm:flex-row gap-4 items-start border-b border-slate-100 pb-5">
              <div className="relative shrink-0 w-full sm:w-52 aspect-video rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 group">
                {proxiedThumb && !thumbFailed ? (
                  <img
                    src={proxiedThumb}
                    referrerPolicy="no-referrer"
                    alt={mediaData.title || 'Video Thumbnail'}
                    onError={(e) => {
                      if (
                        mediaData.thumbnail &&
                        e.currentTarget.src !== mediaData.thumbnail
                      ) {
                        e.currentTarget.src = mediaData.thumbnail;
                      } else if (
                        mediaData.fallbackThumbnail &&
                        e.currentTarget.src !== mediaData.fallbackThumbnail
                      ) {
                        e.currentTarget.src = mediaData.fallbackThumbnail;
                      } else {
                        setThumbFailed(true);
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-rose-50 text-rose-500">
                    <Video className="w-8 h-8" />
                  </div>
                )}

                {canPreview && (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    aria-label="Preview video"
                    className="absolute inset-0 flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/10 transition-colors cursor-pointer"
                  >
                    <span className="btn-red-glass w-11 h-11 rounded-full p-0">
                      <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
                    </span>
                  </button>
                )}

                {mediaData.duration && (
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-slate-950/80 text-[11px] font-mono text-white flex items-center gap-1">
                    <Clock className="w-3 h-3 text-rose-400" />
                    {mediaData.duration}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/80">
                    {mediaData.platform?.name || mediaData.source}
                  </span>
                  {mediaData.mediaType === 'album' && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-900 text-white">
                      Album
                    </span>
                  )}
                </div>

                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2">
                  {mediaData.title}
                </h2>

                {mediaData.author && (
                  <p className="text-xs text-slate-500 truncate">{mediaData.author}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {canPreview && (
                    <button
                      id="btn-open-preview"
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="btn-soft-glass px-3 py-1.5 rounded-xl text-xs font-semibold"
                    >
                      <Play className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                      <span>Preview</span>
                    </button>
                  )}

                  {mediaData.thumbnail && (
                    <button
                      id="btn-download-thumbnail"
                      type="button"
                      onClick={handleDownloadThumbnail}
                      disabled={downloadingKey === 'thumb'}
                      className="btn-soft-glass px-3 py-1.5 rounded-xl text-xs font-semibold"
                    >
                      {downloadingKey === 'thumb' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      <span>Thumbnail</span>
                    </button>
                  )}

                  {mediaData.mediaType === 'album' &&
                    (mediaData.videos?.length || 0) + (mediaData.images?.length || 0) > 1 && (
                      <button
                        type="button"
                        onClick={handleDownloadAllAlbum}
                        className="btn-red-glass px-3 py-1.5 rounded-xl text-xs font-semibold"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>All Slides</span>
                      </button>
                    )}
                </div>
              </div>
            </div>

            {/* YOUTUBE RESOLUTION PICKER */}
            {mediaData.mode === 'youtube' && (
              <div className="space-y-4">
                {mediaData.videos?.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {mediaData.videos.map((opt) => {
                      const key = `yt_${opt.format}`;
                      const isBusy = downloadingKey === key;
                      const isSelected = selectedQuality === opt.format;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={Boolean(downloadingKey)}
                          onClick={() => handleYouTubeQualityDownload(opt)}
                          className={`res-pill ${isSelected ? 'res-pill-selected' : ''} p-3 rounded-2xl text-left`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-slate-900">
                                {opt.resolution}
                              </span>
                              <span
                                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                  opt.isUltra
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            </div>
                            {opt.size && (
                              <p className="text-[11px] text-slate-500 font-mono mt-0.5">{opt.size}</p>
                            )}
                          </div>

                          <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {mediaData.audios?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {mediaData.audios.map((opt) => {
                      const key = `yt_${opt.format}`;
                      const isBusy = downloadingKey === key;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={Boolean(downloadingKey)}
                          onClick={() => handleYouTubeQualityDownload(opt)}
                          className="res-pill p-3 rounded-2xl text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                              <Music className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900">MP3 Audio</p>
                              {opt.size && (
                                <p className="text-[11px] text-slate-500 font-mono">{opt.size}</p>
                              )}
                            </div>
                          </div>

                          <span className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* DIRECT SOCIAL PLATFORM QUALITIES */}
            {mediaData.mode === 'direct' && (
              <div className="space-y-4">
                {mediaData.videos?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {mediaData.videos.map((item) => {
                      const isBusy = downloadingKey === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleDirectDownload(item, item.id)}
                          className="btn-red-glass justify-between p-3.5 rounded-2xl text-left w-full"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {item.resolution || item.label}
                            </p>
                            <p className="text-[11px] font-mono text-rose-100 uppercase">
                              {item.ext}
                              {item.size ? ` · ${item.size}` : ''}
                            </p>
                          </div>

                          <span className="p-2 rounded-xl bg-white/15 shrink-0">
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : item.isHls ? (
                              <ExternalLink className="w-4 h-4" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {mediaData.images?.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {mediaData.images.map((img) => {
                      const isBusy = downloadingKey === img.id;
                      return (
                        <div
                          key={img.id}
                          className="rounded-2xl overflow-hidden bg-white border border-slate-200/80 flex flex-col"
                        >
                          <div className="aspect-square bg-slate-100 overflow-hidden">
                            <img
                              src={buildThumbSrc(img.thumbnail || img.url)}
                              referrerPolicy="no-referrer"
                              alt={img.label}
                              onError={(e) => {
                                if (e.currentTarget.src !== (img.thumbnail || img.url)) {
                                  e.currentTarget.src = img.thumbnail || img.url;
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-700 truncate">
                              {img.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDirectDownload(img, img.id)}
                              className="btn-red-glass px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {mediaData.audios?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {mediaData.audios.map((audio) => {
                      const isBusy = downloadingKey === audio.id;
                      return (
                        <button
                          key={audio.id}
                          type="button"
                          onClick={() => handleDirectDownload(audio, audio.id)}
                          className="res-pill p-3 rounded-2xl text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                              <Music className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {audio.label}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 uppercase">
                                {audio.ext}
                                {audio.size ? ` · ${audio.size}` : ''}
                              </p>
                            </div>
                          </div>

                          <span className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
