const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

let games = {}; // aktif oyunları tutacağız

io.on("connection", (socket) => {
  console.log("Yeni kullanıcı bağlandı:", socket.id);

  // 🎤 Oyun oluşturma
  socket.on("createGame", (gameCode) => {
    games[gameCode] = { players: [], host: socket.id, currentQuestion: null };
    socket.join(gameCode);
    console.log("Yeni oyun oluşturuldu:", gameCode);
  });

  socket.on("joinGame", ({ gameCode, name }) => {
  const game = games[gameCode];

  if (!game) {
    socket.emit("joinError", "Geçersiz oyun kodu!");
    return;
  }

  // önce oyuncu ismi var mı kontrol et
  const alreadyExists = game.players.some(
    (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
  );

  if (alreadyExists) {
    socket.emit("joinError", "Bu isim zaten kullanılıyor!");
    return; // ❗ burada return olmazsa oyuncu eklenmeye devam eder
  }

  // yeni oyuncuyu ekle
  const newPlayer = { id: socket.id, name: name.trim(), score: 0 };
  game.players.push(newPlayer);
  socket.join(gameCode);

  socket.emit("joinSuccess", "Kayıt Başarılı. Oyun birazdan başlayacak.");
  io.to(gameCode).emit("playersUpdate", game.players);

  console.log(`✅ Oyuncu eklendi: ${name} (kod: ${gameCode})`);
});


  // 📢 Host soru başlatır
  socket.on("startQuestion", ({ gameCode, question }) => {
    if (games[gameCode]) {
      games[gameCode].currentQuestion = question;
      io.to(gameCode).emit("newQuestion", question);
      console.log("Soru başlatıldı:", question.text);
    }
  });

  // ✅ Oyuncu cevap gönderir
  socket.on("sendAnswer", ({ gameCode, answer, playerId }) => {
    const game = games[gameCode];
    if (game && game.currentQuestion) {
      const player = game.players.find((p) => p.id === playerId);
      if (player) {
        if (answer === game.currentQuestion.correct) {
          player.score += 100; // doğruya 100 puan
          console.log(`${player.name} doğru bildi! Skor: ${player.score}`);
        } else {
          console.log(`${player.name} yanlış cevap verdi.`);
        }
      }
      io.to(gameCode).emit("playersUpdate", game.players);
    }
  });

  // 🔌 Oyuncu ayrıldığında
  socket.on("disconnect", () => {
    console.log("Kullanıcı ayrıldı:", socket.id);
    // Oyuncu hangi oyundaysa oradan sil
    for (const code in games) {
      const game = games[code];
      const index = game.players.findIndex((p) => p.id === socket.id);
      if (index !== -1) {
        console.log("Oyuncu silindi:", game.players[index].name);
        game.players.splice(index, 1);
        io.to(code).emit("playersUpdate", game.players);
        break;
      }
    }
  });
});

server.listen(4000, () => {
  console.log("✅ Server çalışıyor: http://localhost:4000");
});
