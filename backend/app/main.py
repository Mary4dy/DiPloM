"""
FastAPI приложение для классификации типа голоса.
Принимает WAV-файл и метаданные, возвращает результат анализа.
"""

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import tempfile
import os

from .features import extract_features, features_to_vector
from .model import classifier

app = FastAPI(
    title="Voice Type Classifier API",
    description="API для определения типа голоса на основе акустических признаков",
    version="1.0.0"
)

# CORS: разрешаем запросы с фронтенда (localhost:3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Проверка работоспособности API."""
    return {
        "message": "Voice Type Classifier API is running",
        "version": "1.0.0",
        "endpoints": {
            "POST /predict": "Классификация типа голоса"
        }
    }


@app.post("/predict")
async def predict_voice_type(
    audio: UploadFile = File(...),
    gender: str = Form(...),
    age_group: str = Form(None),
    singing_experience: str = Form(None)
):
    """
    Классифицирует тип голоса по загруженному аудиофайлу.
    
    Args:
        audio: WAV-файл с записью вокального теста
        gender: пол пользователя ('male' или 'female')
        age_group: возрастная группа (опционально)
        singing_experience: опыт пения (опционально)
    
    Returns:
        JSON с результатом классификации
    """
    # Проверка формата файла
    if not audio.filename.endswith('.wav'):
        raise HTTPException(
            status_code=400, 
            detail="Поддерживается только формат WAV"
        )
    
    # Сохраняем файл во временную папку
    with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as tmp_file:
        tmp_file.write(await audio.read())
        tmp_path = tmp_file.name
    
    try:
        # Извлечение признаков
        features = extract_features(tmp_path)
        features_vector = features_to_vector(features)
        
        # Классификация
        result = classifier.predict(features_vector, gender)
        
        # Добавляем метаданные пользователя
        result['user_metadata'] = {
            'gender': gender,
            'age_group': age_group,
            'singing_experience': singing_experience,
        }
        
        # Добавляем информацию о признаках (для отладки)
        result['features'] = {
            'f0_mean_hz': round(float(features['f0_mean']), 2),
            'f0_std_hz': round(float(features['f0_std']), 2),
            'spectral_centroid_hz': round(float(features['spectral_centroid_mean']), 2),
            'mfcc_count': len(features['mfcc_mean']),
        }
        
        return result
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка обработки аудио: {str(e)}"
        )
    
    finally:
        # Удаляем временный файл
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)