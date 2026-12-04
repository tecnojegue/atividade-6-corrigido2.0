import { Router } from "express";
import { PLANOS } from "../config/planos.js";

const router = Router();

// Lista os planos: [{ diasPorSemana: 1, mensalidade: 79.9 }, ...]
router.get("/planos", (req, res) =>
  res.status(200).json(Object.entries(PLANOS).map(([dias, mensalidade]) => ({ diasPorSemana: Number(dias), mensalidade }))));

export default router;
