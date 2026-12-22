import { Pipe, PipeTransform } from '@angular/core';

/**
 * Turns whatever the API gives for a picture into something an <img> can load.
 * Lists send a URL; single-picture endpoints still send base64 text.
 */
export function toImageSrc(value?: string | null): string {
  if (!value || value === 'null') return '';
  if (/^(data:|https?:|blob:|\/?img\/)/.test(value)) return value;

  const type = value.startsWith('PHN2Zy') || value.startsWith('PD94bW') ? 'image/svg+xml'
    : value.startsWith('iVBOR') ? 'image/png'
    : 'image/jpeg';
  return `data:${type};base64,${value}`;
}

@Pipe({ name: 'imgSrc' })
export class ImageSrcPipe implements PipeTransform {
  transform = toImageSrc;
}
