import { Router } from "express";
import { order } from "../Model/order.model.js";
import { adminRoute, protectRoute } from "../middleware/auth.middleware.js";

const router = Router();

router.use(protectRoute, adminRoute);

// Total Revenue + Orders Count
router.get("/summary", async (req, res) => {
  try {
    const summary = await order.aggregate([
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
          totalOrders: { $sum: 1 },
          totalItems: { $sum: { $size: "$products" } },
        },
      },
    ]);

    const {
      totalRevenue = 0,
      totalOrders = 0,
      totalItems = 0,
    } = summary[0] || {};

    res.status(200).json({ totalRevenue, totalOrders, totalItems });
  } catch (err) {
    console.error("error from report summary route:", err);
    res.status(500).json({ message: "Unable to load report summary" });
  }
});

// Sales by Date
router.get("/sales", async (req, res) => {
  try {
    const sales = await order.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total: { $sum: "$totalAmount" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.status(200).json(sales);
  } catch (err) {
    console.error("error from report sales route:", err);
    res.status(500).json({ message: "Unable to load sales report" });
  }
});

// All Orders flattened by line item for report table
router.get("/orders", async (req, res) => {
  try {
    const orders = await order
      .find()
      .populate("user", "name email")
      .populate("products.product", "name")
      .sort({ createdAt: -1 })
      .lean();

    const reportOrders = orders.flatMap((currentOrder) =>
      (currentOrder.products || []).map((item, index) => ({
        _id: `${currentOrder._id}-${item?.product?._id || index}`,
        orderId: currentOrder._id,
        userName: currentOrder?.user?.name || currentOrder?.user?.email || "Unknown user",
        productName: item?.product?.name || "Unknown product",
        quantity: item?.quantity || 1,
        amount: (Number(item?.price) || 0) * (Number(item?.quantity) || 1),
        status: currentOrder?.stripeSessionId ? "Paid" : "Pending",
        createdAt: currentOrder?.createdAt,
      }))
    );

    res.status(200).json(reportOrders);
  } catch (err) {
    console.error("error from report orders route:", err);
    res.status(500).json({ message: "Unable to load report orders" });
  }
});

export default router;
