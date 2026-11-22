import React from 'react';

/**
 * VUMeter — визуальный индикатор уровня звука.
 * 
 * Архитектурное решение:
 * - 20 сегментов, каждый сегмент = 5% уровня
 * - Цветовая градация: зелёный (норма) → жёлтый (внимание) → красный (перегрузка)
 * - Анимация через CSS transition для плавности
 * 
 * Пороги (эмпирические, подобраны под вокальный тест):
 *   0.0 - 0.6  → зелёный (нормальный уровень)
 *   0.6 - 0.85 → жёлтый (приближение к максимуму)
 *   0.85 - 1.0 → красный (перегрузка, клиппинг)
 */
function VUMeter({ level = 0, isClipping = false }) {
  const SEGMENTS = 20;
  
  // Сколько сегментов должно гореть
  const activeSegments = Math.round(level * SEGMENTS);
  
  // Определяем цвет каждого сегмента
  const getSegmentColor = (index) => {
    if (index >= activeSegments) return '#e0e0e0'; // неактивный
    
    const position = index / SEGMENTS;
    if (position < 0.6) return '#00b894';   // зелёный
    if (position < 0.85) return '#fdcb6e';  // жёлтый
    return '#d63031';                        // красный
  };
  
  return (
    <div className="vu-meter-container">
      <div className={`vu-meter ${isClipping ? 'clipping' : ''}`}>
        {Array.from({ length: SEGMENTS }).map((_, i) => (
          <div
            key={i}
            className="vu-segment"
            style={{
              backgroundColor: getSegmentColor(i),
              opacity: i < activeSegments ? 1 : 0.2,
            }}
          />
        ))}
      </div>
      <div className="vu-labels">
        <span>Тихо</span>
        <span>Норма</span>
        <span>Громко</span>
      </div>
    </div>
  );
}

export default VUMeter;