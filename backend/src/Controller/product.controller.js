import cloudinary from "../Config/cloudinary.js";
import { ENV } from "../Config/env.js";
import { redis } from "../Config/radis.js";
import { Product } from "../Model/product.model.js";
import {GoogleGenerativeAI} from '@google/generative-ai'

const genAI =new  GoogleGenerativeAI(ENV.GEMNI_API_KEY)
const models = genAI.getGenerativeModel({model:"gemini-3-flash-preview"})

const normalizeProductImage = (image) => {
    if (Array.isArray(image)) {
        return image[0] || ""
    }

    if (typeof image === 'string' && image.trim()) {
        return image
    }

    return ""
}

const normalizeProduct = (product) => ({
    ...product,
    image: normalizeProductImage(product?.image)
})

export const createProduct=async(req,res)=>{
    try {
        const {name,description,price,category}=req.body;

        if(!name || !description || !price || !category){
            return res.status(400).json({
                message:"please provide all the details"
            })
        }
        let imageUrl = "";
        if(req.file){
            try {
                const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
                const uploadRes = await cloudinary.uploader.upload(base64,{
                    folder:"Product"
                })
                imageUrl = uploadRes.secure_url
            } catch (uploadError) {
                console.log(`Cloudinary upload error: ${uploadError}`)
                return res.status(400).json({
                    message:"Image upload failed",
                    error: uploadError.message
                })
            }
        }
        const product = await Product.create({
            name,
            category,
            price,
            description,
            image:imageUrl
        })

        // Clear cache (optional - don't fail if Redis is down)
        try {
            const keys = await redis.keys("products:*")
            if(keys.length>0){
                await redis.del(...keys)
            }
        } catch (redisError) {
            console.log(`Redis cache clear error (non-critical): ${redisError}`)
        }

        return res.status(201).json({
            message:"Product created successfully",
            product: normalizeProduct(product.toObject())
        })
    } catch (error) {
        console.log(`error from create product controller ${error}` )
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }

}



export const getProductController = async(req,res)=>{
    try {
        const page = parseInt(req.query.page??"1",10)
        const limit = parseInt(req.query.limit??"20",10)
        const skip = (page-1)*limit

        const {search ,category,minPrice,maxPrice}=req.query
        const prompt = `you are an intelligent assistant for an e-commerce platform . Auser will type any query about what they want . your task is to understand the intent and return relevant keyword fro the following list of categories:
        -jeans
        -pants
        -shirts
        -jacket
        -saree
        -shoes
        ony reply withone single keyword from the list above that best matches the query. donot explain anything.no extra text. query:${search}
        `
        let aiText = null
        if(search && search.trim() !==""){
            try {
                const result = await models.generateContent(prompt)
                aiText=result?.response?.candidates?.[0]?.content?.parts?.[0]?.text?.trim().replace(/[`"\n]/g,"") || ""
            } catch (aiError) {
                console.log(`Gemini API error: ${aiError}`)
                aiText = "" // Fall back to empty search if AI fails
            }
        }
        let aiCategory = category
        const mongoQuery = {}
        if(aiText){
            mongoQuery.$or=[
                {name:{$regex:aiText,$options:"i"}},
                {description:{$regex:aiText,$options:"i"}}
            ]
        }

        if(aiCategory){
            mongoQuery.category = { $regex: `^${aiCategory.trim()}$`, $options: "i" }
        }

        if(minPrice || maxPrice){
            mongoQuery.price={}
            if(minPrice) mongoQuery.price.$gte= Number(minPrice)
            if(maxPrice) mongoQuery.price.$lte= Number(maxPrice)
        }

        const cacheKey = `products:${JSON.stringify({
            page,
            limit,
            search: search || "",
            category: category || "",
            minPrice: minPrice || "",
            maxPrice: maxPrice || ""
        })}`

        let cached = null
        try {
            cached = await redis.get(cacheKey)
        } catch (redisError) {
            console.log(`Redis get error (non-critical): ${redisError}`)
        }

        if(cached){
            const data = typeof cached==='string'?JSON.parse(cached):cached

            return res.status(200).json({fromCached:true,...data})
        }

        const [item,total]=await Promise.all([
            Product.find(mongoQuery).skip(skip).limit(limit).lean(),
            Product.countDocuments(mongoQuery)
        ])
        if(!item ||item.length===0){
            const emptyPayload={
                products:[],
                page,
                limit,
                total:0,
                hasMore:false,
                appliedFilters:{
                    search:aiText,
                    category:aiCategory,
                    minPrice,
                    maxPrice
                }
            }
            try {
                await redis.set(cacheKey,JSON.stringify(emptyPayload))
            } catch (redisError) {
                console.log(`Redis set error (non-critical): ${redisError}`)
            }
            return res.status(200).json({fromCached:false,...emptyPayload})
        }

        const totalPages = Math.ceil(total/limit)
        const hasMore= page<totalPages
        const payload ={
            products:item.map(normalizeProduct),
            page,
            limit,
            total,
            totalPages,
            hasMore,
            appliedFilters:{
                search:aiText,
                category:aiCategory,
                minPrice,
                maxPrice
            }
        }

        try {
            await redis.set(cacheKey,JSON.stringify(payload),{ex:600})
        } catch (redisError) {
            console.log(`Redis set error (non-critical): ${redisError}`)
        }
        return res.status(200).json({fromCached:false, ...payload})
    } catch (error) {
        console.log(`error from getProductcontroller ${error}`);
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }
}


export const getFeatureProduct=async(req,res)=>{
    try {
        const featuredProduct = await Product.find({isFeatured:true}).lean()
        if(!featuredProduct || featuredProduct.length === 0){
            return res.status(200).json([])
        }
        return res.status(200).json(featuredProduct.map(normalizeProduct))
    } catch (error) {
        console.log(`error from  getFeatureProduct ${error}` )
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }
}

export const toggleFeatureProducts=async(req,res)=>{
    try {
        const product = await Product.findById(req.params.id)
        if(product){
            product.isFeatured = !product.isFeatured
            await product.save()

            // Clear cache (optional - don't fail if Redis is down)
            try {
                const keys = await redis.keys("products:*")
                if(keys.length>0){
                    await redis.del(...keys)
                }
            } catch (redisError) {
                console.log(`Redis cache clear error (non-critical): ${redisError}`)
            }

            return res.status(201).json({
                message:"product toggled successfully",
                product
            })
        }


        return res.status(401).json({
            message:"product not found",
        })
    } catch (error) {
        console.log(`error from  toggleFeatureProducts ${error}` )
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }
}

export const deleteProducts = async(req,res)=>{
    try {
        const productId = req.params.id;

        const product = await Product.findById(productId)

        if(!product){
            return res.status(401).json({
                message:"product not found"
            })
        }

        if(product.image){
            const publicId = product.image.split("/").pop().split(".")[0]
            try {
                await cloudinary.uploader.destroy(`Product/${publicId}`)
                console.log(`cloudinary image deleted`)
            } catch (error) {
                console.log(`error from  deleting image ${error}` )
            }
        }
        await Product.findByIdAndDelete(req.params.id)

        // Clear cache (optional - don't fail if Redis is down)
        try {
            const keys = await redis.keys('products:*')
            if(keys.length>0){
                await redis.del(...keys)
            }
        } catch (redisError) {
            console.log(`Redis cache clear error (non-critical): ${redisError}`)
        }
        return res.status(201).json({
            message:"product deleted successfully"
        })
    } catch (error) {
        console.log(`error from  deleteProducts ${error}` )
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }
}


export const getSingleProduct = async(req,res)=>{
    try {
        const productId = req.params.id
        const product = await Product.findById(productId).lean()
        if(!product){
            return res.status(401).json({
                message:"product not found"
            })
        }
        return res.status(201).json(
            normalizeProduct(product))
    } catch (error) {
        console.log(`error from get single product ${error}`)
        return res.status(500).json({
            message:"Internal server error",
            error: error.message
        })
    }
}
