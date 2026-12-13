const express = require("express");
const router = express.Router();

const {
  createGroup,
  getGroups,
  updateGroup,
  deleteGroup
} = require("../controllers/groupController");

router.post("/", createGroup);
router.get("/:user_id", getGroups);
router.put("/:group_id", updateGroup);
router.delete("/:group_id", deleteGroup);

module.exports = router;
