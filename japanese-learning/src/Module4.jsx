import { useState, useEffect, useMemo } from "react";
import { playSound } from "./sound";
import * as XLSX from "xlsx";

const API_URL = "http://localhost:8000/api/vocab"; 

export default function Module4() {
  const [vocabList, setVocabList] = useState([]);
  
  const [activeTab, setActiveTab] = useState("list"); 
  const [zoomLevel, setZoomLevel] = useState(100);

  // --- STATE CHO TAB "QUẢN LÝ TỪ VỰNG" ---
  const [word, setWord] = useState("");
  const [meaningsInput, setMeaningsInput] = useState(""); 
  const [notesInput, setNotesInput] = useState(""); 
  
  // TÍNH NĂNG MỚI: State cho tính năng Sửa & Cảnh báo trùng
  const [editingId, setEditingId] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  // --- TÍNH NĂNG MỚI: TÌM KIẾM & PHÂN TRANG ---
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);

  // --- STATE CHO TAB "SETUP QUIZ" ---
  const [percentRandom, setPercentRandom] = useState(20);
  const [percentHard, setPercentHard] = useState(30);
  const [recentDays, setRecentDays] = useState(2);

  // --- STATE CHO TAB "PLAY QUIZ" ---
  const [quizQueue, setQuizQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [quizResults, setQuizResults] = useState({});

  useEffect(() => {
    fetch(API_URL)
      .then(res => res.json())
      .then(data => setVocabList(data))
      .catch(err => console.error("Lỗi tải dữ liệu:", err));
  }, []);

  // Reset về 20 item mỗi khi gõ tìm kiếm mới
  useEffect(() => {
    setVisibleCount(20);
  }, [searchQuery]);

  // ==========================================
  // LOGIC TÌM KIẾM, PHÂN TRANG & XUẤT EXCEL
  // ==========================================
  const filteredVocabList = useMemo(() => {
    let list = vocabList;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      list = list.filter(v => 
        v.word.toLowerCase().includes(q) ||
        v.meanings.some(m => m.toLowerCase().includes(q)) ||
        (v.notes && v.notes.toLowerCase().includes(q))
      );
    }
    return list.sort((a, b) => b.difficulty - a.difficulty);
  }, [vocabList, searchQuery]);

  const visibleVocabList = filteredVocabList.slice(0, visibleCount);

  const exportVocabToExcel = () => {
    if (filteredVocabList.length === 0) return alert("Không có dữ liệu để xuất!");
    const exportData = filteredVocabList.map(v => ({
      "Từ vựng": v.word,
      "Ý nghĩa": v.meanings.join(", "),
      "Ghi chú": v.notes || "",
      "Độ khó": v.difficulty,
      "Ngày tạo": new Date(v.createdAt).toLocaleDateString("vi-VN")
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "TuVung");
    XLSX.writeFile(workbook, "DanhSachTuVung.xlsx");
  };

  // ==========================================
  // LOGIC DANH SÁCH & NẠP TỪ (CÓ SỬA & TRÙNG LẶP)
  // ==========================================
  const resetForm = () => {
    setWord(""); setMeaningsInput(""); setNotesInput("");
    setEditingId(null);
    setDuplicateWarning(null);
  };

  const handleAddWord = () => {
    if (!word || !meaningsInput) return;
    
    const meaningsArray = meaningsInput.split(',').map(m => m.trim()).filter(m => m !== "");
    const normalizedWord = word.trim();

    // 1. Kiểm tra trùng lặp (không phân biệt hoa thường)
    const existingWord = vocabList.find(v => v.word.toLowerCase() === normalizedWord.toLowerCase());

    // Nếu bị trùng VÀ không phải đang trong chế độ sửa chính nó
    if (existingWord && editingId !== existingWord.id) {
      setDuplicateWarning({
        existingWord: existingWord,
        pendingWord: {
          id: existingWord.id, 
          word: normalizedWord,
          meanings: meaningsArray,
          notes: notesInput.trim(),
          difficulty: existingWord.difficulty, 
          createdAt: existingWord.createdAt    
        }
      });
      return; 
    }

    // 2. Không trùng hoặc đang sửa -> Lưu bình thường
    if (editingId) {
      const oldWord = vocabList.find(v => v.id === editingId);
      saveToDb(editingId, {
        id: editingId,
        word: normalizedWord,
        meanings: meaningsArray,
        notes: notesInput.trim(),
        difficulty: oldWord.difficulty,
        createdAt: oldWord.createdAt
      }, true);
    } else {
      const maxDifficulty = vocabList.length > 0 ? Math.max(...vocabList.map(v => v.difficulty)) : 0;
      saveToDb(Date.now().toString(), {
        id: Date.now().toString(),
        word: normalizedWord,
        meanings: meaningsArray,
        notes: notesInput.trim(),
        difficulty: maxDifficulty,
        createdAt: new Date().toISOString()
      }, false);
    }
  };

  const saveToDb = async (id, wordData, isEdit) => {
    try {
      if (isEdit) {
        await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      }
      
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(wordData)
      });
      if (!response.ok) throw new Error("Lỗi khi lưu");

      if (isEdit) {
        setVocabList(vocabList.map(v => v.id === id ? wordData : v));
      } else {
        setVocabList([...vocabList, wordData]);
      }

      resetForm();
      playSound("click");
    } catch (error) {
      alert("Lỗi kết nối tới Server Database!");
    }
  };

  const handleEditClick = (item) => {
    setWord(item.word);
    setMeaningsInput(item.meanings.join(", "));
    setNotesInput(item.notes || "");
    setEditingId(item.id);
    setDuplicateWarning(null);
  };

  const deleteWord = async (id) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Lỗi khi xóa");
      setVocabList(vocabList.filter(v => v.id !== id));
      if (editingId === id) resetForm(); 
    } catch (error) { alert("Không thể xóa từ này!"); }
  };

  const difficultyDistribution = useMemo(() => {
    const dist = {};
    vocabList.forEach(v => { dist[v.difficulty] = (dist[v.difficulty] || 0) + 1; });
    return Object.entries(dist).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [vocabList]);

  // ==========================================
  // LOGIC QUIZ
  // ==========================================
  const startQuiz = (queue) => {
    if (queue.length === 0) { alert("Không có từ vựng nào thỏa mãn!"); return; }
    const shuffled = [...queue].sort(() => 0.5 - Math.random());
    setQuizQueue(shuffled);
    
    const initialResults = {};
    shuffled.forEach((_, idx) => {
      initialResults[idx] = {
        status: 'pending', 
        attempts: 0,
        buttonStatus: {}, 
        userInput: "",
        showHint: false,
        hintOptions: [],
        correctHintSelected: "" 
      };
    });
    setQuizResults(initialResults);
    setCurrentIndex(0); setCorrectCount(0); setWrongCount(0);
    setActiveTab("quiz");
  };

  const playTodayNew = () => startQuiz(vocabList.filter(v => new Date(v.createdAt).toDateString() === new Date().toDateString()));
  const playRandomPercent = () => startQuiz([...vocabList].sort(() => 0.5 - Math.random()).slice(0, Math.max(1, Math.ceil((percentRandom / 100) * vocabList.length))));
  const playHardPercent = () => startQuiz([...vocabList].sort((a, b) => b.difficulty - a.difficulty).slice(0, Math.max(1, Math.ceil((percentHard / 100) * vocabList.length))));
  const playRecentDays = () => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - recentDays);
    startQuiz(vocabList.filter(v => new Date(v.createdAt) >= cutoff));
  };

  const updateCurrentQ = (updates) => {
    setQuizResults(prev => ({ ...prev, [currentIndex]: { ...prev[currentIndex], ...updates } }));
  };

  const generateHints = () => {
    const currentWord = quizQueue[currentIndex];
    
    const randomCorrectMeaning = currentWord.meanings[Math.floor(Math.random() * currentWord.meanings.length)];
    let options = [randomCorrectMeaning];
    
    let otherMeanings = vocabList
        .filter(v => v.id !== currentWord.id)
        .flatMap(v => v.meanings)
        .sort(() => 0.5 - Math.random());
        
    options = [...options, ...otherMeanings.slice(0, 11)];
    while (options.length < 12) options.push("");
    
    updateCurrentQ({ 
        showHint: true, 
        hintOptions: options.sort(() => 0.5 - Math.random()),
        correctHintSelected: randomCorrectMeaning
    });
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
    if (qData.status === 'correct' || qData.status === 'wrong_final') return;

    const currentWord = quizQueue[currentIndex];
    const answerToCheck = forceAnswer !== null ? forceAnswer : qData.userInput;
    if (!answerToCheck.trim()) return;

    const normalizedInput = answerToCheck.trim().toLowerCase();
    
    const isCorrect = currentWord.meanings.some(m => m.toLowerCase() === normalizedInput);
    
    let newAttempts = qData.attempts;
    let newButtonStatus = { ...qData.buttonStatus };
    let newStatus = qData.status;

    if (isCorrect) {
      newStatus = 'correct';
      newButtonStatus[answerToCheck] = 'correct'; 
      playSound("correct");
      setCorrectCount(c => c + 1);
      updateDBDifficulty(currentWord, -1);
    } else {
      newAttempts += 1;
      newButtonStatus[answerToCheck] = 'wrong'; 
      playSound("wrong");
      updateDBDifficulty(currentWord, 2);

      if (newAttempts >= 2) {
        newStatus = 'wrong_final';
        const correctTarget = qData.correctHintSelected || currentWord.meanings[0];
        newButtonStatus[correctTarget] = 'show-correct'; 
        setWrongCount(c => c + 1);
      } else {
        newStatus = 'wrong_retry';
      }
    }

    updateCurrentQ({ status: newStatus, attempts: newAttempts, buttonStatus: newButtonStatus, userInput: answerToCheck });

    if (newStatus === 'correct' || newStatus === 'wrong_final') {
      const answeredIndex = currentIndex;
      setTimeout(() => {
        setCurrentIndex(curr => {
          if (curr === answeredIndex && curr + 1 < quizQueue.length) return curr + 1;
          return curr;
        });
        if (answeredIndex + 1 === quizQueue.length) {
          playSound("finish");
          setActiveTab("summary");
        }
      }, 2500);
    }
  };

  const handleEndEarly = () => { playSound("finish"); setActiveTab("summary"); };
  const replayQuiz = () => startQuiz(quizQueue);

  const qData = quizResults[currentIndex] || {};
  const isLocked = qData.status === 'correct' || qData.status === 'wrong_final';

  return (
    <div className="flex flex-col h-[85vh] bg-gray-50 border rounded-xl overflow-hidden relative shadow-lg">
      <div className="bg-gray-800 text-white p-2 flex justify-between items-center z-10 shrink-0">
        <span className="font-bold text-sm">Kho Từ Vựng (Tổng: {vocabList.length})</span>
        <div className="flex gap-2 items-center">
          <span className="text-xs">Zoom: {zoomLevel}%</span>
          <button onClick={() => setZoomLevel(z => Math.max(25, z - 25))} className="px-2 bg-gray-600 rounded hover:bg-gray-500">-</button>
          <button onClick={() => setZoomLevel(100)} className="px-2 bg-gray-600 rounded hover:bg-gray-500">100</button>
          <button onClick={() => setZoomLevel(z => Math.min(200, z + 25))} className="px-2 bg-gray-600 rounded hover:bg-gray-500">+</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 relative origin-top">
        <div style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center', transition: 'transform 0.2s ease' }} className="max-w-2xl mx-auto w-full pb-10">
          
          <div className="flex flex-wrap gap-2 mb-6 border-b pb-2">
            <button onClick={() => setActiveTab("list")} className={`px-4 py-2 font-bold rounded transition ${activeTab === 'list' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Danh sách & Nạp từ</button>
            <button onClick={() => setActiveTab("setup")} className={`px-4 py-2 font-bold rounded transition ${activeTab === 'setup' ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Chế độ Ôn tập</button>
            {activeTab === "quiz" && <button className="px-4 py-2 font-bold rounded bg-purple-600 text-white animate-pulse shadow-md">Đang làm bài...</button>}
            {activeTab === "summary" && <button className="px-4 py-2 font-bold rounded bg-teal-600 text-white">Review Kết Quả</button>}
          </div>

          {/* TAB 1: DANH SÁCH & NẠP TỪ */}
          {activeTab === "list" && (
            <div className="bg-white p-4 rounded-xl shadow">
              
              {/* VÙNG NHẬP LIỆU */}
              <div className={`flex flex-col gap-3 mb-6 p-4 rounded-lg border-2 ${editingId ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50 border-gray-200'}`}>
                {editingId && <div className="text-yellow-700 font-bold text-sm mb-1">✏️ ĐANG CHỈNH SỬA TỪ VỰNG...</div>}
                
                <div className="flex gap-2">
                  <input className="border p-2 flex-1 rounded focus:border-blue-500 outline-none shadow-sm" placeholder="Từ vựng (Kanji/Kana)" value={word} onChange={e => setWord(e.target.value)} disabled={editingId} />
                  <input className="border p-2 flex-1 rounded focus:border-blue-500 outline-none shadow-sm" placeholder="Các ý nghĩa (cách nhau bởi dấu phẩy)" value={meaningsInput} onChange={e => setMeaningsInput(e.target.value)} />
                </div>
                
                <div className="flex gap-2">
                  <input className="border p-2 flex-1 rounded focus:border-blue-500 outline-none shadow-sm" placeholder="Ghi chú thêm (VD: Âm On/Kun, Ngữ cảnh...)" value={notesInput} onChange={e => setNotesInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddWord()} />
                  
                  {editingId ? (
                    <div className="flex gap-2">
                      <button onClick={handleAddWord} className="bg-yellow-500 text-white px-6 rounded font-bold hover:bg-yellow-600 transition shadow-md">Cập nhật</button>
                      <button onClick={resetForm} className="bg-gray-400 text-white px-4 rounded font-bold hover:bg-gray-500 transition shadow-md">Hủy</button>
                    </div>
                  ) : (
                    <button onClick={handleAddWord} className="bg-blue-600 text-white px-8 rounded font-bold hover:bg-blue-700 transition shadow-md">Thêm</button>
                  )}
                </div>
              </div>

              {/* VÙNG CẢNH BÁO TRÙNG LẶP */}
              {duplicateWarning && (
                <div className="mb-6 bg-red-50 border-2 border-red-300 rounded-lg p-4 animate-fade-in-up">
                  <h3 className="text-red-700 font-bold text-lg mb-2">⚠️ Từ này đã có trong hệ thống!</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                    <div className="bg-white p-3 rounded border">
                      <p className="font-bold text-gray-500 border-b pb-1 mb-2">Đang có (Cũ)</p>
                      <p><span className="font-medium">Từ:</span> {duplicateWarning.existingWord.word}</p>
                      <p><span className="font-medium">Nghĩa:</span> {duplicateWarning.existingWord.meanings.join(", ")}</p>
                      <p><span className="font-medium">Ghi chú:</span> {duplicateWarning.existingWord.notes || "(Không)"}</p>
                    </div>
                    <div className="bg-white p-3 rounded border border-blue-200 shadow-inner">
                      <p className="font-bold text-blue-600 border-b pb-1 mb-2">Đang nhập (Mới)</p>
                      <p><span className="font-medium">Từ:</span> {duplicateWarning.pendingWord.word}</p>
                      <p><span className="font-medium">Nghĩa:</span> {duplicateWarning.pendingWord.meanings.join(", ")}</p>
                      <p><span className="font-medium">Ghi chú:</span> {duplicateWarning.pendingWord.notes || "(Không)"}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 justify-end">
                    <button onClick={resetForm} className="px-4 py-2 border-2 border-gray-300 text-gray-600 font-bold rounded-lg hover:bg-gray-100 transition">Giữ cái cũ, Hủy bỏ</button>
                    <button onClick={() => saveToDb(duplicateWarning.existingWord.id, duplicateWarning.pendingWord, true)} className="px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 shadow-md transition">Xóa cũ, Lưu cái mới</button>
                  </div>
                </div>
              )}

              {/* --- THANH CÔNG CỤ: TÌM KIẾM & XUẤT EXCEL --- */}
              <div className="flex justify-between items-center gap-4 mb-4">
                <input 
                  type="text" 
                  placeholder="🔍 Tìm kiếm từ vựng, ý nghĩa, kanji, romaji..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-2 p-2 rounded-lg focus:border-blue-500 outline-none flex-1 shadow-sm"
                />
                <button onClick={exportVocabToExcel} className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700 transition shadow-md whitespace-nowrap">
                  📊 Xuất Excel
                </button>
              </div>

              {/* BẢNG TỪ VỰNG */}
              <div className="overflow-x-auto border rounded">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 border-b">
                    <tr>
                      <th className="p-3">Từ vựng</th>
                      <th className="p-3">Ý nghĩa & Ghi chú</th>
                      <th className="p-3 text-center">Độ khó</th>
                      <th className="p-3 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleVocabList.map(v => (
                      <tr key={v.id} className={`border-b last:border-0 transition ${editingId === v.id ? 'bg-yellow-50' : 'hover:bg-gray-50'}`}>
                        <td className="p-3 font-bold text-lg text-gray-800">{v.word}</td>
                        <td className="p-3">
                          <p className="font-semibold text-blue-700">{v.meanings.join(", ")}</p>
                          {v.notes && <p className="text-gray-500 text-xs italic mt-1">📝 {v.notes}</p>}
                        </td>
                        <td className="p-3 text-center"><span className={`px-2 py-1 rounded font-bold text-xs ${v.difficulty > 3 ? 'bg-red-100 text-red-700' : v.difficulty > 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>Điểm: {v.difficulty}</span></td>
                        <td className="p-3 text-center">
                          <div className="flex justify-center gap-2">
                            <button onClick={() => handleEditClick(v)} className="text-blue-500 hover:bg-blue-500 hover:text-white border border-blue-500 px-2 py-1 rounded text-xs transition">Sửa</button>
                            <button onClick={() => deleteWord(v.id)} className="text-red-500 hover:bg-red-500 hover:text-white border border-red-500 px-2 py-1 rounded text-xs transition">Xóa</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {visibleVocabList.length === 0 && (
                      <tr><td colSpan="4" className="text-center p-4 text-gray-500">Không tìm thấy từ vựng nào!</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* NÚT TẢI THÊM (PHÂN TRANG) */}
              {visibleCount < filteredVocabList.length && (
                <div className="text-center mt-4">
                  <button 
                    onClick={() => setVisibleCount(prev => prev + 20)} 
                    className="bg-gray-200 text-gray-700 px-6 py-2 rounded-full font-bold hover:bg-gray-300 transition shadow"
                  >
                    👇 Xem thêm 20 từ (Còn {filteredVocabList.length - visibleCount} từ)
                  </button>
                </div>
              )}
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

          {/* TAB 3: QUIZ */}
          {activeTab === "quiz" && quizQueue.length > 0 && (
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-purple-200">
              <div className="flex justify-between items-center border-b pb-4 mb-6">
                <div className="font-bold text-gray-500">Câu: <span className="text-2xl text-purple-700 mx-1">{currentIndex + 1}</span> / {quizQueue.length}</div>
                <div className="flex gap-4 items-center">
                  <div className="flex gap-4 font-bold text-sm bg-gray-50 px-4 py-2 rounded-full border">
                    <span className="text-green-600">✅ {correctCount}</span><span className="text-gray-300">|</span><span className="text-red-500">❌ {wrongCount}</span>
                  </div>
                  <button onClick={handleEndEarly} className="text-sm bg-red-100 text-red-600 px-3 py-1 rounded font-bold">Kết thúc sớm</button>
                </div>
              </div>

              <div className="text-center mb-8">
                <p className="text-gray-400 font-medium mb-3 uppercase tracking-wider text-sm">Viết một nghĩa tiếng Việt của từ sau:</p>
                <h1 className="text-7xl font-black text-gray-800 tracking-tight">{quizQueue[currentIndex].word}</h1>
              </div>

              <div className="flex flex-col gap-2 max-w-lg mx-auto mb-6">
                <div className="flex gap-3">
                  <input 
                    type="text" 
                    value={qData.userInput || ""} 
                    onChange={e => updateCurrentQ({ userInput: e.target.value })}
                    onKeyDown={e => e.key === 'Enter' && handleCheckAnswer()}
                    disabled={isLocked}
                    placeholder="Nhập 1 ý nghĩa của từ..." 
                    className={`flex-1 border-2 p-4 rounded-xl text-lg font-medium outline-none transition
                      ${qData.status === 'correct' ? 'border-green-500 bg-green-50 text-green-700' : ''}
                      ${qData.status === 'wrong_final' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-300'}
                      ${isLocked ? 'cursor-not-allowed' : ''}
                    `}
                    autoFocus
                  />
                  <button onClick={() => handleCheckAnswer(null)} disabled={isLocked} className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white px-8 rounded-xl font-bold">
                    Kiểm tra
                  </button>
                </div>
              </div>

              {/* BẢNG THÔNG TIN TỪ VỰNG KHI ĐÚNG HOẶC SAI 2 LẦN */}
              {(qData.status === 'correct' || qData.status === 'wrong_final') && (
                <div className={`mt-4 p-5 rounded-xl border animate-fade-in-up
                  ${qData.status === 'correct' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}
                `}>
                    <p className="font-bold text-gray-800 text-lg mb-2">
                        {qData.status === 'correct' ? '🎉 Chính xác!' : '😢 Rất tiếc, đáp án là:'}
                    </p>
                    <div className="space-y-1">
                        <p className="text-blue-800 font-medium">📖 Các ý nghĩa: <span className="font-bold">{quizQueue[currentIndex].meanings.join(" / ")}</span></p>
                        {quizQueue[currentIndex].notes && (
                            <p className="text-gray-700">📝 Ghi chú: {quizQueue[currentIndex].notes}</p>
                        )}
                    </div>
                </div>
              )}

              {!qData.showHint && !isLocked && (
                <div className="text-center mt-4">
                  <button onClick={generateHints} className="text-sm bg-yellow-50 text-yellow-700 border border-yellow-200 px-6 py-2 rounded-full font-bold">
                    💡 Cần gợi ý?
                  </button>
                </div>
              )}

              {/* 12 GỢI Ý */}
              {qData.showHint && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-6">
                  {qData.hintOptions.map((opt, idx) => {
                    let btnClass = "bg-white border-2 border-gray-100 text-gray-700";
                    if (qData.buttonStatus[opt] === 'correct') btnClass = "bg-green-500 text-white border-green-600 font-bold scale-105"; 
                    else if (qData.buttonStatus[opt] === 'wrong') btnClass = "bg-red-500 text-white border-red-600 opacity-60"; 
                    else if (qData.buttonStatus[opt] === 'show-correct') btnClass = "bg-blue-500 text-white border-blue-600 font-bold shadow-lg ring-4 ring-blue-300 scale-105 animate-pulse"; 

                    return opt ? (
                      <button 
                        key={idx} 
                        disabled={isLocked}
                        onClick={() => { updateCurrentQ({ userInput: opt }); handleCheckAnswer(opt); }}
                        className={`p-4 rounded-xl shadow-sm text-sm font-medium transition hover:border-purple-300 ${btnClass} ${isLocked ? 'cursor-not-allowed' : ''}`}
                      >
                        {opt}
                      </button>
                    ) : (
                      <div key={idx} className="bg-gray-50 border-2 border-dashed border-gray-200 p-4 rounded-xl"></div>
                    )
                  })}
                </div>
              )}

              {/* --- ĐIỀU HƯỚNG --- */}
              <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-100">
                <button onClick={() => setCurrentIndex(prev => prev - 1)} disabled={currentIndex === 0} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold disabled:opacity-40">← Câu trước</button>
                <button onClick={() => setCurrentIndex(prev => prev + 1)} disabled={currentIndex === quizQueue.length - 1} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold disabled:opacity-40">Câu tiếp →</button>
              </div>

            </div>
          )}

          {/* TAB 4: SUMMARY */}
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
                    <tr><th className="p-3">Từ vựng</th><th className="p-3">Các Ý Nghĩa</th><th className="p-3 text-center">Kết quả</th></tr>
                  </thead>
                  <tbody>
                    {quizQueue.map((item, idx) => {
                      const res = quizResults[idx];
                      const isSkipped = res.status === 'pending' || res.status === 'wrong_retry';
                      return (
                        <tr key={idx} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="p-3 font-bold text-lg">{item.word}</td>
                          <td className="p-3">
                              <p className="text-teal-700 font-medium">{item.meanings.join(" / ")}</p>
                              {item.notes && <p className="text-gray-400 text-xs mt-1">{item.notes}</p>}
                          </td>
                          <td className="p-3 text-center text-xl">{isSkipped ? "⏭️" : (res.status === 'correct' ? "✅" : "❌")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-3 justify-center">
                <button onClick={replayQuiz} className="bg-teal-600 text-white px-6 py-3 rounded-lg font-bold">🔄 Chơi lại ván này</button>
                <button onClick={() => setActiveTab("setup")} className="bg-orange-100 text-orange-700 border px-6 py-3 rounded-lg font-bold">⚙️ Tạo ván mới</button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}