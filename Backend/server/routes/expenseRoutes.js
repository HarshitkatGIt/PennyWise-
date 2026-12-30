const { Router } = require("express");
const expenseController = require("../controllers/expenseController");
const auth = require("../middleware/auth");

const router = Router();

router.use(auth);

router.get("/", expenseController.getAll);
router.post("/", expenseController.create);
router.get("/:id", expenseController.getById);
router.put("/:id", expenseController.update);
router.delete("/:id", expenseController.remove);

module.exports = router;
