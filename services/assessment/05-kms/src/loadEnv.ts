/**
 * باید قبل از هر ماژولی که process.env می‌خواند (مثل db/readWritePools) import شود.
 */
import dotenv from "dotenv";
import path from "path";

const serviceRoot = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(serviceRoot, ".env") });
