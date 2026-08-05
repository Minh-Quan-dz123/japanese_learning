import { useState, useEffect, useMemo } from "react";
import { playSound } from "./sound";

// Đường dẫn tới FastAPI Server của bạn
const API_URL = "http://localhost:8000/api/vocab"; 

export default function Module4() {
  const [vocabList, setVocabList] = useState([]);
  
  // State điều hướng giao diện chính
  const [activeTab, setActiveTab] = useState("list"); // 'list', 'setup', 'quiz', 'summary'
  const [zoomLevel, setZoomLevel] = useState(100);

  // --- STATE CHO TAB "QUẢN LÝ TỪ VỰNG (LIST)" ---
  const [word, setWord] = useState("");
  const [meaning, setMeaning] = useState("");

  // --- STATE CHO TAB "SETUP QUIZ" ---
  const [percentRandom, setPercentRandom] = useState(20);
  const [percentHard, setPercentHard] = useState(30);
  const [recentDays, setRecentDays] = useState(2);

  // --- STATE CHO TAB "PLAY QUIZ & REVIEW" ---
  const [quizQueue, setQuizQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  
  // Lưu trạng thái toàn bộ của từng câu (để có thể quay lại câu cũ xem)
  const [quizResults, setQuizResults] = useState({});

  // ==========================================
  // LOGIC 0: LẤY DỮ LIỆU TỪ BACKEND KHI MỞ TRANG
  // ==========================================
  useEffect(() => {
    fetch(API_URL)
      .then(res => res.json())
      .then(data => setVocabList(data))
      .catch(err => console.error("Lỗi tải dữ liệu từ Server:", err));
  }, []);

  // ==========================================
  // LOGIC 1: THÊM & XÓA TỪ VỰNG (GỌI API)
  // ==========================================
  const handleAddWord = async () => {
    if (!word || !meaning) return;
    
    const maxDifficulty = vocabList.length > 0 ? Math.max(...vocabList.map(v => v.difficulty)) : 0;
    const newWord = {
      id: Date.now().toString(),
      word: word.trim(),
      meaning: meaning.trim(),
      difficulty: maxDifficulty,
      createdAt: new Date().toISOString()
    };

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newWord)
      });
      if (!response.ok) throw new Error("Lỗi khi lưu");

      setVocabList([...vocabList, newWord]);
      setWord(""); setMeaning("");
      playSound("click");
    } catch (error) {
      alert("Lỗi kết nối tới Server Database!");
      console.error(error);
    }
  };

  const deleteWord = async (id) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Lỗi khi xóa");
      setVocabList(vocabList.filter(v => v.id !== id));
    } catch (error) {
      alert("Không thể xóa từ này!");
    }
  };

  // ==========================================
  // LOGIC 2: TÍNH TOÁN PHỔ ĐIỂM
  // ==========================================
  const difficultyDistribution = useMemo(() => {
    const dist = {};
    vocabList.forEach(v => { dist[v.difficulty] = (dist[v.difficulty] || 0) + 1; });
    return Object.entries(dist).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [vocabList]);

  // ==========================================
  // LOGIC 3: KHỞI TẠO QUIZ
  // ==========================================
  const startQuiz = (queue) => {
    if (queue.length === 0) {
      alert("Không có từ vựng nào thỏa mãn điều kiện!");
      return;
    }
    const shuffled = [...queue].sort(() => 0.5 - Math.random());
    setQuizQueue(shuffled);
    
    // Khởi tạo State cho từng câu để qua lại không bị mất data
    const initialResults = {};
    shuffled.forEach((_, idx) => {
      initialResults[idx] = {
        status: 'pending', // 'pending' | 'correct' | 'wrong_retry' | 'wrong_final'
        attempts: 0,
        buttonStatus: {}, // Lưu màu sắc của các nút gợi ý
        userInput: "",
        showHint: false,
        hintOptions: []
      };
    });
    setQuizResults(initialResults);
    setCurrentIndex(0);
    setCorrectCount(0);
    setWrongCount(0);
    setActiveTab("quiz");
  };

  const playTodayNew = () => startQuiz(vocabList.filter(v => new Date(v.createdAt).toDateString() === new Date().toDateString()));
  const playRandomPercent = () => startQuiz([...vocabList].sort(() => 0.5 - Math.random()).slice(0, Math.max(1, Math.ceil((percentRandom / 100) * vocabList.length))));
  const playHardPercent = () => startQuiz([...vocabList].sort((a, b) => b.difficulty - a.difficulty).slice(0, Math.max(1, Math.ceil((percentHard / 100) * vocabList.length))));
  const playRecentDays = () => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - recentDays);
    startQuiz(vocabList.filter(v => new Date(v.createdAt) >= cutoff));
  };

  // Cập nhật State cho Câu hỏi hiện tại
  const updateCurrentQ = (updates) => {
    setQuizResults(prev => ({ ...prev, [currentIndex]: { ...prev[currentIndex], ...updates } }));
  };

  // ==========================================
  // LOGIC 4: XỬ LÝ CHẤM ĐIỂM & ĐỔI MÀU (KHÔNG ALERT)
  // ==========================================
  const generateHints = () => {
    const currentWord = quizQueue[currentIndex];
    let options = [currentWord.meaning];
    let otherMeanings = vocabList.filter(v => v.id !== currentWord.id).map(v => v.meaning).sort(() => 0.5 - Math.random());
    options = [...options, ...otherMeanings.slice(0, 11)];
    while (options.length < 12) options.push("");
    
    updateCurrentQ({ showHint: true, hintOptions: options.sort(() => 0.5 - Math.random()) });
  };

  const updateDBDifficulty = async (wordObj, delta) => {
    const newDiff = Math.max(0, wordObj.difficulty + delta);
    try {
      await fetch(`${API_URL}/${wordObj.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ difficulty: newDiff })
      });
      setVocabList(prev => prev.map(v => v.id === wordObj.id ? { ...v, difficulty: newDiff } : v));
      setQuizQueue(prev => prev.map(v => v.id === wordObj.id ? { ...v, difficulty: newDiff } : v));
    } catch (error) { console.error(error); }
  };

  const handleCheckAnswer = (forceAnswer = null) => {
    const qData = quizResults[currentIndex];
    if (qData.status === 'correct' || qData.status === 'wrong_final') return; // Bị khóa nếu đã làm xong

    const currentWord = quizQueue[currentIndex];
    const answerToCheck = forceAnswer !== null ? forceAnswer : qData.userInput;
    if (!answerToCheck.trim()) return;

    const isCorrect = answerToCheck.trim().toLowerCase() === currentWord.meaning.toLowerCase();
    
    let newAttempts = qData.attempts;
    let newButtonStatus = { ...qData.buttonStatus };
    let newStatus = qData.status;

    if (isCorrect) {
      newStatus = 'correct';
      newButtonStatus[answerToCheck] = 'correct'; // Bôi xanh ô vừa chọn
      playSound("correct");
      setCorrectCount(c => c + 1);
      updateDBDifficulty(currentWord, -1);
    } else {
      newAttempts += 1;
      newButtonStatus[answerToCheck] = 'wrong'; // Bôi đỏ ô vừa chọn
      playSound("wrong");
      updateDBDifficulty(currentWord, 2);

      if (newAttempts >= 2) {
        newStatus = 'wrong_final';
        newButtonStatus[currentWord.meaning] = 'show-correct'; // Bôi xanh dương ô chứa đáp án chuẩn
        setWrongCount(c => c + 1);
      } else {
        newStatus = 'wrong_retry';
      }
    }

    updateCurrentQ({ status: newStatus, attempts: newAttempts, buttonStatus: newButtonStatus, userInput: answerToCheck });

    // Tự động chuyển câu nếu đúng hoặc đã sai 2 lần
    if (newStatus === 'correct' || newStatus === 'wrong_final') {
      const answeredIndex = currentIndex;
      setTimeout(() => {
        // Chỉ tự động nhảy nếu người dùng chưa tự bấm nút chuyển câu khác
        setCurrentIndex(curr => {
          if (curr === answeredIndex && curr + 1 < quizQueue.length) return curr + 1;
          return curr;
        });
        
        if (answeredIndex + 1 === quizQueue.length) {
          playSound("finish");
          setActiveTab("summary");
        }
      }, 1500); // Đợi 1.5s để người dùng nhìn rõ màu đáp án
    }
  };

  const handleEndEarly = () => { playSound("finish"); setActiveTab("summary"); };
  const replayQuiz = () => startQuiz(quizQueue);

  // ==========================================
  // GIAO DIỆN
  // ==========================================
  const qData = quizResults[currentIndex] || {};
  const isLocked = qData.status === 'correct' || qData.status === 'wrong_final';

  return (
    <div className="flex flex-col h-[85vh] bg-gray-50 border rounded-xl overflow-hidden relative shadow-lg">
      
      {/* --- THANH ZOOM GIAO DIỆN --- */}
      <div className="bg-gray-800 text-white p-2 flex justify-between items-center z-10 shrink-0">
        <span className="font-bold text-sm">Kho Từ Vựng (Tổng: {vocabList.length})</span>
        <div className="flex gap-2 items-center">
          <span className="text-xs">Zoom: {zoomLevel}%</span>
          <button onClick={() => setZoomLevel(z => Math.max(25, z - 25))} className="px-2 bg-gray-600 rounded hover:bg-gray-500">-</button>
          <button onClick={() => setZoomLevel(100)} className="px-2 bg-gray-600 rounded hover:bg-gray-500">100</button>
          <button onClick={() => setZoomLevel(z => Math.min(200, z + 25))} className="px-2 bg-gray-600 rounded hover:bg-gray-500">+</button>
        </div>
      </div>

      {/* --- KHUNG SCROLL VÀ ZOOM --- */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 relative origin-top">
        <div style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center', transition: 'transform 0.2s ease' }} className="max-w-2xl mx-auto w-full pb-10">
          
          {/* MENU ĐIỀU HƯỚNG TAB */}
          <div className="flex flex-wrap gap-2 mb-6 border-b pb-2">
            <button onClick={() => setActiveTab("list")} className={`px-4 py-2 font-bold rounded transition ${activeTab === 'list' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Danh sách & Nạp từ</button>
            <button onClick={() => setActiveTab("setup")} className={`px-4 py-2 font-bold rounded transition ${activeTab === 'setup' ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Chế độ Ôn tập</button>
            {activeTab === "quiz" && <button className="px-4 py-2 font-bold rounded bg-purple-600 text-white animate-pulse shadow-md">Đang làm bài...</button>}
            {activeTab === "summary" && <button className="px-4 py-2 font-bold rounded bg-teal-600 text-white">Review Kết Quả</button>}
          </div>

          {/* TAB 1: DANH SÁCH & NẠP TỪ */}
          {activeTab === "list" && (
            <div className="bg-white p-4 rounded-xl shadow">
              <div className="flex gap-2 mb-6">
                <input className="border-2 p-2 flex-1 rounded focus:border-blue-500 outline-none transition" placeholder="Từ tiếng Nhật (Kanji/Kana)" value={word} onChange={e => setWord(e.target.value)} />
                <input className="border-2 p-2 flex-1 rounded focus:border-blue-500 outline-none transition" placeholder="Nghĩa tiếng Việt" value={meaning} onChange={e => setMeaning(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddWord()} />
                <button onClick={handleAddWord} className="bg-blue-600 text-white px-6 rounded font-bold hover:bg-blue-700 transition">Thêm</button>
              </div>

              <div className="overflow-x-auto border rounded">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 border-b">
                    <tr>
                      <th className="p-3">Từ vựng</th>
                      <th className="p-3">Ý nghĩa</th>
                      <th className="p-3 text-center">Độ khó</th>
                      <th className="p-3 text-center hidden sm:table-cell">Ngày tạo</th>
                      <th className="p-3 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...vocabList].sort((a,b) => b.difficulty - a.difficulty).map(v => (
                      <tr key={v.id} className="hover:bg-gray-50 border-b last:border-0 transition">
                        <td className="p-3 font-bold text-lg text-gray-800">{v.word}</td>
                        <td className="p-3 text-gray-600">{v.meaning}</td>
                        <td className="p-3 text-center"><span className={`px-2 py-1 rounded font-bold text-xs ${v.difficulty > 3 ? 'bg-red-100 text-red-700' : v.difficulty > 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>Điểm: {v.difficulty}</span></td>
                        <td className="p-3 text-center text-gray-400 text-xs hidden sm:table-cell">{new Date(v.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 text-center"><button onClick={() => deleteWord(v.id)} className="text-red-500 hover:text-white hover:bg-red-500 border border-red-500 px-2 py-1 rounded text-xs transition">Xóa</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: SETUP CHẾ ĐỘ ÔN TẬP */}
          {activeTab === "setup" && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-green-500 flex justify-between items-center">
                <div><h3 className="font-bold text-lg text-gray-800">1. Từ mới nhập hôm nay</h3></div>
                <button onClick={playTodayNew} className="bg-green-600 text-white px-6 py-2 rounded font-bold hover:bg-green-700 transition">Chơi ngay</button>
              </div>

              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-blue-500 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg text-gray-800">2. Trộn ngẫu nhiên</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-gray-600">Ôn tập</span>
                    <input type="number" value={percentRandom} onChange={e => setPercentRandom(e.target.value)} className="w-16 border rounded p-1 text-center" min="1" max="100"/>
                    <span className="text-sm text-gray-600">% tổng số từ.</span>
                  </div>
                </div>
                <button onClick={playRandomPercent} className="bg-blue-600 text-white px-6 py-2 rounded font-bold hover:bg-blue-700 transition">Chơi ngay</button>
              </div>

              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-red-500">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-red-600">3. Ôn tập từ khó</h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-sm text-gray-600">Lấy top</span>
                      <input type="number" value={percentHard} onChange={e => setPercentHard(e.target.value)} className="w-16 border border-red-300 rounded p-1 text-center" min="1" max="100"/>
                      <span className="text-sm text-gray-600">% từ có độ khó cao nhất.</span>
                    </div>
                  </div>
                  <button onClick={playHardPercent} className="bg-red-600 text-white px-6 py-2 rounded font-bold hover:bg-red-700 transition">Chơi ngay</button>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border">
                  <p className="text-xs font-bold text-gray-500 mb-3 uppercase">📊 Phổ điểm độ khó hiện tại</p>
                  <div className="flex flex-wrap gap-2">
                    {difficultyDistribution.map(([diff, count]) => (
                      <div key={diff} className="bg-white border rounded px-3 py-1 shadow-sm flex flex-col items-center">
                        <span className="text-red-500 font-bold text-sm">Điểm {diff}</span><span className="text-gray-500 text-xs">{count} từ</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-purple-500 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg text-gray-800">4. Ôn tập theo thời gian</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-gray-600">Ôn các từ nhập trong</span>
                    <input type="number" value={recentDays} onChange={e => setRecentDays(e.target.value)} className="w-16 border rounded p-1 text-center" min="1"/>
                    <span className="text-sm text-gray-600">ngày gần đây.</span>
                  </div>
                </div>
                <button onClick={playRecentDays} className="bg-purple-600 text-white px-6 py-2 rounded font-bold hover:bg-purple-700 transition">Chơi ngay</button>
              </div>
            </div>
          )}

          {/* TAB 3: PLAY QUIZ (GIAO DIỆN LÀM BÀI) */}
          {activeTab === "quiz" && quizQueue.length > 0 && (
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-purple-200">
              
              <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-6">
                <div className="font-bold text-gray-500">
                  Câu: <span className="text-2xl text-purple-700 mx-1">{currentIndex + 1}</span> / {quizQueue.length}
                </div>
                <div className="flex gap-4 items-center">
                  <div className="flex gap-4 font-bold text-sm bg-gray-50 px-4 py-2 rounded-full border">
                    <span className="text-green-600">✅ {correctCount}</span><span className="text-gray-300">|</span><span className="text-red-500">❌ {wrongCount}</span>
                  </div>
                  <button onClick={handleEndEarly} className="text-sm bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1 rounded font-bold transition">Kết thúc sớm</button>
                </div>
              </div>

              <div className="text-center mb-8">
                <p className="text-gray-400 font-medium mb-3 uppercase tracking-wider text-sm">Viết nghĩa tiếng Việt của từ sau:</p>
                <h1 className="text-7xl font-black text-gray-800 tracking-tight">{quizQueue[currentIndex].word}</h1>
              </div>

              {/* Ô TỰ LUẬN (Thay đổi màu nền nếu đúng/sai mà không dùng gợi ý) */}
              <div className="flex flex-col gap-2 max-w-lg mx-auto mb-6">
                <div className="flex gap-3">
                  <input 
                    type="text" 
                    value={qData.userInput || ""} 
                    onChange={e => updateCurrentQ({ userInput: e.target.value })}
                    onKeyDown={e => e.key === 'Enter' && handleCheckAnswer()}
                    disabled={isLocked}
                    placeholder="Nhập đáp án của bạn..." 
                    className={`flex-1 border-2 p-4 rounded-xl text-lg font-medium outline-none transition
                      ${qData.status === 'correct' ? 'border-green-500 bg-green-50 text-green-700' : ''}
                      ${qData.status === 'wrong_final' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-300 focus:border-purple-500'}
                      ${isLocked ? 'cursor-not-allowed' : ''}
                    `}
                    autoFocus
                  />
                  <button onClick={() => handleCheckAnswer(null)} disabled={isLocked} className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white px-8 rounded-xl font-bold transition shadow-md">
                    Kiểm tra
                  </button>
                </div>
                
                {/* Hiện đáp án chuẩn nếu Tự luận bị sai 2 lần mà không bật Gợi ý */}
                {qData.status === 'wrong_final' && !qData.showHint && (
                  <div className="text-center mt-2 text-blue-700 font-bold bg-blue-50 border border-blue-200 py-2 rounded-lg animate-pulse">
                    👉 Đáp án đúng: {quizQueue[currentIndex].meaning}
                  </div>
                )}
              </div>

              {!qData.showHint && (
                <div className="text-center mt-4">
                  <button onClick={generateHints} className="text-sm bg-yellow-50 text-yellow-700 border border-yellow-200 px-6 py-2 rounded-full font-bold hover:bg-yellow-100 transition shadow-sm">
                    💡 Cần gợi ý? (Hiển thị 12 lựa chọn)
                  </button>
                </div>
              )}

              {/* BẢNG 12 GỢI Ý ĐỔI MÀU LOGIC */}
              {qData.showHint && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-6">
                  {qData.hintOptions.map((opt, idx) => {
                    // Logic màu sắc thông minh
                    let btnClass = "bg-white border-2 border-gray-100 text-gray-700 hover:border-purple-300 hover:bg-purple-50";
                    if (qData.buttonStatus[opt] === 'correct') {
                      btnClass = "bg-green-500 text-white border-green-600 font-bold scale-105"; // Chọn đúng: Xanh lá
                    } else if (qData.buttonStatus[opt] === 'wrong') {
                      btnClass = "bg-red-500 text-white border-red-600 opacity-60"; // Chọn sai: Đỏ mờ
                    } else if (qData.buttonStatus[opt] === 'show-correct') {
                      btnClass = "bg-blue-500 text-white border-blue-600 font-bold shadow-lg ring-4 ring-blue-300 scale-105 animate-pulse"; // Đáp án đúng khi tạch 2 lần: Xanh dương nháy sáng
                    }

                    return opt ? (
                      <button 
                        key={idx} 
                        disabled={isLocked}
                        onClick={() => { updateCurrentQ({ userInput: opt }); handleCheckAnswer(opt); }}
                        className={`p-4 rounded-xl shadow-sm text-sm font-medium transition ${btnClass} ${isLocked ? 'cursor-not-allowed' : ''}`}
                      >
                        {opt}
                      </button>
                    ) : (
                      <div key={idx} className="bg-gray-50 border-2 border-dashed border-gray-200 p-4 rounded-xl"></div>
                    )
                  })}
                </div>
              )}

              {/* --- ĐIỀU HƯỚNG CÂU HỎI QUA LẠI --- */}
              <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-100">
                <button 
                  onClick={() => setCurrentIndex(prev => prev - 1)} 
                  disabled={currentIndex === 0}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 disabled:opacity-40 transition"
                >
                  ← Câu trước
                </button>
                <button 
                  onClick={() => setCurrentIndex(prev => prev + 1)} 
                  disabled={currentIndex === quizQueue.length - 1}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 disabled:opacity-40 transition"
                >
                  Câu tiếp →
                </button>
              </div>

            </div>
          )}

          {/* TAB 4: SUMMARY & REVIEW */}
          {activeTab === "summary" && (
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-teal-200">
              <h2 className="text-2xl font-black text-center text-teal-700 mb-6">🎉 TỔNG KẾT BÀI TẬP 🎉</h2>
              
              <div className="flex justify-center gap-6 mb-8">
                <div className="bg-green-50 border border-green-200 p-4 rounded-xl text-center min-w-[100px]"><p className="text-green-700 font-bold text-3xl">{correctCount}</p><p className="text-green-600 text-sm">Đúng</p></div>
                <div className="bg-red-50 border border-red-200 p-4 rounded-xl text-center min-w-[100px]"><p className="text-red-700 font-bold text-3xl">{wrongCount}</p><p className="text-red-600 text-sm">Sai</p></div>
              </div>

              <div className="overflow-x-auto border rounded-lg mb-6 max-h-[40vh] overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-teal-50 sticky top-0 border-b border-teal-100">
                    <tr><th className="p-3">Từ vựng</th><th className="p-3">Đáp án chuẩn</th><th className="p-3">Đã nhập</th><th className="p-3 text-center">Kết quả</th></tr>
                  </thead>
                  <tbody>
                    {quizQueue.map((item, idx) => {
                      const res = quizResults[idx];
                      const isSkipped = res.status === 'pending' || res.status === 'wrong_retry';
                      return (
                        <tr key={idx} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="p-3 font-bold text-lg">{item.word}</td>
                          <td className="p-3 text-teal-700 font-medium">{item.meaning}</td>
                          <td className="p-3">{isSkipped ? <span className="text-gray-400 italic">Chưa chốt</span> : <span className={res.status === 'correct' ? "text-green-600" : "text-red-500 line-through"}>{res.userInput}</span>}</td>
                          <td className="p-3 text-center text-xl">{isSkipped ? "⏭️" : (res.status === 'correct' ? "✅" : "❌")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-3 justify-center">
                <button onClick={replayQuiz} className="bg-teal-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-teal-700 transition shadow-md flex-1 sm:flex-none">🔄 Chơi lại ván này</button>
                <button onClick={() => setActiveTab("setup")} className="bg-orange-100 text-orange-700 border border-orange-200 px-6 py-3 rounded-lg font-bold hover:bg-orange-200 transition flex-1 sm:flex-none">⚙️ Tạo ván mới</button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}