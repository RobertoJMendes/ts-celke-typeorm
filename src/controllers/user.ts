import express, { type Request, type Response } from "express";
import { Not } from "typeorm";
import { AppDataSource } from "../data-source.js";
import { User } from "../entity/user.js";

// Inicializa o roteador do Express para agrupar as rotas de usuários
const router = express.Router();

// Obtém o repositório do TypeORM para a entidade User (camada de acesso ao banco de dados)
const userRepository = AppDataSource.getRepository(User);

/**
 * Extrai e valida o ID recebido como parâmetro na URL.
 * Aceita `string | undefined` para compatibilidade com a tipagem estrita do Express.
 *
 * @param paramId - Valor bruto vindo de `req.params.id`
 * @returns O número inteiro positivo convertido ou `null` caso seja inválido
 */
function parseId(paramId?: string): number | null {
  // Se o parâmetro não foi enviado ou é vazio, já descarta como inválido
  if (!paramId) return null;

  const id = Number(paramId);

  // Garante que o ID seja um número inteiro (sem casas decimais) e maior que zero
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Valida, limpa e extrai apenas os campos permitidos do corpo da requisição (`req.body`).
 * Isso previne vulnerabilidades de "Mass Assignment" (quando um usuário envia campos extras
 * como `id` ou `isAdmin` tentando sobrescrever colunas protegidas no banco).
 *
 * @param body - Corpo bruto da requisição HTTP
 * @returns Um objeto contendo os dados sanitizados (`data`) ou uma mensagem de erro (`error`)
 */
function validateAndSanitizeUserInput(body: unknown) {
  // Faz o cast seguro para um objeto genérico de chave/valor
  const data = body as Record<string, unknown>;

  // Verifica se os campos são realmente do tipo string antes de aplicar métodos de texto,
  // evitando falhas em tempo de execução caso enviem números, arrays ou objetos no JSON
  const name = typeof data?.name === "string" ? data.name.trim() : "";
  const email =
    typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";

  // Verifica se algum dos campos obrigatórios ficou vazio após remover os espaços
  if (!name || !email) {
    return { error: "Nome e e-mail são obrigatórios!" };
  }

  return { data: { name, email } };
}

/**
 * [POST] /users
 * Rota responsável por cadastrar um novo usuário no sistema.
 */
router.post("/users", async (req: Request, res: Response) => {
  try {
    // 1. Valida e sanitiza os dados enviados no corpo da requisição
    const validation = validateAndSanitizeUserInput(req.body);
    if (validation.error || !validation.data) {
      res.status(400).json({ msg: validation.error });
      return;
    }

    const { name, email } = validation.data;

    // 2. Verifica se já existe outro usuário cadastrado com o mesmo e-mail (já em minúsculas)
    const existingUser = await userRepository.findOne({ where: { email } });
    if (existingUser) {
      // Status 409 (Conflict): indica conflito com o estado atual do banco (dado duplicado)
      res
        .status(409)
        .json({ msg: "Já existe um usuário cadastrado com este e-mail!" });
      return;
    }

    // 3. Cria a instância da entidade User em memória e a persiste no banco de dados
    const novoUser = userRepository.create({ name, email });
    await userRepository.save(novoUser);

    // 4. Retorna status 201 (Created) junto com os dados do usuário recém-criado
    res
      .status(201)
      .json({ user: novoUser, msg: "Usuário cadastrado com sucesso!" });
  } catch (error) {
    console.error("Erro ao cadastrar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao cadastrar usuário." });
  }
});

/**
 * [GET] /users
 * Rota responsável por listar todos os usuários cadastrados no banco.
 */
router.get("/users", async (_req: Request, res: Response) => {
  try {
    // Busca todos os registros da tabela de usuários
    const users = await userRepository.find();

    // Retorna a lista completa com status 200 (OK)
    res.status(200).json(users);
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    res.status(500).json({ msg: "Erro interno ao listar usuários." });
  }
});

/**
 * [GET] /users/:id
 * Rota responsável por buscar os detalhes de um único usuário através do seu ID.
 */
router.get("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida o parâmetro ID recebido na URL
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    // 2. Consulta o banco de dados buscando pelo ID válido
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      // Status 404 (Not Found): o ID é válido, mas não existe registro correspondente
      res.status(404).json({ msg: "Usuário não encontrado!" });
      return;
    }

    // 3. Retorna o usuário encontrado
    res.status(200).json({ user, msg: "Ok!" });
  } catch (error) {
    console.error("Erro ao buscar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao buscar usuário." });
  }
});

/**
 * [PUT] /users/:id
 * Rota responsável por atualizar os dados de um usuário existente.
 */
router.put("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida o ID informado na URL
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    // 2. Valida e limpa os novos dados enviados no corpo da requisição
    const validation = validateAndSanitizeUserInput(req.body);
    if (validation.error || !validation.data) {
      res.status(400).json({ msg: validation.error });
      return;
    }

    const { name, email } = validation.data;

    // 3. Verifica se o usuário que se deseja atualizar realmente existe no banco
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      res.status(404).json({ msg: "Usuário não encontrado!" });
      return;
    }

    // 4. Verifica se o novo e-mail já está sendo utilizado por OUTRO usuário.
    // O operador `Not(idUser)` ignora o próprio usuário que está sendo editado no momento.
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

    // 5. Mescla os novos dados ao objeto existente e salva as alterações no banco
    userRepository.merge(user, { name, email });
    const updatedUser = await userRepository.save(user);

    // 6. Retorna o registro atualizado
    res
      .status(200)
      .json({ user: updatedUser, msg: "Usuário atualizado com sucesso!" });
  } catch (error) {
    console.error("Erro ao atualizar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao atualizar usuário." });
  }
});

/**
 * [DELETE] /users/:id
 * Rota responsável por excluir permanentemente um usuário do banco de dados.
 */
router.delete("/users/:id", async (req: Request, res: Response) => {
  try {
    // 1. Valida o ID informado na URL
    const idUser = parseId(req.params.id);
    if (!idUser) {
      res.status(400).json({ msg: "ID inválido!" });
      return;
    }

    // 2. Busca o registro no banco antes de tentar removê-lo
    const user = await userRepository.findOne({ where: { id: idUser } });
    if (!user) {
      res.status(404).json({ msg: "Usuário não encontrado!" });
      return;
    }

    // 3. Remove o usuário do banco de dados
    await userRepository.remove(user);

    // 4. Retorna os dados do usuário removido como confirmação
    res.status(200).json({ user, msg: "Usuário removido com sucesso!" });
  } catch (error) {
    console.error("Erro ao deletar usuário:", error);
    res.status(500).json({ msg: "Erro interno ao remover usuário." });
  }
});

export default router;
