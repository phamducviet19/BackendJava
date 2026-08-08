package com.ecommerce.ecommerce_be.repository;

import com.ecommerce.ecommerce_be.model.PcBuildDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PcBuildDetailRepository extends JpaRepository<PcBuildDetail, Long> {
}
