const { Router } = require("express");
const categoryController = require("../controllers/categoryController");
const auth = require("../middleware/auth");

const router = Router();

router.use(auth);

router.get("/", categoryController.getAll);
router.post("/", categoryController.create);
router.delete("/:id", categoryController.remove);

module.exports = router;
