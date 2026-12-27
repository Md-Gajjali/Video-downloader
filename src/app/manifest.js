export default function manifest() {
  return {
    name: 'VeloSave 4K — Video Downloader',
    short_name: 'VeloSave 4K',
    description:
      'Download 4K & HD videos, MP3 audio, reels, stories, and carousels from YouTube, Instagram, TikTok, Facebook, X, and Pinterest.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#e11d48',
    icons: [
      {
        src: '/velosave-icon.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
