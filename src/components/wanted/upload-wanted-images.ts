'use client';

const MAX_IMAGE_BYTES = 200 * 1024;
const MAX_INPUT_BYTES = 12 * 1024 * 1024;

async function compressImage(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size < 1 || file.size > MAX_INPUT_BYTES) {
    throw new Error('invalid_image');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const longest = Math.max(bitmap.width, bitmap.height);
    for (const maxSide of [1600, 1280, 1024, 800]) {
      const scale = Math.min(1, maxSide / longest);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('image_processing_failed');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.76, 0.66, 0.56, 0.46]) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= MAX_IMAGE_BYTES) return blob;
      }
    }
    throw new Error('image_too_large');
  } finally {
    bitmap.close();
  }
}

export async function uploadWantedImages(files: File[]): Promise<string[]> {
  if (files.length > 3) throw new Error('too_many_images');
  const urls: string[] = [];
  for (const file of files) {
    const blob = await compressImage(file);
    const signedResponse = await fetch('/api/uploads/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: 'image/webp', size: blob.size }),
    });
    const signed = await signedResponse.json().catch(() => ({})) as { uploadUrl?: string; fileUrl?: string; error?: string };
    if (!signedResponse.ok || !signed.uploadUrl || !signed.fileUrl) throw new Error(signed.error || 'image_sign_failed');
    const uploadResponse = await fetch(signed.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/webp' },
      body: blob,
    });
    if (!uploadResponse.ok) throw new Error('image_upload_failed');
    urls.push(signed.fileUrl);
  }
  return urls;
}
