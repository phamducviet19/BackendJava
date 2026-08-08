package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Brand;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BrandRepository extends JpaRepository<Brand, Long> {
}
