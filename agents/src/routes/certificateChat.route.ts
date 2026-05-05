import { Router } from "express";
import { handleCertificateChat } from "../controllers/certificateChat.controller";

const router = Router();

router.post("/", handleCertificateChat);

export default router;
