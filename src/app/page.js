'use client';
import { useState } from 'react';
import axios from 'axios';

export default function Home() {
  const [url, setUrl] = useState('');
  const [downloadLink, setDownloadLink] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDownload = async (e) => {
    e.preventDefault();
    setLoading(true);
    setDownloadLink('');

    try {
      const res = await axios.post('/api/download', { videoUrl: url });
      
      if (res.data.success) {
        const resData = res.data.data;
        
        let finalLink = '';
        if (resData.medias && resData.medias.length > 0) {
          finalLink = resData.medias[0].url; 
        } else if (resData.links && resData.links[0]) {
          finalLink = resData.links[0].url || resData.links[0].link;
        } else if (resData.url && !resData.url.includes('tiktok.com') && !resData.url.includes('instagram.com')) {
          finalLink = resData.url;
        }

        if (finalLink) {
          // আমাদের নিজেদের তৈরি প্রক্সি ডাউনলোডার রুটের সাথে আসল লিঙ্ক যুক্ত করা হচ্ছে
          setDownloadLink(`/api/download?url=${encodeURIComponent(finalLink)}`);
        } else {
          alert('ভিডিওর আসল ডাউনলোড লিংকটি খুঁজে পাওয়া যায়নি!');
        }
      } else {
        alert('ভিডিওটি খুঁজে পাওয়া যায়নি!');
      }
    } catch (err) {
      alert('সার্ভার বা API রিকোয়েস্টে সমস্যা হয়েছে।');
    }
    setLoading(false);
  };

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-950 text-white p-4">
      <div className="text-center max-w-xl w-full px-4">
        <h1 className="text-4xl md:text-5xl font-extrabold mb-3 bg-gradient-to-r from-blue-400 via-pink-500 to-purple-500 bg-clip-text text-transparent">
          Social Video Downloader
        </h1>
        <p className="text-gray-400 mb-8 text-sm md:text-base">
          Download HD videos from TikTok, Instagram, Facebook & YouTube instantly.
        </p>
        
        <form onSubmit={handleDownload} className="w-full flex flex-col sm:flex-row gap-3">
          <input 
            type="text" 
            placeholder="Paste your video link here..." 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1 p-4 rounded-xl bg-gray-900 text-white border border-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
            required
          />
          <button type="submit" disabled={loading} className="bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-4 rounded-xl font-bold hover:opacity-90 transition disabled:opacity-50">
            {loading ? 'Processing...' : 'Get Video'}
          </button>
        </form>

        {downloadLink && (
          <div className="mt-8 p-6 bg-gray-900 rounded-2xl border border-gray-800 inline-block">
            <p className="text-sm text-gray-400 mb-3 font-medium">✨ Your video is ready to download!</p>
            {/* সরাসরি ব্রাউজার ডাউনলোড ট্রিগার করবে */}
            <a href={downloadLink} download className="bg-green-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-green-700 transition duration-200 inline-flex items-center gap-2">
              📥 Download Now (MP4)
            </a>
          </div>
        )}
      </div>
    </main>
  );
}