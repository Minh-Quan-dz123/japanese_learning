import base64
import io
from PIL import Image
from manga_ocr import MangaOcr
import pykakasi

print("Đang khởi động AI Manga-OCR (Lần đầu chạy sẽ tải model ~400MB, vui lòng đợi)...")
# Khởi tạo AI nhận diện chữ
mocr = MangaOcr()

# Khởi tạo công cụ chuyển đổi Kana -> Romaji
kks = pykakasi.kakasi()

def predict_image(base64_str: str):
    try:
        # 1. Tách chuỗi base64 và chuyển thành ảnh thật
        if "," in base64_str:
            base64_str = base64_str.split(",")[1]
            
        image_data = base64.b64decode(base64_str)
        # Manga-OCR nhận trực tiếp ảnh PIL (Nền trắng, nét đen là chuẩn nhất)
        img = Image.open(io.BytesIO(image_data)).convert('RGB')
        
        # 2. Gọi AI nhận diện
        recognized_text = mocr(img)
        
        if not recognized_text:
            return [{"char": "🤔", "romaji": "Không nhận diện được", "confidence": 0}]
            
        # Lấy ký tự đầu tiên (phòng trường hợp AI đọc ra nhiều chữ do nét vẽ lộn xộn)
        char = recognized_text[0]
        
        # 3. Dịch chữ đó sang Romaji
        result_kakasi = kks.convert(char)
        romaji = result_kakasi[0]['hepburn'] if result_kakasi else "unknown"
        
        # 4. Trả kết quả về Frontend
        # (Vì manga-ocr chỉ trả về kết quả tốt nhất chứ không trả về Top 5 như mock data cũ, 
        # nên ta sẽ trả về 1 kết quả duy nhất với độ tự tin 99%)
        return [
            {
                "char": char,
                "romaji": romaji,
                "confidence": 99.0
            }
        ]
        
    except Exception as e:
        print(f"Lỗi AI: {e}")
        return [{"char": "❌", "romaji": "Lỗi xử lý", "confidence": 0}]