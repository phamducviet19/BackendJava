const { PcBuild, PcBuildDetail, Product, User, ProductImage, ProductAttributeValue, ProductAttribute, Category} = require("../models");
const { Op } = require("sequelize");
const dotenv = require("dotenv");
dotenv.config();

const { GoogleGenAI } = require("@google/genai");

// Khởi tạo Gemini AI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// ================== CREATE BUILD ==================
exports.createPcBuild = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { name, product_ids } = req.body;

    if (!user_id || !name || !Array.isArray(product_ids)) {
      return res.status(400).json({ message: "Missing or invalid fields" });
    }

    // 🔹 1️⃣ Lấy thông tin category của từng sản phẩm
    const products = await Product.findAll({
      where: { id: product_ids },
      attributes: ["id", "category_id"],
    });

    // 🔹 2️⃣ Lấy danh sách category_id
    const categoryIds = products.map((p) => p.category_id);

    // 🔹 3️⃣ Kiểm tra trùng category
    const duplicates = categoryIds.filter(
      (id, index) => categoryIds.indexOf(id) !== index
    );
    if (duplicates.length > 0) {
      return res.status(400).json({
        message: "You cannot add more than one product from the same category",
      });
    }

    // 🔹 4️⃣ Tạo build mới
    const build = await PcBuild.create({ user_id, name });

    // 🔹 5️⃣ Thêm chi tiết sản phẩm
    const details = product_ids.map((pid) => ({
      build_id: build.id,
      product_id: pid,
    }));
    await PcBuildDetail.bulkCreate(details);

    res.status(201).json({
      message: "PC Build created successfully",
      build_id: build.id,
    });
  } catch (error) {
    console.error("Error creating PC build:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ================== GET ALL BUILDS ==================
exports.getAllPcBuilds = async (req, res) => {
  try {
    const user_id = req.user.id;

    const builds = await PcBuild.findAll({
      where: { user_id },
      include: [
        {
          model: PcBuildDetail,
          include: [
            {
              model: Product,
              include: [
                {
                  model: ProductImage,
                  as: "images",
                  attributes: ["id", "image_url", "is_main", "created_at"],
                  required: false,
                }
              ]
            }
          ],
        },
        {
          model: User,
          attributes: ["id", "name", "email"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    // Chuẩn hóa ảnh giống các API khác
    const formattedBuilds = builds.map((build) => {
      const b = build.toJSON();

      // xử lý từng PcBuildDetail → Product
      b.PcBuildDetails = b.PcBuildDetails.map((detail) => {
        if (detail.Product) {
          const prod = detail.Product;
          const imgs = prod.images || [];

          prod.images = imgs.map((img) => img.image_url);
          prod.mainImage = imgs.find((img) => img.is_main)?.image_url || null;
        }
        return detail;
      });

      return b;
    });

    res.json(formattedBuilds);
  } catch (error) {
    console.error("Error fetching PC builds:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ================== GET SINGLE BUILD (thuộc user hiện tại) ==================
exports.getPcBuildById = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { id } = req.params;

    const build = await PcBuild.findOne({
      where: {
        id,
        user_id,
      },
      include: [
        {
          model: PcBuildDetail,
          include: [
            {
              model: Product,
              include: [
                {
                  model: ProductImage,
                  as: "images",
                  attributes: ["id", "image_url", "is_main", "created_at"],
                  required: false,
                },
              ],
            },
          ],
        },
        {
          model: User,
          attributes: ["id", "name", "email"],
        },
      ],
    });

    if (!build) {
      return res.status(404).json({ message: "Build not found or not authorized" });
    }

    // ===== Chuẩn hóa ảnh giống getAllPcBuilds =====
    const b = build.toJSON();

    b.PcBuildDetails = b.PcBuildDetails.map((detail) => {
      if (detail.Product) {
        const prod = detail.Product;
        const imgs = prod.images || [];

        prod.images = imgs.map((img) => img.image_url);
        prod.mainImage = imgs.find((img) => img.is_main)?.image_url || null;
      }
      return detail;
    });

    res.json(b);
  } catch (error) {
    console.error("Error fetching PC build:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ================== UPDATE BUILD ==================
exports.updatePcBuild = async (req, res) => {
  try {
    const { id } = req.params; // id của build
    const { name, product_ids } = req.body;

    // Kiểm tra tồn tại
    const build = await PcBuild.findByPk(id);
    if (!build) {
      return res.status(404).json({ message: "Build not found" });
    }

    // Cập nhật tên (nếu có)
    if (name) build.name = name;
    await build.save();

    // Nếu có cập nhật danh sách sản phẩm
    if (Array.isArray(product_ids)) {
      // Xóa chi tiết cũ
      await PcBuildDetail.destroy({ where: { build_id: id } });

      // Thêm chi tiết mới
      const details = product_ids.map((pid) => ({
        build_id: id,
        product_id: pid,
      }));
      await PcBuildDetail.bulkCreate(details);
    }

    res.json({ message: "PC Build updated successfully" });
  } catch (error) {
    console.error("Error updating PC build:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ================== DELETE BUILD ==================
exports.deletePcBuild = async (req, res) => {
  try {
    const { id } = req.params;

    const build = await PcBuild.findByPk(id);
    if (!build) {
      return res.status(404).json({ message: "Build not found" });
    }

    await build.destroy();
    res.json({ message: "Build deleted successfully" });
  } catch (error) {
    console.error("Error deleting PC build:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};



// Build With AI
exports.buildPCWithAI = async (req, res) => {
  try {
    // Kiểm tra API key
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "GEMINI_API_KEY chưa được cấu hình trong .env" 
      });
    }

    // Kiểm tra req.body
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({
        error: "Request body is empty",
        message: "Vui lòng gửi yêu cầu của bạn trong trường 'request'"
      });
    }

    const userId = req.user.id;
    const { 
      request,          // Text mô tả nhu cầu của user
      minStock = 1,     // Chỉ lấy sản phẩm còn hàng
      autoSave = false  // Tự động lưu build
    } = req.body;

    // Validate
    if (!request || request.trim().length < 10) {
      return res.status(400).json({ 
        error: "Vui lòng mô tả nhu cầu của bạn chi tiết hơn (ít nhất 10 ký tự)",
        example: "Tôi muốn build PC gaming 25 triệu chơi Valorant và stream"
      });
    }

    // ======================
    // BƯỚC 1: LẤY TẤT CẢ SẢN PHẨM TỪ DB
    // ======================
    
    // Log tất cả categories để debug
    const allCategoriesCheck = await Category.findAll();
    console.log('📁 Tất cả categories trong DB:', allCategoriesCheck.map(c => `"${c.name}"`).join(', '));
    
    // Tìm categories theo UPPERCASE
    const requiredCategories = await Category.findAll({
      where: {
        name: {
          [Op.in]: ['CPU', 'GPU', 'MAINBOARD', 'RAM', 'SSD', 'PSU', 'CASE', 'CPU COOLER']
        }
      }
    });
    
    console.log('✅ Tìm thấy categories:', requiredCategories.map(c => c.name).join(', '));

    if (requiredCategories.length === 0) {
      return res.status(400).json({
        error: "Không tìm thấy categories trong database",
        message: "Vui lòng kiểm tra lại tên categories. Categories phải là: CPU, GPU, MAINBOARD, RAM, SSD, PSU, CASE, CPU COOLER"
      });
    }

    const categoryMap = {};
    requiredCategories.forEach(cat => {
      categoryMap[cat.name] = cat.id;
      console.log(`  • ${cat.name} (ID: ${cat.id})`);
    });

    // Lấy sản phẩm theo từng category
    const productsData = {};
    
    for (const [categoryName, categoryId] of Object.entries(categoryMap)) {
      const products = await Product.findAll({
        where: {
          category_id: categoryId,
          stock: { [Op.gte]: minStock }
        },
        include: [
          {
            model: ProductAttributeValue,
            include: [ProductAttribute]
          },
          {
            model: ProductImage,
            as: "images",
            attributes: ["image_url", "is_main"],
            required: false
          }
        ],
        order: [['price', 'ASC']]
      });

      productsData[categoryName] = products.map(p => {
        const attrs = {};
        p.ProductAttributeValues?.forEach(av => {
          const attrName = av.ProductAttribute?.name;
          if (attrName) {
            attrs[attrName] = av.value_text || av.value_number || av.value_boolean || 'N/A';
          }
        });

        const imgs = p.images || [];
        const mainImage = imgs.find(img => img.is_main)?.image_url || imgs[0]?.image_url || null;

        return {
          id: p.id,
          name: p.name,
          price: parseFloat(p.price),
          stock: p.stock,
          description: p.description?.substring(0, 150) || '',
          attributes: attrs,
          mainImage
        };
      });
      
      console.log(`  📦 ${categoryName}: ${productsData[categoryName].length} sản phẩm`);
    }

    // ======================
    // BƯỚC 2: KIỂM TRA VÀ TẠO DANH SÁCH SẢN PHẨM CHO AI
    // ======================
    
    // Kiểm tra xem có đủ sản phẩm không
    const emptyCategoriesList = Object.entries(productsData)
      .filter(([_, products]) => products.length === 0)
      .map(([category]) => category);
    
    if (emptyCategoriesList.length > 0) {
      return res.status(400).json({
        success: false,
        error: "Không đủ sản phẩm để build PC",
        message: `Hiện tại cửa hàng thiếu sản phẩm ở các danh mục: ${emptyCategoriesList.join(', ')}`,
        missingCategories: emptyCategoriesList,
        suggestion: "Vui lòng thêm sản phẩm vào các danh mục này hoặc thử lại sau."
      });
    }

    const productsText = Object.entries(productsData).map(([category, products]) => {
      const productList = products.slice(0, 30).map((p, idx) => {
        // Lấy thông số quan trọng
        const importantSpecs = [];
        if (category === 'CPU') {
          if (p.attributes['Cores']) importantSpecs.push(`${p.attributes['Cores']} cores`);
          if (p.attributes['Base Clock']) importantSpecs.push(p.attributes['Base Clock']);
        } else if (category === 'GPU') {
          if (p.attributes['Memory']) importantSpecs.push(p.attributes['Memory']);
          if (p.attributes['CUDA Cores']) importantSpecs.push(`${p.attributes['CUDA Cores']} CUDA`);
        } else if (category === 'RAM') {
          if (p.attributes['Capacity']) importantSpecs.push(p.attributes['Capacity']);
          if (p.attributes['Speed']) importantSpecs.push(`${p.attributes['Speed']}MHz`);
        } else if (category === 'SSD') {
          if (p.attributes['Capacity']) importantSpecs.push(p.attributes['Capacity']);
          if (p.attributes['Interface']) importantSpecs.push(p.attributes['Interface']);
        } else if (category === 'PSU') {
          if (p.attributes['Wattage']) importantSpecs.push(`${p.attributes['Wattage']}W`);
          if (p.attributes['Efficiency']) importantSpecs.push(p.attributes['Efficiency']);
        } else if (category === 'MAINBOARD') {
          if (p.attributes['Socket']) importantSpecs.push(p.attributes['Socket']);
          if (p.attributes['Chipset']) importantSpecs.push(p.attributes['Chipset']);
        }

        const specs = importantSpecs.length > 0 ? ` | ${importantSpecs.join(', ')}` : '';
        
        return `  ${idx + 1}. ID:${p.id} | ${p.name} | ${p.price.toLocaleString('vi-VN')}đ${specs} | Còn:${p.stock}`;
      }).join('\n');
      
      return `[${category}] - ${products.length} sản phẩm:\n${productList}`;
    }).join('\n\n');

    // Tính tổng số sản phẩm
    const totalProductsCount = Object.values(productsData).reduce((sum, arr) => sum + arr.length, 0);

    // ======================
    // BƯỚC 3: TẠO PROMPT CHO AI
    // ======================
    const prompt = `Bạn là chuyên gia tư vấn build PC chuyên nghiệp của Sale PC với 15 năm kinh nghiệm.

YÊU CẦU CỦA KHÁCH HÀNG:
"${request}"

DANH SÁCH SẢN PHẨM KHẢ DỤNG TRONG CỬA HÀNG (${totalProductsCount} sản phẩm):
${productsText}

NHIỆM VỤ CỦA BẠN:

1️⃣ **PHÂN TÍCH YÊU CẦU** của khách hàng:
   - Ngân sách (nếu có đề cập)
   - Mục đích sử dụng (gaming, văn phòng, thiết kế, streaming...)
   - Game/phần mềm cụ thể (nếu có)
   - Yêu cầu đặc biệt (RGB, nhỏ gọn, yên tĩnh, nâng cấp...)

2️⃣ **CHỌN ĐÚNG 8 SẢN PHẨM** (1 sản phẩm cho mỗi loại):
   - CPU
   - GPU
   - MAINBOARD
   - RAM
   - SSD
   - PSU
   - CASE
   - CPU COOLER

3️⃣ **ĐẢM BẢO:**
   ✅ Chọn sản phẩm có ID trong danh sách trên
   ✅ Tương thích 100% (CPU socket = Mainboard socket, PSU đủ công suất...)
   ✅ Phù hợp với ngân sách khách hàng (nếu có)
   ✅ Đáp ứng mục đích sử dụng
   ✅ Tối ưu giá trị cho tiền

YÊU CẦU TRẢ LỜI (CỰC KỲ QUAN TRỌNG):

**PHẦN 1: JSON BUILD (BẮT BUỘC)**
Trả về JSON này TRƯỚC, không có text nào khác phía trước:

\`\`\`json
{
  "analysis": {
    "budget": 25000000,
    "purpose": "Gaming",
    "mainUse": "Chơi Valorant và stream",
    "specialRequirements": ["RGB", "Dễ nâng cấp"]
  },
  "products": [
    {"category": "CPU", "productId": 123, "reason": "Lý do ngắn gọn"},
    {"category": "GPU", "productId": 456, "reason": "Lý do ngắn gọn"},
    {"category": "MAINBOARD", "productId": 789, "reason": "Lý do ngắn gọn"},
    {"category": "RAM", "productId": 101, "reason": "Lý do ngắn gọn"},
    {"category": "SSD", "productId": 102, "reason": "Lý do ngắn gọn"},
    {"category": "PSU", "productId": 103, "reason": "Lý do ngắn gọn"},
    {"category": "CASE", "productId": 104, "reason": "Lý do ngắn gọn"},
    {"category": "CPU COOLER", "productId": 105, "reason": "Lý do ngắn gọn"}
  ],
  "totalPrice": 23500000,
  "budgetStatus": "Trong ngân sách"
}
\`\`\`

**PHẦN 2: GIẢI THÍCH CHI TIẾT**

🎯 **PHÂN TÍCH NHU CẦU**
[Tóm tắt những gì bạn hiểu từ yêu cầu của khách]

💻 **CẤU HÌNH ĐỀ XUẤT**

**CPU - [Tên sản phẩm]**
├─ Giá: [giá]đ
├─ Lý do: [tại sao chọn]
└─ Phù hợp: [mức độ phù hợp với nhu cầu]

**GPU - [Tên sản phẩm]**
├─ Giá: [giá]đ
├─ Lý do: [tại sao chọn]
└─ Hiệu năng: [dự đoán FPS nếu là gaming]

[Làm tương tự cho 6 linh kiện còn lại]

📊 **TỔNG KẾT**
• Tổng giá trị: [tổng]đ
• So với ngân sách: [trong/vượt/dư]
• Điểm mạnh: [3-4 điểm]
• Lưu ý: [nếu có]

💡 **HIỆU NĂNG DỰ KIẾN**
[Mô tả hiệu năng cụ thể cho mục đích sử dụng]

⚡ **KHẢ NĂNG NÂNG CẤP**
[Đề xuất nâng cấp trong tương lai]

⚠️ **LƯU Ý QUAN TRỌNG**
[2-3 điểm cần lưu ý khi sử dụng]

HƯỚNG DẪN:
✅ JSON phải hợp lệ, không có comment, không có dấu ... 
✅ PHẢI chọn đúng ID sản phẩm có trong danh sách bên trên
✅ Mỗi category chỉ chọn 1 sản phẩm
✅ Tên category phải VIẾT HOA: CPU, GPU, MAINBOARD, RAM, SSD, PSU, CASE, CPU COOLER
✅ KHÔNG ĐƯỢC bỏ qua category nào, phải đủ 8 sản phẩm
❌ TUYỆT ĐỐI KHÔNG chọn productId: 0 hoặc productId không có trong danh sách
❌ TUYỆT ĐỐI KHÔNG bỏ sót linh kiện nào
❌ KHÔNG thêm text trước JSON block

Trả lời bằng tiếng Việt, chuyên nghiệp và dễ hiểu.`;

    // ======================
    // BƯỚC 4: GỌI GEMINI API
    // ======================
    const messages = [
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ];

    console.log('🤖 Đang gọi Gemini API...');

    const resp = await ai.models.generateContent({
  model: "gemini-2.5-flash",
  contents: messages,
  generationConfig: {
    temperature: 0.6,
    topP: 0.9,
    maxOutputTokens: 1500,
  },
  safetySettings: [
    {
      category: "HARM_CATEGORY_HARASSMENT",
      threshold: "BLOCK_NONE"
    }
  ]
});

    // Lấy response text
    let responseText = "";
    if (resp?.candidates?.[0]?.content?.parts?.[0]?.text) {
      responseText = resp.candidates[0].content.parts[0].text;
    } else if (typeof resp?.response?.text === 'function') {
      responseText = resp.response.text();
    } else if (resp?.response?.text) {
      responseText = resp.response.text;
    }

    if (!responseText) {
      throw new Error("Không nhận được phản hồi từ AI");
    }

    console.log('✅ Đã nhận response từ AI');

    // ======================
    // BƯỚC 5: PARSE JSON TỪ RESPONSE
    // ======================
    let buildData = null;
    let explanation = responseText;

    // Tìm JSON block trong response
    const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      try {
        buildData = JSON.parse(jsonMatch[1].trim());
        // Tách phần giải thích (text sau JSON)
        explanation = responseText.replace(jsonMatch[0], '').trim();
        console.log('✅ Parse JSON thành công');
      } catch (e) {
        console.error("❌ Parse JSON error:", e.message);
        console.log("Raw JSON:", jsonMatch[1].substring(0, 200));
      }
    } else {
      console.error("❌ Không tìm thấy JSON block trong response");
      console.log("Response preview:", responseText.substring(0, 300));
    }

    if (!buildData || !buildData.products || buildData.products.length === 0) {
      return res.status(500).json({
        success: false,
        error: "AI không thể tạo cấu hình phù hợp",
        message: "Vui lòng thử mô tả chi tiết hơn hoặc liên hệ tư vấn viên",
        partialResponse: explanation.substring(0, 500)
      });
    }

    // Kiểm tra đủ 8 sản phẩm
    if (buildData.products.length !== 8) {
      console.warn(`⚠️ Cảnh báo: AI chỉ chọn ${buildData.products.length}/8 sản phẩm`);
    }

    // ======================
    // BƯỚC 6: LẤY CHI TIẾT SẢN PHẨM ĐÃ CHỌN
    // ======================
    const selectedProductIds = buildData.products.map(p => p.productId).filter(id => id > 0);
    const selectedProducts = await Product.findAll({
      where: { id: selectedProductIds },
      include: [
        { model: Category },
        {
          model: ProductAttributeValue,
          include: [ProductAttribute]
        },
        {
          model: ProductImage,
          as: "images",
          attributes: ["image_url", "is_main"],
          required: false
        }
      ]
    });

    console.log(`✅ Lấy được ${selectedProducts.length}/${selectedProductIds.length} sản phẩm từ DB`);

    // Map products với category
    const finalBuild = buildData.products.map(item => {
      const product = selectedProducts.find(p => p.id === item.productId);
      
      // Bỏ qua sản phẩm không tìm thấy hoặc ID = 0
      if (!product || item.productId === 0) {
        console.warn(`⚠️ Không tìm thấy sản phẩm ID ${item.productId} cho category ${item.category}`);
        return null;
      }

      const imgs = product.images || [];
      const mainImage = imgs.find(img => img.is_main)?.image_url || imgs[0]?.image_url || null;

      // Lấy thuộc tính quan trọng
      const keyAttributes = {};
      product.ProductAttributeValues?.forEach(av => {
        const name = av.ProductAttribute?.name;
        if (name) {
          keyAttributes[name] = av.value_text || av.value_number || av.value_boolean;
        }
      });

      return {
        category: item.category,
        reason: item.reason || '',
        product: {
          id: product.id,
          name: product.name,
          price: parseFloat(product.price),
          priceFormatted: parseFloat(product.price).toLocaleString('vi-VN') + 'đ',
          stock: product.stock,
          category: product.Category.name,
          description: product.description?.substring(0, 200) || '',
          mainImage,
          keyAttributes
        }
      };
    }).filter(Boolean);

    // Tính tổng giá thực tế
    const actualTotal = finalBuild.reduce((sum, item) => sum + item.product.price, 0);
    
    // Tìm các category còn thiếu
    const selectedCategories = finalBuild.map(item => item.category);
    const allCategories = ['CPU', 'GPU', 'MAINBOARD', 'RAM', 'SSD', 'PSU', 'CASE', 'CPU COOLER'];
    const missingCategories = allCategories.filter(cat => !selectedCategories.includes(cat));
    
    // Nếu thiếu quá nhiều linh kiện (hơn 2), trả về lỗi
    if (missingCategories.length > 2) {
      return res.status(400).json({
        success: false,
        error: "Không đủ sản phẩm để build PC hoàn chỉnh",
        message: `AI không thể tìm đủ sản phẩm phù hợp. Thiếu: ${missingCategories.join(', ')}`,
        partialBuild: {
          availableProducts: finalBuild.length,
          missingCategories,
          products: finalBuild
        },
        suggestion: "Vui lòng thử với yêu cầu khác hoặc liên hệ tư vấn viên."
      });
    }

    // ======================
    // BƯỚC 7: TỰ ĐỘNG LƯU BUILD (NẾU autoSave = true)
    // ======================
    let savedBuildId = null;
    if (autoSave && finalBuild.length >= 6) {
      try {
        const buildName = `AI Build - ${new Date().toLocaleDateString('vi-VN', { 
          day: '2-digit', 
          month: '2-digit', 
          hour: '2-digit', 
          minute: '2-digit' 
        })}`;
        
        const newBuild = await PcBuild.create({
          user_id: userId,
          name: buildName
        });

        const buildDetails = finalBuild.map(item => ({
          build_id: newBuild.id,
          product_id: item.product.id
        }));
        await PcBuildDetail.bulkCreate(buildDetails);

        savedBuildId = newBuild.id;
        console.log(`✅ Đã tự động lưu build ID: ${savedBuildId}`);
      } catch (saveError) {
        console.error("❌ Lỗi khi lưu build:", saveError.message);
      }
    }

    // ======================
    // BƯỚC 8: TRẢ VỀ KẾT QUẢ
    // ======================
    return res.json({
      success: true,
      userRequest: request,
      analysis: buildData.analysis || {
        purpose: "Không xác định",
        budget: actualTotal
      },
      build: {
        products: finalBuild,
        totalProducts: finalBuild.length,
        totalPrice: actualTotal,
        totalPriceFormatted: actualTotal.toLocaleString('vi-VN') + 'đ',
        estimatedBudget: buildData.analysis?.budget || actualTotal,
        budgetStatus: buildData.budgetStatus || "Không xác định"
      },
      explanation: explanation,
      savedBuildId: savedBuildId,
      warnings: [
        ...(finalBuild.length < 8 ? [
          `⚠️ Cấu hình chỉ có ${finalBuild.length}/8 linh kiện.`,
          `Các linh kiện còn thiếu: ${missingCategories.join(', ')}`,
          `Vui lòng thêm sản phẩm vào cửa hàng để có build hoàn chỉnh.`
        ] : [])
      ],
      metadata: {
        timestamp: new Date().toISOString(),
        aiModel: "gemini-2.0-flash-exp",
        autoSaved: !!savedBuildId,
        categoriesFound: Object.keys(productsData),
        productsScanned: totalProductsCount
      }
    });

  } catch (err) {
    console.error("❌ AI Build error:", err);
    
    return res.status(500).json({
      success: false,
      error: "Không thể tạo cấu hình PC",
      message: err.message,
      suggestion: "Vui lòng thử lại với mô tả chi tiết hơn hoặc liên hệ hotline để được tư vấn trực tiếp."
    });
  }
};
