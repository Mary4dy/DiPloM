import React, { useState, useRef, useEffect, useCallback } from 'react';
import KaraokeLyrics from './KaraokeLyrics';
import { convertToWav } from '../utils/wavEncoder';
import { calculateRMS } from '../utils/audioUtils';

const RECORDING_DURATION = 25;
const VOICE_ACTIVITY_THRESHOLD = 0.02;
const TARGET_SAMPLE_RATE = 22050;

function RecordingScreen({ onComplete, userData }) {
  const [step, setStep] = useState('ready');
  const [countdown, setCountdown] = useState(3);
  const [progress, setProgress] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const animationFrameRef = useRef(null);
  const timerRef = useRef(null);
  
  const recordingStartTimeRef = useRef(0);
  const activeSingingTimeRef = useRef(0);
  const lastFrameTimeRef = useRef(0);

  const cleanup = useCallback(() => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startRecording = async () => {
    setStep('countdown');
    setCountdown(3);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      streamRef.current = stream;
      
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.3;
      source.connect(analyser);
      analyserRef.current = analyser;
      
      const mimeType = getBestMimeType();
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      
      let count = 3;
      const countdownInterval = setInterval(() => {
        count--;
        setCountdown(count);
        if (count <= 0) {
          clearInterval(countdownInterval);
          mediaRecorder.start(100);
          recordingStartTimeRef.current = Date.now();
          activeSingingTimeRef.current = 0;
          lastFrameTimeRef.current = Date.now();
          setStep('recording');
          startAnalysisLoop();
          timerRef.current = setTimeout(() => stopRecording(), RECORDING_DURATION * 1000);
        }
      }, 1000);
    } catch (err) {
      console.error('[RECORDING] Ошибка:', err);
      setStep('error');
      setErrorMessage(`Не удалось начать запись: ${err.message}`);
    }
  };

  const startAnalysisLoop = () => {
    const analyze = () => {
      if (!analyserRef.current) return;
      const buffer = new Float32Array(analyserRef.current.fftSize);
      analyserRef.current.getFloatTimeDomainData(buffer);
      const rms = calculateRMS(buffer);
      const now = Date.now();
      const frameDelta = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      
      if (rms > VOICE_ACTIVITY_THRESHOLD) {
        activeSingingTimeRef.current += frameDelta;
      }
      
      const expectedSingingTime = RECORDING_DURATION * 0.8;
      const timeProgress = activeSingingTimeRef.current / expectedSingingTime;
      const realElapsed = (now - recordingStartTimeRef.current) / 1000;
      const realProgress = realElapsed / RECORDING_DURATION;
      const finalProgress = Math.min(1, timeProgress, realProgress * 1.2);
      
      setProgress(finalProgress);
      setElapsedTime(realElapsed);
      animationFrameRef.current = requestAnimationFrame(analyze);
    };
    animationFrameRef.current = requestAnimationFrame(analyze);
  };

  const stopRecording = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = async () => {
        setStep('processing');
        try {
          const blob = new Blob(chunksRef.current, { type: mediaRecorderRef.current.mimeType });
          console.log('[RECORDING] Raw blob size:', blob.size, 'bytes');
          const wavBlob = await convertToWav(blob, TARGET_SAMPLE_RATE);
          console.log('[RECORDING] WAV blob size:', wavBlob.size, 'bytes');
          setStep('done');
          onComplete({
            ...userData,
            audioBlob: wavBlob,
            recordingMeta: {
              duration: RECORDING_DURATION,
              sampleRate: TARGET_SAMPLE_RATE,
              recordedAt: new Date().toISOString(),
            }
          });
        } catch (err) {
          console.error('[RECORDING] Ошибка конвертации:', err);
          setStep('error');
          setErrorMessage(`Ошибка обработки аудио: ${err.message}`);
        }
        cleanup();
      };
      mediaRecorderRef.current.stop();
    }
  };

  const handleRetry = () => {
    cleanup();
    setStep('ready');
    setProgress(0);
    setElapsedTime(0);
    setErrorMessage('');
  };

  function getBestMimeType() {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg', 'audio/mp4'];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return '';
  }

  const renderContent = () => {
    switch (step) {
      case 'ready':
        return (
          <>
            <h2>Вокальный тест</h2>
            <p className="recording-description">
              Сейчас мы запишем первый куплет песни <strong>"Выйду ночью в поле с конём"</strong> группы Любэ.
            </p>
            <div className="recording-instructions">
              <div className="instruction-item">
                <span className="instruction-icon">🎵</span>
                <div>
                  <strong>Пойте естественно</strong>
                  <p>Не напрягайтесь, пойте в комфортном диапазоне</p>
                </div>
              </div>
              <div className="instruction-item">
                <span className="instruction-icon">📝</span>
                <div>
                  <strong>Следуйте за текстом</strong>
                  <p>Строки будут подсвечиваться по мере пения</p>
                </div>
              </div>
              <div className="instruction-item">
                <span className="instruction-icon">⏱️</span>
                <div>
                  <strong>Длительность ~25 секунд</strong>
                  <p>Запись остановится автоматически</p>
                </div>
              </div>
            </div>
            <KaraokeLyrics progress={0} />
            <button className="btn-primary" onClick={startRecording}>Начать запись</button>
          </>
        );

      case 'countdown':
        return (
          <>
            <h2>Приготовьтесь...</h2>
            <div className="countdown-display">{countdown}</div>
            <KaraokeLyrics progress={0} />
            <p className="recording-hint">Вдохните и начинайте петь после отсчёта</p>
          </>
        );

      case 'recording':
        return (
          <>
            <div className="recording-header">
              <div className="recording-indicator">
                <span className="recording-dot" />
                <span>Запись</span>
              </div>
              <div className="recording-timer">
                {Math.floor(elapsedTime)}с / {RECORDING_DURATION}с
              </div>
            </div>
            <div className="progress-bar-container">
              <div className="progress-bar-fill" style={{ width: `${progress * 100}%` }} />
            </div>
            <KaraokeLyrics progress={progress} />
            <button className="btn-secondary" onClick={stopRecording}>Завершить досрочно</button>
          </>
        );

      case 'processing':
        return (
          <>
            <div className="processing-icon">⚙️</div>
            <h2>Обработка записи...</h2>
            <p className="recording-description">Конвертируем аудио в стандартный формат для анализа</p>
            <div className="processing-spinner" />
          </>
        );

      case 'done':
        return (
          <>
            <div className="recording-icon success">✅</div>
            <h2>Запись завершена!</h2>
            <p className="recording-description">Отличный результат! Теперь отправим вашу запись на анализ.</p>
            <button className="btn-primary" onClick={() => {}}>Перейти к анализу</button>
          </>
        );

      case 'error':
        return (
          <>
            <div className="recording-icon error">⚠️</div>
            <h2>Ошибка записи</h2>
            <p className="recording-description error-text">{errorMessage}</p>
            <button className="btn-primary" onClick={handleRetry}>Попробовать снова</button>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className="screen recording-screen">
      {renderContent()}
    </div>
  );
}

export default RecordingScreen;