const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const groupRoutes = require("./routes/groupRoutes");
const transactionRoutes = require("./routes/transactionRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Halaman utama API
app.get("/", (req, res) => {
  res.json({
    message: "ShareFund API berhasil dijalankan!"
  });
});

// Tes koneksi database
app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({
      message: "Database ShareFund berhasil terhubung!",
      time: result.rows[0].now
    });
  } catch (error) {
    res.status(500).json({
      message: "Koneksi database gagal",
      error: error.message
    });
  }
});

// Routes Register dan Login
app.use("/api/auth", authRoutes);

// Routes Grup Tabungan
app.use("/api/groups", groupRoutes);

// Routes Transaksi
app.use("/api/transactions", transactionRoutes);

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
