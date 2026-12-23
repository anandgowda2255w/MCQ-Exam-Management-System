import bcrypt from "bcryptjs";

export const DEMO_PASSWORD = "Practice-225";

// The demo's password is public, so its accounts must not work in a real installation
// that was started from a demo database.
export async function closeDemoAccounts(User, password) {
  await User.updateMany({ email: /@demo\.invalid$/ }, { approved: false });

  const admin = await User.findOne({ email: "admin" });
  if (!admin || !(await bcrypt.compare(DEMO_PASSWORD, admin.password))) return;
  if (!password?.trim() || password === DEMO_PASSWORD) {
    throw new Error("The admin account still has the public demo password. Set a new ADMIN_PASSWORD.");
  }
  admin.password = await bcrypt.hash(password, 10);
  await admin.save();
}

// Create the admin account on first start
export async function seedAdmin(User, password) {
  if (await User.exists({ email: "admin" })) return;

  if (!password?.trim()) {
    throw new Error("Set ADMIN_PASSWORD before starting the server for the first time.");
  }

  await User.create({
    name: "Admin",
    email: "admin",
    password: await bcrypt.hash(password, 10),
    role: "admin",
    approved: true,
  });

  console.log("Admin account created.");
}
