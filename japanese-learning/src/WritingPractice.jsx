import { useRef, useState, useEffect } from "react";
import { predictCharacter } from "./ai";

export default function WritingPractice() {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [mode, setMode] = useState("hiragana");
  const [delay, setDelay] = useState(2); // Số giây đợi AI nhận diện
  const [predictions, setPredictions] = useState(null);
  
  // Lưu timer để xử lý auto-submit
  const timerRef = useRef(null);

  // Cài đặt context cho canvas khi render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      // Background trắng để AI dễ đọc (nếu để trong suốt AI có thể lỗi màu đen)
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.strokeStyle = "black";
    }
  }, []);

  // Các hàm vẽ Canvas
  // --- BẮT ĐẦU VẼ ---
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    
    // Tính tỉ lệ co giãn giữa kích thước gốc (width/height) và kích thước CSS (rect.width/rect.height)
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Tọa độ đã được chuẩn hóa không bị lệch
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);

    if (timerRef.current) clearTimeout(timerRef.current);
  };

  // --- ĐANG VẼ ---
  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    
    // Tính tỉ lệ co giãn
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Tọa độ đã được chuẩn hóa không bị lệch
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.lineTo(x, y);
    ctx.stroke();
  };
  
  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    // Khi dừng vẽ, bắt đầu đếm ngược thời gian Delay để gửi AI
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      submitToAI();
    }, delay * 1000);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setPredictions(null);
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  const submitToAI = async () => {
    const canvas = canvasRef.current;
    // Chuyển canvas thành base64 (định dạng PNG)
    const base64Image = canvas.toDataURL("image/png");
    
    // Đang tải...
    setPredictions([{ char: "...", romaji: "Đang phân tích...", confidence: 0 }]);
    
    // Gọi hàm bên ai.js
    const result = await predictCharacter(base64Image);
    if (result && result.predictions) {
      setPredictions(result.predictions);
    } else {
      setPredictions([{ char: "❌", romaji: "Lỗi kết nối", confidence: 0 }]);
    }
  };

  return (
    <div>
      {/* Cài đặt */}
      <div className="flex justify-between items-center mb-4">
        <div className="flex gap-4">
          <label className="flex items-center gap-1">
            <input type="radio" checked={mode === "hiragana"} onChange={() => setMode("hiragana")} /> Hiragana
          </label>
          <label className="flex items-center gap-1">
            <input type="radio" checked={mode === "katakana"} onChange={() => setMode("katakana")} /> Katakana
          </label>
        </div>
        <div className="flex items-center gap-2">
          <span>Delay:</span>
          <input 
            type="number" value={delay} onChange={e => setDelay(Number(e.target.value))} 
            className="w-16 border rounded p-1 text-center" min="1" max="5" 
          /> s
        </div>
      </div>

      {/* Khu vực vẽ */}
      <div className="border-4 border-gray-300 rounded-lg overflow-hidden bg-white mb-4 relative touch-none">
        <canvas
          ref={canvasRef}
          width={400}
          height={300}
          className="w-full cursor-crosshair"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
        />
        <button 
          onClick={clearCanvas}
          className="absolute top-2 right-2 bg-gray-200 px-3 py-1 rounded text-sm hover:bg-gray-300"
        >
          🧹 Clear
        </button>
      </div>

      {/* Hiển thị kết quả AI và chữ mẫu chuẩn so sánh */}
      {predictions && (
        <div className="bg-green-50 border border-green-200 rounded p-4 flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <h3 className="font-bold text-green-800 mb-2">Dự đoán của AI</h3>
            <ul className="space-y-2">
              {predictions.map((p, idx) => (
                <li key={idx} className={`flex justify-between ${idx === 0 ? 'text-xl font-bold text-green-700' : 'text-gray-600'}`}>
                  <span>{idx + 1}. {p.char} ({p.romaji})</span>
                  <span>{p.confidence.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </div>
          
          {/* HIỂN THỊ CHỮ MẪU CHUẨN SO SÁNH */}
          {predictions[0] && predictions[0].char !== "..." && predictions[0].char !== "❌" && (
            <div className="flex flex-col items-center justify-center sm:border-l-2 border-green-200 sm:pl-6 pt-4 sm:pt-0">
              <p className="text-xs text-green-700 font-semibold mb-2 uppercase tracking-wide">Chữ mẫu chuẩn</p>
              <div className="bg-white px-6 py-4 rounded-xl border border-green-100 shadow-sm">
                <span className="text-7xl font-black text-gray-800">{predictions[0].char}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}