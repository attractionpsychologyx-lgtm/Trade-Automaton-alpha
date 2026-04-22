import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { logger } from "./logger";

/**
 * On every boot, ensure the ADMIN_EMAIL account exists and is an admin.
 *
 * - If the user does not exist yet: creates them with a random password,
 *   marks email as verified, and prints the password ONCE to the logs.
 *   → Copy it from the Coolify log, log in, then change it in Settings.
 *
 * - If the user already exists but isAdmin=false: promotes them silently.
 *
 * - If the user already exists and isAdmin=true: no-op.
 *
 * Fully idempotent — safe to run on every container start.
 */
export async function bootstrapAdminUser(): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    logger.warn("ADMIN_EMAIL not set — skipping admin bootstrap");
    return;
  }

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, adminEmail))
    .limit(1);

  if (!existing) {
    const tempPassword = generatePassword();
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    await db.insert(usersTable).values({
      email: adminEmail,
      name: "Admin",
      passwordHash,
      isAdmin: true,
      isEmailVerified: true,
      tradingEnabled: false,
    });

    logger.info(
      {
        email: adminEmail,
        tempPassword,
      },
      "═══════════════════════════════════════════════════\n" +
      "  ADMIN ACCOUNT CREATED — SAVE THIS PASSWORD NOW  \n" +
      "  Email   : " + adminEmail + "\n" +
      "  Password: " + tempPassword + "\n" +
      "  Log in and change it immediately in Settings.\n" +
      "═══════════════════════════════════════════════════",
    );
    return;
  }

  if (!existing.isAdmin) {
    await db
      .update(usersTable)
      .set({ isAdmin: true, isEmailVerified: true })
      .where(eq(usersTable.id, existing.id));
    logger.info({ email: adminEmail }, "Existing user promoted to admin");
    return;
  }

  logger.info({ email: adminEmail }, "Admin account verified OK");
}

function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!";
  let pw = "";
  for (let i = 0; i < 14; i++) {
    pw += chars[Math.floor(Math.random() * chars.length)];
  }
  return pw;
}
