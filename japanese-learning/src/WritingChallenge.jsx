import { useState, useRef, useEffect } from "react";
import { kanaData } from "./data";
import { predictCharacter } from "./ai";
import { playSound } from "./sound";

export default function WritingChallenge() {
  const [isStarted, setIsStarted] = useState(false);
  const [targetMode, setTargetMode] = useState("hiragana"); 
  
  const [selectionMode, setSelectionMode] = useState("all");
  const [selectedChars, setSelectedChars] = useState(kanaData.map(k => k.romaji));
  const [totalQuestions, setTotalQuestions] = useState(10);

  const [questionList, setQuestionList] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState({}); 
  
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false); 

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.strokeStyle = "black";
    }
  };

  useEffect(() => {
    if (isStarted) initCanvas();
  }, [isStarted, currentIndex]); 

  const toggleChar = (romaji) => {
    setSelectedChars(prev => prev.includes(romaji) ? prev.filter(c => c !== romaji) : [...prev, romaji]);
  };

  const startChallenge = () => {
    if (selectionMode === "custom" && selectedChars.length === 0) {
      alert("Vui lòng chọn ít nhất 1 chữ cái!");
      return;
    }
    const activeData = selectionMode === "all" ? [...kanaData] : kanaData.filter(k => selectedChars.includes(k.romaji));
    const shuffled = activeData.sort(() => 0.5 - Math.random());
    setQuestionList(shuffled.slice(0, Math.min(totalQuestions, activeData.length)));
    
    setResults({});
    setCurrentIndex(0);
    setIsStarted(true);
  };

  // --- CÁC HÀM VẼ CANVAS ---
  const startDrawing = (e) => {
    const qResult = results[currentIndex];
    if (qResult && (qResult.status === 'correct' || qResult.attempts >= 2)) return;
    if (isProcessing) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  // --- KIỂM TRA ĐÁP ÁN (GỌI AI & PHÁT ÂM THANH) ---
  const checkAnswer = async () => {
    const currentQ = questionList[currentIndex];
    const targetChar = targetMode === "hiragana" ? currentQ.hiragana : currentQ.katakana;
    const qResult = results[currentIndex] || { attempts: 0, status: 'pending' };

    setIsProcessing(true);
    const base64Image = canvasRef.current.toDataURL("image/png");
    
    const aiResult = await predictCharacter(base64Image);
    setIsProcessing(false);

    if (aiResult && aiResult.predictions && aiResult.predictions.length > 0) {
      const recognized = aiResult.predictions[0].char;
      
      if (recognized === targetChar) {
        playSound('correct'); 
        setResults(prev => ({ ...prev, [currentIndex]: { status: 'correct', attempts: qResult.attempts + 1, aiChar: recognized } }));
      } else {
        playSound('wrong'); 
        const newAttempts = qResult.attempts + 1;
        if (newAttempts >= 2) {
          setResults(prev => ({ ...prev, [currentIndex]: { status: 'wrong_final', attempts: newAttempts, aiChar: recognized } }));
        } else {
          setResults(prev => ({ ...prev, [currentIndex]: { status: 'wrong_retry', attempts: newAttempts, aiChar: recognized } }));
        }
      }
    } else {
      alert("Lỗi kết nối đến AI Server!");
    }
  };

  const currentScore = Object.values(results).filter(r => r.status === 'correct').length;

  // --- GIAO DIỆN LÀM BÀI ---
  if (isStarted) {
    const currentQ = questionList[currentIndex];
    const targetChar = targetMode === "hiragana" ? currentQ.hiragana : currentQ.katakana;
    const qResult = results[currentIndex];
    const isLocked = qResult && (qResult.status === 'correct' || qResult.status === 'wrong_final');

    return (
      <div>
        <div className="flex justify-between items-center mb-4 text-gray-700 font-bold">
          <p>Score: <span className="text-green-600">{currentScore}</span> / {questionList.length}</p>
          <p>Câu {currentIndex + 1}</p>
        </div>

        <div className="bg-gray-100 p-4 rounded-lg text-center mb-4 border">
          <p className="text-gray-500 mb-1">Hãy viết chữ {targetMode === "hiragana" ? "Hiragana" : "Katakana"} của:</p>
          <p className="text-5xl font-black text-blue-700">{currentQ.romaji}</p>
        </div>

        {/* Khung Canvas */}
        <div className="relative border-4 rounded-lg overflow-hidden bg-white mx-auto touch-none" style={{ maxWidth: '400px' }}>
          <canvas
            ref={canvasRef}
            width={400}
            height={300}
            className={`w-full ${isLocked ? 'cursor-not-allowed opacity-70' : 'cursor-crosshair'}`}
            onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseOut={stopDrawing}
          />
          {!isLocked && (
            <button onClick={initCanvas} className="absolute top-2 right-2 bg-gray-200 px-3 py-1 rounded text-sm hover:bg-gray-300">
              🧹 Xóa
            </button>
          )}
          
          {isProcessing && (
             <div className="absolute inset-0 bg-white/70 flex items-center justify-center font-bold text-gray-600">
               Đang chấm điểm...
             </div>
          )}
        </div>

        {/* Hiển thị Kết quả AI - ĐÃ CẢI TIẾN HIỂN THỊ ĐÁP ÁN KHI SAI */}
        <div className="mt-4 flex flex-col items-center justify-center text-center px-4 w-full">
          {qResult && qResult.status === 'correct' && (
            <div className="h-20 flex items-center">
              <p className="text-green-600 font-bold text-lg">✅ Chính xác! AI đọc được chữ "{qResult.aiChar}"</p>
            </div>
          )}
          {qResult && qResult.status === 'wrong_retry' && (
            <div className="h-20 flex items-center">
              <p className="text-red-500 font-bold text-sm">❌ AI đọc thành "{qResult.aiChar}". Bạn được xóa vẽ lại 1 lần!</p>
            </div>
          )}
          {qResult && qResult.status === 'wrong_final' && (
            <div className="bg-red-50 border-2 border-red-200 p-4 rounded-xl mt-2 w-full max-w-sm mx-auto shadow-sm">
              <p className="text-red-600 font-bold mb-2">❌ Sai! AI nhận diện nét vẽ của bạn là "{qResult.aiChar}"</p>
              <p className="text-gray-700 font-medium">Đáp án đúng phải là:</p>
              <div className="flex justify-center mt-3">
                {/* HIỂN THỊ ĐÁP ÁN ĐÚNG TO ĐÙNG */}
                <p className="text-8xl font-black text-red-500 bg-white p-4 rounded-lg border-2 border-red-100 shadow-inner">
                  {targetChar}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* NÚT ĐIỀU HƯỚNG */}
        <div className="flex justify-between items-center mt-4">
          <button 
            disabled={currentIndex === 0} 
            onClick={() => {
              playSound('click'); 
              setCurrentIndex(prev => prev - 1);
            }}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 font-bold"
          >
            ← Câu trước
          </button>
          
          {!isLocked && (
            <button 
              onClick={checkAnswer} disabled={isProcessing}
              className="px-6 py-2 bg-purple-600 text-white rounded font-bold hover:bg-purple-700 disabled:opacity-50 shadow-md"
            >
              Kiểm tra
            </button>
          )}

          <button 
            disabled={currentIndex === questionList.length - 1} 
            onClick={() => {
              playSound('click'); 
              setCurrentIndex(prev => prev + 1);
            }}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 font-bold"
          >
            Câu tiếp →
          </button>
        </div>
      </div>
    );
  }

  // --- GIAO DIỆN CÀI ĐẶT BAN ĐẦU ---
  return (
    <div className="space-y-6">
      <div className="bg-purple-50 p-4 border border-purple-200 rounded text-purple-800 text-sm">
        Đây là chế độ nâng cao. Bạn sẽ nhìn chữ Romaji và phải <b>tự tay viết</b> chữ Nhật lên bảng. Hệ thống AI sẽ chấm điểm nét viết của bạn!
      </div>

      <div>
        <label className="block font-bold mb-2">Loại chữ cần viết</label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input type="radio" checked={targetMode === "hiragana"} onChange={() => setTargetMode("hiragana")} /> Hiragana
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={targetMode === "katakana"} onChange={() => setTargetMode("katakana")} /> Katakana
          </label>
        </div>
      </div>

      <div className="border p-4 rounded bg-gray-50">
        <label className="block font-bold mb-2">Phạm vi kiểm tra</label>
        <div className="flex gap-4 mb-4">
          <label className="flex items-center gap-2">
            <input type="radio" checked={selectionMode === "all"} onChange={() => setSelectionMode("all")} /> Tất cả {kanaData.length} chữ
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={selectionMode === "custom"} onChange={() => setSelectionMode("custom")} /> Tự chọn từ ({selectedChars.length} chữ)
          </label>
        </div>

        {selectionMode === "custom" && (
          <div className="bg-white p-3 border rounded h-48 overflow-y-auto">
            <div className="flex gap-2 mb-3">
              <button onClick={() => setSelectedChars(kanaData.map(k=>k.romaji))} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Chọn hết</button>
              <button onClick={() => setSelectedChars([])} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">Bỏ chọn hết</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {kanaData.map(k => (
                <button key={k.romaji} onClick={() => toggleChar(k.romaji)}
                  className={`px-3 py-1 border rounded text-sm transition-colors ${selectedChars.includes(k.romaji) ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                  {k.hiragana} / {k.katakana} ({k.romaji})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="block font-bold mb-2">Số lượng câu thử thách</label>
        <input type="number" value={totalQuestions} onChange={(e) => setTotalQuestions(Number(e.target.value))} className="w-full border rounded p-2" min="1" />
      </div>

      <button onClick={startChallenge} className="w-full bg-purple-600 text-white font-bold py-3 rounded-lg hover:bg-purple-700 shadow-lg">
        Vào phòng thi 🚀
      </button>
    </div>
  );
}