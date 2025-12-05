export const config = {
  runtime: 'edge', // အမြန်ဆုံး Edge Network သုံးပါမယ်
};

export default async function handler(request) {
  const url = new URL(request.url);
  const targetUrl = url.searchParams.get('url');

  // URL မပါရင် Error ပြမယ်
  if (!targetUrl) {
    return new Response("Missing 'url' parameter", { status: 400 });
  }

  try {
    // 1. R2 ဆီက ဖိုင်ကို လှမ်းယူမယ်
    const response = await fetch(targetUrl);

    // 2. အကယ်၍ M3U8 ဖိုင်ဖြစ်နေရင် (စာသားမို့လို့ ပြင်လို့ရတယ်)
    if (targetUrl.endsWith('.m3u8')) {
      let m3u8Text = await response.text();
      
      // M3U8 ထဲက လင့်ခ်တွေကို ပြင်ဖို့ Base URL ရှာမယ်
      // Ex: https://r2.dev/hls/movie/master.m3u8 -> https://r2.dev/hls/movie
      const baseUrl = targetUrl.substring(0, targetUrl.lastIndexOf('/'));
      
      // Vercel ရဲ့ Proxy URL (မိမိလက်ရှိလိပ်စာ)
      const proxyUrl = `${url.origin}${url.pathname}?url=`;

      // 🔥 REWRITE MAGIC:
      // # နဲ့မစတဲ့ စာကြောင်းတွေ (TS file names) အကုန်လုံးကို လိုက်ရှာပြီး
      // Vercel Proxy Link နဲ့ အစားထိုးလိုက်မယ်
      const modifiedM3u8 = m3u8Text.replace(/^(?!#).+/gm, (segmentName) => {
        // Segment က http နဲ့စရင် (Absolute) ဒီတိုင်းထား၊ မဟုတ်ရင် Base နဲ့ပေါင်း
        const fullSegmentUrl = segmentName.startsWith('http') 
          ? segmentName 
          : `${baseUrl}/${segmentName}`;
          
        return `${proxyUrl}${encodeURIComponent(fullSegmentUrl)}`;
      });

      return new Response(modifiedM3u8, {
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 's-maxage=60' // 1 minute cache
        }
      });
    }

    // 3. အကယ်၍ TS (Video Segment) ဖြစ်နေရင် (Video မို့လို့ ဒီတိုင်းပြန်ပို့မယ်)
    return new Response(response.body, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': response.headers.get('Content-Type')
      }
    });

  } catch (error) {
    return new Response(`Proxy Error: ${error.message}`, { status: 500 });
  }
}
