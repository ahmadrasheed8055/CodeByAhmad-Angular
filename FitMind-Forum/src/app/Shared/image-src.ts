import { Pipe, PipeTransform } from '@angular/core';

const OWN_PHOTO_VERSION = 'own_photo_version';

/**
 * The API lets browsers keep /api/images/user/{id} for 5 minutes. Call this when the
 * signed-in user changes their photo, so their posts and comments load the new one.
 */
export function markUserPhotoChanged(userId: number): void {
  sessionStorage.setItem(OWN_PHOTO_VERSION, `${userId}:${Date.now()}`);
}

function withPhotoVersion(url: string): string {
  const userId = url.match(/\/api\/images\/user\/(\d+)$/)?.[1];
  if (!userId || typeof sessionStorage === 'undefined') return url;
  const [changedId, version] = (sessionStorage.getItem(OWN_PHOTO_VERSION) || '').split(':');
  return changedId === userId ? `${url}?v=${version}` : url;
}

/**
 * Turns whatever the API gives for a picture into something an <img> can load.
 * Lists send a URL; single-picture endpoints still send base64 text.
 */
export function toImageSrc(value?: string | null): string {
  if (!value || value === 'null') return '';
  if (/^(data:|https?:|blob:|\/?img\/)/.test(value)) return withPhotoVersion(value);

  const type = value.startsWith('PHN2Zy') || value.startsWith('PD94bW') ? 'image/svg+xml'
    : value.startsWith('iVBOR') ? 'image/png'
    : 'image/jpeg';
  return `data:${type};base64,${value}`;
}

@Pipe({ name: 'imgSrc' })
export class ImageSrcPipe implements PipeTransform {
  transform = toImageSrc;
}
