'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ImageIcon } from 'lucide-react';

type Props = {
  src: string | null;
  alt: string;
  sizes: string;
};

/** Square product image with a shimmer placeholder and a soft fade-in. */
export function ProductImage({ src, alt, sizes }: Props) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-shimmer bg-[linear-gradient(100deg,#F1F5F9_20%,#E2E8F0_40%,#F1F5F9_60%)] bg-[length:220%_100%]"
        />
      )}
      {src ? (
        <Image
          alt={alt}
          className={`object-cover transition duration-500 ease-out group-hover:scale-[1.04] ${loaded ? 'opacity-100' : 'opacity-0'}`}
          fill
          loading="lazy"
          onLoad={() => setLoaded(true)}
          sizes={sizes}
          src={src}
          unoptimized
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-slate-300">
          <ImageIcon aria-hidden="true" className="size-7" strokeWidth={1.6} />
        </span>
      )}
    </>
  );
}
