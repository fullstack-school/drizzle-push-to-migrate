import { eq } from "drizzle-orm";
import { db } from "./db.ts";
import { users } from "./schema.ts";

export function listUsers() {
  return db.select({ id: users.id, displayName: users.displayName }).from(users);
}

export function renameUser(id: number, displayName: string) {
  return db.update(users).set({ displayName }).where(eq(users.id, id));
}
