import { seedAdmin } from "./config/seedAdmin.js";
import { PORT } from "./config/env.js";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import app from "./app.js";

await connectDB();
await seedAdmin(User, process.env.ADMIN_PASSWORD);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
