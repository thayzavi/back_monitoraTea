import mongoose from "mongoose";
import { env } from "./env.js";
export const connectDatabase = (uri = env.MONGODB_URI) => mongoose.connect(uri);
export const disconnectDatabase = () => mongoose.disconnect();
