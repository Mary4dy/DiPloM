import React, { useMemo } from 'react';

/**
 * KaraokeLyrics — отображение текста песни с подсветкой.
 * 
 * Логика подсветки:
 * - Прогресс (0..1) определяет, какая строка сейчас "поётся"
 * - Строки до прогресса — спетые (зелёные)
 * - Текущая строка — активная (крупная, белая)
 * - Будущие строки — серые
 */

// Текст первого куплета песни "Выйду ночью в поле с конём" — Любэ
const LYRICS_LINES = [
  "Выйду ночью в поле с конём",
  "Ночкой тёмной тихо пойдём",
  "Мы пойдём с конём по полю вдвоём",
  "Мы пойдём с конём по полю вдвоём",
  "Мы пойдём с конём по полю вдвоём",
  "Мы пойдём с конём по полю вдвоём",
];

function KaraokeLyrics({ progress = 0 }) {
  const nonEmptyLines = LYRICS_LINES.filter(line => line.trim() !== '');
  
  const lineStates = useMemo(() => {
    let nonEmptyIndex = 0;
    return LYRICS_LINES.map((line) => {
      if (line.trim() === '') {
        return { text: '', type: 'spacer' };
      }
      
      const lineStart = nonEmptyIndex / nonEmptyLines.length;
      const lineEnd = (nonEmptyIndex + 1) / nonEmptyLines.length;
      nonEmptyIndex++;
      
      if (progress >= lineEnd) {
        return { text: line, type: 'sung' };
      } else if (progress >= lineStart) {
        return { text: line, type: 'active' };
      } else {
        return { text: line, type: 'upcoming' };
      }
    });
  }, [progress , nonEmptyLines.lengt]);
  
  return (
    <div className="karao ke-lyrics">
      {lineStates.map((line, i) => {
        if (line.type === 'spacer') {
          return <div key={i} className="lyrics-spacer" />;
        }
        return (
          <div key={i} className={`lyrics-line lyrics-${line.type}`}>
            {line.text}
          </div>
        );
      })}
    </div>
  );
}

export default KaraokeLyrics;