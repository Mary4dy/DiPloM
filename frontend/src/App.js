import React, { useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import SurveyForm from './components/SurveyForm';
import CalibrationScreen from './components/CalibrationScreen';
import RecordingScreen from './components/RecordingScreen';
import ResultsScreen from './components/ResultsScreen';
import './App.css';

const API_URL = 'http://localhost:8000';

function App() {
  const [currentStep, setCurrentStep] = useState('welcome');
  const [userData, setUserData] = useState({
    gender: null,
    ageGroup: null,
    singingExperience: null,
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleStartSurvey = () => setCurrentStep('survey');

  const handleSurveyComplete = (surveyData) => {
    setUserData(prev => ({ ...prev, ...surveyData }));
    setCurrentStep('calibration');
  };

  const handleCalibrationComplete = (fullData) => {
    setUserData(fullData);
    setCurrentStep('recording');
  };

  const handleRecordingComplete = async (fullData) => {
    setUserData(fullData);
    setCurrentStep('analyzing');
    await sendToBackend(fullData);
  };

  const sendToBackend = async (data) => {
    setError(null);
    try {
      const formData = new FormData();
      formData.append('audio', data.audioBlob, 'voice_test.wav');
      formData.append('gender', data.gender);
      formData.append('age_group', data.ageGroup || '');
      formData.append('singing_experience', data.singingExperience || '');

      console.log('[API] Отправка на backend...');

      const response = await fetch(`${API_URL}/predict`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || `HTTP ${response.status}`);
      }

      const resultData = await response.json();
      console.log('[API] Результат:', resultData);
      
      setResult(resultData);
      setCurrentStep('results');
      
    } catch (err) {
      console.error('[API] Ошибка:', err);
      setError(err.message);
      setCurrentStep('error');
    }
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
          <RecordingScreen
            onComplete={handleRecordingComplete}
            userData={userData}
          />
        );
      case 'analyzing':
        return (
          <div className="screen analyzing-screen">
            <div className="analyzing-icon">🧠</div>
            <h2>Анализируем ваш голос...</h2>
            <p className="analyzing-description">
              Нейросеть сравнивает ваш тембр с эталонными образцами
            </p>
            <div className="analyzing-spinner" />
          </div>
        );
      case 'results':
        return <ResultsScreen result={result} userData={userData} />;
      case 'error':
        return (
          <div className="screen">
            <h2>Ошибка</h2>
            <p>{error}</p>
            <button className="btn-primary" onClick={() => setCurrentStep('recording')}>
              Попробовать снова
            </button>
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