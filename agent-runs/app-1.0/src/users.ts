import { eq } from "drizzle-orm";
import { db } from "./db.ts";
import { users } from "./schema.ts";

export function listUsers() {
  return db.select({ id: users.id, name: users.name }).from(users);
}

export function renameUser(id: number, name: string) {
  return db.update(users).set({ name }).where(eq(users.id, id));
}
