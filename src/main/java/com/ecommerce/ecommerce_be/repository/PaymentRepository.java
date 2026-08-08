package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
}
