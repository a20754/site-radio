export interface ParsedVideoEmbed {
  kind: 'iframe' | 'video';
  src: string;
  provider: string;
}

export function parseVideoEmbed(rawUrl: string): ParsedVideoEmbed | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathname = parsed.pathname;

  // YouTube
  if (host === 'youtu.be') {
    const id = pathname.replace(/^\/+/, '').split('/')[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        provider: 'YouTube',
      };
    }
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    let id = parsed.searchParams.get('v') || '';
    if (!id) {
      const m = pathname.match(/^\/(embed|shorts|live|v)\/([a-zA-Z0-9_-]{6,20})/);
      if (m) id = m[2];
    }
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        provider: 'YouTube',
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = pathname.match(/(?:\/video)?\/(\d{5,15})/);
    if (m) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${m[1]}`,
        provider: 'Vimeo',
      };
    }
  }

  // Dailymotion
  if (host === 'dai.ly') {
    const id = pathname.replace(/^\/+/, '').split('/')[0];
    if (id && /^[a-zA-Z0-9]+$/.test(id)) {
      return {
        kind: 'iframe',
        src: `https://www.dailymotion.com/embed/video/${id}`,
        provider: 'Dailymotion',
      };
    }
  }
  if (host === 'dailymotion.com') {
    const m = pathname.match(/^\/(?:embed\/)?video\/([a-zA-Z0-9]+)/);
    if (m) {
      return {
        kind: 'iframe',
        src: `https://www.dailymotion.com/embed/video/${m[1]}`,
        provider: 'Dailymotion',
      };
    }
  }

  // Direct video file
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(pathname + parsed.search)) {
    return {
      kind: 'video',
      src: parsed.toString(),
      provider: 'Vídeo',
    };
  }

  return null;
}
