import { signal } from '@angular/core';

/**
 * The overall colour of a cloth photo. The colour staff type in for a cloth is only a rough guide, and may not
 * match the photo at all; anything drawn "in the colour of the cloth" (the lining and buttons before the customer
 * chooses them, tonal buttonhole thread) has to match what the customer actually sees, which is the photo.
 *
 * Asking for a tone starts loading the photo and answers undefined until it is known. The tones are kept in a
 * signal, so whatever computed value asked is worked out again when the answer arrives.
 */
const tones = signal<Readonly<Record<string, string>>>({});
const asked = new Set<string>();
let waiting: Record<string, string> = {};
let timer: ReturnType<typeof setTimeout> | undefined;

export function photoTone(url: string | null | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  const known = tones()[url];
  if (!known && !asked.has(url) && typeof document !== 'undefined' && typeof Image !== 'undefined') {
    asked.add(url);
    // Started after the caller has finished: reading a tone must never change anything while it is being read.
    setTimeout(() => measure(url));
  }
  return known;
}

/** The mean colour of a set of RGBA pixels, as a hex colour. Fully see-through pixels are left out. */
export function meanColour(pixels: ArrayLike<number>): string | undefined {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 8) {
      continue;
    }
    r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++;
  }
  if (!n) {
    return undefined;
  }
  return `#${[r, g, b].map((c) => Math.round(c / n).toString(16).padStart(2, '0')).join('')}`;
}

function measure(url: string): void {
  const img = new Image();
  // Photos may be served from the shop's photo store on another address; ask for them in a way that lets us read the colour.
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        return;
      }
      ctx.drawImage(img, 0, 0, 24, 24);
      const tone = meanColour(ctx.getImageData(0, 0, 24, 24).data);
      if (tone) {
        publish(url, tone);
      }
    } catch {
      // A photo from another site cannot be read; the typed colour stays in use.
    }
  };
  img.src = url;
}

/** Tones that arrive close together are handed over in one go, so the studio redraws once. */
function publish(url: string, tone: string): void {
  waiting[url] = tone;
  timer ??= setTimeout(() => {
    const batch = waiting;
    waiting = {};
    timer = undefined;
    tones.update((t) => ({ ...t, ...batch }));
  }, 60);
}
