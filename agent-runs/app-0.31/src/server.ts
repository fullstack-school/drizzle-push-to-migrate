import { createServer } from "node:http";
import { listUsers } from "./users.ts";

createServer(async (_req, res) => {
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(await listUsers()));
}).listen(3000);
