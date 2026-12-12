import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const port = process.env.PORT ?? 5000;

async function startServer() {
  try {
    await connectDatabase();
    app.listen(port, () => {
      console.log(`CampusConnect server listening on port ${port}`);
    });
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Server startup failed because MongoDB could not be connected.",
    );
    process.exitCode = 1;
  }
}

startServer();