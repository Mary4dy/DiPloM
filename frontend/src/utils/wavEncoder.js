/**
 * WAV-энкодер и ресемплер аудио.
 * 
 * MediaRecorder API отдаёт аудио в формате браузера (обычно webm/opus).
 * Нам нужен "сырой" PCM WAV для backend'а (Librosa работает с WAV/FLAC).
 * 
 * Целевой формат:
 *   - Sample rate: 22050 Hz (по Найквисту покрывает до 11 кГц,
 *     этого достаточно для MFCC и F0-анализа вокала)
 *   - Bit depth: 16-bit PCM
 *   - Channels: mono (стерео избыточно для анализа голоса)
 */

/**
 * Конвертирует Blob от MediaRecorder в AudioBuffer нужного формата.
 * Использует OfflineAudioContext для ресемплинга — это самый
 * качественный способ, т.к. используется полифазный фильтр.
 */
export async function blobToAudioBuffer(blob, targetSampleRate = 22050) {
  // 1. Читаем Blob в ArrayBuffer
  const arrayBuffer = await blob.arrayBuffer();
  
  // 2. Декодируем через обычный AudioContext
  const tempCtx = new (window.AudioContext || window.webkitAudioContext)();
  const originalBuffer = await tempCtx.decodeAudioData(arrayBuffer);
  await tempCtx.close();
  
  // 3. Ресемплинг через OfflineAudioContext
  const numFrames = Math.ceil(originalBuffer.duration * targetSampleRate);
  const offlineCtx = new OfflineAudioContext(
    1, // mono
    numFrames,
    targetSampleRate
  );
  
  const source = offlineCtx.createBufferSource();
  source.buffer = originalBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);
  
  const renderedBuffer = await offlineCtx.startRendering();
  return renderedBuffer;
}

/**
 * Кодирует AudioBuffer в WAV Blob.
 * Реализация по спецификации RIFF/WAVE.
 */
export function audioBufferToWav(audioBuffer) {
  const numChannels = 1;
  const sampleRate = audioBuffer.sampleRate;
  const samples = audioBuffer.getChannelData(0); // mono
  const bitDepth = 16;
  
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = samples.length * bytesPerSample;
  const bufferSize = 44 + dataSize;
  
  const buffer = new ArrayBuffer(bufferSize);
  const view = new DataView(buffer);
  
  // === RIFF HEADER ===
  writeString(view, 0, 'RIFF');
  view.setUint32(4, bufferSize - 8, true);
  writeString(view, 8, 'WAVE');
  
  // === FMT CHUNK ===
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);             // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  
  // === DATA CHUNK ===
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);
  
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const intSample = s < 0 ? s * 0x8000 : s * 0x7FFF;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }
  
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Полный пайплайн: Blob от MediaRecorder → WAV Blob.
 */
export async function convertToWav(blob, targetSampleRate = 22050) {
  const audioBuffer = await blobToAudioBuffer(blob, targetSampleRate);
  return audioBufferToWav(audioBuffer);
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}