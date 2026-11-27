import express, { type Request, type Response } from "express";
import { Not } from "typeorm";
import { AppDataSource } from "../data-source.js";
import { User } from "../entity/user.js";

const router = express.Router();

// Instancia o repositório de usuários uma única vez para reutilizar em todas as rotas
const userRepository = AppDataSource.getRepository(User);

/**
 * Função auxiliar para extrair e validar o ID enviado na URL.
 * Retorna o número convertido ou null caso não seja um número válido.
 */
function parseId(paramId: string): number | null {
  const id = Number(paramId);
  return Number.isNaN(id) ? null : id;
}

/**
 * [POST] /user
 * Cadastra um novo usuário após validar campos obrigatórios e duplicidade de e-mail.
 */
router.post("/user", async (req: Request, res: Response) => {
  try {
    const { name, email, ...rest } = req.body;

    // 1. Validação básica dos campos obrigatórios
    if (!name?.trim() || !email?.trim()) {
      res.status(400).json({ msg: "Nome e e-mail são obrigatórios!" });
      return;
    }

    // 2. Verifica se o e-mail já está em uso
    const existingUser = await userRepository.findOne({ where: { email } });
    if (existingUser) {
      res.status(409).json({ msg: "Já existe um usuário cadastrado com este e-mail!" });
      return;
    }

    // 3. Cria a instância da entidade e salva no banco de dados
    const novoUser = userRepository.create({ name, email, ...rest });
    await userRepository.save(novoUser);

    res.status(201).json({ novoUser, msg: "Usuário cadastrado com sucesso!" });
  } catch (error) {
    console.error("Erro ao cadastrar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao cadastrar usuário." });
  }
});

/**
 * [GET] /users
 * Retorna a lista de todos os usuários cadastrados.
 */
router.get("/users", async (_req: Request, res: Response) => {
  try {
    const users = await userRepository.find();
    res.status(200).json(users);
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    res.status(500).json({ msg: "Erro interno ao listar usuários." });
  }
});

/**
 * [GET] /users/:id
 * Busca um usuário específico pelo seu ID.
 */
router.get("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida se o ID passado na rota é um número válido
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    // 2. Busca o usuário no banco
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      res.status(404).json({ msg: "Usuário não encontrado!" });
      return;
    }

    res.status(200).json({ user, msg: "Ok!" });
  } catch (error) {
    console.error("Erro ao buscar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao buscar usuário." });
  }
});

/**
 * [PUT] /users/:id
 * Atualiza os dados de um usuário existente.
 */
router.put("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida o ID da rota
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    const { name, email, ...rest } = req.body;

    // 2. Valida o preenchimento dos campos obrigatórios
    if (!name?.trim()) {
      res.status(400).json({ msg: "Preencher campo Nome!" });
      return;
    }

    if (!email?.trim()) {
      res.status(400).json({ msg: "Preencher campo e-mail!" });
      return;
    }

    // 3. Verifica se o usuário que será editado realmente existe
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      res.status(404).json({ msg: "Usuário não cadastrado!" });
      return;
    }

    // 4. Garante que o novo e-mail não pertence a OUTRO usuário (id != idUser)
    const emailInUse = await userRepository.findOne({
      where: {
        email,
        id: Not(idUser),
      },
    });

    if (emailInUse) {
      res.status(409).json({ msg: "E-mail já cadastrado para outro usuário!" });
      return;
    }

    // 5. Mescla os novos dados com o registro atual e salva no banco
    userRepository.merge(user, { name, email, ...rest });
    const updateUser = await userRepository.save(user);

    res.status(200).json({ updateUser, msg: "Usuário atualizado com sucesso!" });
  } catch (error) {
    console.error("Erro ao atualizar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao atualizar usuário." });
  }
});

/**
 * [DELETE] /users/:id
 * Remove um usuário do banco de dados pelo ID.
 */
router.delete("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida o ID da rota
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    // 2. Verifica se o usuário existe antes de tentar remover
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      res.status(404).json({ msg: "Usuário não encontrado!" });
      return;
    }

    // 3. Remove o registro do banco
    const deleteUser = await userRepository.remove(user);
    res.status(200).json({ deleteUser, msg: "Usuário removido com sucesso!" });
  } catch (error) {
    console.error("Erro ao deletar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao remover usuário." });
  }
});

export default router;
