package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.ImportDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ImportDetailRepository extends JpaRepository<ImportDetail, Long> {
}
