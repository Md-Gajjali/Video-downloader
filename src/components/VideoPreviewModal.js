'use client';

import { useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';

export default function VideoPreviewModal({ open, onClose, title, videoUrl, youtubeEmbedUrl, originalUrl }) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Video preview"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-sm animate-fade-up"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-3xl overflow-hidden bg-white border border-zinc-200/80 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-100 bg-white">
          <h3 className="text-sm font-semibold text-zinc-900 truncate">
            {title || 'Video Preview'}
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            {originalUrl && (
              <a
                href={originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-soft-glass px-3 py-1.5 rounded-xl text-xs font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5 text-rose-600" />
                <span>Open Source</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video preview"
              className="btn-soft-glass p-2 rounded-xl"
            >
              <X className="w-4 h-4 text-zinc-600" />
            </button>
          </div>
        </div>

        <div className="relative bg-zinc-950 aspect-video w-full flex items-center justify-center">
          {youtubeEmbedUrl ? (
            <iframe
              src={youtubeEmbedUrl}
              title={title || 'YouTube Preview'}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : videoUrl ? (
            <video
              src={videoUrl}
              controls
              autoPlay
              playsInline
              className="w-full h-full max-h-[75vh] object-contain"
            />
          ) : (
            <p className="text-sm text-zinc-400">Preview unavailable for this media format.</p>
          )}
        </div>
      </div>
    </div>
  );
}
