package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.PcBuild;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PcBuildRepository extends JpaRepository<PcBuild, Long> {
}
