import { Router } from "express";
import multer from "multer";
import {
  handleFormAssist,
  handleOrchestration,
} from "../controllers/orchestrate.controller";

const router = Router();

// Consistent file size limit with upload route
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

router.post("/", upload.single("file"), handleOrchestration);
router.post("/form-assist", handleFormAssist);

export default router;
