from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from model import predict_image

from sqlalchemy import create_engine, Column, String, Integer
from sqlalchemy.orm import sessionmaker, Session, declarative_base
import json

app = FastAPI(title="Japanese AI & Learning Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# CẤU HÌNH DATABASE (SQLITE)
# ==========================================
SQLALCHEMY_DATABASE_URL = "sqlite:///./database.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base() # <-- Biến Base được định nghĩa ở đây

# Bảng Từ Vựng (Module 4) - ĐÃ CẬP NHẬT
class DBVocab(Base):
    __tablename__ = "vocab"
    id = Column(String, primary_key=True, index=True)
    word = Column(String, index=True)
    meanings = Column(String) # Lưu mảng dưới dạng chuỗi JSON
    notes = Column(String, nullable=True) # Thêm cột ghi chú
    difficulty = Column(Integer, default=0)
    created_at = Column(String)

# Bảng Câu Ngữ Pháp (Module 5)
class DBSentence(Base):
    __tablename__ = "sentences"
    id = Column(String, primary_key=True, index=True)
    original = Column(String)
    translation = Column(String)
    notes = Column(String)
    blocks = Column(String) # Sẽ lưu mảng dưới dạng chuỗi JSON
    difficulty = Column(Integer, default=0)
    created_at = Column(String)

Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==========================================
# SCHEMAS (PYDANTIC)
# ==========================================
class ImageData(BaseModel):
    image: str

# Schema cho Từ vựng - ĐÃ CẬP NHẬT
class VocabData(BaseModel):
    id: str
    word: str
    meanings: List[str] # Nhận danh sách các ý nghĩa
    notes: str = ""     # Thêm trường ghi chú
    difficulty: int
    createdAt: str

class SentenceData(BaseModel):
    id: str
    original: str
    translation: str
    notes: str
    blocks: List[str]
    difficulty: int
    createdAt: str

class DifficultyUpdate(BaseModel):
    difficulty: int

# ==========================================
# API AI NHẬN DIỆN
# ==========================================
@app.post("/predict")
async def predict_character_endpoint(data: ImageData):
    results = predict_image(data.image)
    return {"status": "success", "predictions": results}

# ==========================================
# API MODULE 4 (TỪ VỰNG) - ĐÃ CẬP NHẬT
# ==========================================
@app.get("/api/vocab")
def get_all_vocab(db: Session = Depends(get_db)):
    return [
        {
            "id": i.id, 
            "word": i.word, 
            "meanings": json.loads(i.meanings) if i.meanings else [], # Parse từ JSON string sang List
            "notes": i.notes,
            "difficulty": i.difficulty, 
            "createdAt": i.created_at
        } for i in db.query(DBVocab).all()
    ]

@app.post("/api/vocab")
def add_vocab(vocab: VocabData, db: Session = Depends(get_db)):
    db.add(DBVocab(
        id=vocab.id, 
        word=vocab.word, 
        meanings=json.dumps(vocab.meanings, ensure_ascii=False), # Chuyển List thành JSON string
        notes=vocab.notes,
        difficulty=vocab.difficulty, 
        created_at=vocab.createdAt
    ))
    db.commit()
    return {"message": "OK"}

@app.put("/api/vocab/{item_id}")
def update_vocab_diff(item_id: str, diff: DifficultyUpdate, db: Session = Depends(get_db)):
    item = db.query(DBVocab).filter(DBVocab.id == item_id).first()
    if item:
        item.difficulty = diff.difficulty
        db.commit()
    return {"message": "OK"}

@app.delete("/api/vocab/{item_id}")
def delete_vocab(item_id: str, db: Session = Depends(get_db)):
    item = db.query(DBVocab).filter(DBVocab.id == item_id).first()
    if item:
        db.delete(item)
        db.commit()
    return {"message": "OK"}

# ==========================================
# API MODULE 5 (CÂU NGỮ PHÁP)
# ==========================================
@app.get("/api/sentences")
def get_all_sentences(db: Session = Depends(get_db)):
    items = db.query(DBSentence).all()
    return [
        {
            "id": i.id, 
            "original": i.original, 
            "translation": i.translation, 
            "notes": i.notes,
            "blocks": json.loads(i.blocks), 
            "difficulty": i.difficulty, 
            "createdAt": i.created_at
        } for i in items
    ]

@app.post("/api/sentences")
def add_sentence(sent: SentenceData, db: Session = Depends(get_db)):
    db.add(DBSentence(
        id=sent.id, 
        original=sent.original, 
        translation=sent.translation, 
        notes=sent.notes,
        blocks=json.dumps(sent.blocks, ensure_ascii=False), 
        difficulty=sent.difficulty, 
        created_at=sent.createdAt
    ))
    db.commit()
    return {"message": "OK"}

@app.put("/api/sentences/{item_id}")
def update_sentence_diff(item_id: str, diff: DifficultyUpdate, db: Session = Depends(get_db)):
    item = db.query(DBSentence).filter(DBSentence.id == item_id).first()
    if item:
        item.difficulty = diff.difficulty
        db.commit()
    return {"message": "OK"}

@app.delete("/api/sentences/{item_id}")
def delete_sentence(item_id: str, db: Session = Depends(get_db)):
    item = db.query(DBSentence).filter(DBSentence.id == item_id).first()
    if item:
        db.delete(item)
        db.commit()
    return {"message": "OK"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)