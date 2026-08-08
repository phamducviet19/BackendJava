package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.Wishlist;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface WishlistRepository extends JpaRepository<Wishlist, Long> {
}
