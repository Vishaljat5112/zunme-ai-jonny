import { useEffect, useState } from 'react';
import { apiClient } from '../../../services/apiClient';

/**
 * Resolves raw media URLs including JWT-protected /api/attachments/:id/file
 * and /api/images/file/:filename paths into safe browser ObjectURLs.
 */
export function useResolvedBrandMedia(rawUrl?: string | null): string {
  const [resolvedUrl, setResolvedUrl] = useState('');

  useEffect(() => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) {
      setResolvedUrl('');
      return;
    }

    let cancelled = false;
    let objectUrl = '';

    const attMatch = trimmed.match(/\/attachments\/([^/]+)\/file/);
    const imgMatch = trimmed.match(/\/images\/file\/([^/?]+)/);

    if (attMatch && attMatch[1]) {
      apiClient
        .fetchAttachmentBlob(attMatch[1])
        .then((blob) => {
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          setResolvedUrl(objectUrl);
        })
        .catch(() => {
          if (!cancelled) setResolvedUrl('');
        });
    } else if (imgMatch && imgMatch[1]) {
      apiClient
        .fetchGeneratedImageBlob(imgMatch[1])
        .then((blob) => {
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          setResolvedUrl(objectUrl);
        })
        .catch(() => {
          if (!cancelled) setResolvedUrl('');
        });
    } else if (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('data:image/')
    ) {
      setResolvedUrl(trimmed);
    } else {
      setResolvedUrl('');
    }

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [rawUrl]);

  return resolvedUrl;
}
