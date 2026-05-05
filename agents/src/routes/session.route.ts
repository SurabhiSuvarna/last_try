import { Router, Response } from "express";
import { CreationRequest } from "../types/request";

const router = Router();

router.get("/", (req: CreationRequest, res: Response) => {
  res.json({ session: req.session.creation || null });
});

router.post("/reset", (req: CreationRequest, res: Response) => {
  req.session.destroy(() => {
    res.json({ message: "Session reset" });
  });
});

export default router;
