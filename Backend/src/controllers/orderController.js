const { Order, OrderDetail, Cart, Product, User, sequelize } = require("../models");

// Tạo đơn hàng từ giỏ hàng
exports.createOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { shipping_address, notes } = req.body;

    // Lấy giỏ hàng của user
    const cartItems = await Cart.findAll({
      where: { user_id: userId },
      include: [{ model: Product }]
    });

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ message: "Giỏ hàng trống" });
    }

    // Tính tổng tiền & kiểm tra tồn kho
    let total_amount = 0;
    const orderDetails = [];

    for (const item of cartItems) {
      const product = item.Product;
      if (!product) {
        return res.status(404).json({ message: `Không tìm thấy sản phẩm ID ${item.product_id}` });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({
          message: `Sản phẩm ${product.name} chỉ còn ${product.stock} cái`
        });
      }

      total_amount += product.price * item.quantity;

      orderDetails.push({
        product_id: product.id,
        quantity: item.quantity,
        price: product.price
      });
    }

    // Tạo order
    const order = await Order.create({
      user_id: userId,
      total_amount,
      status: "Pending",
      shipping_address,
      notes
    });

    // Tạo order details
    for (const detail of orderDetails) {
      await OrderDetail.create({
        order_id: order.id,
        product_id: detail.product_id,
        quantity: detail.quantity,
        price: detail.price
      });

      // Trừ stock
      await Product.update(
        { stock: sequelize.literal(`stock - ${detail.quantity}`) },
        { where: { id: detail.product_id } }
      );
    }

    // Xoá giỏ hàng sau khi đặt
    await Cart.destroy({ where: { user_id: userId } });

    res.status(201).json({
      message: "Tạo đơn hàng thành công",
      order,
      details: orderDetails
    });
  } catch (error) {
    console.error("Create order error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Lấy tất cả đơn hàng
exports.getAllOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const whereCondition = userRole === "admin" ? {} : { user_id: userId };

    const orders = await Order.findAll({
      where: whereCondition,
      include: [
        {
          model: OrderDetail,
          include: [{ model: Product, attributes: ["id", "name", "price"] }]
        },
        {
          model: User,
          attributes: ["id", "name", "email", "phone", "address"]
        }
      ],
      order: [["order_date", "DESC"]]
    });

    res.json({ success: true, data: orders });
  } catch (error) {
    console.error("Fetch orders error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update trạng thái đơn hàng
exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ["Pending", "Confirmed", "Shipped", "Cancelled"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Trạng thái không hợp lệ" });
    }

    // Lấy đơn hàng trước
    const order = await Order.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
    }

    // Kiểm tra trạng thái hiện tại
    if (order.status === "Shipped") {
      return res.status(400).json({ message: "Đơn hàng đã giao, không thể thay đổi trạng thái" });
    }
    if (order.status === "Cancelled") {
      return res.status(400).json({ message: "Đơn hàng đã bị huỷ, không thể thay đổi trạng thái" });
    }

    // Cập nhật trạng thái
    await order.update({ status });

    res.json({
      success: true,
      message: "Cập nhật trạng thái thành công",
      data: order
    });
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params; // order id
    const userRole = req.user.role;
    const userId = req.user.id;

    // Tìm order
    const order = await Order.findByPk(id, {
      include: [{ model: OrderDetail }]
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Nếu user thường thì chỉ được hủy đơn của chính mình
    if (userRole !== "admin" && order.user_id !== userId) {
      return res.status(403).json({ message: "Not allowed to cancel this order" });
    }

    // Chỉ cho phép hủy khi chưa ship
    if (order.status === "shipped") {
      return res.status(400).json({ message: "Cannot cancel shipped order" });
    }

    // Hoàn lại stock sản phẩm
    for (const item of order.OrderDetails) {
      const product = await Product.findByPk(item.product_id);
      if (product) {
        product.stock += item.quantity;
        await product.save();
      }
    }

    // Cập nhật trạng thái
    order.status = "Cancelled";
    await order.save();

    res.json({
      success: true,
      message: "Order cancelled successfully",
      data: order,
    });
  } catch (err) {
    console.error("Error cancelling order:", err);
    res.status(500).json({ message: "Server error while cancelling order" });
  }
};
