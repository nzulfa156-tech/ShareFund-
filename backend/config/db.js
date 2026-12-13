const { Pool } = require("pg");
const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env")
});

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD
});

pool.connect()
  .then((client) => {
    console.log("Database ShareFund berhasil terhubung!");
    client.release();
  })
  .catch((error) => {
    console.error("Koneksi database gagal:", error.message);
  });

module.exports = pool;