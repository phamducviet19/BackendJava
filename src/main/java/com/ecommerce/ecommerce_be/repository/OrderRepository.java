package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
}
