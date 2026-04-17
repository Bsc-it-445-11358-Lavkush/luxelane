import express from 'express'
import { checkOutSuccess, createCheckOutSession } from '../Controller/payment.controller.js'
import { protectRoute } from '../middleware/auth.middleware.js'
 const paymentRoute =  express.Router()

 paymentRoute.post('/createPayment',protectRoute,createCheckOutSession)
 paymentRoute.post('/create-success',checkOutSuccess)

 export default paymentRoute
