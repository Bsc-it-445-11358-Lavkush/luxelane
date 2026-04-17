// import { order } from "../Model/order.model.js"
// import { Product } from "../Model/product.model.js"
// import { User } from "../Model/user.model.js"


// export const getData = async(req,res)=>{
//     const totalUser = await User.countDocuments()
//     const totalProduct = await Product.countDocuments()
//     const salesData = await order.aggregate([
//         {
//             $group:{
//                 _id:null,  //it group all document together
//                 totalSales : {$sum:1},
//                 totalRevenue: {$sum:"$totalAmount"}
//             }
//         }
//     ])
//     const {totalSales,totalRevenue}= salesData [0]||{totalSales:0 ,totalRevenue:0}

//     return {
//         users :totalUser,
//         products:totalProduct,
//         totalSales,
//         totalRevenue
//     }
// }




// export const getAnalyticsController = async(req,res)=>{
//     try {
//         const data = await getData();
//         return res.status(200).json(data)
//     } catch (error) {
//         console.log(`error from get analytics controller ${error}`)
//     }
// }



// export const getDailySaleData = async(req,res)=>{
//     try {
//         const dailysales = await order.aggregate([
//             {
//                 $match:{
//                     createdAt:{
//                         $gte:startDate,
//                         $lte:endDate
//                     }
//                 }
//             },
//             {
//                 $group:{
//                     _id:{$dateToString:{format:"%y-%m-%d",date:"$createdAt"}},
//                     sales:{$sum:1},
//                     revenue:{$sum:"$totalAmount"}
//                 }
//             },
//             {
//                 $sort:{_id:1}
//             }

//         ])

//         const dateArray = getDatesInRange(startDate,endDate)

//         return dateArray.map((date)=>{
//             const foundDate = dailysales.find((item)=>item._id === date)
//             return{
//                 date,
//                 sales:foundDate?.sales || 0,
//                 revenue:foundDate?.revenue || 0
//             }
//         })
//     } catch (error) {
//         console.log(`errro from get daily sale data ${error}`)
//     }
// }



// function getDatesInRange(startDate,endDate){
//     const dates=[];
//     let currentDate = new Date(startDate)

//     while(currentDate<=endDate){
//         dates.push(currentDate.toISOString().split("T")[0]);
//         currentDate.setDate(currentDate.getDate()+1)
//     }
//     return dates
// }



// export const getDailySalesController = async(req,res)=>{
//     try {
//         const {currentDate, endDate}= req.query;
//         if(!currentDate || !endDate){
//             return res.status(401).json({
//                 message:"Please Provide dates"
//             })
//         }

//         const start = new Date(startDate)
//         const end = new Date(endDate)

//         const data = await getDailySaleData(start,end)
//         return res.status(201).json(data)
//     } catch (error) {
//         console.log(`error from GetDaily sales Controller ${error}`)
//     }
// }

import { order } from "../Model/order.model.js";
import { Product } from "../Model/product.model.js";
import { User } from "../Model/user.model.js";

// -----------------
// Summary analytics: total users, products, orders, revenue
// -----------------
export const getAnalyticsController = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();

    const salesData = await order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: "$totalAmount" }
        }
      }
    ]);

    const { totalOrders = 0, totalRevenue = 0 } = salesData[0] || {};

    return res.status(200).json({
      users: totalUsers,
      products: totalProducts,
      totalOrders,
      totalRevenue
    });
  } catch (error) {
    console.error("Error in getAnalyticsController:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// -----------------
// Daily sales analytics
// -----------------
export const getDailySalesController = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: "Please provide startDate and endDate" });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999); // include full day

    const dailySales = await order.aggregate([
      {
        $match: { createdAt: { $gte: start, $lte: end } }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          sales: { $sum: 1 },
          revenue: { $sum: "$totalAmount" }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const dateArray = getDatesInRange(start, end);
    const result = dateArray.map(date => {
      const found = dailySales.find(item => item._id === date);
      return {
        date,
        sales: found?.sales || 0,
        revenue: found?.revenue || 0
      };
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in getDailySalesController:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// -----------------
// Helper function: generate all dates in range
// -----------------
function getDatesInRange(start, end) {
  const dates = [];
  let current = new Date(start);

  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}