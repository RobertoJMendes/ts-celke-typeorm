import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUserRepository = vi.hoisted(() => ({
  findOne: vi.fn(),
  find: vi.fn(),
  create: vi.fn(),
  save: vi.fn(),
  merge: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("../src/data-source.js", () => ({
  AppDataSource: {
    getRepository: () => mockUserRepository,
  },
}));

import userRouter from "../src/controllers/user.js";

const app = express();
app.use(express.json());
app.use(userRouter);

describe("Rotas de Usuários (/users)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("POST /users", () => {
    it("deve cadastrar um novo usuário com sucesso e sanitizar os dados (201)", async () => {
      const input = { name: "  João Silva  ", email: "JOAO@EMAIL.COM " };
      const createdUser = { id: 1, name: "João Silva", email: "joao@email.com" };

      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.create.mockReturnValue(createdUser);
      mockUserRepository.save.mockResolvedValue(createdUser);

      const response = await request(app).post("/users").send(input);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        user: createdUser,
        msg: "Usuário cadastrado com sucesso!",
      });
      expect(mockUserRepository.create).toHaveBeenCalledWith({
        name: "João Silva",
        email: "joao@email.com",
      });
    });

    it("deve retornar 400 se nome ou e-mail estiverem vazios ou inválidos", async () => {
      const response = await request(app)
        .post("/users")
        .send({ name: "   ", email: 12345 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ msg: "Nome e e-mail são obrigatórios!" });
      expect(mockUserRepository.findOne).not.toHaveBeenCalled();
    });

    it("deve retornar 409 se o e-mail já estiver cadastrado", async () => {
      mockUserRepository.findOne.mockResolvedValue({
        id: 1,
        name: "Existente",
        email: "teste@email.com",
      });

      const response = await request(app)
        .post("/users")
        .send({ name: "Novo", email: "teste@email.com" });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        msg: "Já existe um usuário cadastrado com este e-mail!",
      });
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it("deve retornar 500 em caso de falha inesperada no banco", async () => {
      mockUserRepository.findOne.mockRejectedValue(new Error("DB Error"));

      const response = await request(app)
        .post("/users")
        .send({ name: "João", email: "joao@email.com" });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ msg: "Erro interno ao cadastrar usuário." });
    });
  });

  describe("GET /users", () => {
    it("deve listar todos os usuários cadastrados (200)", async () => {
      const usersList = [
        { id: 1, name: "Ana", email: "ana@email.com" },
        { id: 2, name: "Beto", email: "beto@email.com" },
      ];
      mockUserRepository.find.mockResolvedValue(usersList);

      const response = await request(app).get("/users");

      expect(response.status).toBe(200);
      expect(response.body).toEqual(usersList);
    });

    it("deve retornar 500 se ocorrer erro ao listar usuários", async () => {
      mockUserRepository.find.mockRejectedValue(new Error("DB Error"));

      const response = await request(app).get("/users");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ msg: "Erro interno ao listar usuários." });
    });
  });

  describe("GET /users/:id", () => {
    it("deve retornar os detalhes de um usuário válido (200)", async () => {
      const user = { id: 1, name: "Ana", email: "ana@email.com" };
      mockUserRepository.findOne.mockResolvedValue(user);

      const response = await request(app).get("/users/1");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ user, msg: "Ok!" });
    });

    it("deve retornar 400 se o ID for inválido (texto, zero, negativo ou decimal)", async () => {
      for (const invalidId of ["abc", "0", "-5", "1.5"]) {
        const response = await request(app).get(`/users/${invalidId}`);
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ msg: "ID inválido!" });
      }
      expect(mockUserRepository.findOne).not.toHaveBeenCalled();
    });

    it("deve retornar 404 se o usuário não for encontrado", async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const response = await request(app).get("/users/999");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ msg: "Usuário não encontrado!" });
    });

    it("deve retornar 500 se ocorrer erro ao buscar usuário", async () => {
      mockUserRepository.findOne.mockRejectedValue(new Error("DB Error"));

      const response = await request(app).get("/users/1");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ msg: "Erro interno ao buscar usuário." });
    });
  });

  describe("PUT /users/:id", () => {
    it("deve atualizar um usuário com sucesso (200)", async () => {
      const existingUser = { id: 1, name: "Antigo", email: "antigo@email.com" };
      const updatedUser = { id: 1, name: "Novo", email: "novo@email.com" };

      mockUserRepository.findOne
        .mockResolvedValueOnce(existingUser)
        .mockResolvedValueOnce(null);
      mockUserRepository.save.mockResolvedValue(updatedUser);

      const response = await request(app)
        .put("/users/1")
        .send({ name: "  Novo ", email: "NOVO@EMAIL.COM" });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        user: updatedUser,
        msg: "Usuário atualizado com sucesso!",
      });
      expect(mockUserRepository.merge).toHaveBeenCalledWith(existingUser, {
        name: "Novo",
        email: "novo@email.com",
      });
    });

    it("deve retornar 400 se o ID ou os dados enviados forem inválidos", async () => {
      const resInvalidId = await request(app)
        .put("/users/0")
        .send({ name: "Ana", email: "ana@email.com" });
      expect(resInvalidId.status).toBe(400);
      expect(resInvalidId.body).toEqual({ msg: "ID inválido!" });

      const resInvalidBody = await request(app)
        .put("/users/1")
        .send({ name: "", email: "" });
      expect(resInvalidBody.status).toBe(400);
      expect(resInvalidBody.body).toEqual({ msg: "Nome e e-mail são obrigatórios!" });
    });

    it("deve retornar 404 se o usuário a ser atualizado não existir", async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const response = await request(app)
        .put("/users/999")
        .send({ name: "Novo", email: "novo@email.com" });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ msg: "Usuário não encontrado!" });
    });

    it("deve retornar 409 se o e-mail já estiver em uso por outro usuário", async () => {
      mockUserRepository.findOne
        .mockResolvedValueOnce({ id: 1, name: "User 1", email: "u1@email.com" })
        .mockResolvedValueOnce({ id: 2, name: "User 2", email: "emuso@email.com" });

      const response = await request(app)
        .put("/users/1")
        .send({ name: "User 1", email: "emuso@email.com" });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        msg: "E-mail já cadastrado para outro usuário!",
      });
      expect(mockUserRepository.save).not.toHaveBeenCalled();
    });

    it("deve retornar 500 em caso de erro interno ao atualizar", async () => {
      mockUserRepository.findOne.mockRejectedValue(new Error("DB Error"));

      const response = await request(app)
        .put("/users/1")
        .send({ name: "Novo", email: "novo@email.com" });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ msg: "Erro interno ao atualizar usuário." });
    });
  });

  describe("DELETE /users/:id", () => {
    it("deve remover um usuário com sucesso (200)", async () => {
      const user = { id: 1, name: "Ana", email: "ana@email.com" };
      mockUserRepository.findOne.mockResolvedValue(user);
      mockUserRepository.remove.mockResolvedValue(user);

      const response = await request(app).delete("/users/1");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        user,
        msg: "Usuário removido com sucesso!",
      });
      expect(mockUserRepository.remove).toHaveBeenCalledWith(user);
    });

    it("deve retornar 400 se o ID for inválido", async () => {
      const response = await request(app).delete("/users/abc");

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ msg: "ID inválido!" });
    });

    it("deve retornar 404 se o usuário não existir", async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const response = await request(app).delete("/users/999");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ msg: "Usuário não encontrado!" });
      expect(mockUserRepository.remove).not.toHaveBeenCalled();
    });

    it("deve retornar 500 se ocorrer erro ao deletar usuário", async () => {
      mockUserRepository.findOne.mockRejectedValue(new Error("DB Error"));

      const response = await request(app).delete("/users/1");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ msg: "Erro interno ao remover usuário." });
    });
  });
});
