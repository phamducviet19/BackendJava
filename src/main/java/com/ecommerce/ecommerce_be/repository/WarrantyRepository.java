package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Warranty;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface WarrantyRepository extends JpaRepository<Warranty, Long> {
}
