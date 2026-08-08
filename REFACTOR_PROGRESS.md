# Kế hoạch Tái cấu trúc Dự án Node.js (Backend) sang Spring Boot (Java)

Đây là tài liệu theo dõi tiến độ và các bước chi tiết trong quá trình tái cấu trúc dự án Node.js `Backend` sang ứng dụng Spring Boot hiện tại.

---

## **Giai đoạn 1: Thiết lập Cấu trúc Dữ liệu (JPA Entities & Repositories)**

### **Mục tiêu:** Chuyển đổi các định nghĩa model từ Sequelize (Node.js) sang JPA Entities và tạo các Repository cơ bản trong Spring Boot.

### **Tiến độ:**
- [x] **1.1. Cập nhật `pom.xml` với các Dependencies cần thiết:**
    - [x] `spring-boot-starter-data-jpa`
    - [x] `postgresql`
    - [x] `spring-boot-starter-security`
    - [x] `springdoc-openapi-starter-webmvc-ui`
    - [x] `lombok`
    - [x] `google-cloud-aiplatform`
    - [x] `spring-security-test` (đã có)
    - **Trạng thái:** Đã cập nhật `pom.xml` với tất cả các dependencies cần thiết.

- [x] **1.2. Xác định và Tạo JPA Entities:**
    - Đọc từng tệp model Sequelize trong `Backend/src/models/*.js` và chuyển đổi thành Entity Java.
    - Sử dụng `@Entity`, `@Table`, `@Id`, `@GeneratedValue`, `@Column`, v.v.
    - Sử dụng `@Data`, `@NoArgsConstructor`, `@AllArgsConstructor` từ Lombok.
    - Tạo các `enum` cần thiết trong `com.ecommerce.ecommerce_be.enums`.

    - **Danh sách Models cần chuyển đổi (và trạng thái hiện tại):**
        - [x] `User.js` -> `User.java` (và `Role.java` enum)
            - **Trạng thái:** Đã tạo lại `Role.java` và `User.java`.
        - [x] `Cart.js` -> `Cart.java`
            - **Trạng thái:** Đã tạo lại `Cart.java`.
        - [x] `Brand.js` -> `Brand.java`
            - **Trạng thái:** Đã tạo lại `Brand.java`.
        - [x] `Order.js` -> `Order.java` (và `OrderStatus.java` enum)
            - **Trạng thái:** Đã tạo lại `OrderStatus.java` và `Order.java`.
        - [x] `Payment.js` -> `Payment.java` (và `PaymentStatus.java` enum)
            - **Trạng thái:** Đã tạo lại `PaymentStatus.java` và `Payment.java`.
        - [x] `PcBuild.js` -> `PcBuild.java`
            - **Trạng thái:** Đã tạo lại `PcBuild.java`.
        - [x] `Product.js` -> `Product.java`
            - **Trạng thái:** Đã tạo lại `Product.java`.
        - [x] `Category.js` -> `Category.java`
            - **Trạng thái:** Đã tạo lại `Category.java`.
        - [x] `Supplier.js` -> `Supplier.java`
            - **Trạng thái:** Đã tạo lại `Supplier.java`.
        - [x] `Warranty.js` -> `Warranty.java`
            - **Trạng thái:** Đã tạo lại `Warranty.java`.
        - [x] `Wishlist.js` -> `Wishlist.java`
            - **Trạng thái:** Đã tạo `Wishlist.java`.
        - [x] `Promotion.js` -> `Promotion.java`
            - **Trạng thái:** Đã tạo `Promotion.java`.
        - [x] `OrderDetail.js` -> `OrderDetail.java`
            - **Trạng thái:** Đã tạo `OrderDetail.java`.
        - [x] `ImportDetail.js` -> `ImportDetail.java`
            - **Trạng thái:** Đã tạo `ImportDetail.java`.
        - [x] `ProductImage.js` -> `ProductImage.java`
            - **Trạng thái:** Đã tạo `ProductImage.java`.
        - [x] `ImportReceipt.js` -> `ImportReceipt.java`
            - **Trạng thái:** Đã tạo `ImportReceipt.java`.
        - [x] `PcBuildDetail.js` -> `PcBuildDetail.java`
            - **Trạng thái:** Đã tạo `PcBuildDetail.java`.
        - [x] `ProductCompare.js` -> `ProductCompare.java`
            - **Trạng thái:** Đã tạo `ProductCompare.java`.
        - [x] `ProductAttribute.js` -> `ProductAttribute.java` (và `AttributeDataType.java` enum)
            - **Trạng thái:** Đã tạo `ProductAttribute.java` và `AttributeDataType.java`.
        - [x] `ProductAttributeValue.js` -> `ProductAttributeValue.java`
            - **Trạng thái:** Đã tạo `ProductAttributeValue.java`.

- [x] **1.3. Tạo Spring Data JPA Repositories:**
    - Đối với mỗi Entity, tạo một interface Repository trong `com.ecommerce.ecommerce_be.repository` kế thừa từ `JpaRepository`.
    - **Danh sách Repositories cần tạo (và trạng thái hiện tại):**
        - [x] `User` -> `UserRepository.java`
        - [x] `Cart` -> `CartRepository.java`
        - [x] `Brand` -> `BrandRepository.java`
        - [x] `Order` -> `OrderRepository.java`
        - [x] `Payment` -> `PaymentRepository.java`
        - [x] `PcBuild` -> `PcBuildRepository.java`
        - [x] `Product` -> `ProductRepository.java`
        - [x] `Category` -> `CategoryRepository.java`
        - [x] `Supplier` -> `SupplierRepository.java`
        - [x] `Warranty` -> `WarrantyRepository.java`
        - [x] `Wishlist` -> `WishlistRepository.java`
        - [x] `Promotion` -> `PromotionRepository.java`
        - [x] `OrderDetail` -> `OrderDetailRepository.java`
        - [x] `ImportDetail` -> `ImportDetailRepository.java`
        - [x] `ProductImage` -> `ProductImageRepository.java`
        - [x] `ImportReceipt` -> `ImportReceiptRepository.java`
        - [x] `PcBuildDetail` -> `PcBuildDetailRepository.java`
        - [x] `ProductCompare` -> `ProductCompareRepository.java`
        - [x] `ProductAttribute` -> `ProductAttributeRepository.java`
        - [x] `ProductAttributeValue` -> `ProductAttributeValueRepository.java`
    - **Trạng thái:** Tất cả 19 Repositories đã tạo xong.

- [x] **1.4. Thiết lập Mối quan hệ giữa các Entities:**
    - Sau khi tất cả Entities được tạo, thêm các chú thích `@OneToMany`, `@ManyToOne`, v.v. để định nghĩa mối quan hệ.
    - **Trạng thái:** Tất cả mối quan hệ đã được thêm vào các Entities (21/21 models):

---

## **Giai đoạn 2: Cấu hình Ứng dụng**

### **Mục tiêu:** Cấu hình cơ bản cho ứng dụng Spring Boot.

### **Tiến độ:**
- [ ] **2.1. Cấu hình Cơ sở dữ liệu:**
    - [ ] Cấu hình kết nối PostgreSQL trong `src/main/resources/application.properties`.
- [ ] **2.2. Cấu hình CORS:**
    - [ ] Thiết lập cấu hình CORS trong Spring Boot.
- [ ] **2.3. Cấu hình Spring Security cơ bản:**
    - [ ] Thiết lập cấu hình Spring Security ban đầu.
    - [ ] Tích hợp bcrypt.

---

## **Giai đoạn 3: Triển khai Logic Nghiệp vụ (Services)**

### **Mục tiêu:** Chuyển đổi logic nghiệp vụ từ Node.js sang các lớp Service trong Java.

### **Tiến độ:**
- [ ] **3.1. Phân tích Logic từ Node.js Routes/Controllers:**
    - Đọc các tệp trong `Backend/src/routes/*.js` và các controller liên quan.
- [ ] **3.2. Tạo Lớp Service:**
    - Đối với mỗi nhóm chức năng, tạo một lớp Service trong `com.ecommerce.ecommerce_be.service`.
    - Di chuyển logic nghiệp vụ vào các phương thức Service.

---

## **Giai đoạn 4: Xây dựng API Endpoints (Controllers)**

### **Mục tiêu:** Tạo các REST Controllers để xử lý các yêu cầu API.

### **Tiến độ:**
- [ ] **4.1. Tạo Lớp REST Controllers:**
    - Đối với mỗi nhóm tuyến đường, tạo một `@RestController` trong `com.ecommerce.ecommerce_be.controller`.
    - Ánh xạ URL và phương thức HTTP bằng `@GetMapping`, `@PostMapping`, v.v.
    - Các Controller sẽ gọi các phương thức từ các Service.

---

## **Giai đoạn 5: Triển khai các Tính năng Đặc biệt**

### **Mục tiêu:** Tái cấu trúc các tính năng nâng cao.

### **Tiến độ:**
- [ ] **5.1. Xác thực và Ủy quyền (JWT):**
    - [ ] Triển khai bộ lọc JWT và các thành phần liên quan trong Spring Security.
    - [ ] Tạo `UserDetails` và `UserDetailsService` tùy chỉnh.
- [ ] **5.2. Tải lên Tệp:**
    - [ ] Tái cấu trúc chức năng tải lên tệp bằng `MultipartFile` của Spring.
- [ ] **5.3. Tài liệu API (Springdoc OpenAPI):**
    - [ ] Cấu hình Springdoc OpenAPI.
- [ ] **5.4. Tích hợp Google Generative AI:**
    - [ ] Triển khai tích hợp với Google Generative AI cho `chatbotRoutes`.

---

## **Giai đoạn 6: Hoàn thiện và Kiểm thử**

### **Mục tiêu:** Đảm bảo ứng dụng hoạt động ổn định và chính xác.

### **Tiến độ:**
- [ ] **6.1. Xử lý Lỗi Toàn cục:**
    - [ ] Triển khai cơ chế xử lý lỗi toàn cục bằng `@ControllerAdvice`.
- [ ] **6.2. Kiểm thử:**
    - [ ] Viết các bài kiểm thử đơn vị và tích hợp (nếu cần).
- [ ] **6.3. Dọn dọn:**
    - [ ] Xóa thư mục dự án Node.js `Backend` sau khi hoàn tất.

---
**Cập nhật cuối cùng:** 2024-07-30