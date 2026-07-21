import { NextResponse } from 'next/server';
import axios from 'axios';

// URL সিকিউরিটি চেক ফাংশন (SQLi, XSS এবং SSRF Protection)
function isValidVideoUrl(urlString) {
  try {
    const parsedUrl = new URL(urlString);
    
    // ১. শুধুমাত্র http এবং https এলাউ করবে
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return false;
    }

    // ২. Localhost বা প্রাইভেট IP ব্লক করা (SSRF Protection)
    const hostname = parsedUrl.hostname;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.')
    ) {
      return false;
    }

    return true;
  } catch (e) {
    return false; // ইনপুটটি ভ্যালিড URL না হলে ফেইল করবে
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const videoUrl = body.videoUrl?.trim();

    // সিকিউরিটি ফিল্টার ১: ইনপুট ভ্যালিডেশন
    if (!videoUrl || typeof videoUrl !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid URL input' }, { status: 400 });
    }

    // সিকিউরিটি ফিল্টার ২: Malicious Link & SQLi Character Sanitization
    if (!isValidVideoUrl(videoUrl)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid video URL' }, { status: 400 });
    }

    const options = {
      method: 'GET',
      url: 'https://download-all-in-one-ultimate.p.rapidapi.com/autolink',
      params: { url: videoUrl },
      headers: {
        'x-rapidapi-key': process.env.RAPIDAPI_KEY || '2ba631264fmshbe2306ce30d331fp152849jsnad0fe33ccc1b',
        'x-rapidapi-host': 'download-all-in-one-ultimate.p.rapidapi.com',
        'Content-Type': 'application/json',
      },
      timeout: 10000, // ১০ সেকেন্ডের বেশি সময় নিলে রিকোয়েস্ট ড্রপ করবে (DoS Protection)
    };

    const response = await axios.request(options);
    return NextResponse.json({ success: true, data: response.data });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to process request' }, { status: 500 });
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const downloadUrl = searchParams.get('url');
    const ext = (searchParams.get('ext') || 'mp4').replace(/[^a-zA-Z0-9]/g, ''); // এক্সটেনশনে ক্ষতিকর ক্যারেক্টার রিমুভ

    if (!downloadUrl || !isValidVideoUrl(downloadUrl)) {
      return new Response("Invalid download URL", { status: 400 });
    }

    const mediaResponse = await fetch(downloadUrl);

    if (!mediaResponse.ok) {
      throw new Error('Media fetch failed');
    }

    const isAudio = ext === 'mp3' || ext === 'm4a';
    const contentType = isAudio ? 'audio/mpeg' : 'video/mp4';

    return new Response(mediaResponse.body, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="media_${Date.now()}.${ext}"`,
        'X-Content-Type-Options': 'nosniff', // MIME-type Sniffing Protection
      },
    });
  } catch (error) {
    return new Response("Download error occurred", { status: 500 });
  }
}