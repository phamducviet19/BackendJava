package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Cart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CartRepository extends JpaRepository<Cart, Integer> {
}
