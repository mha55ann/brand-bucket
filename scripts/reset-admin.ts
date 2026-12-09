
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { adminUsers } from "../src/db/schema";

async function main() {
  const newEmail = process.env.ADMIN_RESET_EMAIL?.trim().toLowerCase();
  const newPassword = process.env.ADMIN_RESET_PASSWORD;

  if (!newEmail || !newPassword) {
    throw new Error(
      "Set ADMIN_RESET_EMAIL and ADMIN_RESET_PASSWORD before running this script."
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    throw new Error("ADMIN_RESET_EMAIL is not a valid email address.");
  }

  if (newPassword.length < 12) {
    throw new Error("Use a password with at least 12 characters.");
  }

  const admins = await db.select().from(adminUsers);
  const superAdmins = admins.filter(
    (admin) => admin.role === "SUPER_ADMIN"
  );

  if (superAdmins.length !== 1) {
    throw new Error(
      `Expected exactly one SUPER_ADMIN account, but found ${superAdmins.length}. No changes were made.`
    );
  }

  const admin = superAdmins[0];

  if (!admin) {
    throw new Error("SUPER_ADMIN account not found.");
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await db
    .update(adminUsers)
    .set({
      email: newEmail,
      passwordHash,
      sessionVersion: sql`${adminUsers.sessionVersion} + 1`,
      isActive: true,
      failedLoginCount: 0,
      lockedUntil: null,
    })
    .where(eq(adminUsers.id, admin.id));

  console.log(
    `Admin credentials updated successfully for: ${newEmail}`
  );
}

main().catch((error) => {
  console.error(
    "Admin reset failed:",
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
