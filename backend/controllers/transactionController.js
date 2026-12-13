const pool = require("../config/db");

// MENAMBAH PEMASUKAN ATAU PENGELUARAN
exports.createTransaction = async (req, res) => {
  try {
    const {
      group_id,
      user_id,
      transaction_type,
      amount,
      description
    } = req.body;

    if (!group_id || !user_id || !transaction_type || amount === undefined) {
      return res.status(400).json({
        message: "Data transaksi wajib dilengkapi."
      });
    }

    if (!["income", "expense"].includes(transaction_type)) {
      return res.status(400).json({
        message: "Jenis transaksi harus income atau expense."
      });
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({
        message: "Nominal transaksi harus lebih dari 0."
      });
    }

    const member = await pool.query(
      `SELECT member_id FROM group_members
       WHERE group_id = $1 AND user_id = $2`,
      [group_id, user_id]
    );

    if (member.rows.length === 0) {
      return res.status(403).json({
        message: "Pengguna bukan anggota grup."
      });
    }

    const result = await pool.query(
      `INSERT INTO transactions
       (group_id, user_id, transaction_type, amount, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [group_id, user_id, transaction_type, amount, description || null]
    );

    res.status(201).json({
      message: "Transaksi berhasil ditambahkan!",
      transaction: result.rows[0]
    });

  } catch (error) {
    console.error("Transaction error:", error.message);

    res.status(500).json({
      message: "Gagal menambahkan transaksi."
    });
  }
};

// MELIHAT RIWAYAT TRANSAKSI
exports.getTransactions = async (req, res) => {
  try {
    const { group_id } = req.params;

    const result = await pool.query(
      `SELECT t.*, u.full_name
       FROM transactions t
       JOIN users u ON t.user_id = u.user_id
       WHERE t.group_id = $1
       ORDER BY t.transaction_date DESC`,
      [group_id]
    );

    res.json({
      message: "Riwayat transaksi berhasil diambil.",
      transactions: result.rows
    });

  } catch (error) {
    console.error("Get transactions error:", error.message);

    res.status(500).json({
      message: "Gagal mengambil riwayat transaksi."
    });
  }
};


 
// MENGHAPUS TRANSAKSI
exports.deleteTransaction = async (req, res) => {
  try {
    const { transaction_id } = req.params;

    const result = await pool.query(
      "DELETE FROM transactions WHERE transaction_id = $1 RETURNING *",
      [transaction_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Transaksi tidak ditemukan."
      });
    }

    res.json({
      message: "Transaksi berhasil dihapus!"
    });

  } catch (error) {
    console.error("Delete transaction error:", error.message);

    res.status(500).json({
      message: "Gagal menghapus transaksi."
    });
  }
};


// MENGEDIT TRANSAKSI
exports.updateTransaction = async (req, res) => {
  try {
    const { transaction_id } = req.params;
    const { transaction_type, amount, description } = req.body;

    if (!["income", "expense"].includes(transaction_type)) {
      return res.status(400).json({
        message: "Jenis transaksi tidak valid."
      });
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({
        message: "Nominal harus lebih dari 0."
      });
    }

    const result = await pool.query(
      `UPDATE transactions
       SET transaction_type = $1,
           amount = $2,
           description = $3
       WHERE transaction_id = $4
       RETURNING *`,
      [transaction_type, amount, description || null, transaction_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Transaksi tidak ditemukan."
      });
    }

    res.json({
      message: "Transaksi berhasil diperbarui!",
      transaction: result.rows[0]
    });

  } catch (error) {
    console.error("Update transaction error:", error.message);

    res.status(500).json({
      message: "Gagal mengedit transaksi."
    });
  }
};
