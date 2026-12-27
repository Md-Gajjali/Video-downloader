import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

export const metadata = {
  title: 'VeloSave 4K — Clean All-in-One Video & Audio Downloader',
  description:
    'Download 4K & HD videos, MP3 audio, carousels, and stories from YouTube, Instagram, TikTok (no watermark), Facebook, X, and Pinterest.',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-zinc-950 selection:bg-rose-500/15 selection:text-rose-700">
        {children}
      </body>
    </html>
  );
}
