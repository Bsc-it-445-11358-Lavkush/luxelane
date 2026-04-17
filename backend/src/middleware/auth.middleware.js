
import jwt from 'jsonwebtoken'
import { ENV } from '../Config/env.js'
import { User } from '../Model/user.model.js'


export const protectRoute=async(req,res,next)=>{
    try {
        const token = req.cookies.token
        console.log('Auth middleware - token present:', !!token);

        if(!token){
            return res.status(401).json({
                message:"Token not found"
            })
        }
        const decode = await jwt.verify(token,ENV.JWT_SECRET)
        console.log('Auth middleware - decoded token:', decode);

        if(!decode){
            return res.status(401).json({
                message:"User not logged in"
            })
        }
        req.id=decode.userId
        console.log('Auth middleware - set req.id:', req.id);
        next()
    } catch (error) {
        console.log(`error form protectRoute ${error}`)
        return res.status(401).json({
            message:"Invalid token"
        })
    }
}


export const adminRoute = async(req,res,next)=>{
    const userId = req.id
    if(!userId){
        return res.status(401).json({
            message:"Please login as as Admin"
        })
    }
    const user = await User.findById(userId)
    if(!user){
        return res.status(401).json({
            message:"Please login as as Admin"
        })
    }

    if(user.email===ENV.ADMIN_EMAIL){
        next()
    }
    else{
        return res.status(401).json({
            message:"Access denied, Admin only"
        })
    }
}