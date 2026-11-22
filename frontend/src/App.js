import React, { useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import SurveyForm from './components/SurveyForm';
import CalibrationScreen from './components/CalibrationScreen';
import './App.css';

function App() {
  const [currentStep, setCurrentStep] = useState('welcome');
  const [userData, setUserData] = useState({
    gender: null,
    ageGroup: null,
    singingExperience: null,
  });

  const handleStartSurvey = () => setCurrentStep('survey');

  const handleSurveyComplete = (surveyData) => {
    setUserData(prev => ({ ...prev, ...surveyData }));
    setCurrentStep('calibration');
  };

  const handleCalibrationComplete = (fullData) => {
    setUserData(fullData);
    console.log('[FLOW] Все метаданные собраны:', fullData);
    setCurrentStep('recording'); // Заглушка для Этапа 3
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'welcome':
        return <WelcomeScreen onStart={handleStartSurvey} />;
      case 'survey':
        return <SurveyForm onComplete={handleSurveyComplete} />;
      case 'calibration':
        return (
          <CalibrationScreen
            onComplete={handleCalibrationComplete}
            userData={userData}
          />
        );
      case 'recording':
        return (
          <div className="screen">
            <h2>Этап 3: Вокальный тест</h2>
            <p>Здесь будет запись арпеджио.</p>
            <p className="debug-info">
              Итоговые данные: {JSON.stringify(userData, null, 2)}
            </p>
          </div>
        );
      default:
        return <div>Ошибка навигации</div>;
    }
  };

  return (
    <div className="app">
      <div className="app-container">
        {renderStep()}
      </div>
    </div>
  );
}

export default App;