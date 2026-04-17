import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    password: {
        type: String,
        required: true
    },
    owner: {
        type: Boolean,
        default: false
    },
    profilePhoto: {
        type: String
    },
    resetToken: {
        type: String
    },
    resetTokenExpire: {
        type: Date
    },

    cartItem: [
        {
            quantity: {
                type: Number,
                default: 1
            },
            product: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product"
            }
        }
    ]

}, { timestamps: true });

export const User = mongoose.model("User", userSchema);
