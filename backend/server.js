import { closeDemoAccounts, DEMO_PASSWORD, seedAdmin } from "./config/seedAdmin.js";
import { DEMO, PORT } from "./config/env.js";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import mongoose from "mongoose";
import app from "./app.js";

await connectDB();
await seedAdmin(User, process.env.ADMIN_PASSWORD || (DEMO ? DEMO_PASSWORD : undefined));
if (DEMO) await (await import("./lab/seed.js")).seed();
else await closeDemoAccounts(User, process.env.ADMIN_PASSWORD);

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Finish requests in progress, such as a submission, before stopping
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
}
