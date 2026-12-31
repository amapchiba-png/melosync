import { hashToAccentIndex } from './format';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  duration: number;
  accentIndex: number;
}

function decodeId3Text(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.subarray(1);

  try {
    if (encoding === 0) {
      // ISO-8859-1 / Latin-1
      return new TextDecoder('iso-8859-1').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 1) {
      // UTF-16 with BOM
      return new TextDecoder('utf-16').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 2) {
      // UTF-16BE
      return new TextDecoder('utf-16be').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 3) {
      // UTF-8
      return new TextDecoder('utf-8').decode(payload).replace(/\0+$/g, '').trim();
    }
  } catch {
    // Fallback below
  }
  return '';
}

function parseId3v2(buffer: ArrayBuffer): Partial<{ title: string; artist: string; album: string }> {
  const view = new DataView(buffer);
  if (buffer.byteLength < 10) return {};

  // Check "ID3" header
  if (view.getUint8(0) !== 0x49 || view.getUint8(1) !== 0x44 || view.getUint8(2) !== 0x33) {
    return {};
  }

  const version = view.getUint8(3); // 3 or 4
  if (version !== 3 && version !== 4) return {};

  const tagSize =
    ((view.getUint8(6) & 0x7f) << 21) |
    ((view.getUint8(7) & 0x7f) << 14) |
    ((view.getUint8(8) & 0x7f) << 7) |
    (view.getUint8(9) & 0x7f);

  const limit = Math.min(buffer.byteLength, 10 + tagSize);
  const result: Partial<{ title: string; artist: string; album: string }> = {};
  let offset = 10;

  while (offset + 10 <= limit) {
    const frameId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      version === 4
        ? ((view.getUint8(offset + 4) & 0x7f) << 21) |
          ((view.getUint8(offset + 5) & 0x7f) << 14) |
          ((view.getUint8(offset + 6) & 0x7f) << 7) |
          (view.getUint8(offset + 7) & 0x7f)
        : view.getUint32(offset + 4);

    if (frameSize <= 0 || offset + 10 + frameSize > limit) break;

    if (frameId === 'TIT2' || frameId === 'TPE1' || frameId === 'TALB') {
      const frameBytes = new Uint8Array(buffer, offset + 10, frameSize);
      const text = decodeId3Text(frameBytes);
      if (text) {
        if (frameId === 'TIT2') result.title = text;
        if (frameId === 'TPE1') result.artist = text;
        if (frameId === 'TALB') result.album = text;
      }
    }

    offset += 10 + frameSize;
  }

  return result;
}

function parseFilename(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const dashSplit = withoutExt.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim(),
      title: dashSplit.slice(1).join(' - ').trim(),
    };
  }
  return {
    title: withoutExt || 'Untitled Track',
    artist: '不明なアーティスト',
  };
}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 5000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };

    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };

    audio.src = url;
  });
}

export async function extractAudioMetadata(file: File): Promise<ParsedAudioMeta> {
  const [duration, headerBuf] = await Promise.all([
    readDuration(file),
    file.slice(0, 128 * 1024).arrayBuffer().catch(() => new ArrayBuffer(0)),
  ]);

  const id3 = parseId3v2(headerBuf);
  const fromName = parseFilename(file.name);

  const title = id3.title || fromName.title;
  const artist = id3.artist || fromName.artist;
  const album = id3.album || '';

  return {
    title,
    artist,
    album,
    duration,
    accentIndex: hashToAccentIndex(`${title}:${artist}:${file.name}`),
  };
}
