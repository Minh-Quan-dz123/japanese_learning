import { useState, useEffect, useMemo } from "react";
import { playSound } from "./sound";
import * as XLSX from "xlsx";

const API_URL = "http://localhost:8000/api/sentences"; 

export default function Module5() {
  const [sentenceList, setSentenceList] = useState([]);
  
  const [activeTab, setActiveTab] = useState("list"); 
  const [zoomLevel, setZoomLevel] = useState(100);

  // --- STATE TAB "QUẢN LÝ" ---
  const [jpSentence, setJpSentence] = useState("");
  const [vnTranslation, setVnTranslation] = useState("");
  const [notes, setNotes] = useState("");

  // --- TÍNH NĂNG MỚI: TÌM KIẾM & PHÂN TRANG ---
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);

  // --- STATE TAB "SETUP QUIZ" ---
  const [percentRandom, setPercentRandom] = useState(20);
  const [percentHard, setPercentHard] = useState(30);
  const [recentDays, setRecentDays] = useState(2);

  // --- STATE TAB "PLAY QUIZ" ---
  const [quizQueue, setQuizQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [quizResults, setQuizResults] = useState({});
  const [quizHistory, setQuizHistory] = useState([]);

  // LẤY DỮ LIỆU
  useEffect(() => {
    fetch(API_URL)
      .then(res => res.json())
      .then(data => setSentenceList(data))
      .catch(err => console.error("Lỗi tải câu:", err));
  }, []);

  // Reset về 20 item mỗi khi gõ tìm kiếm mới
  useEffect(() => {
    setVisibleCount(20);
  }, [searchQuery]);

  // ==========================================
  // LOGIC TÌM KIẾM, PHÂN TRANG & XUẤT EXCEL
  // ==========================================
  const filteredSentenceList = useMemo(() => {
    let list = sentenceList;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      list = list.filter(v => 
        v.original.toLowerCase().includes(q) ||
        v.translation.toLowerCase().includes(q) ||
        (v.notes && v.notes.toLowerCase().includes(q))
      );
    }
    return list.sort((a, b) => b.difficulty - a.difficulty);
  }, [sentenceList, searchQuery]);

  const visibleSentenceList = filteredSentenceList.slice(0, visibleCount);

  const exportSentencesToExcel = () => {
    if (filteredSentenceList.length === 0) return alert("Không có dữ liệu để xuất!");
    const exportData = filteredSentenceList.map(v => ({
      "Câu tiếng Nhật": v.original,
      "Bản dịch": v.translation,
      "Ghi chú": v.notes || "",
      "Độ khó": v.difficulty,
      "Ngày tạo": new Date(v.createdAt).toLocaleDateString("vi-VN")
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "NguPhap");
    XLSX.writeFile(workbook, "KhoCauNguPhap.xlsx");
  };

  // THÊM CÂU
  const handleAddSentence = async () => {
    if (!jpSentence || !vnTranslation) return;
    
    // Nhận diện cả dấu cách tiếng Anh và dấu cách tiếng Nhật (Full-width space)
    const blocks = jpSentence.split(/[\s ]+/).filter(b => b.trim() !== "");
    if (blocks.length < 2) {
      alert("Câu phải có ít nhất 2 từ (cách nhau bởi dấu cách)!");
      return;
    }

    const maxDifficulty = sentenceList.length > 0 ? Math.max(...sentenceList.map(v => v.difficulty)) : 0;
    
    const newSent = {
      id: Date.now().toString(),
      original: jpSentence.replace(/[\s ]+/g, ' ').trim(), // Chuẩn hóa về 1 loại dấu cách chung
      translation: vnTranslation.trim(),
      notes: notes.trim(),
      blocks: blocks,
      difficulty: maxDifficulty,
      createdAt: new Date().toISOString()
    };

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSent)
      });
      if (!response.ok) throw new Error("Lỗi khi lưu");

      setSentenceList([...sentenceList, newSent]);
      setJpSentence(""); setVnTranslation(""); setNotes("");
      playSound("click");
    } catch (error) {
      alert("Lỗi kết nối tới Server Database!");
    }
  };

  const deleteSentence = async (id) => {
    try {
      await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      setSentenceList(sentenceList.filter(v => v.id !== id));
    } catch (error) { console.error(error); }
  };

  const difficultyDistribution = useMemo(() => {
    const dist = {};
    sentenceList.forEach(v => { dist[v.difficulty] = (dist[v.difficulty] || 0) + 1; });
    return Object.entries(dist).sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [sentenceList]);

  // KHỞI TẠO QUIZ
  const startQuiz = (queue) => {
    if (queue.length === 0) { alert("Không có câu nào thỏa mãn điều kiện!"); return; }
    
    const shuffled = [...queue].sort(() => 0.5 - Math.random());
    setQuizQueue(shuffled);
    
    const initialResults = {};
    shuffled.forEach((q, idx) => {
      initialResults[idx] = {
        status: 'pending', 
        attempts: 0,
        userInput: "", 
        useHint: false, 
        selectedBlocks: [], 
        availableBlocks: [...q.blocks].sort(() => 0.5 - Math.random()) 
      };
    });
    setQuizResults(initialResults);
    setCurrentIndex(0); setCorrectCount(0); setWrongCount(0); setQuizHistory([]);
    setActiveTab("quiz");
  };

  const playTodayNew = () => startQuiz(sentenceList.filter(v => new Date(v.createdAt).toDateString() === new Date().toDateString()));
  const playRandomPercent = () => startQuiz([...sentenceList].sort(() => 0.5 - Math.random()).slice(0, Math.max(1, Math.ceil((percentRandom / 100) * sentenceList.length))));
  const playHardPercent = () => startQuiz([...sentenceList].sort((a, b) => b.difficulty - a.difficulty).slice(0, Math.max(1, Math.ceil((percentHard / 100) * sentenceList.length))));
  const playRecentDays = () => {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - recentDays);
    startQuiz(sentenceList.filter(v => new Date(v.createdAt) >= cutoff));
  };

  const updateCurrentQ = (updates) => {
    setQuizResults(prev => ({ ...prev, [currentIndex]: { ...prev[currentIndex], ...updates } }));
  };

  // LOGIC THẺ TỪ (BLOCKS)
  const selectBlock = (blockStr, arrIdx) => {
    const qData = quizResults[currentIndex];
    if(qData.status === 'correct' || qData.status === 'wrong_final') return;

    const newAvailable = [...qData.availableBlocks];
    newAvailable.splice(arrIdx, 1);
    updateCurrentQ({ 
      selectedBlocks: [...qData.selectedBlocks, blockStr], 
      availableBlocks: newAvailable 
    });
  };

  const deselectBlock = (blockStr, arrIdx) => {
    const qData = quizResults[currentIndex];
    if(qData.status === 'correct' || qData.status === 'wrong_final') return;

    const newSelected = [...qData.selectedBlocks];
    newSelected.splice(arrIdx, 1);
    updateCurrentQ({ 
      selectedBlocks: newSelected, 
      availableBlocks: [...qData.availableBlocks, blockStr] 
    });
  };

  // CHẤM ĐIỂM
  const handleCheckAnswer = async () => {
    const qData = quizResults[currentIndex];
    if (qData.status === 'correct' || qData.status === 'wrong_final') return;

    const currentSent = quizQueue[currentIndex];
    const answerToCheck = qData.useHint ? qData.selectedBlocks.join(" ") : qData.userInput;
    if (!answerToCheck.trim()) return;

    // Xóa bỏ tất cả loại dấu cách thừa khi so sánh
    const normalizedAns = answerToCheck.replace(/[\s ]+/g, ' ').trim().toLowerCase();
    const normalizedTarget = currentSent.original.replace(/[\s ]+/g, ' ').trim().toLowerCase();

    const isCorrect = normalizedAns === normalizedTarget;
    let newAttempts = qData.attempts;
    let newStatus = qData.status;

    if (isCorrect) {
      newStatus = 'correct';
      playSound("correct");
      setCorrectCount(c => c + 1);
      
      const newDiff = Math.max(0, currentSent.difficulty - 1);
      fetch(`${API_URL}/${currentSent.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ difficulty: newDiff }) });
      setSentenceList(prev => prev.map(v => v.id === currentSent.id ? { ...v, difficulty: newDiff } : v));
      
    } else {
      newAttempts += 1;
      playSound("wrong");
      
      const newDiff = currentSent.difficulty + 2;
      fetch(`${API_URL}/${currentSent.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ difficulty: newDiff }) });
      setSentenceList(prev => prev.map(v => v.id === currentSent.id ? { ...v, difficulty: newDiff } : v));

      if (newAttempts >= 2) {
        newStatus = 'wrong_final';
        setWrongCount(c => c + 1);
      } else {
        newStatus = 'wrong_retry';
      }
    }

    updateCurrentQ({ status: newStatus, attempts: newAttempts });

    if (newStatus === 'correct' || newStatus === 'wrong_final') {
      setQuizHistory(prev => [...prev, {
        original: currentSent.original,
        translation: currentSent.translation,
        userAnswer: answerToCheck,
        isCorrect: isCorrect
      }]);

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
      }, 1500);
    }
  };

  const handleEndEarly = () => { playSound("finish"); setActiveTab("summary"); };
  const replayQuiz = () => startQuiz(quizQueue);

  const qData = quizResults[currentIndex] || {};
  const isLocked = qData.status === 'correct' || qData.status === 'wrong_final';

  return (
    <div className="flex flex-col h-[85vh] bg-gray-50 border rounded-xl overflow-hidden relative shadow-lg">
      
      <div className="bg-gray-800 text-white p-2 flex justify-between items-center z-10 shrink-0">
        <span className="font-bold text-sm">Kho Ngữ Pháp (Tổng: {sentenceList.length})</span>
        <div className="flex gap-2 items-center">
          <span className="text-xs">Zoom: {zoomLevel}%</span>
          <button onClick={() => setZoomLevel(z => Math.max(25, z - 25))} className="px-2 bg-gray-600 rounded">-</button>
          <button onClick={() => setZoomLevel(100)} className="px-2 bg-gray-600 rounded">100</button>
          <button onClick={() => setZoomLevel(z => Math.min(200, z + 25))} className="px-2 bg-gray-600 rounded">+</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 relative origin-top">
        <div style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center', transition: 'transform 0.2s ease' }} className="max-w-2xl mx-auto w-full pb-10">
          
          <div className="flex flex-wrap gap-2 mb-6 border-b pb-2">
            <button onClick={() => setActiveTab("list")} className={`px-4 py-2 font-bold rounded ${activeTab === 'list' ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Danh sách & Nạp câu</button>
            <button onClick={() => setActiveTab("setup")} className={`px-4 py-2 font-bold rounded ${activeTab === 'setup' ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Chế độ Luyện ghép</button>
            {activeTab === "quiz" && <button className="px-4 py-2 font-bold rounded bg-purple-600 text-white animate-pulse">Đang làm bài...</button>}
            {activeTab === "summary" && <button className="px-4 py-2 font-bold rounded bg-teal-600 text-white">Review Kết Quả</button>}
          </div>

          {/* TAB 1: LIST */}
          {activeTab === "list" && (
            <div className="bg-white p-4 rounded-xl shadow">
              <div className="flex flex-col gap-3 mb-6 bg-teal-50 p-4 rounded border border-teal-100">
                <input className="border-2 p-2 rounded focus:border-teal-500 outline-none" placeholder="Câu tiếng Nhật (Cách nhau bởi dấu cách. VD: わたし は Tu です)" value={jpSentence} onChange={e => setJpSentence(e.target.value)} />
                <input className="border-2 p-2 rounded focus:border-teal-500 outline-none" placeholder="Bản dịch tiếng Việt (VD: Tôi là Tu)" value={vnTranslation} onChange={e => setVnTranslation(e.target.value)} />
                <div className="flex gap-2">
                  <input className="border-2 p-2 rounded focus:border-teal-500 outline-none flex-1 text-sm italic" placeholder="Ghi chú ngữ pháp (tùy chọn)..." value={notes} onChange={e => setNotes(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddSentence()} />
                  <button onClick={handleAddSentence} className="bg-teal-600 text-white px-6 rounded font-bold hover:bg-teal-700">Lưu câu</button>
                </div>
              </div>

              {/* --- THANH CÔNG CỤ: TÌM KIẾM & XUẤT EXCEL --- */}
              <div className="flex justify-between items-center gap-4 mb-4 mt-2">
                <input 
                  type="text" 
                  placeholder="🔍 Tìm kiếm câu tiếng Nhật, bản dịch, chú thích..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-2 p-2 rounded-lg focus:border-teal-500 outline-none flex-1 shadow-sm"
                />
                <button onClick={exportSentencesToExcel} className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700 transition shadow-md whitespace-nowrap">
                  📊 Xuất Excel
                </button>
              </div>

              <div className="overflow-x-auto border rounded">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 border-b">
                    <tr>
                      <th className="p-3">Câu tiếng Nhật</th>
                      <th className="p-3">Dịch / Ghi chú</th>
                      <th className="p-3 text-center">Độ khó</th>
                      <th className="p-3 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSentenceList.map(v => (
                      <tr key={v.id} className="hover:bg-gray-50 border-b last:border-0 transition">
                        <td className="p-3 font-bold text-teal-800">{v.original}</td>
                        <td className="p-3">
                          <p className="font-semibold text-gray-700">{v.translation}</p>
                          {v.notes && <p className="text-xs text-gray-500 italic mt-1 bg-yellow-50 p-1 rounded inline-block">💡 {v.notes}</p>}
                        </td>
                        <td className="p-3 text-center"><span className={`px-2 py-1 rounded font-bold text-xs ${v.difficulty > 3 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>Điểm: {v.difficulty}</span></td>
                        <td className="p-3 text-center"><button onClick={() => deleteSentence(v.id)} className="text-red-500 hover:bg-red-500 hover:text-white border border-red-500 px-2 py-1 rounded text-xs">Xóa</button></td>
                      </tr>
                    ))}
                    {visibleSentenceList.length === 0 && (
                      <tr><td colSpan="4" className="text-center p-4 text-gray-500">Không tìm thấy câu nào!</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* NÚT TẢI THÊM */}
              {visibleCount < filteredSentenceList.length && (
                <div className="text-center mt-4">
                  <button 
                    onClick={() => setVisibleCount(prev => prev + 20)} 
                    className="bg-gray-200 text-gray-700 px-6 py-2 rounded-full font-bold hover:bg-gray-300 transition shadow"
                  >
                    👇 Xem thêm 20 câu (Còn {filteredSentenceList.length - visibleCount} câu)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SETUP */}
          {activeTab === "setup" && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-green-500 flex justify-between items-center">
                <div><h3 className="font-bold text-lg">1. Câu mới nạp hôm nay</h3></div>
                <button onClick={playTodayNew} className="bg-green-600 text-white px-6 py-2 rounded font-bold">Luyện ngay</button>
              </div>

              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-blue-500 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-lg">2. Trộn ngẫu nhiên</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm">Ôn tập</span><input type="number" value={percentRandom} onChange={e => setPercentRandom(e.target.value)} className="w-16 border rounded p-1 text-center" max="100"/><span className="text-sm">% câu.</span>
                  </div>
                </div>
                <button onClick={playRandomPercent} className="bg-blue-600 text-white px-6 py-2 rounded font-bold">Luyện ngay</button>
              </div>

              <div className="bg-white p-5 rounded-xl shadow border-l-4 border-red-500">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-red-600">3. Ôn tập câu khó</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm">Lấy top</span><input type="number" value={percentHard} onChange={e => setPercentHard(e.target.value)} className="w-16 border border-red-300 rounded p-1 text-center"/><span className="text-sm">% câu khó nhất.</span>
                    </div>
                  </div>
                  <button onClick={playHardPercent} className="bg-red-600 text-white px-6 py-2 rounded font-bold">Luyện ngay</button>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border">
                  <p className="text-xs font-bold text-gray-500 mb-3 uppercase">📊 Phổ điểm độ khó</p>
                  <div className="flex flex-wrap gap-2">
                    {difficultyDistribution.map(([diff, count]) => (
                      <div key={diff} className="bg-white border rounded px-3 py-1 shadow-sm flex flex-col items-center">
                        <span className="text-red-500 font-bold text-sm">Điểm {diff}</span><span className="text-gray-500 text-xs">{count} câu</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: QUIZ */}
          {activeTab === "quiz" && quizQueue.length > 0 && (
            <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-teal-200">
              
              <div className="flex justify-between items-center border-b pb-4 mb-6">
                <div className="font-bold text-gray-500">
                  Câu: <span className="text-2xl text-teal-700 mx-1">{currentIndex + 1}</span> / {quizQueue.length}
                </div>
                <div className="flex gap-4 items-center">
                  <div className="flex gap-4 font-bold text-sm bg-gray-50 px-4 py-2 rounded-full border">
                    <span className="text-green-600">✅ {correctCount}</span><span className="text-gray-300">|</span><span className="text-red-500">❌ {wrongCount}</span>
                  </div>
                  <button onClick={handleEndEarly} className="text-sm bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1 rounded font-bold">Kết thúc sớm</button>
                </div>
              </div>

              <div className="text-center mb-8">
                <p className="text-gray-400 font-medium mb-3 uppercase text-sm">Hãy dịch câu này sang tiếng Nhật:</p>
                <h1 className="text-4xl font-black text-gray-800">{quizQueue[currentIndex].translation}</h1>
              </div>

              <div className="flex justify-center mb-6">
                <div className="bg-gray-100 p-1 rounded-lg inline-flex">
                  <button onClick={() => updateCurrentQ({useHint: false})} className={`px-4 py-2 rounded-md text-sm font-bold transition ${!qData.useHint ? 'bg-white shadow text-teal-700' : 'text-gray-500 hover:bg-gray-200'}`}>✍️ Tự nhập thủ công</button>
                  <button onClick={() => updateCurrentQ({useHint: true})} className={`px-4 py-2 rounded-md text-sm font-bold transition ${qData.useHint ? 'bg-white shadow text-teal-700' : 'text-gray-500 hover:bg-gray-200'}`}>🧩 Ghép thẻ từ</button>
                </div>
              </div>

              <div className={`p-4 rounded-xl border-2 transition ${qData.status === 'correct' ? 'border-green-500 bg-green-50' : qData.status === 'wrong_retry' ? 'border-red-400 bg-red-50' : qData.status === 'wrong_final' ? 'border-red-500 bg-red-50' : 'border-gray-200'}`}>
                
                {!qData.useHint && (
                  <div className="flex flex-col gap-3">
                    <input 
                      type="text" 
                      value={qData.userInput} 
                      onChange={e => updateCurrentQ({ userInput: e.target.value })}
                      onKeyDown={e => e.key === 'Enter' && handleCheckAnswer()}
                      disabled={isLocked}
                      placeholder="Gõ đáp án tiếng Nhật (cách nhau bởi khoảng trắng)..." 
                      className="w-full border p-4 rounded-lg text-lg font-medium outline-none focus:border-teal-500"
                    />
                  </div>
                )}

                {qData.useHint && (
                  <div>
                    <div className="min-h-16 bg-white border-2 border-dashed border-gray-300 rounded-lg p-3 flex flex-wrap gap-2 mb-6">
                      {qData.selectedBlocks.length === 0 && <span className="text-gray-400 text-sm flex items-center">Bấm vào thẻ bên dưới để xếp câu...</span>}
                      {qData.selectedBlocks.map((block, idx) => (
                        <button key={idx} onClick={() => deselectBlock(block, idx)} disabled={isLocked} className="bg-teal-100 border border-teal-300 text-teal-800 px-4 py-2 rounded shadow-sm font-bold hover:bg-teal-200 hover:-translate-y-1 transition">
                          {block}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {qData.availableBlocks.map((block, idx) => (
                        <button key={idx} onClick={() => selectBlock(block, idx)} disabled={isLocked} className="bg-white border-2 border-gray-200 text-gray-700 px-4 py-2 rounded shadow-sm font-bold hover:border-teal-400 hover:text-teal-600 transition">
                          {block}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="text-center mt-6">
                  <button onClick={handleCheckAnswer} disabled={isLocked} className="bg-teal-600 hover:bg-teal-700 disabled:bg-gray-400 text-white px-10 py-3 rounded-xl font-bold shadow-md transition">
                    Kiểm tra
                  </button>
                </div>
              </div>

              {qData.status === 'wrong_final' && (
                <div className="mt-6 bg-blue-50 border-2 border-blue-200 rounded-xl p-5 text-center animate-fade-in">
                  <p className="text-sm font-bold text-blue-500 mb-2 uppercase">👉 Câu đúng là:</p>
                  <p className="text-2xl font-black text-blue-800 mb-4">{quizQueue[currentIndex].original}</p>
                  {quizQueue[currentIndex].notes && (
                    <div className="bg-white p-3 rounded border border-blue-100 text-gray-700 text-sm text-left inline-block">
                      <span className="font-bold">💡 Ghi chú: </span> {quizQueue[currentIndex].notes}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-100">
                <button onClick={() => setCurrentIndex(prev => prev - 1)} disabled={currentIndex === 0} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 disabled:opacity-40">← Câu trước</button>
                <button onClick={() => setCurrentIndex(prev => prev + 1)} disabled={currentIndex === quizQueue.length - 1} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 disabled:opacity-40">Câu tiếp →</button>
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
                  <thead className="bg-teal-50 sticky top-0">
                    <tr><th className="p-3 border-b">Câu hỏi</th><th className="p-3 border-b">Đáp án chuẩn</th><th className="p-3 border-b">Đã trả lời</th><th className="p-3 border-b text-center">Kết quả</th></tr>
                  </thead>
                  <tbody>
                    {quizQueue.map((item, idx) => {
                      const res = quizResults[idx];
                      const isSkipped = res.status === 'pending' || res.status === 'wrong_retry';
                      const uAns = res.useHint ? res.selectedBlocks.join(" ") : res.userInput;
                      return (
                        <tr key={idx} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="p-3 font-semibold">{item.translation}</td>
                          <td className="p-3 text-teal-700">{item.original}</td>
                          <td className="p-3">{isSkipped ? "-" : <span className={res.status === 'correct' ? "text-green-600" : "text-red-500 line-through"}>{uAns}</span>}</td>
                          <td className="p-3 text-center text-xl">{isSkipped ? "⏭️" : (res.status === 'correct' ? "✅" : "❌")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-3 justify-center">
                <button onClick={replayQuiz} className="bg-teal-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-teal-700 shadow-md">🔄 Chơi lại ván này</button>
                <button onClick={() => setActiveTab("setup")} className="bg-orange-100 text-orange-700 border border-orange-200 px-6 py-3 rounded-lg font-bold hover:bg-orange-200">⚙️ Tạo ván mới</button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}