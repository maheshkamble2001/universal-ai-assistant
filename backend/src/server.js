
import "dotenv/config";

import "./config/database.js";
import "./config/initDatabase.js";
import "./modules/users/userModel.js";

import app from "./app/app.js";

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
