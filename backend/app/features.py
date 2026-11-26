"""
Извлечение акустических признаков из аудиофайла.
Используется Librosa для анализа WAV-файлов.
"""

import numpy as np
import librosa
from typing import Dict, List


def extract_features(audio_path: str, sample_rate: int = 22050) -> Dict[str, np.ndarray]:
    """
    Извлекает акустические признаки из аудиофайла.
    
    Args:
        audio_path: путь к WAV-файлу
        sample_rate: целевая частота дискретизации
    
    Returns:
        Словарь с признаками:
        - mfcc_mean: средние MFCC-коэффициенты (13 значений)
        - mfcc_std: стандартное отклонение MFCC
        - f0_mean: средняя основная частота (Гц)
        - f0_std: стандартное отклонение F0
        - spectral_centroid_mean: средняя спектральная центроидность
        - spectral_rolloff_mean: средняя спектральная rolloff
    """
    # Загрузка аудио
    y, sr = librosa.load(audio_path, sr=sample_rate, mono=True)
    
    # 1. MFCC (Mel-frequency cepstral coefficients)
    # Главный "отпечаток пальца" тембра
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
    mfcc_mean = np.mean(mfcc, axis=1)
    mfcc_std = np.std(mfcc, axis=1)
    
    # 2. F0 (основная частота тона)
    # Определяет высоту голоса
    f0, voiced_flag, voiced_probs = librosa.pyin(
        y, 
        fmin=librosa.note_to_hz('C2'),  # ~65 Гц
        fmax=librosa.note_to_hz('C6'),  # ~1046 Гц
        sr=sr
    )
    # Убираем NaN значения (где голос не обнаружен)
    f0_clean = f0[~np.isnan(f0)]
    f0_mean = np.mean(f0_clean) if len(f0_clean) > 0 else 0.0
    f0_std = np.std(f0_clean) if len(f0_clean) > 0 else 0.0
    
    # 3. Spectral Centroid
    # Показатель "яркости" звука (у сопрано/теноров выше, чем у альтов/басов)
    spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)
    spectral_centroid_mean = np.mean(spectral_centroid)
    
    # 4. Spectral Rolloff
    # Частота, ниже которой сосредоточено 85% энергии спектра
    spectral_rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr)
    spectral_rolloff_mean = np.mean(spectral_rolloff)
    
    return {
        'mfcc_mean': mfcc_mean,
        'mfcc_std': mfcc_std,
        'f0_mean': f0_mean,
        'f0_std': f0_std,
        'spectral_centroid_mean': spectral_centroid_mean,
        'spectral_rolloff_mean': spectral_rolloff_mean,
    }


def features_to_vector(features: Dict[str, np.ndarray]) -> np.ndarray:
    """
    Преобразует словарь признаков в единый вектор для модели.
    """
    vector = np.concatenate([
        features['mfcc_mean'],           # 13 значений
        features['mfcc_std'],            # 13 значений
        [features['f0_mean']],           # 1 значение
        [features['f0_std']],            # 1 значение
        [features['spectral_centroid_mean']],  # 1 значение
        [features['spectral_rolloff_mean']],   # 1 значение
    ])
    return vector