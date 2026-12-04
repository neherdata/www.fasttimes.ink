// Keep dependency qualification offline: exercise the real password code while
// replacing the database boundary, without opening a Postgres connection.
jest.mock("../server/db/conn", () => {
  function Artist() {}
  const hooks = {};
  Artist.addHook = (name, callback) => { hooks[name] = callback; };
  return {
    Sequelize: { STRING: "string", UUID: "uuid", UUIDV4: "uuid4", TEXT: "text", BOOLEAN: "boolean" },
    define: () => Artist,
    hooks,
  };
});

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
process.env.JWT = "offline-test-fixture-only";
const Artist = require("../server/db/Artist");
const { hooks } = require("../server/db/conn");
const password = "test-üñicode-🔐";

test("native bcrypt hashes and checks Unicode passwords with both supported prefixes", async () => {
  const hash = await bcrypt.hash(password, 5);
  expect(await bcrypt.compare(password, hash)).toBe(true);
  expect(await bcrypt.compare(password + "wrong", hash)).toBe(false);
  expect(await bcrypt.compare(password, hash.replace("$2b$", "$2a$"))).toBe(true);
  expect(await bcrypt.compare(password, "invalid hash")).toBe(false);
  expect(bcrypt.compareSync(password, bcrypt.hashSync(password, 5))).toBe(true);
});

test("the actual save hook hashes changed passwords and preserves unchanged values", async () => {
  const row = { password, changed: field => field === "password" };
  await hooks.beforeSave(row);
  expect(row.password).not.toBe(password);
  expect(await bcrypt.compare(password, row.password)).toBe(true);
  const unchanged = { password: "unchanged", changed: () => false };
  await hooks.beforeSave(unchanged);
  expect(unchanged.password).toBe("unchanged");
});

test("actual login and admin paths accept valid credentials and reject invalid credentials", async () => {
  const row = { id: "fixture-id", password: await bcrypt.hash(password, 5), isAdmin: false };
  Artist.findOne = jest.fn().mockResolvedValue(row);
  const token = await Artist.authenticate({ username: "fixture", password });
  expect(jwt.verify(token, process.env.JWT).id).toBe(row.id);
  expect(Artist.findOne).toHaveBeenCalledWith({ where: { username: "fixture" } });
  await expect(Artist.authenticate({ username: "fixture", password: "wrong" })).rejects.toMatchObject({ status: 401 });
  await expect(Artist.authenticateAsAdmin({ username: "fixture", password })).rejects.toMatchObject({ status: 401 });
  row.isAdmin = true;
  expect(jwt.verify(await Artist.authenticateAsAdmin({ username: "fixture", password }), process.env.JWT).id).toBe(row.id);
  Artist.findOne.mockResolvedValue(null);
  await expect(Artist.authenticate({ username: "missing", password })).rejects.toMatchObject({ status: 401 });
});
