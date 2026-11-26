from pathlib import Path

DATASET_DIR = Path(r'C:\Users\Azerty\Desktop\Diplom\Vocalis\DiPloM\VocalSet1-2\data_by_singer')

print(f"Проверяем: {DATASET_DIR}")
print(f"Существует: {DATASET_DIR.exists()}")
print()

speakers = [p for p in DATASET_DIR.iterdir() if p.is_dir()]
print(f"Найдено папок спикеров: {len(speakers)}")
print()

# Показываем первые 2 спикера с полной структурой
for speaker in speakers[:2]:
    print(f"📁 {speaker.name}/")
    
    # Уровень 1: тип упражнения (arpeggios, excerpts и т.д.)
    exercises = [p for p in speaker.iterdir() if p.is_dir()]
    print(f"   Упражнений: {len(exercises)}")
    
    for exercise in exercises:
        print(f"   📂 {exercise.name}/")
        
        # Уровень 2: техника пения
        techniques = [p for p in exercise.iterdir() if p.is_dir()]
        print(f"      Техник: {len(techniques)}")
        
        for tech in techniques[:2]:  # первые 2 техники
            print(f"      🎵 {tech.name}/")
            
            # Уровень 3: WAV файлы
            wavs = list(tech.glob('*.wav'))
            print(f"         WAV файлов: {len(wavs)}")
            if wavs:
                print(f"         Пример: {wavs[0].name}")
    print()

# Подсчёт всех файлов
total_wav = 0
total_speakers = 0
for speaker in speakers:
    if not speaker.is_dir():
        continue
    total_speakers += 1
    for exercise in speaker.iterdir():
        if not exercise.is_dir():
            continue
        for tech in exercise.iterdir():
            if not tech.is_dir():
                continue
            total_wav += len(list(tech.glob('*.wav')))

print(f"{'='*50}")
print(f"Всего спикеров: {total_speakers}")
print(f"Всего WAV файлов: {total_wav}")