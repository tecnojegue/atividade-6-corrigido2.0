import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import clienteRoutes from "./routes/clienteRoutes.js";
import planoRoutes from "./routes/planoRoutes.js";
import { rotaNaoEncontrada, tratadorDeErros } from "./middlewares/erros.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Interface web (front-end) servida pelo próprio Express
app.use(express.static(path.resolve(__dirname, "../public")));
app.use(planoRoutes);
app.use(clienteRoutes);

app.use(rotaNaoEncontrada);
app.use(tratadorDeErros);

export default app;
