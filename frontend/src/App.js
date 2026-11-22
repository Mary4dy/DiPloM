import React, { useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import SurveyForm from './components/SurveyForm';
import './App.css';

function App() {
  const [currentStep, setCurrentStep] = useState('welcome');
  const [userData, setUserData] = useState({
    gender: null,
    ageGroup: null,
    singingExperience: null,
  });

  const handleStartSurvey = () => {
    setCurrentStep('survey');
  };

  const handleSurveyComplete = (surveyData) => {
    setUserData(prev => ({ ...prev, ...surveyData }));
    console.log('[ONBOARDING] Данные пользователя собраны:', { ...userData, ...surveyData });
    setCurrentStep('calibration');
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'welcome':
        return <WelcomeScreen onStart={handleStartSurvey} />;
      
      case 'survey':
        return <SurveyForm onComplete={handleSurveyComplete} />;
      
      case 'calibration':
        return (
          <div className="screen">
            <h2>Этап 2: Калибровка микрофона</h2>
            <p>Здесь будет запрос доступа к микрофону и VU-метр.</p>
            <p className="debug-info">
              Собранные данные: {JSON.stringify(userData, null, 2)}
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