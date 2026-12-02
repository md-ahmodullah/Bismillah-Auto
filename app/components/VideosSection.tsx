'use client';

import React, { useState } from 'react';
import type { Video } from '../../lib/types';

export default function VideosSection({ videos }: { videos: Video[] }) {
  const [playing, setPlaying] = useState<string | null>(null);
  if (videos.length === 0) return null;

  return (
    <section id="videos" className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <span className="inline-block bg-[#0A7E7E]/10 text-[#0A7E7E] text-sm font-semibold px-4 py-1.5 rounded-full mb-4">
            Watch & Learn
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            ভিডিওতে দেখুন GPS ট্র্যাকার কীভাবে কাজ করে
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            ইনস্টলেশন, ব্যবহার ও নিরাপত্তা ফিচার সম্পর্কে আমাদের ভিডিওগুলো দেখে নিন
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {videos.map((v) => (
            <div key={v.id} className="bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-shadow duration-300 border border-gray-100">
              <div className="relative aspect-video bg-black">
                {playing === v.id ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0`}
                    title={v.title || 'YouTube video'}
                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                ) : (
                  <button type="button" onClick={() => setPlaying(v.id)} className="group absolute inset-0 w-full h-full" aria-label={`Play ${v.title || 'video'}`}>
                    <img src={`https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`} alt={v.title || 'Video thumbnail'} loading="lazy" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-16 h-16 rounded-full bg-[#F97316] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <svg className="w-7 h-7 ml-1" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                      </span>
                    </span>
                  </button>
                )}
              </div>
              {v.title && (
                <div className="p-5">
                  <h3 className="font-semibold text-gray-900 leading-snug">{v.title}</h3>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
