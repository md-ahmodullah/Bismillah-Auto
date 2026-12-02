import React from 'react';
import Link from 'next/link';
import { siteConfig, productData } from '../../public/data';
import { formatPrice, type Product } from '../../lib/types';

const phoneIcon = 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z';

export default function ProductsSection({ products }: { products: Product[] }) {
  const featured = productData.motolock;

  return (
    <section id="products" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <span className="inline-block bg-[#F97316]/10 text-[#F97316] text-sm font-semibold px-4 py-1.5 rounded-full mb-4">
            Our Products
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            আমাদের GPS ট্র্যাকার ও পণ্যসমূহ
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            আপনার বাইকের নিরাপত্তায় সেরা পণ্যটি বেছে নিন — সরাসরি কল করে অর্ডার করুন
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {/* Featured built-in product */}
          <div className="group bg-slate-50 rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col">
            <div className="relative aspect-video overflow-hidden">
              <img src={featured.images[0].url} alt={featured.images[0].alt} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute top-3 left-3 bg-[#F97316] text-white text-xs font-semibold px-3 py-1 rounded-full">Best Seller</div>
            </div>
            <div className="p-6 flex flex-col flex-1">
              <h3 className="text-xl font-bold text-gray-900 mb-2">{featured.name}</h3>
              <p className="text-gray-600 text-sm mb-4 flex-1 line-clamp-3">{featured.description}</p>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <span className="text-2xl font-bold text-[#0A7E7E]">৳{featured.price.toLocaleString()}</span>
                  <span className="text-gray-400 text-sm line-through ml-2">৳{featured.originalPrice.toLocaleString()}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Link href="/product" className="inline-flex items-center justify-center px-4 py-3 border border-[#0A7E7E] text-[#0A7E7E] font-semibold rounded-lg hover:bg-[#0A7E7E]/5 transition-colors text-sm">
                  Details
                </Link>
                <a href={`tel:${siteConfig.phone}`} className="inline-flex items-center justify-center px-4 py-3 bg-[#0A7E7E] text-white font-semibold rounded-lg hover:bg-[#0A7E7E]/90 transition-colors text-sm">
                  <svg className="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={phoneIcon} /></svg>
                  Order
                </a>
              </div>
            </div>
          </div>

          {/* Products added from the admin dashboard */}
          {products.map((p) => (
            <div key={p.id} className="group bg-slate-50 rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col">
              <div className="relative aspect-video overflow-hidden bg-gray-100">
                <img src={p.imageUrl} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="text-xl font-bold text-gray-900 mb-2">{p.name}</h3>
                {p.description ? (
                  <p className="text-gray-600 text-sm mb-4 flex-1 line-clamp-3 whitespace-pre-line">{p.description}</p>
                ) : (
                  <div className="flex-1" />
                )}
                {p.price && (
                  <div className="mb-5">
                    <span className="text-2xl font-bold text-[#0A7E7E]">{formatPrice(p.price)}</span>
                  </div>
                )}
                <a href={`tel:${siteConfig.phone}`} className="inline-flex items-center justify-center w-full px-5 py-3 bg-[#0A7E7E] text-white font-semibold rounded-lg hover:bg-[#0A7E7E]/90 transition-colors text-sm">
                  <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={phoneIcon} /></svg>
                  Order Now
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
