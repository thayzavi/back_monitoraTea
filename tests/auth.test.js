import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { app } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { User } from "../src/models/index.js";
let mongo;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo.stop();
});
afterEach(() => User.deleteMany({}));
test("registra médico, autentica e remove a senha da resposta", async () => {
  const input = {
    name: "Dra. Teste",
    email: "teste@demo.local",
    password: "Senha@123",
    crm: "12345",
    crmState: "SP",
    specialty: "Pediatria",
  };
  const created = await request(app)
    .post("/api/auth/register/doctor")
    .send(input);
  expect(created.status).toBe(201);
  expect(created.body.data.user.passwordHash).toBeUndefined();
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: input.email, password: input.password });
  expect(login.status).toBe(200);
  expect(login.body.data.tokens.accessToken).toBeTruthy();
});
test("rejeita credenciais inválidas com resposta padronizada", async () => {
  const r = await request(app)
    .post("/api/auth/login")
    .send({ email: "x@x.com", password: "errada" });
  expect(r.status).toBe(401);
  expect(r.body).toMatchObject({
    success: false,
    error: { code: "UNAUTHORIZED" },
  });
});
