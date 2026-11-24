import React, { useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import SurveyForm from './components/SurveyForm';
import CalibrationScreen from './components/CalibrationScreen';
import RecordingScreen from './components/RecordingScreen';
import './App.css';

function App() {
  const [currentStep, setCurrentStep] = useState('welcome');
  const [userData, setUserData] = useState({
    gender: null,
    ageGroup: null,
    singingExperience: null,
  });
  const [audioData, setAudioData] = useState(null);

  const handleStartSurvey = () => setCurrentStep('survey');

  const handleSurveyComplete = (surveyData) => {
    setUserData(prev => ({ ...prev, ...surveyData }));
    setCurrentStep('calibration');
  };

  const handleCalibrationComplete = (fullData) => {
    setUserData(fullData);
    setCurrentStep('recording');
  };

  const handleRecordingComplete = (fullData) => {
    setUserData(fullData);
    setAudioData({
      blob: fullData.audioBlob,
      meta: fullData.recordingMeta,
    });
    console.log('[FLOW] Готово к отправке на backend:', {
      gender: fullData.gender,
      ageGroup: fullData.ageGroup,
      audioSize: fullData.audioBlob.size,
      sampleRate: fullData.recordingMeta.sampleRate,
    });
    setCurrentStep('results');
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
      case 'results':
        return (
          <div className="screen">
            <h2>Этап 4-5: Анализ и результаты</h2>
            <p>Здесь будет отправка на backend и страница результатов.</p>
            <p className="debug-info">
              {audioData && `Аудио: ${(audioData.blob.size / 1024).toFixed(1)} KB, SR: ${audioData.meta.sampleRate} Hz`}
              {'\n'}
              Пользователь: {JSON.stringify(userData, null, 2)}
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