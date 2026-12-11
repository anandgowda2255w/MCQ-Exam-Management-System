import bcrypt from "bcryptjs";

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
