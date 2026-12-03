import crypto from "node:crypto";
import bcrypt from "bcryptjs";

import { PORT } from "./config/env.js";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import app from "./app.js";

// Create the admin account on first start
async function seedAdmin() {
  if (await User.exists({ email: "admin" })) return;

  const password =
    process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url");

  await User.create({
    name: "Admin",
    email: "admin",
    password: await bcrypt.hash(password, 10),
    role: "admin",
    approved: true,
  });

  console.log(
    process.env.ADMIN_PASSWORD
      ? "Admin user created: log in as 'admin' with ADMIN_PASSWORD"
      : `Admin user created: admin / ${password} (shown only once)`
  );
}

await connectDB();
await seedAdmin();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
