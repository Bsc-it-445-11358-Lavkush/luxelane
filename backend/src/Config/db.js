import { ENV } from "./env.js"
import mongoose from "mongoose";

export const connectDB = async()=>{
    try {
        if (!ENV.MONGO_URL) {
            throw new Error("MONGO_URL is not set in backend/.env");
        }

        await mongoose.connect(ENV.MONGO_URL, {
            serverSelectionTimeoutMS: 5000
        });
        console.log('db connected')
        
    } catch (error) {
        console.log(`error from connectDB ${error.message}`)
        throw error;
    }
}
