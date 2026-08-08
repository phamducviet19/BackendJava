package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SupplierRepository extends JpaRepository<Supplier, Long> {
}
