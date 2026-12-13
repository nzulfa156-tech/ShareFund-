const express = require("express");
const router = express.Router();

const {
  createTransaction,
  getTransactions,
  deleteTransaction,
  updateTransaction
} = require("../controllers/transactionController");

router.post("/", createTransaction);
router.get("/:group_id", getTransactions);
router.delete("/:transaction_id", deleteTransaction);
router.put("/:transaction_id", updateTransaction);

module.exports = router;
