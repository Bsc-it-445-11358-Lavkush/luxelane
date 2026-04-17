import { User } from "../Model/user.model.js";


export const addToCart = async(req,res)=>{
    try {
        const {productId}= req.body;
        const userId = req.id
        if (!productId) {
            return res.status(400).json({
                message:"Product ID is required"
            })
        }

        const user = await User.findById(userId)

        if(!user){
            return res.status(404).json({
                message:"User not found"
            })
        }

        // Check if product already exists in cart
        const existItem = user.cartItem.find((item)=>item.product.toString()===productId)

        let message = "Product added to your cart successfully"

        if(existItem){
            existItem.quantity += 1
            message = "Product quantity updated in your cart"
        }else{
            user.cartItem.push({quantity:1,product:productId})
        }
        await user.save()
        return res.status(200).json({
            message,
            cartItem: user.cartItem
        })
    } catch (error) {
        console.log(`error from add to cart ${error}`)
        return res.status(500).json({
            message: "Internal server error"
        })
    }
}



export const removeFromCart = async(req,res)=>{
    try {
        console.log('Request body:', req.body);
        console.log('Request headers:', req.headers);
        console.log('Content-Type:', req.headers['content-type']);

        if (!req.body) {
            return res.status(400).json({
                message: "Request body is required. Please send JSON data with 'productId' field."
            });
        }

        const {productId}=req.body;
        const userId = req.id

        console.log('Remove from cart - userId:', userId, 'productId:', productId);

        if(!productId){
            return res.status(400).json({
                message:"Product ID is required"
            })
        }

        const user = await User.findById(userId)
        if(!user){
            return res.status(404).json({
                message:"User not found"
            })
        }

        console.log('User cart items before removal:', user.cartItem);

        // Remove the item from cart - ensure safe comparison
        const initialLength = user.cartItem.length;
        user.cartItem = user.cartItem.filter(item => {
            if (!item || !item.product) {
                console.log('Found invalid cart item:', item);
                return false; // Remove invalid items
            }
            return item.product.toString() !== productId;
        });

        console.log('User cart items after removal:', user.cartItem);

        if (user.cartItem.length === initialLength) {
            return res.status(404).json({
                message: "Product not found in cart"
            });
        }

        await user.save()

        return res.status(200).json({
            message:"Product removed from cart"
        })
    } catch (error) {
        console.log(`error from remove from cart ${error}`)
        console.log('Error stack:', error.stack);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        })
    }
}


export const removeAllCart = async(req,res)=>{
    try {

        const userId = req.id
        const user = await User.findById(userId)
        if(!user){
            return res.status(404).json({
                message:"User not found"
            })
        }

        user.cartItem = []
        await user.save()
        return res.status(200).json({
            message:"Cart cleared successfully"
        })
    } catch (error) {
        console.log(`error from remove all cart ${error}`)
        return res.status(500).json({
            message: "Internal server error"
        })
    }
}

export const updateProductQuantity = async(req,res)=>{
    try {
        const productId = req.params.id
        const {operation}= req.body;
        const userId = req.id
        const user = await User.findById(userId)

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            })
        }

        const itemIndex = user.cartItem.findIndex((item)=>item.product.toString()===productId)

        if(itemIndex === -1){
            return res.status(404).json({
                message:"Product not found in cart"
            })
        }

        if(operation === "increase"){
            user.cartItem[itemIndex].quantity += 1
        } else if(operation === "decrease"){
            user.cartItem[itemIndex].quantity -= 1
            if(user.cartItem[itemIndex].quantity <= 0){
                user.cartItem.splice(itemIndex, 1)
            }
        } else {
            return res.status(400).json({
                message:"Invalid operation"
            })
        }

        await user.save()
        return res.status(200).json({
            message: "Cart updated successfully",
            cartItem: user.cartItem
        })

    } catch (error) {
        console.log(`error from updateProduct quantity ${error}`)
        return res.status(500).json({
            message: "Internal server error"
        })
    }
}
