import { NextResponse } from 'next/server';
import axios from 'axios';

// ১. POST মেথড: এটি আগের মতোই কাজ করবে
export async function POST(req) {
  try {
    const { videoUrl } = await req.json();

    if (!videoUrl) {
      return NextResponse.json({ success: false, error: 'No URL provided' }, { status: 400 });
    }

    const options = {
      method: 'GET',
      url: 'https://download-all-in-one-ultimate.p.rapidapi.com/autolink',
      params: { url: videoUrl }, 
      headers: {
        'x-rapidapi-key': '2ba631264fmshbe2306ce30d331fp152849jsnad0fe33ccc1b', 
        'x-rapidapi-host': 'download-all-in-one-ultimate.p.rapidapi.com',      
        'Content-Type': 'application/json',
      }
    };

    const response = await axios.request(options);
    return NextResponse.json({ success: true, data: response.data });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// ২. GET মেথড: টেক্সট সমস্যার ১০০% সমাধান (এখানেই পরিবর্তন করা হয়েছে)
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const downloadUrl = searchParams.get('url');

    if (!downloadUrl) {
      return new Response("Missing URL parameter", { status: 400 });
    }

    // আসল সার্ভার থেকে ভিডিও ফাইলটি arraybuffer হিসেবে ডাউনলোড করা হচ্ছে (যাতে টেক্সট না হয়ে বাইনারি ফাইল হয়)
    const videoResponse = await axios({
      method: 'get',
      url: downloadUrl,
      responseType: 'arraybuffer', // stream এর বদলে arraybuffer ব্যবহার করা হয়েছে
    });

    // ব্রাউজারকে বাধ্য করা হচ্ছে এটাকে ভিডিও ফাইল হিসেবে সেভ করার জন্য
    return new Response(videoResponse.data, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': videoResponse.data.length.toString(),
        'Content-Disposition': `attachment; filename="downloader_${Date.now()}.mp4"`,
      },
    });
  } catch (error) {
    return new Response(`Download failed: ${error.message}`, { status: 500 });
  }
}