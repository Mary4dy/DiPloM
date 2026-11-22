import React from 'react';

function WelcomeScreen({ onStart }) {
  return (
    <div className="screen welcome-screen">
      <div className="welcome-icon">
        <svg viewBox="0 0 100 100" width="120" height="120">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#6c5ce7" strokeWidth="2" />
          <path
            d="M 25 50 Q 35 30, 45 50 T 65 50 T 85 50"
            fill="none"
            stroke="#6c5ce7"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <h1 className="welcome-title">Определи свой тип голоса</h1>
      
      <p className="welcome-subtitle">
        Пройди короткий тест на основе анализа тембра — 
        и узнай, сопрано ты, тенор или баритон.
      </p>

      <button className="btn-primary" onClick={onStart}>
        Определить мой тип голоса
      </button>

      <p className="welcome-footer">
        Займёт около 2 минут • Данные не сохраняются
      </p>
    </div>
  );
}

export default WelcomeScreen;