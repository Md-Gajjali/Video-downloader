'use client';
import { useState } from 'react';
import axios from 'axios';
import { 
  Download, 
  Link as LinkIcon, 
  Music, 
  Video, 
  Loader2, 
  Sparkles, 
  CheckCircle2, 
  Zap, 
  ShieldCheck, 
  Infinity,
  Code2,
  Heart
} from 'lucide-react';

export default function Home() {
  const [url, setUrl] = useState('');
  const [mediaData, setMediaData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState(null);

  // 🛡️ সিকিউর handleFetch
  const handleFetch = async (e) => {
    e.preventDefault();
    
    const cleanUrl = url.trim();

    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      alert('অনুগ্রহ করে সঠিক URL দিন (যেমন: https://...)');
      return;
    }

    setLoading(true);
    setMediaData(null);

    try {
      const res = await axios.post('/api/download', { videoUrl: cleanUrl });

      if (res.data.success) {
        const resData = res.data.data;
        if (resData.medias && resData.medias.length > 0) {
          setMediaData(resData);
          setUrl('');
        } else {
          alert('ভিডিওর লিংকগুলো পাওয়া যায়নি!');
        }
      } else {
        alert(res.data.error || 'ভিডিওটি খুঁজে পাওয়া যায়নি!');
      }
    } catch (err) {
      alert('সার্ভারে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    }
    setLoading(false);
  };

  // ✅ ফাইল ডাউনলোড হ্যান্ডলার
  const handleFileDownload = (mediaUrl, extension, indexKey) => {
    setDownloadingIndex(indexKey);
    const downloadApiUrl = `/api/download?url=${encodeURIComponent(mediaUrl)}&ext=${extension || 'mp4'}`;
    
    const a = document.createElement('a');
    a.href = downloadApiUrl;
    a.setAttribute('download', `media_${Date.now()}.${extension || 'mp4'}`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => setDownloadingIndex(null), 2000);
  };

  // 🔍 অডিও ফরম্যাট চেক করার হেল্পার ফাংশন
  const isAudioItem = (item) => {
    const ext = (item.extension || '').toLowerCase();
    const quality = (item.quality || '').toLowerCase();
    const type = (item.type || '').toLowerCase();

    return (
      type === 'audio' ||
      ['mp3', 'm4a', 'opus', 'aac', 'wav', 'ogg'].includes(ext) ||
      quality.includes('audio') ||
      quality.includes('kb/s') ||
      quality.includes('kbps')
    );
  };

  // 🎬 ৪৮০p এর নিচের ভিডিও ফিল্টার করে বাদ দেওয়ার ফাংশন
  const isAtLeast480p = (item) => {
    const quality = (item.quality || '').toLowerCase();
    
    // রেজোলিউশন থেকে সংখ্যা বের করা (যেমন: 480p, 720, 1080p ইত্যাদি)
    const match = quality.match(/(\d+)/);
    if (match) {
      const pixels = parseInt(match[0], 10);
      return pixels >= 480; // ৪৮০ বা তার বেশি হলে ট্রু হবে
    }

    // রেজোলিউশনের সংখ্যা না পাওয়া গেলে ডিফল্টভাবে রেখে দেবে
    return true; 
  };

  // 📊 ভিডিও (শুধু 480p+) এবং অডিও ফিল্টার করে আলাদা করা
  const videoList = mediaData?.medias?.filter((item) => !isAudioItem(item) && isAtLeast480p(item)) || [];
  const audioList = mediaData?.medias?.filter((item) => isAudioItem(item)) || [];

  return (
    <main className="min-h-screen bg-[#05070D] text-slate-100 flex flex-col items-center justify-between p-4 sm:p-8 font-sans relative overflow-hidden">
      
      {/* Background Decorative Glows */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-purple-600/30 via-indigo-600/20 to-blue-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 -left-20 w-80 h-80 bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 -right-20 w-80 h-80 bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Main Content Container */}
      <div className="w-full max-w-3xl z-10 my-auto py-8">
        
        {/* Header Section */}
        <div className="text-center mb-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/80 border border-slate-800/80 text-xs font-semibold text-purple-400 backdrop-blur-md shadow-inner">
            <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
            <span>Next-Gen Multi-Platform Downloader</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
            Download Any Video <br />
            <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
              In High Quality
            </span>
          </h1>

          <p className="text-slate-400 text-sm sm:text-base max-w-lg mx-auto font-normal leading-relaxed">
            Paste video links from YouTube, TikTok, Facebook, or Instagram to extract HD MP4 or 320kbps MP3 instantly.
          </p>
        </div>

        {/* Input Form */}
        <form onSubmit={handleFetch} className="mb-10">
          <div className="relative group p-[1px] rounded-2xl bg-gradient-to-r from-slate-800 via-purple-500/40 to-slate-800 focus-within:from-blue-500 focus-within:via-purple-500 focus-within:to-pink-500 transition-all duration-500 shadow-2xl">
            <div className="relative flex items-center bg-slate-950/90 backdrop-blur-2xl rounded-[15px] p-2">
              <div className="pl-3.5 text-slate-500 group-focus-within:text-purple-400 transition-colors">
                <LinkIcon className="w-5 h-5" />
              </div>

              <input
                type="url"
                placeholder="Paste video or audio link here..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
                className="w-full bg-transparent border-none text-slate-100 placeholder-slate-500 focus:outline-none px-3.5 py-3 text-sm sm:text-base font-normal"
              />

              <button
                type="submit"
                disabled={loading}
                className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white font-semibold px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-purple-600/20 active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Fetch Links</span>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Media Results Card */}
        {mediaData && (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 backdrop-blur-2xl shadow-2xl space-y-8 animate-in fade-in slide-in-from-bottom-5 duration-300">
            
            {/* Main Header: Thumbnail + Title */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center border-b border-slate-800/60 pb-5">
              {(mediaData.thumbnail || mediaData.cover) && (
                <div className="relative shrink-0 rounded-2xl overflow-hidden w-full sm:w-44 aspect-video bg-slate-950 border border-slate-800">
                  <img
                    src={mediaData.thumbnail || mediaData.cover}
                    alt={mediaData.title || "Video Thumbnail"}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                  {mediaData.duration && (
                    <span className="absolute bottom-2 right-2 bg-slate-950/80 backdrop-blur-md text-[11px] px-2 py-0.5 rounded-md text-slate-300 font-mono">
                      {mediaData.duration}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1.5 flex-1">
                {mediaData.title && (
                  <h3 className="font-semibold text-slate-100 text-base sm:text-lg line-clamp-2 leading-snug">
                    {mediaData.title}
                  </h3>
                )}
                <p className="text-xs text-emerald-400 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Media Extracted Successfully</span>
                </p>
              </div>
            </div>

            {/* 🎬 SECTION 1: VIDEO FORMATS (480p and above) */}
            {videoList.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    <Video className="w-4 h-4" />
                  </span>
                  <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                    HD Video Formats ({videoList.length})
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {videoList.map((item, index) => {
                    const ext = item.extension || 'mp4';
                    const key = `video_${index}`;
                    const isDownloading = downloadingIndex === key;
                    const thumb = item.thumbnail || mediaData.thumbnail || mediaData.cover;

                    return (
                      <button
                        key={key}
                        onClick={() => handleFileDownload(item.url, ext, key)}
                        className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 hover:border-blue-500/50 hover:bg-slate-800/50 transition-all duration-200 text-left group cursor-pointer active:scale-[0.98]"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shrink-0 flex items-center justify-center text-blue-400 group-hover:border-blue-500/30 transition-all">
                            {thumb ? (
                              <img src={thumb} alt="thumb" className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                            ) : (
                              <Video className="w-5 h-5" />
                            )}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-slate-200 group-hover:text-blue-300 transition-colors capitalize line-clamp-1">
                                {item.quality || 'Video'}
                              </p>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 uppercase">
                                VIDEO
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 font-mono uppercase mt-0.5">
                              {ext} {item.formattedSize ? `• ${item.formattedSize}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 group-hover:text-blue-400 group-hover:bg-blue-500/10 group-hover:border-blue-500/20 transition-all ml-2 shrink-0">
                          {isDownloading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 🎵 SECTION 2: AUDIO FORMATS */}
            {audioList.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-pink-500/10 text-pink-400 border border-pink-500/20">
                    <Music className="w-4 h-4" />
                  </span>
                  <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                    Audio Formats ({audioList.length})
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {audioList.map((item, index) => {
                    const ext = item.extension || 'mp3';
                    const key = `audio_${index}`;
                    const isDownloading = downloadingIndex === key;

                    return (
                      <button
                        key={key}
                        onClick={() => handleFileDownload(item.url, ext, key)}
                        className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 hover:border-pink-500/50 hover:bg-slate-800/50 transition-all duration-200 text-left group cursor-pointer active:scale-[0.98]"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/20 shrink-0 flex items-center justify-center text-pink-400 group-hover:bg-pink-500/20 transition-all">
                            <Music className="w-5 h-5" />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-slate-200 group-hover:text-pink-300 transition-colors capitalize line-clamp-1">
                                {item.quality || 'Audio Only'}
                              </p>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-400 border border-pink-500/20 uppercase">
                                AUDIO
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 font-mono uppercase mt-0.5">
                              {ext} {item.formattedSize ? `• ${item.formattedSize}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 group-hover:text-pink-400 group-hover:bg-pink-500/10 group-hover:border-pink-500/20 transition-all ml-2 shrink-0">
                          {isDownloading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-pink-400" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )}

        {/* Feature Cards Section */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-16 border-t border-slate-800/60 pt-10">
          <div className="p-4 rounded-2xl bg-slate-900/20 border border-slate-800/40 text-center space-y-1.5">
            <Zap className="w-5 h-5 text-blue-400 mx-auto" />
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Lightning Fast</h4>
            <p className="text-xs text-slate-500">High-speed media extraction & direct download streaming.</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/20 border border-slate-800/40 text-center space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-purple-400 mx-auto" />
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Safe & Secure</h4>
            <p className="text-xs text-slate-500">No pop-up ads, malware, or personal data collection.</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/20 border border-slate-800/40 text-center space-y-1.5">
            <Infinity className="w-5 h-5 text-pink-400 mx-auto" />
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Unlimited Access</h4>
            <p className="text-xs text-slate-500">Convert and download as many videos as you want for free.</p>
          </div>
        </div>

      </div>

      {/* Developer Footer Credit */}
      <footer className="w-full text-center z-10 py-6 border-t border-slate-800/40 mt-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md shadow-lg text-xs font-medium text-slate-400">
          <Code2 className="w-4 h-4 text-purple-400" />
          <span>Developed with</span>
          <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500 animate-pulse" />
          <span>by</span>
          <span className="font-bold text-slate-200 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Emam Gajjali
          </span>
        </div>
        <p className="text-[11px] text-slate-600 mt-2">
          © {new Date().getFullYear()} All Rights Reserved.
        </p>
      </footer>

    </main>
  );
}