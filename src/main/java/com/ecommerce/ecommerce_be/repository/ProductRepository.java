package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
}
