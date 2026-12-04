import { Router } from "express";
import {
  listar, buscarPorId, criar, atualizar, atualizarParcial, remover,
} from "../controllers/clienteController.js";
import { validarId } from "../middlewares/erros.js";

const router = Router();

router.get("/clientes", listar);
router.post("/clientes", criar);
router.get("/clientes/:id", validarId, buscarPorId);
router.put("/clientes/:id", validarId, atualizar);
router.patch("/clientes/:id", validarId, atualizarParcial);
router.delete("/clientes/:id", validarId, remover);

export default router;
