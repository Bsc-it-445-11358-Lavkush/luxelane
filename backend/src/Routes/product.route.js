import express from 'express'
import { adminRoute, protectRoute } from '../middleware/auth.middleware.js'
import { createProduct, deleteProducts, getFeatureProduct, getProductController, getSingleProduct, toggleFeatureProducts } from '../Controller/product.controller.js'
import { upload } from '../middleware/uploadimage.js'

const productRoute = express.Router()

productRoute.get('/', (req, res) => {
    res.json({
        message: "Product API Endpoints",
        endpoints: {
            "GET /api/product/getAllProduct": "Get all products (requires auth)",
            "POST /api/product/createProduct": "Create new product (requires admin auth)",
            "GET /api/product/getSingleProduct/:id": "Get single product (requires auth)",
            "POST /api/product/toggleProduct/:id": "Toggle product featured status (requires admin auth)",
            "POST /api/product/deleteProduct/:id": "Delete product (requires admin auth)"
        }
    })
})
productRoute.post('/createProduct', protectRoute, adminRoute,upload.single("image"), createProduct)
productRoute.get('/getAllProduct',protectRoute,getProductController)
productRoute.post('/toggleProduct/:id',protectRoute,adminRoute,toggleFeatureProducts)
productRoute.post('/deleteProduct/:id',protectRoute,adminRoute,deleteProducts)
productRoute.get('/getSingleProduct/:id',protectRoute,getSingleProduct)
productRoute.get('/getFeatureProduct',protectRoute,getFeatureProduct)

export default productRoute