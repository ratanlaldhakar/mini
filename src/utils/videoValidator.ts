'use client';

export interface VideoValidationResult {
  isValid: boolean;
  isCompatible: boolean; // True if it is browser-compatible MP4 (H.264 + AAC)
  videoCodec: string | null;
  audioCodec: string | null;
  container: string;
  duration: number; // in seconds
  width: number;
  height: number;
  warnings: string[];
  error: string | null;
}

// Map technical codec atom types to user-friendly display labels
export const CODEC_LABELS: Record<string, string> = {
  avc1: 'H.264 (AVC)',
  avc3: 'H.264 (AVC)',
  hev1: 'H.265 (HEVC)',
  hvc1: 'H.265 (HEVC)',
  vp09: 'VP9',
  av01: 'AV1',
  mp4v: 'MPEG-4 Video',
  mp4a: 'AAC',
  'ac-3': 'Dolby AC-3',
  'ec-3': 'Dolby E-AC-3',
  opus: 'Opus',
  twos: 'PCM Audio'
};

/**
 * Detects the container type of a file based on magic bytes.
 */
async function detectContainer(file: File): Promise<string> {
  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    // EBML header (0x1A45DFA3) identifies Matroska (MKV) or WebM
    if (view.byteLength >= 4 && view.getUint32(0) === 0x1A45DFA3) {
      return 'webm';
    }

    // MP4/MOV container signature: check for 'ftyp' at offset 4
    if (view.byteLength >= 8 && view.getUint32(4) === 0x66747970) {
      // ftyp signature
      return 'mp4';
    }
  } catch (e) {
    console.error('Failed to detect container magic bytes:', e);
  }

  // Fallback to file extensions or mime-type
  const name = file.name.toLowerCase();
  if (name.endsWith('.webm')) return 'webm';
  if (name.endsWith('.mp4')) return 'mp4';
  if (name.endsWith('.mov') || name.endsWith('.qt')) return 'mov';
  if (name.endsWith('.mkv')) return 'mkv';
  if (name.endsWith('.avi')) return 'avi';
  if (name.endsWith('.wmv')) return 'wmv';
  
  if (file.type === 'video/webm') return 'webm';
  if (file.type === 'video/mp4') return 'mp4';
  if (file.type === 'video/quicktime') return 'mov';
  
  return 'unknown';
}

/**
 * Parses the ISOBMFF box structure from the start/end of the file to extract track codec identifiers.
 */
function parseMp4Codecs(buffer: ArrayBuffer): { videoCodec: string | null; audioCodec: string | null } {
  let videoCodec: string | null = null;
  let audioCodec: string | null = null;

  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Find the 'moov' atom by scanning for the ASCII signature 'moov' [109, 111, 111, 118]
  let moovOffset = -1;
  for (let i = 0; i < bytes.length - 4; i++) {
    if (
      bytes[i] === 0x6d &&
      bytes[i + 1] === 0x6f &&
      bytes[i + 2] === 0x6f &&
      bytes[i + 3] === 0x76
    ) {
      moovOffset = i - 4; // The 32-bit box size starts 4 bytes before the type name
      break;
    }
  }

  if (moovOffset < 0 || moovOffset + 8 > bytes.length) {
    return { videoCodec, audioCodec };
  }

  // Parse nested boxes within the 'moov' container
  function parseBoxes(start: number, end: number) {
    let offset = start;
    while (offset + 8 <= end) {
      if (offset + 8 > bytes.length) break;
      const size = view.getUint32(offset);
      const type = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );

      let boxSize = size;
      let headerSize = 8;

      if (size === 1) {
        if (offset + 16 > end) break;
        const high = view.getUint32(offset + 8);
        const low = view.getUint32(offset + 12);
        boxSize = high * 0x100000000 + low;
        headerSize = 16;
      } else if (size === 0) {
        boxSize = end - offset;
      }

      if (boxSize < headerSize || offset + boxSize > end) {
        // Corrupted box metadata or end of parse block
        break;
      }

      // recurse container boxes
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) {
        parseBoxes(offset + headerSize, offset + boxSize);
      } else if (type === 'stsd') {
        // Sample Description Box (stsd) contains header fields:
        // version (1 byte), flags (3 bytes), entry_count (4 bytes)
        if (boxSize > headerSize + 8) {
          let entryOffset = offset + headerSize + 8;
          const entryEnd = offset + boxSize;
          const entryCount = view.getUint32(offset + headerSize + 4);

          for (let e = 0; e < entryCount && entryOffset + 8 <= entryEnd; e++) {
            const entrySize = view.getUint32(entryOffset);
            if (entryOffset + entrySize > entryEnd || entrySize < 8) break;

            const entryType = String.fromCharCode(
              bytes[entryOffset + 4],
              bytes[entryOffset + 5],
              bytes[entryOffset + 6],
              bytes[entryOffset + 7]
            );

            if (['avc1', 'avc3', 'hev1', 'hvc1', 'vp09', 'av01', 'mp4v'].includes(entryType)) {
              videoCodec = entryType;
            } else if (['mp4a', 'ac-3', 'ec-3', 'opus', 'twos'].includes(entryType)) {
              audioCodec = entryType;
            }

            entryOffset += entrySize;
          }
        }
      }

      offset += boxSize;
    }
  }

  const moovSize = view.getUint32(moovOffset);
  const moovEnd = Math.min(
    bytes.length,
    moovOffset + (moovSize === 1 ? view.getUint32(moovOffset + 8) : moovSize)
  );

  parseBoxes(moovOffset + (moovSize === 1 ? 16 : 8), moovEnd);

  return { videoCodec, audioCodec };
}

/**
 * Reads first and last slices of an MP4/MOV to fetch track codecs.
 */
async function extractMp4Codecs(file: File): Promise<{ videoCodec: string | null; audioCodec: string | null }> {
  try {
    // 1. Fetch first 2MB slice (covers fast-start optimized files where moov is at the start)
    const startSliceSize = Math.min(file.size, 2 * 1024 * 1024);
    const startBuffer = await file.slice(0, startSliceSize).arrayBuffer();
    let codecs = parseMp4Codecs(startBuffer);

    if (codecs.videoCodec || codecs.audioCodec) {
      return codecs;
    }

    // 2. Fetch last 2MB slice (covers standard files where moov is at the end)
    if (file.size > startSliceSize) {
      const lastSliceSize = Math.min(file.size, 2 * 1024 * 1024);
      const lastSliceStart = file.size - lastSliceSize;
      const lastBuffer = await file.slice(lastSliceStart, file.size).arrayBuffer();
      codecs = parseMp4Codecs(lastBuffer);
    }

    return codecs;
  } catch (e) {
    console.error('Failed to extract MP4 codecs binary data:', e);
    return { videoCodec: null, audioCodec: null };
  }
}

/**
 * Validates the video file using browser decoder (HTML5 video element).
 */
function testHtml5Playability(file: File): Promise<{ duration: number; width: number; height: number; error: string | null }> {
  return new Promise((resolve) => {
    let resolved = false;
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    const cleanUp = () => {
      resolved = true;
      video.removeEventListener('loadedmetadata', handleLoaded);
      video.removeEventListener('error', handleError);
      URL.revokeObjectURL(objectUrl);
      video.src = '';
      video.load();
    };

    const handleLoaded = () => {
      if (resolved) return;
      const duration = video.duration;
      const width = video.videoWidth;
      const height = video.videoHeight;
      cleanUp();
      resolve({ duration, width, height, error: null });
    };

    const handleError = () => {
      if (resolved) return;
      let errorMsg = 'Video parsing error';
      if (video.error) {
        switch (video.error.code) {
          case MediaError.MEDIA_ERR_ABORTED:
            errorMsg = 'Video loading aborted by browser.';
            break;
          case MediaError.MEDIA_ERR_DECODE:
            errorMsg = 'Video playback failed: Corrupted stream or decoding error.';
            break;
          case MediaError.MEDIA_ERR_NETWORK:
            errorMsg = 'Network error while loading video data.';
            break;
          case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
            errorMsg = 'Format or codec not supported by this browser.';
            break;
        }
      }
      cleanUp();
      resolve({ duration: 0, width: 0, height: 0, error: errorMsg });
    };

    video.addEventListener('loadedmetadata', handleLoaded);
    video.addEventListener('error', handleError);

    // Timeout check in case loadedmetadata doesn't fire (unsupported/corrupted format)
    setTimeout(() => {
      if (!resolved) {
        cleanUp();
        resolve({
          duration: 0,
          width: 0,
          height: 0,
          error: 'Video inspection timeout. The file is likely corrupted or not a valid video.'
        });
      }
    }, 6000);
  });
}

/**
 * Validates and inspects an uploaded video file.
 */
export async function validateAndInspectVideo(file: File): Promise<VideoValidationResult> {
  const container = await detectContainer(file);
  const warnings: string[] = [];

  // 1. Offscreen html5 loading test
  const html5Test = await testHtml5Playability(file);

  // If loading failed completely, reject it as corrupted
  if (html5Test.error) {
    return {
      isValid: false,
      isCompatible: false,
      videoCodec: null,
      audioCodec: null,
      container,
      duration: 0,
      width: 0,
      height: 0,
      warnings: [],
      error: html5Test.error
    };
  }

  // 2. Binary codec check if it is a container we can parse (MP4 / MOV)
  let videoCodec: string | null = null;
  let audioCodec: string | null = null;

  if (container === 'mp4' || container === 'mov') {
    const mp4Codecs = await extractMp4Codecs(file);
    videoCodec = mp4Codecs.videoCodec;
    audioCodec = mp4Codecs.audioCodec;
  }

  // 3. Evaluate compatibility and build warnings list
  let isCompatible = true;

  // Check Container format compatibility
  if (container === 'webm' || container === 'mkv') {
    isCompatible = false;
    warnings.push(
      `WebM/MKV containers are not natively supported by Safari and iOS. Some users will experience a black screen.`
    );
  } else if (container === 'avi' || container === 'wmv') {
    isCompatible = false;
    warnings.push(`The ${container.toUpperCase()} format is outdated and cannot be streamed on browsers.`);
  }

  // Check Video Codec compatibility
  if (videoCodec) {
    if (['hev1', 'hvc1'].includes(videoCodec)) {
      isCompatible = false;
      warnings.push(
        `Uses H.265/HEVC video codec. This fails playback on many Chrome browsers, Windows PCs, and older Android devices without system licenses.`
      );
    } else if (videoCodec === 'vp09') {
      isCompatible = false;
      warnings.push(`Uses VP9 video codec, which is unsupported on older iOS Safari versions.`);
    } else if (videoCodec === 'av01') {
      isCompatible = false;
      warnings.push(`Uses AV1 video codec. Playback may fail on devices without hardware AV1 decoders.`);
    } else if (!['avc1', 'avc3'].includes(videoCodec)) {
      isCompatible = false;
      warnings.push(`Uses an unoptimized video codec (${videoCodec}). Standard H.264 (AVC) is recommended.`);
    }
  } else if (container === 'mp4' || container === 'mov') {
    // If MP4 but no video codec atom found, it could be audio-only or a non-standard encoding
    warnings.push('Unable to verify video stream codec signature in file headers.');
  }

  // Check Audio Codec compatibility
  if (audioCodec) {
    if (['ac-3', 'ec-3'].includes(audioCodec)) {
      isCompatible = false;
      warnings.push(`Uses Dolby Digital (AC-3) audio, which lacks sound playback support on standard web browsers.`);
    } else if (audioCodec === 'opus') {
      warnings.push(`Uses Opus audio. This is playable on modern browsers but might fail on older iOS versions.`);
    } else if (audioCodec !== 'mp4a') {
      warnings.push(`Uses non-standard audio encoding (${audioCodec}). AAC audio is recommended.`);
    }
  }

  // Check file corruption/edge cases
  if (html5Test.duration <= 0 || isNaN(html5Test.duration) || html5Test.duration === Infinity) {
    return {
      isValid: false,
      isCompatible: false,
      videoCodec,
      audioCodec,
      container,
      duration: 0,
      width: html5Test.width,
      height: html5Test.height,
      warnings,
      error: 'Corrupted metadata: Video duration could not be determined.'
    };
  }

  return {
    isValid: true,
    isCompatible: isCompatible && warnings.length === 0,
    videoCodec,
    audioCodec,
    container,
    duration: html5Test.duration,
    width: html5Test.width,
    height: html5Test.height,
    warnings,
    error: null
  };
}
