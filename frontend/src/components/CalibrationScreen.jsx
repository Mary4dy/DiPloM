import React, { useState, useEffect, useRef, useCallback } from 'react';
import VUMeter from './VUMeter';
import { calculateRMS, detectClipping, rmsToLevel } from '../utils/audioUtils';

/**
 * CalibrationScreen — калибровка микрофона перед записью вокального теста.
 * 
 * STATE MACHINE:
 * 
 * 'idle'          → начальный экран, кнопка "Начать проверку"
 * 'requesting'    → браузер запрашивает доступ к микрофону
 * 'calibrating'   → пользователь говорит "А-а-а", мы анализируем RMS
 * 'noise_test'    → 2 секунды тишины, измеряем noise floor
 * 'ready'         → всё ок, можно переходить к записи
 * 'error'         → что-то пошло не так (нет доступа / шум / перегрузка)
 * 
 * КЛЮЧЕВЫЕ ПОРОГИ (эмпирические):
 * - MIN_RMS = 0.02      → ниже этого считаем "слишком тихо"
 * - MAX_RMS = 0.50      → выше этого — перегрузка
 * - MAX_CLIP_RATIO = 0.05 → если 5%+ сэмплов клиппуют — перегрузка
 * - NOISE_FLOOR_MAX = 0.015 → если фоновый шум выше — плохая обстановка
 */

// Пороговые значения
const MIN_RMS = 0.02;
//nst MAX_RMS = 0.50;
const MAX_CLIP_RATIO = 0.05;
const NOISE_FLOOR_MAX = 0.015;

// Длительности тестов (в мс)
const SPEAKING_TEST_DURATION = 3000;
const NOISE_TEST_DURATION = 2000;

function CalibrationScreen({ onComplete, userData }) {
  // === STATE MACHINE ===
  const [step, setStep] = useState('idle');
  const [level, setLevel] = useState(0);
  const [isClipping, setIsClipping] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [countdown, setCountdown] = useState(0);
  
  // === REFS (не вызывают ре-рендер) ===
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);
  const timerRef = useRef(null);
  
  // Для накопления данных во время тестов
  const speakingTestRef = useRef({ rmsSamples: [], clipSamples: [] });
  const noiseTestRef = useRef({ rmsSamples: [] });

  // === ОЧИСТКА РЕСУРСОВ ===
  // Критично! Если не остановить MediaStream, микрофон будет "гореть"
  // в браузере даже после ухода со страницы.
  const cleanup = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  // Очистка при размонтировании компонента
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  // === ЗАПРОС ДОСТУПА К МИКРОФОНУ ===
  const requestMicrophoneAccess = async () => {
    setStep('requesting');
    setErrorMessage('');
    
    try {
      // Запрашиваем доступ к микрофону
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,  // ВАЖНО: отключаем обработку!
          noiseSuppression: false,  // Нам нужен "сырой" сигнал для анализа
          autoGainControl: false,   // Иначе браузер сам "выровняет" громкость
        }
      });
      
      streamRef.current = stream;
      
      // Создаём AudioContext — главный объект Web Audio API
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;
      
      // Создаём источник из MediaStream
      const source = audioContext.createMediaStreamSource(stream);
      
      // Создаём AnalyserNode — будет давать нам данные о сигнале
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;  // Размер окна БПФ
      analyser.smoothingTimeConstant = 0.3;  // Меньше = отзывчивее
      source.connect(analyser);
      analyserRef.current = analyser;
      
      // Переходим к этапу калибровки
      setStep('calibrating');
      startSpeakingTest();
      
    } catch (err) {
      console.error('[CALIBRATION] Ошибка доступа к микрофону:', err);
      setStep('error');
      setErrorMessage(
        err.name === 'NotAllowedError'
          ? 'Вы отклонили запрос доступа к микрофону. Разрешите доступ в настройках браузера.'
          : `Не удалось получить доступ к микрофону: ${err.message}`
      );
    }
  };

  // === ЦИКЛ АНАЛИЗА СИГНАЛА (вызывается каждый кадр ~60 раз/сек) ===
  const analyzeSignal = useCallback(() => {
    if (!analyserRef.current) return;
    
    const analyser = analyserRef.current;
    const bufferLength = analyser.fftSize;
    const buffer = new Float32Array(bufferLength);
    analyser.getFloatTimeDomainData(buffer);
    
    // Считаем RMS и клиппинг
    const rms = calculateRMS(buffer);
    const clipRatio = detectClipping(buffer);
    const visualLevel = rmsToLevel(rms);
    
    // Обновляем UI
    setLevel(visualLevel);
    setIsClipping(clipRatio > MAX_CLIP_RATIO);
    
    // Копим данные для текущего теста
    if (step === 'calibrating') {
      speakingTestRef.current.rmsSamples.push(rms);
      speakingTestRef.current.clipSamples.push(clipRatio);
    } else if (step === 'noise_test') {
      noiseTestRef.current.rmsSamples.push(rms);
    }
    
    // Запускаем следующий кадр
    animationFrameRef.current = requestAnimationFrame(analyzeSignal);
  }, [step]);

  // Запускаем анализ при входе в активные состояния
  useEffect(() => {
    if (step === 'calibrating' || step === 'noise_test') {
      animationFrameRef.current = requestAnimationFrame(analyzeSignal);
    }
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [step, analyzeSignal]);

  // === ТЕСТ "СКАЖИТЕ А-А-А" ===
  const startSpeakingTest = () => {
    speakingTestRef.current = { rmsSamples: [], clipSamples: [] };
    setCountdown(3);
    
    // Обратный отсчёт для пользователя
    let count = 3;
    const countdownInterval = setInterval(() => {
      count--;
      setCountdown(count);
      if (count <= 0) clearInterval(countdownInterval);
    }, 1000);
    
    // Через 3 секунды начинаем запись на SPEAKING_TEST_DURATION мс
    timerRef.current = setTimeout(() => {
      analyzeSpeakingResults();
    }, SPEAKING_TEST_DURATION + 3000);
  };

  const analyzeSpeakingResults = () => {
    const { rmsSamples, clipSamples } = speakingTestRef.current;
    
    if (rmsSamples.length === 0) {
      setStep('error');
      setErrorMessage('Не удалось получить аудиоданные. Попробуйте ещё раз.');
      return;
    }
    
    // Берём максимальные 50% RMS-значений (отсекаем тишину в начале/конце)
    const sorted = [...rmsSamples].sort((a, b) => b - a);
    const topHalf = sorted.slice(0, Math.ceil(sorted.length / 2));
    const avgRms = topHalf.reduce((a, b) => a + b, 0) / topHalf.length;
    
    // Средний процент клиппинга
    const avgClip = clipSamples.reduce((a, b) => a + b, 0) / clipSamples.length;
    
    console.log('[CALIBRATION] Speaking test:', { avgRms: avgRms.toFixed(4), avgClip: avgClip.toFixed(4) });
    
    // Проверка перегрузки
    if (avgClip > MAX_CLIP_RATIO) {
      setStep('error');
      setErrorMessage('Слишком громко! Сигнал перегружен. Отодвиньте микрофон и попробуйте снова.');
      cleanup();
      return;
    }
    
    // Проверка тихого сигнала
    if (avgRms < MIN_RMS) {
      setStep('error');
      setErrorMessage('Вас почти не слышно. Говорите громче или поднесите микрофон ближе.');
      cleanup();
      return;
    }
    
    // Всё ок — переходим к тесту шума
    setStep('noise_test');
    startNoiseTest();
  };

  // === ТЕСТ ШУМА (2 СЕКУНДЫ ТИШИНЫ) ===
  const startNoiseTest = () => {
    noiseTestRef.current = { rmsSamples: [] };
    setCountdown(2);
    
    let count = 2;
    const countdownInterval = setInterval(() => {
      count--;
      setCountdown(count);
      if (count <= 0) clearInterval(countdownInterval);
    }, 1000);
    
    timerRef.current = setTimeout(() => {
      analyzeNoiseResults();
    }, NOISE_TEST_DURATION + 2000);
  };

  const analyzeNoiseResults = () => {
    const { rmsSamples } = noiseTestRef.current;
    
    if (rmsSamples.length === 0) {
      setStep('error');
      setErrorMessage('Не удалось измерить фоновый шум.');
      return;
    }
    
    const avgNoise = rmsSamples.reduce((a, b) => a + b, 0) / rmsSamples.length;
    console.log('[CALIBRATION] Noise floor:', avgNoise.toFixed(4));
    
    if (avgNoise > NOISE_FLOOR_MAX) {
      setStep('error');
      setErrorMessage(
        'Фоновый шум слишком высокий. Закройте окно, выключите вентилятор ' +
        'или перейдите в более тихое место.'
      );
      cleanup();
      return;
    }
    
    // Всё прошло успешно!
    setStep('ready');
  };

  // === ПЕРЕХОД К ЭТАПУ 3 ===
  const handleProceedToRecording = () => {
    cleanup(); // Освобождаем микрофон — на Этапе 3 запросим заново для записи
    onComplete({
      ...userData,
      calibration: {
        passedAt: new Date().toISOString(),
      }
    });
  };

  // === ПОВТОРНАЯ ПОПЫТКА ===
  const handleRetry = () => {
    cleanup();
    setStep('idle');
    setErrorMessage('');
    setLevel(0);
    setIsClipping(false);
  };

  // === ВСПОМОГАТЕЛЬНАЯ ФУНКЦИЯ ===
  function formatAgeGroup(ageGroup) {
    const map = {
      'under_12': 'До 12 лет',
      '13_17': '13–17 лет',
      '18_35': '18–35 лет',
      '36_50': '36–50 лет',
      '50_plus': '50+ лет',
    };
    return map[ageGroup] || ageGroup;
  }

  // === РЕНДЕР В ЗАВИСИМОСТИ ОТ СОСТОЯНИЯ ===
  const renderContent = () => {
    switch (step) {
      case 'idle':
        return (
          <>
            <div className="calibration-icon">🎤</div>
            <h2>Проверка микрофона</h2>
            <p className="calibration-description">
              Перед тестом нам нужно убедиться, что микрофон работает корректно.
              Это займёт около 10 секунд.
            </p>
            <ul className="calibration-steps">
              <li>🔊 Попросим вас сказать "А-а-а"</li>
              <li>🤫 Измерим фоновый шум</li>
              <li>✅ Подготовим всё к записи</li>
            </ul>
            <button className="btn-primary" onClick={requestMicrophoneAccess}>
              Начать проверку
            </button>
          </>
        );

      case 'requesting':
        return (
          <>
            <div className="calibration-icon loading">⏳</div>
            <h2>Запрос доступа...</h2>
            <p className="calibration-description">
              Пожалуйста, разрешите использование микрофона в появившемся окне браузера.
            </p>
          </>
        );

      case 'calibrating':
        return (
          <>
            <h2>Скажите "А-а-а"</h2>
            <p className="calibration-description">
              Произнесите "А-а-а" обычным разговорным голосом.
              {countdown > 0 && <strong> Старт через {countdown}...</strong>}
            </p>
            <VUMeter level={level} isClipping={isClipping} />
            {isClipping && (
              <div className="calibration-warning">
                ⚠️ Перегрузка сигнала! Отодвиньте микрофон.
              </div>
            )}
          </>
        );

      case 'noise_test':
        return (
          <>
            <h2>Тишина, пожалуйста</h2>
            <p className="calibration-description">
              Сейчас измеряем фоновый шум. Не говорите и не двигайтесь.
              {countdown > 0 && <strong> Осталось {countdown} сек...</strong>}
            </p>
            <VUMeter level={level} isClipping={isClipping} />
          </>
        );

      case 'ready':
        return (
          <>
            <div className="calibration-icon success">✅</div>
            <h2>Всё готово!</h2>
            <p className="calibration-description">
              Микрофон настроен отлично. Теперь мы запишем ваш вокальный тест —
              короткое упражнение, чтобы определить тип голоса.
            </p>
            <div className="calibration-success-info">
              <div className="info-row">
                <span>Пол:</span>
                <strong>{userData.gender === 'male' ? 'Мужской' : 'Женский'}</strong>
              </div>
              {userData.ageGroup && (
                <div className="info-row">
                  <span>Возраст:</span>
                  <strong>{formatAgeGroup(userData.ageGroup)}</strong>
                </div>
              )}
            </div>
            <button className="btn-primary" onClick={handleProceedToRecording}>
              Перейти к вокальному тесту
            </button>
          </>
        );

      case 'error':
        return (
          <>
            <div className="calibration-icon error">⚠️</div>
            <h2>Проблема с настройкой</h2>
            <p className="calibration-description error-text">
              {errorMessage}
            </p>
            <button className="btn-primary" onClick={handleRetry}>
              Попробовать снова
            </button>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className="screen calibration-screen">
      {renderContent()}
    </div>
  );
}

export default CalibrationScreen;