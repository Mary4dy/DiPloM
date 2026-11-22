/**
 * Утилиты для анализа аудиосигнала.
 * Используются на Этапе 2 (калибровка) и Этапе 4 (обработка).
 */

/**
 * Вычисляет RMS (Root Mean Square) — среднеквадратичную амплитуду.
 * Это стандартная метрика "громкости" сигнала.
 * 
 * Диапазон: [0, 1] для нормализованного сигнала
 * 
 * Интерпретация:
 *   0.00 - 0.01  → тишина / шум
 *   0.01 - 0.05  → тихий голос
 *   0.05 - 0.20  → нормальный разговорный голос
 *   0.20 - 0.50  → громкий голос / пение
 *   0.50+        → очень громко, возможна перегрузка
 */
export function calculateRMS(buffer) {
  if (!buffer || buffer.length === 0) return 0;
  
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    sum += buffer[i] * buffer[i];
  }
  return Math.sqrt(sum / buffer.length);
}

/**
 * Проверяет наличие клиппинга (перегрузки) в буфере.
 * Клиппинг — это когда сигнал достигает максимума (±1.0)
 * и "обрезается", что приводит к искажениям.
 * 
 * Возвращает процент сэмплов, превышающих порог.
 */
export function detectClipping(buffer, threshold = 0.95) {
  if (!buffer || buffer.length === 0) return 0;
  
  let clipped = 0;
  for (let i = 0; i < buffer.length; i++) {
    if (Math.abs(buffer[i]) >= threshold) {
      clipped++;
    }
  }
  return clipped / buffer.length;
}

/**
 * Преобразует RMS в "человеческий" уровень для VU-метра.
 * Используем логарифмическую шкалу (децибелы),
 * потому что человеческое ухо воспринимает громкость логарифмически.
 * 
 * Возвращает значение от 0 до 1 для визуализации.
 */
export function rmsToLevel(rms, minDB = -60, maxDB = 0) {
  if (rms <= 0) return 0;
  
  // Переводим в децибелы: dB = 20 * log10(rms)
  const db = 20 * Math.log10(rms);
  
  // Нормализуем в диапазон [0, 1]
  const normalized = (db - minDB) / (maxDB - minDB);
  return Math.max(0, Math.min(1, normalized));
}