// Image validation by content (magic bytes), never by file name or client-declared type.

export type ImageKind = { mime: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp' | 'image/svg+xml'; ext: string };

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const b = (i: number) => bytes[i] ?? -1;
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47 && b(4) === 0x0d && b(5) === 0x0a) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  const ascii = (start: number, len: number) => String.fromCharCode(...bytes.slice(start, start + len));
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return { mime: 'image/gif', ext: 'gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };

  const head = new TextDecoder('utf-8').decode(bytes.slice(0, 1024)).replace(/^﻿/, '').trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) {
    return { mime: 'image/svg+xml', ext: 'svg' };
  }
  return null;
}

/**
 * Conservative SVG safety check. SVGs are additionally served with a sandboxing
 * Content-Security-Policy, so this is defence in depth, not the only barrier.
 */
export function unsafeSvgReason(text: string): string | null {
  const checks: [RegExp, string][] = [
    [/<script[\s>]/i, 'script elements'],
    [/\son[a-z]+\s*=/i, 'event handler attributes'],
    [/javascript\s*:/i, 'javascript: URLs'],
    [/<foreignObject[\s>]/i, 'foreignObject elements'],
    [/<(iframe|embed|object|use|image|a)[\s>]/i, 'embedded or linked content'],
    [/\b(?:xlink:)?href\s*=\s*["']?\s*(?!#)[^\s"'>]/i, 'external references'],
    [/<!ENTITY/i, 'XML entities'],
    [/@import|url\(\s*["']?\s*(?!#)[^\s"')]/i, 'external stylesheet or URL references'],
  ];
  for (const [re, label] of checks) if (re.test(text)) return label;
  return null;
}

export const ASSET_KEY_RE = /^uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(png|jpg|gif|webp|svg)$/;
