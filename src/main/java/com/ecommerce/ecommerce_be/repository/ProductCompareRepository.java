package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.ProductCompare;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductCompareRepository extends JpaRepository<ProductCompare, Long> {
}
