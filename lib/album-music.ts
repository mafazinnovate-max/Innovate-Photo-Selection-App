// Shared by the upload form (browser) and the server checks
export const MUSIC_MAX_BYTES = 15 * 1024 * 1024;

export const MUSIC_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
] as const;

export const MUSIC_ACCEPT = ".mp3,.m4a,.aac,.wav,.ogg,audio/*";
