const pool = require("../config/db");

// MEMBUAT GRUP TABUNGAN
exports.createGroup = async (req, res) => {
  const client = await pool.connect();

  try {
    const { group_name, purpose, target_amount, creator_id } = req.body;

    if (!group_name || !creator_id || target_amount === undefined) {
      return res.status(400).json({
        message: "Nama grup, target tabungan, dan creator wajib diisi."
      });
    }

    if (Number(target_amount) < 0 || !Number.isFinite(Number(target_amount))) {
      return res.status(400).json({
        message: "Target tabungan harus berupa angka minimal 0."
      });
    }

    await client.query("BEGIN");

    const group = await client.query(
      `INSERT INTO savings_groups
       (group_name, purpose, target_amount, creator_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [group_name, purpose || null, target_amount, creator_id]
    );

    await client.query(
      `INSERT INTO group_members (group_id, user_id, member_role)
       VALUES ($1, $2, 'creator')`,
      [group.rows[0].group_id, creator_id]
    );

    await client.query("COMMIT");

    res.status(201).json({
      message: "Grup tabungan berhasil dibuat!",
      group: group.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create group error:", error.message);

    res.status(500).json({
      message: "Gagal membuat grup tabungan."
    });

  } finally {
    client.release();
  }
};

// MELIHAT DAFTAR GRUP PENGGUNA
exports.getGroups = async (req, res) => {
  try {
    const { user_id } = req.params;

    const result = await pool.query(
      `SELECT g.*, gm.member_role, b.current_balance
       FROM group_members gm
       JOIN savings_groups g ON gm.group_id = g.group_id
       LEFT JOIN group_balances b ON g.group_id = b.group_id
       WHERE gm.user_id = $1
       ORDER BY g.created_at DESC`,
      [user_id]
    );

    res.json({
      message: "Daftar grup berhasil diambil.",
      groups: result.rows
    });

  } catch (error) {
    console.error("Get groups error:", error.message);

    res.status(500).json({
      message: "Gagal mengambil daftar grup."
    });
  }
};


 
// MENGEDIT GRUP TABUNGAN
exports.updateGroup = async (req, res) => {
  try {
    const { group_id } = req.params;
    const { group_name, purpose, target_amount } = req.body;

    if (!group_name || target_amount === undefined) {
      return res.status(400).json({
        message: "Nama grup dan target tabungan wajib diisi."
      });
    }

    if (!Number.isFinite(Number(target_amount)) || Number(target_amount) < 0) {
      return res.status(400).json({
        message: "Target tabungan harus berupa angka minimal 0."
      });
    }

    const result = await pool.query(
      `UPDATE savings_groups
       SET group_name = $1,
           purpose = $2,
           target_amount = $3
       WHERE group_id = $4
       RETURNING *`,
      [group_name, purpose || null, target_amount, group_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Grup tidak ditemukan."
      });
    }

    res.json({
      message: "Grup tabungan berhasil diperbarui!",
      group: result.rows[0]
    });

  } catch (error) {
    console.error("Update group error:", error.message);

    res.status(500).json({
      message: "Gagal mengedit grup tabungan."
    });
  }
};

// MENGHAPUS GRUP TABUNGAN
exports.deleteGroup = async (req, res) => {
  try {
    const { group_id } = req.params;

    const result = await pool.query(
      `DELETE FROM savings_groups
       WHERE group_id = $1
       RETURNING *`,
      [group_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Grup tidak ditemukan."
      });
    }

    res.json({
      message: "Grup tabungan berhasil dihapus!"
    });

  } catch (error) {
    console.error("Delete group error:", error.message);

    res.status(500).json({
      message: "Gagal menghapus grup tabungan."
    });
  }
};
