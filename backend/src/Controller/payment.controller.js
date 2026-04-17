

import { stripe } from "../Config/stripe.js";
import { ENV } from "../Config/env.js";
import { order } from "../Model/order.model.js";
import { User } from "../Model/user.model.js";
import { Product } from "../Model/product.model.js";

export const createCheckOutSession = async (req, res) => {
    try {
        if (ENV.MOCK_STRIPE) {
            return res.status(201).json({
                id: 'mock_session_id',
                totalAmount: 0,
                url: `${ENV.CLIENT_URL}/purchase?session_id=mock_session_id`
            });
        }

        const { products } = req.body;

        if (!Array.isArray(products)) {
            return res.status(401).json({
                message: "empty products"
            });
        }

        let totalAmount = 0;

        const lineItem = await Promise.all(products.map(async (product) => {
            const prod = await Product.findById(product.product);
            if (!prod) {
                throw new Error(`Product not found: ${product.product}`);
            }
            const amount = Math.round(prod.price * 100);
            totalAmount += amount * product.quantity;
            return {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name: prod.name,
                        images: [prod.image]
                    },
                    unit_amount: amount
                },
                quantity: product.quantity || 1
            };
        }));

        const metadataProducts = await Promise.all(
  products.map(async (p) => {
    const prod = await Product.findById(p.product);

    return {
      id: p.product,
      quantity: p.quantity,
      price: prod.price
    };
  })
);

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ["card"],
            line_items: lineItem,
            mode: "payment",
            success_url: `${ENV.CLIENT_URL}/purchase?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${ENV.CLIENT_URL}/purchase/cancel`,
            metadata: {
                userId: req.id.toString(),
                products: JSON.stringify(metadataProducts)
            }
        });

        return res.status(201).json({
            id: session.id,
            totalAmount: totalAmount / 100,
            url: session.url
        });

    } catch (error) {
        console.error("error from create checkout session:", error);
    }
};



export const checkOutSuccess = async (req, res) => {

    try {

        const { sessionId } = req.body;
        console.log("checkout success request received:", { sessionId });

        if (!sessionId) {
            return res.status(401).json({
                message: "sessionId not found"
            });
        }

        if (sessionId === 'mock_session_id') {
            return res.status(200).json({
                message: "Mock payment successful"
            });
        }

        const existingOrder = await order.findOne({ stripeSessionId: sessionId });
        console.log("existing order lookup complete:", { found: !!existingOrder });

        if (existingOrder) {
            return res.status(200).json({
                message: "Payment already confirmed",
                orderId: existingOrder._id
            });
        }

        console.log("retrieving stripe session:", sessionId);
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        console.log("stripe session retrieved:", {
            id: session?.id,
            paymentStatus: session?.payment_status,
            amountTotal: session?.amount_total
        });

        console.log('session metadata products:', session?.metadata?.products);

        if (session.payment_status === "paid") {

            const products = JSON.parse(session.metadata.products);
            console.log("parsed session products:", {
                count: Array.isArray(products) ? products.length : 0,
                userId: session?.metadata?.userId
            });

            const newOrder = new order({
                user: session.metadata.userId,
                products: products.map((p) => ({
                    product: p.id,
                    quantity: p.quantity,
                    price: p.price
                })),
                totalAmount: session.amount_total / 100,
                stripeSessionId: sessionId
            });

            console.log("saving new order");
            await newOrder.save();
            console.log("order saved:", { orderId: newOrder._id });

            console.log("clearing user cart:", { userId: session.metadata.userId });
            await User.findByIdAndUpdate(
                session.metadata.userId,
                { $set: { cartItem: [] } }
            );
            console.log("user cart cleared");

            return res.status(201).json({
                message: "Payment completed"
            });
        }

        return res.status(400).json({
            message: "Payment not completed"
        });

    } catch (error) {
        console.error("error from checkout success:", error);
        return res.status(500).json({
            message: "Unable to verify payment"
        });
    }
};
