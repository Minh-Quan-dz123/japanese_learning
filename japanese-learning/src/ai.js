// URL của backend FastAPI
const API_URL = "http://localhost:8000";

/**
 * Gửi ảnh dạng base64 lên server để AI nhận diện
 * @param {string} base64Image - Ảnh canvas dưới dạng base64
 * @returns {Promise<Object>} - Trả về kết quả dự đoán (top 5)
 */
export const predictCharacter = async (base64Image) => {
  try {
    const response = await fetch(`${API_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      // Gửi data dưới dạng JSON chứa base64 string
      body: JSON.stringify({ image: base64Image }),
    });

    if (!response.ok) {
      throw new Error("Lỗi kết nối tới AI Server");
    }

    return await response.json();
  } catch (error) {
    console.error("AI Error:", error);
    return null;
  }
};