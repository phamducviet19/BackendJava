// src/controllers/chatbotController.js
const dotenv = require("dotenv");
dotenv.config();

const { Op, Sequelize } = require("sequelize");
const { Product, ProductAttribute, ProductAttributeValue, Category } = require("../models");
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// ======================
// HÀM PHÂN TÍCH THÔNG MINH HƠN
// ======================
const extractBudget = (message) => {
  const patterns = [
    { pattern: /(\d+)\s*(triệu|tr|m)/i, multiplier: 1000000 },
    { pattern: /(\d+)k/i, multiplier: 1000 },
    { pattern: /(\d+)\s*đến\s*(\d+)\s*(triệu|tr)/i, range: true, multiplier: 1000000 },
  ];

  for (const { pattern, multiplier, range } of patterns) {
    const match = message.match(pattern);
    if (match && range) {
      return {
        min: parseInt(match[1]) * multiplier,
        max: parseInt(match[2]) * multiplier
      };
    } else if (match) {
      const value = parseInt(match[1]) * multiplier;
      return { min: value * 0.8, max: value * 1.2 }; // ±20%
    }
  }

  const numbers = message.match(/\d+/g);
  if (numbers && numbers.length > 0) {
    const num = parseInt(numbers[0]);
    if (num >= 1000000) return { min: num * 0.8, max: num * 1.2 };
    if (num <= 100) {
      const value = num * 1000000;
      return { min: value * 0.8, max: value * 1.2 };
    }
  }
  return null;
};

const extractComponentType = (message) => {
  const components = {
    cpu: ['cpu', 'vi xử lý', 'processor', 'intel', 'amd', 'i5', 'i7', 'i9', 'ryzen'],
    gpu: ['gpu', 'vga', 'card đồ họa', 'rtx', 'gtx', 'radeon', 'nvidia', 'card màn hình'],
    ram: ['ram', 'bộ nhớ', 'ddr4', 'ddr5', 'memory'],
    mainboard: ['main', 'mainboard', 'bo mạch', 'motherboard', 'mobo'],
    psu: ['psu', 'nguồn', 'power supply', 'nguồn máy'],
    ssd: ['ssd', 'ổ cứng', 'hdd', 'nvme', 'm.2', 'storage', 'ổ đĩa'],
    case: ['case', 'vỏ', 'thùng máy', 'vỏ case'],
    monitor: ['màn hình', 'monitor', 'screen', 'display'],
    cooler: ['tản nhiệt', 'cooler', 'fan', 'aio', 'tản'],
  };

  const msgLower = message.toLowerCase();
  for (const [type, keywords] of Object.entries(components)) {
    if (keywords.some(kw => msgLower.includes(kw))) {
      return type;
    }
  }
  return null;
};

const detectUserIntent = (message) => {
  const msg = message.toLowerCase();
  
  if (/^(chào|hi|hello|xin chào|hế lô|hey)/i.test(msg)) return 'greeting';
  if (/(cảm ơn|thanks|thank|cám ơn)/i.test(msg)) return 'thank';
  if (/(build|dựng|lắp|tạo)\s*(pc|máy)/i.test(msg)) return 'build';
  if (/(so sánh|ss|vs|với|hay hơn|tốt hơn)/i.test(msg)) return 'compare';
  if (/(tư vấn|gợi ý|nên|chọn|đề xuất|recommend)/i.test(msg)) return 'recommend';
  if (/(giá|bao nhiêu|giá bao|price)/i.test(msg)) return 'price';
  if (/(còn hàng|có hàng|tồn kho|available)/i.test(msg)) return 'stock';
  if (/(thông số|spec|cấu hình|chi tiết|tính năng)/i.test(msg)) return 'specs';
  
  return 'search';
};

// ======================
// TÌM KIẾM THÔNG MINH - FIX ĐƠN GIẢN HÓA
// ======================
const smartSearch = async (message, context = {}) => {
  try {
    const budget = extractBudget(message);
    const componentType = extractComponentType(message);
    
    const effectiveBudget = budget || context.lastBudget;
    const effectiveComponent = componentType || context.lastComponent;

    console.log('🔍 Search params:', { message, effectiveBudget, effectiveComponent });

    // BƯỚC 1: Tìm tất cả sản phẩm trước (không filter gì)
    let allProducts = await Product.findAll({
      include: [
        {
          model: ProductAttributeValue,
          as: 'ProductAttributeValues', // Đảm bảo alias đúng
          include: [
            {
              model: ProductAttribute,
              as: 'ProductAttribute'
            }
          ],
          required: false
        },
        {
          model: Category,
          as: 'Category',
          attributes: ['id', 'name'],
          required: false
        }
      ],
      order: [
        ['stock', 'DESC'],
        ['price', 'ASC']
      ],
      limit: 100
    });

    console.log('📦 Total products in DB:', allProducts.length);

    if (allProducts.length === 0) {
      console.log('⚠️ Database is empty!');
      return { products: [], budget: null, component: null };
    }

    let products = allProducts;

    // BƯỚC 2: Lọc theo category nếu có
    if (effectiveComponent) {
      const filtered = products.filter(p => {
        const catName = p.Category?.name?.toLowerCase() || '';
        return catName.includes(effectiveComponent.toLowerCase());
      });
      
      console.log(`🏷️ Filtered by category "${effectiveComponent}":`, filtered.length);
      
      if (filtered.length > 0) {
        products = filtered;
      }
    }

    // BƯỚC 3: Lọc theo từ khóa
    const keywords = message.toLowerCase()
      .replace(/[^\w\sàáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2 && !['của', 'cho', 'tôi', 'mình', 'bạn', 'có', 'nào', 'thì', 'được', 'giúp', 'tìm', 'kiếm'].includes(w));

    console.log('🔑 Keywords:', keywords);

    if (keywords.length > 0 && !effectiveComponent) {
      const filtered = products.filter(p => {
        const searchText = (p.name + ' ' + (p.description || '')).toLowerCase();
        return keywords.some(kw => searchText.includes(kw));
      });
      
      console.log(`🔎 Filtered by keywords:`, filtered.length);
      
      if (filtered.length > 0) {
        products = filtered;
      }
    }

    // BƯỚC 4: Lọc theo budget
    if (effectiveBudget) {
      const inBudget = products.filter(p => 
        p.price >= effectiveBudget.min && p.price <= effectiveBudget.max
      );
      
      console.log(`💰 In budget ${effectiveBudget.min}-${effectiveBudget.max}:`, inBudget.length);
      
      if (inBudget.length > 0) {
        products = inBudget;
      } else if (products.length > 5) {
        // Lấy sản phẩm gần budget nhất
        const avgBudget = (effectiveBudget.min + effectiveBudget.max) / 2;
        products = products
          .map(p => ({
            ...p.toJSON(),
            priceDiff: Math.abs(p.price - avgBudget)
          }))
          .sort((a, b) => a.priceDiff - b.priceDiff)
          .slice(0, 8)
          .map(({ priceDiff, ...rest }) => rest);
      }
    }

    console.log('✅ Final products:', products.length);

    return {
      products: products.slice(0, 10),
      budget: effectiveBudget,
      component: effectiveComponent
    };
  } catch (err) {
    console.error("❌ Search error:", err.message);
    return { products: [], budget: null, component: null };
  }
};

// ======================
// BUILD PC THÔNG MINH HƠN
// ======================
const suggestPcBuild = async (budget) => {
  if (!budget) return null;
  
  const avgBudget = typeof budget === 'object' ? (budget.min + budget.max) / 2 : budget;
  
  console.log('💰 Build budget:', avgBudget);
  
  const allocation = {
    cpu: 0.22,
    gpu: 0.33,
    ram: 0.10,
    mainboard: 0.15,
    psu: 0.08,
    ssd: 0.08,
    case: 0.04
  };

  const components = {};
  
  for (const [comp, ratio] of Object.entries(allocation)) {
    const compBudget = avgBudget * ratio;
    
    console.log(`🔍 Finding ${comp} with budget: ${compBudget}`);
    
    const category = await Category.findOne({
      where: { name: { [Op.iLike]: `%${comp}%` } }
    });
    
    if (!category) {
      console.log(`⚠️ Category "${comp}" not found`);
      continue;
    }
    
    const products = await Product.findAll({
      where: {
        category_id: category.id,
        price: { 
          [Op.between]: [compBudget * 0.7, compBudget * 1.4] 
        },
        stock: { [Op.gt]: 0 }
      },
      order: [
        [Sequelize.literal(`ABS(CAST(price AS DECIMAL) - ${compBudget})`)],
        ['stock', 'DESC']
      ],
      limit: 1,
      raw: true // Trả về plain object
    });

    if (products.length > 0) {
      // Convert price từ string sang number
      const product = products[0];
      product.price = parseFloat(product.price);
      components[comp] = product;
      console.log(`✅ Found ${comp}: ${product.name} - ${product.price}`);
    } else {
      console.log(`❌ No ${comp} found in budget range`);
    }
  }

  return Object.keys(components).length > 0 ? components : null;
};

// ======================
// MAIN CHATBOT - NÂNG CẤP
// ======================
exports.chatWithGemini = async (req, res) => {
  try {
    const { message, chatHistory = [] } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ error: "Tin nhắn không được để trống" });
    }

    const userMessage = message.trim();
    const intent = detectUserIntent(userMessage);
    
    // Trích xuất context từ lịch sử
    const context = {
      lastBudget: null,
      lastComponent: null,
      lastProducts: []
    };
    
    // Phân tích lịch sử chat để lấy context
    if (chatHistory.length > 0) {
      const lastMessages = chatHistory.slice(-3);
      for (const msg of lastMessages) {
        if (msg.role === 'user') {
          const budget = extractBudget(msg.content || '');
          const component = extractComponentType(msg.content || '');
          if (budget) context.lastBudget = budget;
          if (component) context.lastComponent = component;
        }
      }
    }

    // ==== XỬ LÝ GREETING ====
    if (intent === 'greeting') {
      return res.json({
        reply: "Chào bạn! Tôi có thể giúp bạn tìm linh kiện PC, tư vấn build máy hoặc so sánh sản phẩm. Bạn cần gì?",
        intent
      });
    }

    // ==== XỬ LÝ THANK ====
    if (intent === 'thank') {
      return res.json({
        reply: "Không có gì! Cần gì cứ hỏi thêm nhé 😊",
        intent
      });
    }

    // ==== XỬ LÝ BUILD PC ====
    const budget = extractBudget(userMessage);
    if (intent === 'build' || (budget && /build|dựng|lắp/.test(userMessage))) {
      const effectiveBudget = budget || context.lastBudget;
      
      if (!effectiveBudget) {
        return res.json({
          reply: "Bạn muốn build PC giá bao nhiêu? (VD: 15 triệu, 20tr, 30m)",
          intent,
          needClarification: true
        });
      }

      const pcBuild = await suggestPcBuild(effectiveBudget);
      
      if (!pcBuild || Object.keys(pcBuild).length === 0) {
        return res.json({
          reply: `Không tìm được linh kiện phù hợp với budget ${((effectiveBudget.min + effectiveBudget.max) / 2 / 1000000).toFixed(1)}tr. Thử tăng budget hoặc hỏi từng linh kiện riêng?`,
          intent
        });
      }

      let total = 0;
      const buildList = Object.entries(pcBuild).map(([comp, product]) => {
        const price = parseFloat(product.price); // Ensure number
        total += price;
        return `• ${comp.toUpperCase()}: ${product.name} - ${(price / 1000000).toFixed(1)}tr`;
      }).join('\n');

      const avgBudget = (effectiveBudget.min + effectiveBudget.max) / 2;
      const diff = total - avgBudget;
      
      const reply = `💻 Build PC ~${(total / 1000000).toFixed(1)}tr:\n\n${buildList}\n\n💰 Tổng: ${(total / 1000000).toFixed(1)}tr ${diff !== 0 ? `(${diff > 0 ? '+' : ''}${(diff / 1000000).toFixed(1)}tr)` : ''}`;

      return res.json({
        reply,
        intent,
        suggestions: pcBuild,
        totalPrice: total,
        context: { budget: effectiveBudget }
      });
    }

    // ==== TÌM KIẾM SẢN PHẨM ====
    const searchResult = await smartSearch(userMessage, context);
    const { products } = searchResult;

    if (products.length === 0) {
      // Debug: Gợi ý dựa trên dữ liệu thật
      const randomProducts = await Product.findAll({ limit: 5 });
      const sampleNames = randomProducts.map(p => p.name).join(', ');
      
      return res.json({
        reply: `Không tìm thấy. Thử hỏi như này:\n"Tìm ${randomProducts[0]?.name || 'CPU Intel'}"\n"GPU giá 10 triệu"\n"RAM DDR4 16GB"\n\nHoặc xem gợi ý bên dưới.`,
        intent,
        products: randomProducts.slice(0, 3).map(p => ({
          id: p.id,
          name: p.name,
          price: p.price,
          priceFormatted: `${(p.price / 1000000).toFixed(1)}tr`
        })),
        needClarification: true,
        debug: {
          searchedKeywords: userMessage,
          sampleProducts: sampleNames
        }
      });
    }

    // ==== TẠO PROMPT CHO GEMINI - NGẮN GỌN HƠN ====
    const productsInfo = products.slice(0, 8).map((p, i) => {
      const specs = p.ProductAttributeValues?.slice(0, 3).map(av => 
        `${av.ProductAttribute?.name}: ${av.value_text || av.value_number || 'N/A'}`
      ).join(', ') || '';
      
      return `[${i + 1}] ${p.name}
Giá: ${(p.price / 1000000).toFixed(1)}tr | ${p.stock > 0 ? `Còn ${p.stock}` : 'Hết hàng'}
${specs ? `Specs: ${specs}` : ''}`;
    }).join('\n\n');

    // Xây dựng context từ lịch sử
    let conversationContext = '';
    if (chatHistory.length > 0) {
      const recentChat = chatHistory.slice(-2).map(msg => 
        `${msg.role === 'user' ? 'User' : 'Bot'}: ${msg.content}`
      ).join('\n');
      conversationContext = `\n\nLịch sử chat gần đây:\n${recentChat}`;
    }

    const intentContext = {
      compare: 'So sánh trực tiếp về hiệu năng, giá, điểm mạnh/yếu. Đưa kết luận rõ ràng.',
      recommend: 'Đưa 1-2 gợi ý cụ thể nhất, giải thích ngắn gọn tại sao.',
      price: 'Tập trung phân tích giá trị/tiền, sản phẩm nào đáng mua nhất.',
      specs: 'Giải thích thông số quan trọng, phù hợp cho mục đích nào.',
      search: 'Tóm tắt các lựa chọn tốt nhất, phân loại theo mục đích sử dụng.'
    };

    const prompt = `Bạn là chuyên gia PC. Trả lời NGẮN GỌN, TRỰC TIẾP, tối đa 150 từ.

${conversationContext}

Câu hỏi hiện tại: "${userMessage}"
Mục đích: ${intentContext[intent] || 'Tư vấn sản phẩm'}
${searchResult.budget ? `Ngân sách: ${(searchResult.budget.min / 1000000).toFixed(1)}-${(searchResult.budget.max / 1000000).toFixed(1)}tr` : ''}

SẢN PHẨM:
${productsInfo}

YÊU CẦU:
✅ Trả lời TRỰC TIẾP, đi thẳng vào vấn đề
✅ Gọi tên sản phẩm bằng số [1], [2]...
✅ KHÔNG lặp lại thông tin đã có
✅ KHÔNG nói "dựa trên danh sách" hay "theo thông tin"
✅ Ưu tiên sản phẩm còn hàng
✅ Kết thúc bằng 1 câu hỏi ngắn (nếu cần làm rõ)

Tông giọng: Tự nhiên, thân thiện như chat với bạn bè.`;

    // ==== GỌI GEMINI ====
    const messages = [
      ...chatHistory.slice(-4).map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      })),
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ];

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

    let replyText = "Có lỗi xảy ra, bạn thử lại nhé.";
    if (resp?.candidates?.[0]?.content?.parts?.[0]?.text) {
      replyText = resp.candidates[0].content.parts[0].text;
    }

    // Trích xuất top suggestions
    const topProducts = products.slice(0, 3).map(p => ({
      id: p.id,
      name: p.name,
      price: p.price,
      priceFormatted: `${(p.price / 1000000).toFixed(1)}tr`,
      stock: p.stock,
      category: p.Category?.name
    }));

    return res.json({
      reply: replyText,
      intent,
      products: topProducts,
      context: {
        budget: searchResult.budget,
        component: searchResult.component
      }
    });

  } catch (err) {
    console.error("Chatbot error:", err);
    
    return res.status(500).json({
      reply: "Lỗi hệ thống. Bạn thử lại hoặc mô tả cụ thể hơn nhé.",
      error: err.message?.substring(0, 100)
    });
  }
};

// ======================
// API PHỤ TRỢ
// ======================
exports.searchProducts = async (req, res) => {
  try {
    const { keyword, category, minPrice, maxPrice, inStock } = req.query;
    
    const where = {};
    
    if (keyword) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${keyword}%` } },
        { description: { [Op.iLike]: `%${keyword}%` } }
      ];
    }
    
    if (category) {
      const cat = await Category.findOne({
        where: { name: { [Op.iLike]: `%${category}%` } }
      });
      if (cat) where.category_id = cat.id;
    }
    
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price[Op.gte] = parseInt(minPrice);
      if (maxPrice) where.price[Op.lte] = parseInt(maxPrice);
    }
    
    if (inStock === 'true') {
      where.stock = { [Op.gt]: 0 };
    }
    
    const products = await Product.findAll({
      where,
      include: [
        { model: ProductAttributeValue, include: [ProductAttribute], required: false },
        { model: Category, attributes: ['name'] }
      ],
      limit: 20
    });
    
    res.json({ success: true, products });
  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.findAll({
      attributes: ['id', 'name', 'description']
    });
    res.json({ success: true, categories });
  } catch (err) {
    res.status(500).json({ error: "Failed to get categories" });
  }
};