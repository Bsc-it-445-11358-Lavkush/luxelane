import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  userName: String,
  productName: String,
  amount: Number,
  status: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
