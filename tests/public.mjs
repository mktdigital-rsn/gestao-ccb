import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export async function checkPublicRoutes(origin) {
  const login = await fetch(new URL("/login", origin), { redirect: "manual" });
  assert.equal(login.status, 200, "/login deve abrir sem sessão");
  assert.match(await login.text(), /G8PAY Admin/);
  for (const area of ["solicitacoes", "recebiveis"]) {
    for (const suffix of ["", "/123"]) {
      const path = `/dashboard/credito/${area}${suffix}`;
      const response = await fetch(new URL(path, origin), { redirect: "manual" });
      assert.equal(response.status, 307, path);
      assert.equal(new URL(response.headers.get("location"), origin).pathname, "/login", path);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.ok(process.argv[2], "Informe a origem pública como argumento.");
  await checkPublicRoutes(process.argv[2]);
  console.log("Login público e quatro redirecionamentos anônimos confirmados.");
}
