import express from 'express'
import { ENV } from './src/Config/env.js';
import { connectDB } from './src/Config/db.js';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import userRoute from './src/Routes/user.route.js';
import productRoute from './src/Routes/product.route.js';
import cartRoute from './src/Routes/cart.route.js';
import paymentRoute from './src/Routes/payment.route.js';
import reportRoute from './src/Routes/report.route.js';
import analyticRoute from './src/Routes/analytics.route.js';
import cors from 'cors';

const app= express();
dotenv.config();

app.use(cors({
    origin:'http://localhost:5173',
    credentials:true
}))
app.use(cookieParser())
app.use(express.json({limit:'50mb'}))
app.use(express.urlencoded({limit:'50mb', extended:true}))

app.use('/api',userRoute)
app.use('/api/product',productRoute)
app.use('/api/cart',cartRoute)
app.use('/api/payment',paymentRoute)
app.use('/api/analytic',analyticRoute)
app.use('/api/report',reportRoute)

const startServer = async () => {
    try {
        await connectDB();
        app.listen(ENV.PORT, () => {
            console.log(`server started on port ${ENV.PORT}`)
        });
    } catch (error) {
        console.log("Server startup aborted because MongoDB is unavailable.")
        process.exit(1);
    }
};

startServer();
