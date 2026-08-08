package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {
}
