// src/sound.js
export const playSound = (type) => {
  // Ánh xạ các loại hành động với file mp3 tương ứng trong thư mục public
  const audioFiles = {
    correct: "/sounds/correct.mp3",
    wrong: "/sounds/wrong.mp3",
    click: "/sounds/click.mp3",
    finish: "/sounds/finish.mp3"
  };

  if (audioFiles[type]) {
    const audio = new Audio(audioFiles[type]);
    audio.volume = 0.6; // Đặt âm lượng ở mức 60% cho đỡ chói tai
    
    // Bắt lỗi trong trường hợp trình duyệt chặn tự động phát âm thanh
    audio.play().catch(error => {
      console.log("Trình duyệt chặn âm thanh:", error);
    });
  }
};