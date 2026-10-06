import dotenv from "dotenv";
import app from "./app";

const port = process.env.PORT || 5000;

const server = app.listen(port, () => {
  console.log(`[api] Server running at http://localhost:${port}`);
});

export default server;