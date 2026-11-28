import "reflect-metadata";
import express, { type Request, type Response } from "express";
import cors from "cors";
import { AppDataSource } from "./data-source.js";
import userControllers from "./controllers/user.js";

const app = express();

app.use(express.json());
app.use(cors());

// Rota de teste (descomentada e fechada corretamente)
app.get("/", (_req: Request, res: Response) => {
  res.send("Oi, legal!");
});

// Suas rotas de usuário
app.use("/", userControllers);

// Inicializa o banco primeiro e só depois sobe o servidor
AppDataSource.initialize()
  .then(() => {
    console.log("ok! - db");

    app.listen(4000, () => {
      console.log("4000 -> ok!");
    });
  })
  .catch((error) => {
    console.log("Erro ao conectar no banco:", error);
  });
