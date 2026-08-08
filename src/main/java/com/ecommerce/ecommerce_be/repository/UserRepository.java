package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, Integer> {
}
