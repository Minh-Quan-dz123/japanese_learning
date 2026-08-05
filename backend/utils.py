import base64
import io
from PIL import Image
import numpy as np
import cv2

def preprocess_base64_image(base64_str: str) -> np.ndarray:
    """
    Chuyển đổi chuỗi base64 từ Canvas web thành mảng numpy (28x28 hoặc kích thước model yêu cầu)
    """
    # Xóa prefix "data:image/png;base64," nếu có
    if "," in base64_str:
        base64_str = base64_str.split(",")[1]
        
    image_data = base64.b64decode(base64_str)
    image = Image.open(io.BytesIO(image_data)).convert('L') # Convert sang Grayscale (trắng đen)
    
    # Chuyển thành numpy array
    img_array = np.array(image)
    
    # Tùy chỉnh: Resize về kích thước model (ví dụ: 64x64 cho CNN)
    img_resized = cv2.resize(img_array, (64, 64))
    
    # Invert màu (nếu model train trên nền đen chữ trắng, mà canvas web là nền trắng chữ đen)
    img_inverted = cv2.bitwise_not(img_resized)
    
    # Normalize (0 -> 1)
    img_normalized = img_inverted / 255.0
    
    # Thêm batch dimension -> shape (1, 64, 64, 1)
    img_ready = np.expand_dims(img_normalized, axis=(0, -1))
    
    return img_ready