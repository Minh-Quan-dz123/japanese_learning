import { useState, useEffect } from "react";
import { kanaData } from "./data";
import { playSound } from "./sound";

export default function Quiz() {
  const [isStarted, setIsStarted] = useState(false);
  const [mode, setMode] = useState("hiragana"); 
  const [lesson, setLesson] = useState("kana-romaji"); 
  
  const [selectionMode, setSelectionMode] = useState("all"); 
  const [selectedChars, setSelectedChars] = useState(kanaData.map(k => k.romaji)); 

  const [timePerQuestion, setTimePerQuestion] = useState(5);
  const [totalQuestions, setTotalQuestions] = useState(10);

  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [questionList, setQuestionList] = useState([]);
  const [isFinished, setIsFinished] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0); 
  const [buttonStatus, setButtonStatus] = useState({}); 
  const [isTransitioning, setIsTransitioning] = useState(false); 

  const toggleChar = (romaji) => {
    setSelectedChars(prev => 
      prev.includes(romaji) ? prev.filter(c => c !== romaji) : [...prev, romaji]
    );
  };

  const startQuiz = () => {
    if (selectionMode === "custom" && selectedChars.length === 0) {
      alert("Vui lòng chọn ít nhất 1 chữ cái để kiểm tra!");
      return;
    }

    const activeData = selectionMode === "all" 
      ? [...kanaData] 
      : kanaData.filter(k => selectedChars.includes(k.romaji));

    const shuffledData = activeData.sort(() => 0.5 - Math.random());
    const list = shuffledData.slice(0, Math.min(totalQuestions, activeData.length));
    
    setQuestionList(list);
    setTotalQuestions(list.length); 
    setScore(0);
    setCurrentQuestionIdx(0);
    setTimeLeft(timePerQuestion);
    setWrongAttempts(0);
    setButtonStatus({});
    setIsTransitioning(false);
    setIsStarted(true);
    setIsFinished(false);
  };

  useEffect(() => {
    if (!isStarted || isFinished || isTransitioning) return;
    if (timeLeft === 0) {
      handleNextQuestion(); 
      return;
    }
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, isStarted, isFinished, isTransitioning]);

  const handleAnswer = (selectedAns) => {
    if (isTransitioning || buttonStatus[selectedAns] === 'wrong') return;

    const currentQ = questionList[currentQuestionIdx];
    let isCorrect = false;

    if (lesson === "kana-romaji" && selectedAns === currentQ.romaji) isCorrect = true;
    if (lesson === "romaji-kana") {
      if (selectedAns === currentQ.hiragana || selectedAns === currentQ.katakana) isCorrect = true;
    }

    if (isCorrect) {
      playSound('correct'); 
      setButtonStatus(prev => ({ ...prev, [selectedAns]: 'correct' }));
      setScore(score + 1);
      setIsTransitioning(true); 
      setTimeout(() => handleNextQuestion(), 800);
    } else {
      playSound('wrong'); 
      
      // XÁC ĐỊNH ĐÁP ÁN ĐÚNG ĐỂ HIỂN THỊ
      const correctBtnText = lesson === "kana-romaji" 
        ? currentQ.romaji 
        : (mode === "hiragana" || mode === "mix" ? currentQ.hiragana : currentQ.katakana);

      if (wrongAttempts === 0) {
        setWrongAttempts(1);
        setButtonStatus(prev => ({ ...prev, [selectedAns]: 'wrong' }));
      } else {
        // HẾT LƯỢT THỬ: Hiện đáp án đúng và chuyển câu
        setButtonStatus(prev => ({ 
          ...prev, 
          [selectedAns]: 'wrong',
          [correctBtnText]: 'show-correct' // Đánh dấu đáp án đúng
        }));
        setIsTransitioning(true);
        // Tăng thời gian chờ lên 1.5s để người dùng kịp nhìn đáp án
        setTimeout(() => handleNextQuestion(), 10000);
      }
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIdx + 1 >= questionList.length) {
      setIsFinished(true);
    } else {
      setCurrentQuestionIdx(prev => prev + 1);
      setTimeLeft(timePerQuestion); 
      setWrongAttempts(0); 
      setButtonStatus({}); 
      setIsTransitioning(false); 
    }
  };

  if (isFinished) {
    return (
      <div className="text-center py-10">
        <h2 className="text-3xl font-bold text-gray-800 mb-4">Hoàn thành!</h2>
        <p className="text-xl mb-2">Điểm của bạn: <span className="font-bold text-red-600">{score} / {totalQuestions}</span></p>
        <button onClick={() => setIsStarted(false)} className="bg-blue-600 text-white px-6 py-2 rounded-lg mt-4">
          Làm lại bài khác
        </button>
      </div>
    );
  }

  if (isStarted) {
    const currentQ = questionList[currentQuestionIdx];
    let displayChar = lesson === "kana-romaji" 
      ? (mode === "hiragana" ? currentQ.hiragana : (mode === "katakana" ? currentQ.katakana : (Math.random() > 0.5 ? currentQ.hiragana : currentQ.katakana)))
      : currentQ.romaji;

    return (
      <div>
        <div className="flex justify-between font-semibold text-gray-600 mb-4">
          <p>Score: {score}</p>
          <p>Question: {currentQuestionIdx + 1} / {totalQuestions}</p>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5 mb-8">
          <div className={`h-2.5 rounded-full ${timeLeft <= 2 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${(timeLeft / timePerQuestion) * 100}%` }}></div>
        </div>
        <div className="text-center mb-10 h-24 flex items-center justify-center">
          <p className="text-7xl font-bold text-gray-800">{displayChar}</p>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {kanaData.map((item, idx) => {
            const btnText = lesson === "kana-romaji" ? item.romaji : (mode === "hiragana" || mode === "mix" ? item.hiragana : item.katakana);
            let btnClass = "py-3 rounded border text-lg font-medium transition duration-200 ";
            
            // XỬ LÝ MÀU SẮC ĐÁP ÁN
            if (buttonStatus[btnText] === 'correct') btnClass += "bg-green-500 text-white transform scale-105";
            else if (buttonStatus[btnText] === 'show-correct') btnClass += "bg-blue-500 text-white transform scale-105 ring-4 ring-blue-300"; // Hiện màu xanh dương cho đáp án đúng bị bỏ lỡ
            else if (buttonStatus[btnText] === 'wrong') btnClass += "bg-red-500 text-white opacity-60";
            else btnClass += "bg-gray-100 hover:bg-gray-200 text-gray-800";

            return <button key={idx} onClick={() => handleAnswer(btnText)} className={btnClass} disabled={isTransitioning}>{btnText}</button>;
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* (Phần cài đặt giao diện bên ngoài giữ nguyên như mã cũ) */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block font-bold mb-2">Mode (Chế độ chữ)</label>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="w-full border p-2 rounded">
            <option value="hiragana">Hiragana</option>
            <option value="katakana">Katakana</option>
            <option value="mix">Mix</option>
          </select>
        </div>
        <div>
          <label className="block font-bold mb-2">Lesson</label>
          <select value={lesson} onChange={(e) => setLesson(e.target.value)} className="w-full border p-2 rounded">
            <option value="kana-romaji">Kana → Romaji</option>
            <option value="romaji-kana">Romaji → Kana</option>
          </select>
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
                <button 
                  key={k.romaji} 
                  onClick={() => toggleChar(k.romaji)}
                  className={`px-3 py-1 border rounded text-sm transition-colors ${selectedChars.includes(k.romaji) ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  {k.hiragana} / {k.katakana} ({k.romaji})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block font-bold mb-2">Time / Question (s)</label>
          <input type="number" value={timePerQuestion} onChange={(e) => setTimePerQuestion(Number(e.target.value))} className="w-full border rounded p-2" min="2" max="60" />
        </div>
        <div>
          <label className="block font-bold mb-2">Số lượng câu</label>
          <input type="number" value={totalQuestions} onChange={(e) => setTotalQuestions(Number(e.target.value))} className="w-full border rounded p-2" min="1" max={kanaData.length} />
        </div>
      </div>

      <button onClick={startQuiz} className="w-full bg-red-600 text-white font-bold py-3 rounded-lg hover:bg-red-700">
        Bắt đầu
      </button>
    </div>
  );
}