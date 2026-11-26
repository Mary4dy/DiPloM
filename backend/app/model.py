"""
Загрузка обученной модели и выполнение инференса.
"""

import joblib
import numpy as np
from typing import Dict
from pathlib import Path

# Пути
MODEL_DIR = Path(__file__).parent.parent / 'models'
MODEL_PATH = MODEL_DIR / 'voice_model.pkl'
SCALER_PATH = MODEL_DIR / 'scaler.pkl'

# Классы модели (5 типов голоса)
VOICE_CLASSES = ['soprano', 'alto', 'tenor', 'baritone', 'bass']

# Перевод на русский
CLASS_NAMES_RU = {
    'soprano': 'Сопрано',
    'alto': 'Альт',
    'tenor': 'Тенор',
    'baritone': 'Баритон',
    'bass': 'Бас',
}


class VoiceClassifier:
    """Классификатор типа голоса."""

    def __init__(self):
        self.model = None
        self.scaler = None
        self._load_model()

    def _load_model(self):
        """Загружает модель и скалер из файлов."""
        if not MODEL_PATH.exists():
            print(f"Модель не найдена: {MODEL_PATH}")
            self.model = None
            self.scaler = None
            return

        self.model = joblib.load(MODEL_PATH)

        if SCALER_PATH.exists():
            self.scaler = joblib.load(SCALER_PATH)
        else:
            self.scaler = None

    def predict(self, features_vector, gender):
        """
        Предсказывает тип голоса с учётом пола пользователя.
        """
        if self.model is None:
            return {
                'error': 'Модель не обучена',
                'predicted_class': 'unknown',
                'predicted_class_ru': 'Неизвестно',
                'confidence': 0.0,
            }

        # Нормализация признаков
        if self.scaler:
            features_vector = self.scaler.transform(features_vector.reshape(1, -1))
        else:
            features_vector = features_vector.reshape(1, -1)

        # Получаем исходные вероятности
        probabilities = self.model.predict_proba(features_vector)[0].copy()

        # УЧЁТ ПОЛА: обнуляем физиологически невозможные классы
        if gender == 'female':
            probabilities[2] *= 0.01  # tenor
            probabilities[3] *= 0.01  # baritone
            probabilities[4] *= 0.01  # bass
        elif gender == 'male':
            probabilities[0] *= 0.01  # soprano
            probabilities[1] *= 0.01  # alto

        # Перенормировка (сумма = 1)
        total = probabilities.sum()
        if total > 0:
            probabilities = probabilities / total

        # Предсказание
        predicted_idx = int(np.argmax(probabilities))
        predicted_class = VOICE_CLASSES[predicted_idx]
        confidence = float(probabilities[predicted_idx])

        # Второй по вероятности класс
        sorted_indices = np.argsort(probabilities)[::-1]
        secondary_idx = int(sorted_indices[1]) if len(sorted_indices) > 1 else predicted_idx
        secondary_class = VOICE_CLASSES[secondary_idx]
        secondary_confidence = float(probabilities[secondary_idx])

        return {
            'predicted_class': predicted_class,
            'predicted_class_ru': CLASS_NAMES_RU[predicted_class],
            'confidence': confidence,
            'secondary_class': secondary_class,
            'secondary_class_ru': CLASS_NAMES_RU[secondary_class],
            'secondary_confidence': secondary_confidence,
            'probabilities': {
                VOICE_CLASSES[i]: float(probabilities[i])
                for i in range(len(VOICE_CLASSES))
            }
        }


# Глобальный экземпляр (загружается один раз при старте сервера)
classifier = VoiceClassifier()