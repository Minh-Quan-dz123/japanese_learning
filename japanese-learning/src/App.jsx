import { useState } from "react";
import Quiz from "./Quiz";
import WritingPractice from "./WritingPractice";
import WritingChallenge from "./WritingChallenge";

// 1. IMPORT 3 MODULE MỚI VÀO ĐÂY
import SmartVocab from "./Module4"; 
import SentenceBuilder from "./Module5";

function App() {
  const [currentView, setCurrentView] = useState("home");

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-10 font-sans">
      <div className="w-full max-w-2xl bg-white rounded-xl shadow-lg overflow-hidden">
        
        <header className="bg-red-600 text-white p-6 text-center relative">
          {currentView !== "home" && (
            <button 
              onClick={() => setCurrentView("home")}
              className="absolute left-4 top-1/2 -translate-y-1/2 bg-red-700 px-3 py-1 rounded hover:bg-red-800 transition"
            >
              ← Back
            </button>
          )}
          <h1 className="text-2xl font-bold">Japanese Learning Platform</h1>
        </header>

        <div className="p-6">
          {currentView === "home" && (
            <div className="flex flex-col gap-4">
              <p className="text-center text-gray-600 mb-4">
                Chọn chế độ học để bắt đầu hành trình chinh phục tiếng Nhật.
              </p>
              
              {/* CÁC MODULE CŨ */}
              <button onClick={() => setCurrentView("quiz")} className="w-full py-3 bg-blue-100 text-blue-800 font-semibold rounded-lg border-2 border-blue-200">
                📖 Module 1: Kana Quiz
              </button>
              <button onClick={() => setCurrentView("writing")} className="w-full py-3 bg-green-100 text-green-800 font-semibold rounded-lg border-2 border-green-200">
                ✍️ Module 2: Luyện viết AI
              </button>
              <button onClick={() => setCurrentView("challenge")} className="w-full py-3 bg-purple-100 text-purple-800 font-semibold rounded-lg border-2 border-purple-200">
                ⚔️ Module 3: Thử thách viết
              </button>

              <hr className="my-2 border-gray-200" />
              <h3 className="text-center font-bold text-gray-500">🔥 TÍNH NĂNG MỚI 🔥</h3>

              {/* 2. THÊM 3 NÚT BẤM CHO MODULE MỚI */}
              <button onClick={() => setCurrentView("module4")} className="w-full py-3 bg-orange-100 text-orange-800 font-semibold rounded-lg border-2 border-orange-200">
                🃏 Module 4: Trạm Từ Vựng (SRS)
              </button>
              <button onClick={() => setCurrentView("module5")} className="w-full py-3 bg-teal-100 text-teal-800 font-semibold rounded-lg border-2 border-teal-200">
                🧩 Module 5: Ghép Câu Ngữ Pháp
              </button>
              
            </div>
          )}

          {/* 3. HIỂN THỊ COMPONENT TƯƠNG ỨNG KHI ĐƯỢC CHỌN */}
          {currentView === "quiz" && <Quiz />}
          {currentView === "writing" && <WritingPractice />}
          {currentView === "challenge" && <WritingChallenge />}
          
          {currentView === "module4" && <SmartVocab />}
          {currentView === "module5" && <SentenceBuilder />}
        </div>
      </div>
    </div>
  );
}

export default App;