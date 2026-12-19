import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MODULES, resolvePage } from "../src/routing/routes.js";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
test("all private navigation modules render actual pages; no pending placeholder", () => {
  const app = read("../src/App.jsx");
  for (const module of Object.keys(MODULES)) {
    const routePattern = new RegExp(
      String.raw`\bvisible\s*===\s*(['"])${module}\1`,
    );
    assert.match(app, routePattern, module);
  }
  assert.doesNotMatch(app, /ModulePending/);
});
test("private page source does not import legacy mock dataset or persist credentials in storage", () => {
  const files = readdirSync(new URL("../src/pages/", import.meta.url)).filter(
    (v) => v.endsWith(".jsx") && v !== "LandingPage.jsx",
  );
  for (const file of files)
    assert.doesNotMatch(
      read("../src/pages/" + file),
      /mockData|localStorage|sessionStorage|dangerouslySetInnerHTML/,
      file,
    );
});
test("only Owner may open user management and mandatory password change precedes it", () => {
  const session = {
    status: "authenticated",
    user: { role: "staff", mustChangePassword: false },
  };
  assert.equal(resolvePage("manajemen-user", session), "forbidden");
  assert.equal(
    resolvePage("manajemen-user", {
      ...session,
      user: { role: "owner", mustChangePassword: false },
    }),
    "manajemen-user",
  );
  assert.equal(
    resolvePage("manajemen-user", {
      ...session,
      user: { role: "owner", mustChangePassword: true },
    }),
    "change-password",
  );
});
