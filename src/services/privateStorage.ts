import { supabase } from '../lib/supabase';

const BUCKET = 'course-documents';
const STORAGE_MARKER = `storage://${BUCKET}/`;

export function getPrivateStoragePath(value?: string | null): string | null {
  if (!value) return null;
  if (value.startsWith(STORAGE_MARKER)) return decodeURIComponent(value.slice(STORAGE_MARKER.length));
  try {
    const url = new URL(value);
    const markers = [`/storage/v1/object/public/${BUCKET}/`,`/storage/v1/object/sign/${BUCKET}/`,`/storage/v1/object/authenticated/${BUCKET}/`];
    const marker = markers.find(candidate => url.pathname.includes(candidate));
    if (!marker) return null;
    return decodeURIComponent(url.pathname.slice(url.pathname.indexOf(marker) + marker.length));
  } catch {
    return null;
  }
}

export function canonicalStorageUrl(value?: string | null): string | null {
  const path = getPrivateStoragePath(value);
  return path ? `${STORAGE_MARKER}${path}` : value || null;
}

export async function resolvePrivateStorageUrl(value?: string | null): Promise<string | undefined> {
  if (!value) return undefined;
  const path = getPrivateStoragePath(value);
  if (!path) return value;
  const { data,error } = await supabase.storage.from(BUCKET).createSignedUrl(path,3600);
  if (error || !data?.signedUrl) return undefined;
  return data.signedUrl;
}
