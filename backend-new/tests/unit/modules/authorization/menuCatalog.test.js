import test from "node:test";
import assert from "node:assert/strict";
import { getMenuCatalog } from "../../../../src/modules/authorization/domain/menuCatalog.js";
test("menu catalog contains unique keys, paths and permission identifiers", () => {
  const menus = getMenuCatalog();
  assert.ok(menus.length > 0);
  assert.equal(new Set(menus.map(item => item.key)).size, menus.length);
  assert.equal(new Set(menus.map(item => item.path)).size, menus.length);
  assert.ok(menus.every(item => item.permission && item.path.startsWith("/")));
});
