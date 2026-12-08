import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";
import { checkPublicRoutes } from "./public.mjs";

const credentials = { email: "operador@example.test", password: "senha-ficticia" };
const session = "user-jwt=token-ficticio";
const proposal = {
  id: 101, name: "Pessoa Teste", status: "PENDENTE",
  amount: 1500, installments: 3, origem: "IB", ccbId: "ccb-1",
  createdAt: "2026-01-20T12:00:00Z",
};
const ccb = { id: "ccb-1", cedulaNumber: "CCB-TESTE", status: "DISBURSED",
  externalRef: "carta-credito-101", emitente: { nome: "Pessoa Teste" } };
const queue = "/api/admin/carta-credito";
const dashboard = "/dashboard/credito";
const auth = "/api/session";

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

test("painel G8 com API de teste", { timeout: 60000 }, async (t) => {
  let requestedSecondFactor = false;
  let receivedCursor = false;
  let sentRecoveryOrigin;
  const api = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const send = (status, data) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(data));
    };
    async function body() {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      return JSON.parse(Buffer.concat(chunks));
    }
    if (url.pathname === "/api/auth/requestLoginBy2fa" && request.method === "POST") {
      const { email, password, ...extra } = await body();
      if (email !== credentials.email || password !== credentials.password || Object.keys(extra).length) return send(401, {});
      requestedSecondFactor = true;
      return send(200, {});
    }
    if (url.pathname === "/api/auth/loginBy2fa" && request.method === "POST") {
      const { email, password, token } = await body();
      if (!requestedSecondFactor || email !== credentials.email || password !== credentials.password || token !== "123456") return send(401, {});
      return send(200, { data: { accessToken: "token-ficticio" } });
    }
    if (url.pathname === "/api/admin/auth/recuperar-senha" && request.method === "POST") {
      sentRecoveryOrigin = request.headers["x-admin-origin"];
      return send((await body()).email === credentials.email ? 200 : 400, {});
    }
    if (url.pathname === "/api/admin/auth/recuperar-senha/token-teste") {
      if (request.method === "GET") return send(200, { valid: true });
      const { newPassword, confirmNewPassword } = await body();
      return send(newPassword === "nova-senha" && confirmNewPassword === newPassword ? 200 : 400, {});
    }
    if (request.headers.cookie !== session) return send(401, {});
    if (url.pathname === `${queue}/stats`) return send(200, {
      total: 1, pending: 1, approved: 0, rejected: 0, cancelled: 0, today: 1,
      criticalSla: 0, averageSla: 14, totalRequested: 1500, totalApproved: 0, top: [proposal],
    });
    if (url.pathname === `${queue}/search` && request.method === "POST") {
      const filter = await body();
      return send(typeof filter.page === "string" && typeof filter.size === "string" ? 200 : 400,
        { content: [proposal], totalElements: 1, totalPages: 1, last: true });
    }
    if (url.pathname === queue) return send(200, [proposal]);
    if (url.pathname === `${queue}/101`) return send(200, { data: proposal });
    if (url.pathname === `${queue}/101/cancelar` && request.method === "POST") return send(403, { message: "Sem permissão" });
    if (url.pathname === `${queue}/ccb`) {
      if (url.searchParams.get("cursor") === "segunda-pagina") {
        receivedCursor = true;
        return send(200, { data: [ccb], nextCursor: null });
      }
      return send(200, { data: [], nextCursor: "segunda-pagina" });
    }
    if (url.pathname === `${queue}/ccb/ccb-1`) return send(200, ccb);
    if (url.pathname === `${queue}/ccb/ccb-1/events`) {
      return send(200, [{ id: "evento-1", type: "EVENTO-TESTE", actor: "operador", createdAt: "2026-01-20" }]);
    }
    if (url.pathname === "/documento.pdf") {
      response.writeHead(200, { "Content-Type": "application/pdf" });
      return response.end("%PDF-1.4 teste");
    }
    return send(404, {});
  });
  const apiPort = await listen(api);
  t.after(() => { api.closeAllConnections(); api.close(); });
  const reservation = createServer();
  const port = await listen(reservation);
  await new Promise((resolve) => reservation.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env: { ...process.env, BANKWHITELABEL_SERVER_URL: `http://127.0.0.1:${apiPort}`,
      PANEL_PUBLIC_ORIGIN: "https://painel.example.test", BANKWHITELABEL_DOCUMENT_ORIGINS: "" },
    stdio: "inherit",
  });
  t.after(() => { server.kill(); });
  const get = (path, options) => fetch(new URL(path, origin), { redirect: "manual", ...options });
  const post = (path, data, cookie) => get(path, {
    method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(data),
  });
  let ready;
  for (let retry = 0; retry < 80; retry += 1) {
    ready = await get("/login").catch(() => null);
    if (ready) { await ready.text(); break; }
    if (server.exitCode !== null) break;
    await setTimeout(250);
  }
  assert.ok(ready, "O servidor compilado precisa iniciar");
  await checkPublicRoutes(origin);

  assert.equal((await post(`${auth}/login`, { ...credentials, password: "errada" })).status, 401);
  const step = await post(`${auth}/login`, credentials);
  assert.equal(step.status, 200);
  assert.equal(step.headers.get("set-cookie"), null);
  assert.equal((await post(`${auth}/verify-2fa`, { ...credentials, token: "000000" })).status, 401);
  const verified = await post(`${auth}/verify-2fa`, { ...credentials, token: "123456" });
  assert.equal(verified.status, 200);
  assert.equal((await verified.json()).redirectTo, `${dashboard}/solicitacoes`);
  const cookie = verified.headers.get("set-cookie");
  assert.ok(cookie.startsWith(session));
  for (const attribute of [/HttpOnly/i, /SameSite=lax/i, /Path=\//i, /Secure/i]) assert.match(cookie, attribute);

  assert.equal((await post(queue, { page: "0", size: "25" })).status, 401);
  const list = await post(queue, { page: "0", size: "25", search: "Pessoa" }, session);
  assert.equal(list.status, 200);
  assert.equal((await list.json()).content[0].id, 101);
  assert.equal((await post(`${queue}/101/cancelar`, {}, session)).status, 403);
  for (const [path, expected] of [
    ["solicitacoes", /Propostas hoje/], ["solicitacoes/101", /Pessoa Teste/],
    ["recebiveis", /CCB-TESTE/], ["recebiveis/ccb-1", /EVENTO-TESTE/],
  ]) {
    const response = await get(`${dashboard}/${path}`, { headers: { Cookie: session } });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("cache-control"), /no-store/i);
    const html = await response.text();
    assert.match(html, expected, path);
    if (path === "recebiveis/ccb-1") assert.match(html, /href="\/dashboard\/credito\/solicitacoes\/101"/);
  }
  assert.equal(receivedCursor, true);
  assert.equal((await get("/api/document-preview?src=/documento.pdf", { headers: { Cookie: session } })).status, 200);
  assert.equal((await get("/api/document-preview?src=https://example.test/teste.pdf", { headers: { Cookie: session } })).status, 400);
  assert.equal((await post(`${auth}/recuperar-senha`, { email: credentials.email })).status, 200);
  assert.equal(sentRecoveryOrigin, "https://painel.example.test");
  assert.equal((await post(`${auth}/recuperar-senha/token-teste`, { newPassword: "nova-senha", confirmNewPassword: "nova-senha" })).status, 200);
  const logout = await post(`${auth}/logout`, {}, session);
  assert.equal(logout.status, 303);
  assert.equal(new URL(logout.headers.get("location"), origin).pathname, "/login");
  assert.match(logout.headers.get("set-cookie"), /user-jwt=;/);
  await checkPublicRoutes(origin);
});
