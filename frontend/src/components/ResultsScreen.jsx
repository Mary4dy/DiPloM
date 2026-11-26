import React from 'react';

function ResultsScreen({ result, userData }) {
  if (!result) {
    return (
      <div className="screen">
        <h2>Ошибка</h2>
        <p>Результат анализа не получен</p>
      </div>
    );
  }

  const formatPercent = (value) => `${(value * 100).toFixed(0)}%`;

  const sortedClasses = Object.entries(result.probabilities || {})
    .sort((a, b) => b[1] - a[1]);

  const ruNames = {
    soprano: 'Сопрано',
    alto: 'Альт',
    tenor: 'Тенор',
    baritone: 'Баритон',
    bass: 'Бас',
  };

  const getRecommendations = (voiceClass) => {
    const recs = {
      soprano: [
        'Романс "Соловей" А. Алябьева',
        'Ария Царицы Ночи из оперы "Волшебная флейта" (В.А. Моцарт)',
        'Песня "Ой, то не вечер" (народная)',
      ],
      alto: [
        'Романс "Не пой, красавица, при мне" (С. Рахманинов)',
        'Ария Кармен из оперы "Кармен" (Ж. Бизе)',
        'Песня "Ой, мороз, мороз" (народная)',
      ],
      tenor: [
        'Романс "Соловей" А. Алябьева (в переложении для тенора)',
        'Ария Ленского из оперы "Евгений Онегин" (П. Чайковский)',
        'Песня "Калинка" (народная)',
      ],
      baritone: [
        'Романс "Среди долин ровных" (М. Глинка)',
        'Ария Онегина из оперы "Евгений Онегин" (П. Чайковский)',
        'Песня "Вечерний звон" (народная)',
      ],
      bass: [
        'Романс "Слеза" (М. Глинка)',
        'Ария Мефистофеля из оперы "Фауст" (Ш. Гуно)',
        'Песня "Дубинушка" (народная)',
      ],
    };
    return recs[voiceClass] || recs.tenor;
  };

  return (
    <div className="screen results-screen">
      <div className="result-main">
        <div className="result-icon">🎤</div>
        <h2>Ваш тип голоса</h2>
        <div className="result-voice-type">{result.predicted_class_ru}</div>
        <div className="result-confidence">
          Уверенность алгоритма: <strong>{formatPercent(result.confidence)}</strong>
        </div>
      </div>

      {result.secondary_class && result.secondary_confidence > 0.05 && (
        <div className="result-secondary">
          <h3>Нюанс тембра</h3>
          <p>
            Также в вашем тембре присутствуют черты <strong>{ruNames[result.secondary_class]}</strong>
            {' '}({formatPercent(result.secondary_confidence)}).
          </p>
        </div>
      )}

      <div className="result-probabilities">
        <h3>Распределение вероятностей</h3>
        {sortedClasses.map(([cls, prob]) => {
          const isMain = cls === result.predicted_class;
          return (
            <div key={cls} className={`probability-row ${isMain ? 'main' : ''}`}>
              <div className="probability-label">{ruNames[cls] || cls}</div>
              <div className="probability-bar-container">
                <div className="probability-bar" style={{ width: `${prob * 100}%` }} />
              </div>
              <div className="probability-value">{formatPercent(prob)}</div>
            </div>
          );
        })}
      </div>

      {result.features && (
        <div className="result-features">
          <h3>Акустические признаки</h3>
          <div className="features-grid">
            <div className="feature-item">
              <span className="feature-label">Средняя высота тона (F0):</span>
              <span className="feature-value">{result.features.f0_mean_hz.toFixed(1)} Гц</span>
            </div>
            <div className="feature-item">
              <span className="feature-label">Разброс высоты:</span>
              <span className="feature-value">{result.features.f0_std_hz.toFixed(1)} Гц</span>
            </div>
            <div className="feature-item">
              <span className="feature-label">Яркость тембра:</span>
              <span className="feature-value">{result.features.spectral_centroid_hz.toFixed(0)} Гц</span>
            </div>
          </div>
        </div>
      )}

      <div className="result-recommendations">
        <h3>🎵 Рекомендации для занятий</h3>
        <ul className="recommendations-list">
          {getRecommendations(result.predicted_class).map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="result-disclaimer">
        <strong>⚠️ Научный дисклеймер:</strong>
        <p>
          Данный анализ является предварительным и основан на акустическом сравнении 
          с эталонными записями датасета VocalSet. Точное определение типа голоса (Fach) 
          требует очной оценки педагога-вокалиста.
        </p>
      </div>

      <button className="btn-primary" onClick={() => window.location.reload()}>
        Пройти тест заново
      </button>
    </div>
  );
}

export default ResultsScreen;