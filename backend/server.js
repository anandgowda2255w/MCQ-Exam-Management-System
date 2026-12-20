import { seedAdmin } from "./config/seedAdmin.js";
import { PORT } from "./config/env.js";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import app from "./app.js";

await connectDB();
const demo=process.env.EXAM_DEMO==="1";
await seedAdmin(User, process.env.ADMIN_PASSWORD || (demo?"Practice-225":undefined));
if(demo) await (await import("./lab/seed.js")).seed();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
