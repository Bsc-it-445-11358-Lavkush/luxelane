import express from 'express'
import { forgotPassword, getUser, login, register, resetPassword, updateProfile,getCartItem, logout } from '../Controller/user.controller.js'
import { protectRoute } from '../middleware/auth.middleware.js'
import { upload } from '../middleware/uploadimage.js'
 
const userRoute = express.Router()

userRoute.post('/register',register)
userRoute.post('/login',login)
userRoute.post('/forgot-password', forgotPassword)
userRoute.post('/reset-password/:token', resetPassword)
userRoute.get('/getUser',protectRoute,getUser)
userRoute.post('/updateProfile',protectRoute,upload.single('profilePhoto'), updateProfile)
userRoute.get('/getCartItem',protectRoute,getCartItem)
userRoute.post('/logout',protectRoute,logout)

export default userRoute
