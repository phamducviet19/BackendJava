const crypto = require("crypto");
const qs = require("qs");
const { Payment, Order } = require("../models"); // Giả sử bạn sử dụng Sequelize/DB ORM

// =========================================================
// Hàm sắp xếp object chuẩn theo VNPay (Sử dụng cho cả 2 hàm)
// =========================================================
function sortObject(obj) {
    if (typeof obj !== 'object' || obj === null) {
        obj = {};
    }

    let sorted = {};
    let keys = Object.keys(obj); 
    keys.sort();

    keys.forEach((key) => {
        // Mã hóa giá trị, sau đó thay %20 bằng + (Chuẩn VNPay)
        sorted[key] = encodeURIComponent(obj[key]).replace(/%20/g, "+");
    });
    
    return sorted;
}


// =========================================================
// 1. Tạo URL Thanh Toán (createPaymentUrl)
// =========================================================
exports.createPaymentUrl = (req, res) => {
    let { amount, orderId } = req.body;

    amount = Number(amount);
    if (!amount || amount <= 0) {
        return res.status(400).json({ message: "Invalid amount" });
    }

    const vnpUrl = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    const returnUrl = "http://localhost:5000/api/payment/vnpay_return"; // Backend Return URL
    const tmnCode = process.env.VNP_TMN_CODE;
    const secretKey = process.env.VNP_HASH_SECRET;

    const date = new Date();
    // Tạo vnp_TxnRef dựa trên thời gian (đảm bảo tính duy nhất, bạn có thể dùng orderId hoặc 1 ID tự tăng khác)
    const vnp_TxnRef = date.toTimeString().slice(0, 8).replace(/:/g, "") + Math.floor(Math.random() * 1000); 
    const createDate = date.toISOString().replace(/[-T:.Z]/g, "").slice(0, 14);

    let vnp_Params = {
        vnp_Version: "2.1.0",
        vnp_Command: "pay",
        vnp_TmnCode: tmnCode,
        vnp_Locale: "vn",
        vnp_CurrCode: "VND",
        vnp_TxnRef: vnp_TxnRef,
        vnp_OrderInfo: `Thanh toan don hang ${orderId}`,
        vnp_OrderType: "other",
        vnp_Amount: amount * 100,
        vnp_ReturnUrl: returnUrl,
        vnp_IpAddr: req.ip,
        vnp_CreateDate: createDate,
    };

    vnp_Params = sortObject(vnp_Params);

    // 🔥 SỬA: Dùng qs.stringify với encode: false để tạo chuỗi ký đồng nhất
    const signData = qs.stringify(vnp_Params, { encode: false });

    const hmac = crypto.createHmac("sha512", secretKey);
    const signed = hmac.update(Buffer.from(signData, "utf-8")).digest("hex");

    vnp_Params["vnp_SecureHash"] = signed;

    // 🔥 SỬA: Dùng qs.stringify để tạo URL cuối cùng
    const finalUrl = vnpUrl + "?" + qs.stringify(vnp_Params, { encode: false });

    res.json({ paymentUrl: finalUrl });
};


// =========================================================
// 2. Xử Lý Return URL từ VNPay (vnpayReturn)
// =========================================================
exports.vnpayReturn = async (req, res) => {
    try {
        let vnp_Params = req.query;

        const secureHash = vnp_Params["vnp_SecureHash"];
        delete vnp_Params["vnp_SecureHash"];
        delete vnp_Params["vnp_SecureHashType"];
        
        // --- 1. Sắp xếp và Tạo signData ---
        vnp_Params = sortObject(vnp_Params); 

        // 🔥 LƯU Ý: Đã sửa lỗi crash: Xóa require('qs') và require('crypto') bên trong hàm
        const signData = qs.stringify(vnp_Params, { encode: false }); 

        const secretKey = process.env.VNP_HASH_SECRET;
        const hmac = crypto.createHmac("sha512", secretKey);
        const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex"); 

        // console.log("===== VNPAY RETURN DEBUG =====");
        // console.log("SecureHash from VNPay:", secureHash);
        // console.log("signData for Hashing:", signData);
        // console.log("Signed (our hash):", signed);
        // console.log("Secret Key using:", process.env.VNP_HASH_SECRET);
        // console.log("================================");


        // --- 2. Kiểm tra Checksum ---
        if (secureHash !== signed) {
            // Checksum failed
            return res.status(200).json({ RspCode: '97', Message: "Checksum failed" });
        }
        
        // --- 3. Xử lý logic nghiệp vụ ---
        const transactionStatus = vnp_Params["vnp_TransactionStatus"];
        // 🔥 CÁC DÒNG SỬA BẮT ĐẦU TỪ ĐÂY 🔥

        // 1. Lấy chuỗi Order Info đã mã hóa
        const orderInfoEncoded = vnp_Params["vnp_OrderInfo"];

        // 2. Decode chuỗi: "Thanh+toan+don+hang+44" => "Thanh toan don hang 44"
        const orderInfoDecoded = decodeURIComponent(orderInfoEncoded);

        // 3. Loại bỏ phần chữ và lấy ra ID dưới dạng chuỗi
        const prefix = "Thanh toan don hang ";
        const startIndex = orderInfoDecoded.indexOf(prefix) + prefix.length;
        const finalOrderIdString = orderInfoDecoded.substring(startIndex).trim();

        // 4. CHUYỂN ĐỔI SANG SỐ NGUYÊN (BẮT BUỘC)
        const orderId = parseInt(finalOrderIdString, 10);

        const amount = Number(vnp_Params["vnp_Amount"]) / 100; // Đảm bảo chuyển về số

        // Kiểm tra an toàn: Nếu không phải là số, dừng lại
        if (isNaN(orderId)) {
            console.error("Lỗi Fatal: orderId không phải là số sau khi xử lý. Chuỗi gốc:", finalOrderIdString);
            // Trả về lỗi hệ thống
            return res.status(200).json({ RspCode: '99', Message: "Invalid Order ID format." });
        }

// 🔥 KẾT THÚC CÁC DÒNG SỬA 🔥
        if (transactionStatus === "00") {
             await Payment.create({ 
                 order_id: orderId, 
                 amount: amount, // DataTypes.DECIMAL(15, 2)
                 method: "VNPAY", // DataTypes.STRING(50)
                 status: "Success", // DataTypes.ENUM
                 // payment_date tự động dùng DataTypes.NOW
             });
             return res.redirect(`http://localhost:3000/payment-success?orderId=${orderId}`); 
        } else {
            await Order.update({ 
                 status: "Cancelled"
            }, { where: { id: orderId } });
            return res.redirect(`http://localhost:3000/payment-failed?orderId=${orderId}`);
        }

    } catch (err) {
        console.error("VNPAY RETURN ERROR:", err);
        // Lỗi hệ thống Server
        return res.status(200).json({ RspCode: '99', Message: "Internal server error" });
    }
};

exports.getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.findAll({
      include: [
        {
          model: Order,
          attributes: ["id", "user_id", "total_amount", "status"]
        }
      ],
      order: [["id", "DESC"]]
    });

    res.status(200).json({ success: true, data: payments });
  } catch (error) {
    console.error("getAllPayments error:", error);
    res.status(500).json({ success: false, message: "Lỗi server" });
  }
};

// Lấy chi tiết thanh toán
exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findByPk(id, {
      include: [{ model: Order }]
    });

    if (!payment) {
      return res.status(404).json({ success: false, message: "Không tìm thấy thanh toán" });
    }

    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    console.error("getPaymentById error:", error);
    res.status(500).json({ success: false, message: "Lỗi server" });
  }
};

// Tìm theo Order ID
exports.getPaymentsByOrder = async (req, res) => {
  try {
    const { order_id } = req.params;

    const payments = await Payment.findAll({
      where: { order_id },
      include: [{ model: Order }]
    });

    res.status(200).json({ success: true, data: payments });
  } catch (error) {
    console.error("getPaymentsByOrder error:", error);
    res.status(500).json({ success: false, message: "Lỗi server" });
  }
};

exports.getMyPayments = async (req, res) => {
  try {
    const user_id = req.user.id; // Lấy từ middleware auth

    const payments = await Payment.findAll({
      include: [
        {
          model: Order,
          where: { user_id },
          attributes: ["id", "total_amount", "status"]
        }
      ],
      order: [["id", "DESC"]]
    });

    res.status(200).json({ success: true, data: payments });
  } catch (error) {
    console.error("getMyPayments error:", error);
    res.status(500).json({ success: false, message: "Lỗi server" });
  }
};

// Client: lấy chi tiết thanh toán của chính mình
exports.getMyPaymentById = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const payment = await Payment.findOne({
      where: { id },
      include: [
        {
          model: Order,
          where: { user_id }
        }
      ]
    });

    if (!payment) {
      return res.status(404).json({ success: false, message: "Không tìm thấy thanh toán" });
    }

    res.status(200).json({ success: true, data: payment });
  } catch (error) {
    console.error("getMyPaymentById error:", error);
    res.status(500).json({ success: false, message: "Lỗi server" });
  }
};