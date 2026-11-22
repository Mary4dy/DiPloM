import React, { useState } from 'react';

function SurveyForm({ onComplete }) {
  const [gender, setGender] = useState(null);
  const [ageGroup, setAgeGroup] = useState('');
  const [experience, setExperience] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!gender) {
      setError('Пожалуйста, укажите пол — это необходимо для точного анализа');
      return;
    }
    
    setError('');
    onComplete({
      gender,
      ageGroup: ageGroup || null,
      singingExperience: experience || null,
    });
  };

  return (
    <div className="screen survey-screen">
      <h2 className="survey-title">Немного о тебе</h2>
      <p className="survey-subtitle">
        Эти данные помогут алгоритму точнее определить тип голоса
      </p>

      <form onSubmit={handleSubmit} className="survey-form">
        
        <div className="form-group">
          <label className="form-label">
            Биологический пол <span className="required">*</span>
          </label>
          <div className="radio-group">
            <label className={`radio-card ${gender === 'male' ? 'active' : ''}`}>
              <input
                type="radio"
                name="gender"
                value="male"
                checked={gender === 'male'}
                onChange={(e) => setGender(e.target.value)}
              />
              <span className="radio-card-icon">♂</span>
              <span className="radio-card-text">Мужской</span>
            </label>
            
            <label className={`radio-card ${gender === 'female' ? 'active' : ''}`}>
              <input
                type="radio"
                name="gender"
                value="female"
                checked={gender === 'female'}
                onChange={(e) => setGender(e.target.value)}
              />
              <span className="radio-card-icon">♀</span>
              <span className="radio-card-text">Женский</span>
            </label>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="age">
            Возраст <span className="optional">(необязательно)</span>
          </label>
          <select
            id="age"
            className="form-select"
            value={ageGroup}
            onChange={(e) => setAgeGroup(e.target.value)}
          >
            <option value="">Не указывать</option>
            <option value="under_12">До 12 лет</option>
            <option value="13_17">13–17 лет</option>
            <option value="18_35">18–35 лет</option>
            <option value="36_50">36–50 лет</option>
            <option value="50_plus">50+ лет</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">
            Опыт пения <span className="optional">(необязательно)</span>
          </label>
          <div className="radio-group vertical">
            {[
              { value: 'beginner', label: 'Новичок — никогда не пел(а)' },
              { value: 'amateur', label: 'Пою в душе / караоке' },
              { value: 'trained', label: 'Занимался(ась) с педагогом' },
            ].map((option) => (
              <label
                key={option.value}
                className={`radio-card horizontal ${experience === option.value ? 'active' : ''}`}
              >
                <input
                  type="radio"
                  name="experience"
                  value={option.value}
                  checked={experience === option.value}
                  onChange={(e) => setExperience(option.value)}
                />
                <span className="radio-card-text">{option.label}</span>
              </label>
            ))}
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="btn-primary">
          Перейти к тесту
        </button>
      </form>
    </div>
  );
}

export default SurveyForm;