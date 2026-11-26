"""
Скрипт обучения модели классификации типа голоса.
Использует датасет VocalSet (20 спикеров, 3613 файлов).

Структура датасета:
    data_by_singer/
    ├── female1/
    │   ├── arpeggios/
    │   │   ├── belt/
    │   │   │   └── f1_arpeggios_belt_c_a.wav
    │   │   └── breathy/
    │   ├── excerpts/
    │   ├── long_tones/
    │   └── scales/
    └── male1/
        └── ...

Запуск:
    python train_model.py
"""

import os
import numpy as np
import librosa
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix
import joblib
from pathlib import Path

# Пути
DATASET_DIR = Path(__file__).parent.parent / 'VocalSet1-2' / 'data_by_singer'
MODEL_DIR = Path(__file__).parent / 'models'
MODEL_PATH = MODEL_DIR / 'voice_model.pkl'
SCALER_PATH = MODEL_DIR / 'scaler.pkl'

# Маппинг 20 спикеров на типы голоса
SPEAKER_TO_CLASS = {
    # Женские голоса (10 спикеров)
    'female1': 'soprano',
    'female2': 'soprano',
    'female3': 'soprano',
    'female4': 'alto',
    'female5': 'alto',
    'female6': 'alto',
    'female7': 'soprano',
    'female8': 'alto',
    'female9': 'soprano',
    'female10': 'alto',
    
    # Мужские голоса (10 спикеров)
    'male1': 'tenor',
    'male2': 'tenor',
    'male3': 'tenor',
    'male4': 'baritone',
    'male5': 'baritone',
    'male6': 'baritone',
    'male7': 'bass',
    'male8': 'bass',
    'male9': 'tenor',
    'male10': 'bass',
}

VOICE_CLASSES = ['soprano', 'alto', 'tenor', 'baritone', 'bass']

# Используем все типы упражнений
VALID_EXERCISES = {'arpeggios', 'excerpts', 'long_tones', 'scales'}

# Исключаем только разговорную речь и нестандартные техники
EXCLUDED_TECHNIQUES = {'spoken', 'vocal_fry'}


def extract_features_from_file(audio_path: str, sample_rate: int = 22050) -> np.ndarray:
    """Извлекает признаки из одного аудиофайла."""
    try:
        y, sr = librosa.load(audio_path, sr=sample_rate, mono=True, duration=5.0)
        
        if len(y) < sample_rate:
            return None
        
        # MFCC (13 коэффициентов)
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        mfcc_mean = np.mean(mfcc, axis=1)
        mfcc_std = np.std(mfcc, axis=1)
        
        # F0 (основная частота)
        f0, _, _ = librosa.pyin(
            y,
            fmin=librosa.note_to_hz('C2'),
            fmax=librosa.note_to_hz('C6'),
            sr=sr
        )
        f0_clean = f0[~np.isnan(f0)]
        f0_mean = np.mean(f0_clean) if len(f0_clean) > 0 else 0.0
        f0_std = np.std(f0_clean) if len(f0_clean) > 0 else 0.0
        
        # Spectral features
        spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)
        spectral_centroid_mean = np.mean(spectral_centroid)
        
        spectral_rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr)
        spectral_rolloff_mean = np.mean(spectral_rolloff)
        
        # Объединяем в вектор (30 признаков)
        vector = np.concatenate([
            mfcc_mean,           # 13
            mfcc_std,            # 13
            [f0_mean, f0_std, spectral_centroid_mean, spectral_rolloff_mean]  # 4
        ])
        
        return vector
    
    except Exception as e:
        return None


def load_dataset():
    """Загружает датасет VocalSet (трёхуровневая структура)."""
    print(f"Загрузка датасета из: {DATASET_DIR}")
    
    if not DATASET_DIR.exists():
        print(f"ОШИБКА: папка не найдена: {DATASET_DIR}")
        return None, None
    
    features = []
    labels = []
    file_count = 0
    error_count = 0
    skipped_speakers = set()
    
    for speaker_folder in DATASET_DIR.iterdir():
        if not speaker_folder.is_dir():
            continue
        
        speaker_name = speaker_folder.name
        
        # Пропускаем системные папки
        if speaker_name.startswith('_') or speaker_name.startswith('.'):
            continue
        
        if speaker_name not in SPEAKER_TO_CLASS:
            if speaker_name not in skipped_speakers:
                print(f"  ⚠️  Пропущен спикер: {speaker_name}")
                skipped_speakers.add(speaker_name)
            continue
        
        label = SPEAKER_TO_CLASS[speaker_name]
        
        # Уровень 1: тип упражнения
        for exercise_folder in speaker_folder.iterdir():
            if not exercise_folder.is_dir():
                continue
            
            exercise_name = exercise_folder.name
            
            if exercise_name not in VALID_EXERCISES:
                continue
            
            # Уровень 2: техника пения
            for technique_folder in exercise_folder.iterdir():
                if not technique_folder.is_dir():
                    continue
                
                technique_name = technique_folder.name
                
                if technique_name in EXCLUDED_TECHNIQUES:
                    continue
                
                # Уровень 3: WAV файлы
                for wav_file in technique_folder.glob('*.wav'):
                    feature_vector = extract_features_from_file(str(wav_file))
                    
                    if feature_vector is not None:
                        features.append(feature_vector)
                        labels.append(label)
                        file_count += 1
                    else:
                        error_count += 1
                    
                    if file_count % 100 == 0:
                        print(f"  Обработано: {file_count} файлов (ошибок: {error_count})")
    
    print(f"\nВсего обработано: {file_count} файлов")
    print(f"Ошибок: {error_count}")
    
    if len(features) == 0:
        return None, None
    
    return np.array(features), np.array(labels)


def train_model():
    """Обучает модель и сохраняет её."""
    X, y = load_dataset()
    
    if X is None or len(X) == 0:
        print("Ошибка: не удалось загрузить данные.")
        return
    
    print(f"\nРазмер датасета: {X.shape[0]} примеров, {X.shape[1]} признаков")
    print(f"Распределение классов:")
    for cls in VOICE_CLASSES:
        count = np.sum(y == cls)
        print(f"  {cls}: {count}")
    
    # Разделение на train/test
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    
    print(f"\nTrain: {len(X_train)}, Test: {len(X_test)}")
    
    # Нормализация
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    # Обучение
    print("\nОбучение модели Random Forest...")
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=10,
        random_state=42,
        class_weight='balanced',
        n_jobs=-1
    )
    model.fit(X_train_scaled, y_train)
    
    # Оценка
    y_pred = model.predict(X_test_scaled)
    
    print("\n" + "="*60)
    print("Classification Report:")
    print("="*60)
    print(classification_report(y_test, y_pred, target_names=VOICE_CLASSES))
    
    print("Confusion Matrix:")
    print(confusion_matrix(y_test, y_pred, labels=VOICE_CLASSES))
    
    # Сохранение
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)
    
    print(f"\n✅ Модель сохранена: {MODEL_PATH}")
    print(f"✅ Скалер сохранён: {SCALER_PATH}")
    print(f"✅ Готово! Можно запускать сервер.")


if __name__ == '__main__':
    train_model()