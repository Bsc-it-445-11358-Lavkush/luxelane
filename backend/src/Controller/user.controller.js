import { User } from "../Model/user.model.js";
import { ENV } from "../Config/env.js";
import bcrypt from 'bcrypt'
import crypto from "crypto";
import jwt from 'jsonwebtoken';
import cloudinary from "../Config/cloudinary.js";
import sendEmail from "../middleware/sendEmail.js";

const attachOwnerFlag = (user) => {
    if (!user) {
        return user;
    }

    const userObject = user.toObject ? user.toObject() : user;
    return {
        ...userObject,
        owner: user.email === ENV.ADMIN_EMAIL
    };
};



export const register = async (req, res) => {
    try {
        const {name, password, email} = req.body;

        if(!name || !password || !email){
            return res.status(401).json({
                message:"Please provide all the details"
            })
        }
        const existingUser = await User.findOne({email})

        if(existingUser){
            return res.status(400).json({
                message:"User already exist"
            })
        }


        const hashPassword = await bcrypt.hash(password, 10)

        const user = await User.create({
            name, 
            email,
            password:hashPassword
        })

        const token  = await jwt.sign({userId:user._id}, ENV.JWT_SECRET)

        return res.status(201).cookie("token",token,{maxAge:1*24*60*60*1000, httpOnly:true,sameSite:"none",secure:true}).json({
            message:`welcome ${user.name}`
        })
        
    } catch (error) {
        console.log(`error from register controller, ${error}`)
    }
}
export const login = async(req,res)=>{
    try {
        const {email,password}=req.body;
    if(!email || !password){
        return res.status(201).json({
            message:"Please provide all details"
        })
    }

    const user = await User.findOne({email})
    if(!user){
        return res.status(401).json({
            message:"User not exist"
        })
    }

    const isPasswordCorrect= await bcrypt.compare(password,user.password)
    if(!isPasswordCorrect){
        return res.status(401).json({
            message:"User not exist"
        })
    }
    const token = await jwt.sign({userId:user._id},ENV.JWT_SECRET)
    if(user.email===ENV.ADMIN_EMAIL){
        return res.status(201).cookie("token",token,{maxAge:30*24*60*60*1000,httpOnly:true,sameSite:"none",secure:true}).json({
            message:`Welcome back Admin ${user.name}`
        })

    }

    return res.status(201).cookie("token",token,{maxAge:30*24*60*60*1000,httpOnly:true,sameSite:"none",secure:true}).json({
            message:`Welcome ${user.name}`
        })
        
    } catch (error) {
        console.log(`error from login ${error}`)
    }

}

export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                message: "Email is required"
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const token = crypto.randomBytes(32).toString("hex");
        user.resetToken = token;
        user.resetTokenExpire = Date.now() + 15 * 60 * 1000;
        await user.save();

        const resetLink = `${ENV.CLIENT_URL}/reset-password/${token}`;

        const emailResult = await sendEmail({
            to: user.email,
            subject: "Password Reset",
            html: `
                <p>Click below to reset password:</p>
                <a href="${resetLink}">${resetLink}</a>
            `
        });

        const responsePayload = {
            message: "Reset link sent to email"
        };

        if (emailResult?.previewUrl) {
            responsePayload.previewUrl = emailResult.previewUrl;
        }

        return res.status(200).json(responsePayload);
    } catch (error) {
        console.log(`error from forgotPassword ${error}`)
        return res.status(500).json({
            message: error.message || "Unable to send reset link"
        });
    }
}

export const resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({
                message: "Password is required"
            });
        }

        const user = await User.findOne({
            resetToken: token,
            resetTokenExpire: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired token"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        user.password = hashedPassword;
        user.resetToken = undefined;
        user.resetTokenExpire = undefined;

        await user.save();

        return res.status(200).json({
            message: "Password updated successfully"
        });
    } catch (error) {
        console.log(`error from resetPassword ${error}`)
        return res.status(500).json({
            message: "Unable to reset password"
        });
    }
}

export const getUser=async(req,res)=>{
    try {
        const userId = req.id;
        const user = await User.findById(userId)
        if(!user){
            return res.status(401).json({
                message:"user not found"
            })
        }
        return res.status(201).json(attachOwnerFlag(user))
        
    } catch (error) {
        console.log(`error from getUser ${error}`)
    }
}

export const getCartItem= async(req,res)=>{
    try {
        const userId= req.id
        const user = await User.findById(userId).populate({
            path:'cartItem',
            populate:{
                path:'product',
                model:'Product'
            }
        }).select('cartItem')
        if(!user){
            return res.status(401).json({
                message:"user not found"
            })
        }
        return res.status(201).json(user)
    } catch (error) {
        console.log(`error form getCartItem ${error}`)
    }
}

export const logout = async(req,res)=>{
    try {
        return res.status(201).cookie("token","",{maxAge:0,httpOnly:true,sameSite:"none",secure:true}).json({
            message:"Logout successful"
        })
    } catch (error) {
        console.log(`error from logout ${error}`)
    }
}

export const updateProfile = async(req,res)=>{
    try {
        const userId = req.id
    const {name}=req.body
    const updateData = {}

    if(name){
        updateData.name=name
    }

    if(req.file){
        const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`

        const uploadRes = await cloudinary.uploader.upload(base64,{
            folder:"ProfilePhoto"
        })
        updateData.profilePhoto = uploadRes.secure_url
    }
    const user = await User.findByIdAndUpdate(
        userId,
        updateData,
        {new:true,runValidators:true}
    ).select('-password')
    if(!user){
        return res.status(401).json({
            message:"user not found"
        })
    }
    return res.status(201).json({
        message:"profile updated succesfully",
        user: attachOwnerFlag(user)
    })

    } catch (error) {
        console.log(`error from updateProfile ${error}`)
        return res.status(500).json({
            message:"Error updating profile"
        })
    }

}
