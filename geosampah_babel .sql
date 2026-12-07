-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 06, 2026 at 12:44 PM
-- Server version: 8.4.3
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `geosampah_babel`
--

-- --------------------------------------------------------

--
-- Table structure for table `assignments`
--

CREATE TABLE `assignments` (
  `assignment_id` int NOT NULL,
  `order_id` int NOT NULL,
  `collector_id` int NOT NULL,
  `waktu_tugas` datetime DEFAULT CURRENT_TIMESTAMP,
  `status_tugas` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT 'ditugaskan'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `auth_sessions`
--

CREATE TABLE `auth_sessions` (
  `session_id` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` int NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `collection_points`
--

CREATE TABLE `collection_points` (
  `point_id` int NOT NULL,
  `nama_titik` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `jenis_titik` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `alamat` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `koordinat` point NOT NULL,
  `status` enum('aktif','nonaktif') COLLATE utf8mb4_unicode_ci DEFAULT 'aktif'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `collection_points`
--

INSERT INTO `collection_points` (`point_id`, `nama_titik`, `jenis_titik`, `alamat`, `koordinat`, `status`) VALUES
(1, 'TPS3R Kawa Begawe', 'TPS3R', 'Kelurahan Selindung, Kec. Gabek, Kota Pangkalpinang', 0x00000000010100000082e2c798bb865a40a54e401361c300c0, 'aktif'),
(2, 'Bank Sampah Induk Pangkalpinang', 'Bank Sampah', 'Jl. Depati Hamzah, Semabung Lama, Pangkalpinang', 0x0000000001010000004e62105839885a402575029a081b01c0, 'aktif'),
(3, 'Pengepul Daur Ulang Babel Jaya', 'Pengepul', 'Jl. Raya Mentok, Keramat, Pangkalpinang', 0x00000000010100000083c0caa145865a4046b6f3fdd4f800c0, 'aktif');

-- --------------------------------------------------------

--
-- Table structure for table `collectors`
--

CREATE TABLE `collectors` (
  `collector_id` int NOT NULL,
  `nama_petugas` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `no_hp` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status_petugas` enum('aktif','tidak_aktif') COLLATE utf8mb4_unicode_ci DEFAULT 'aktif'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `collectors`
--

INSERT INTO `collectors` (`collector_id`, `nama_petugas`, `no_hp`, `status_petugas`) VALUES
(1, 'Dedi Kurniawan', '082180004455', 'aktif'),
(2, 'Hendra Saputra', '082281005566', 'aktif');

-- --------------------------------------------------------

--
-- Table structure for table `pickup_details`
--

CREATE TABLE `pickup_details` (
  `detail_id` int NOT NULL,
  `order_id` int NOT NULL,
  `category_id` int NOT NULL,
  `berat_kg` decimal(10,2) NOT NULL,
  `harga_estimasi` decimal(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `pickup_orders`
--

CREATE TABLE `pickup_orders` (
  `order_id` int NOT NULL,
  `user_id` int NOT NULL,
  `point_id` int NOT NULL,
  `waktu_pesan` datetime DEFAULT CURRENT_TIMESTAMP,
  `jadwal_jemput` datetime NOT NULL,
  `koordinat_jemput` point NOT NULL,
  `status` enum('menunggu','diterima','dijemput','selesai','dibatalkan') COLLATE utf8mb4_unicode_ci DEFAULT 'menunggu',
  `biaya_layanan` decimal(12,2) DEFAULT '0.00'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `transactions`
--

CREATE TABLE `transactions` (
  `transaction_id` int NOT NULL,
  `order_id` int NOT NULL,
  `total_bayar` decimal(12,2) NOT NULL,
  `metode_bayar` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status_bayar` enum('belum_bayar','lunas') COLLATE utf8mb4_unicode_ci DEFAULT 'belum_bayar',
  `tanggal_bayar` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int NOT NULL,
  `nama` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `no_hp` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `alamat` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('pelanggan','admin','petugas') COLLATE utf8mb4_unicode_ci DEFAULT 'pelanggan',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `user_credentials`
--

CREATE TABLE `user_credentials` (
  `user_id` int NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `waste_categories`
--

CREATE TABLE `waste_categories` (
  `category_id` int NOT NULL,
  `nama_kategori` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `satuan` varchar(15) COLLATE utf8mb4_unicode_ci DEFAULT 'kg',
  `harga_per_kg` decimal(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `waste_categories`
--

INSERT INTO `waste_categories` (`category_id`, `nama_kategori`, `satuan`, `harga_per_kg`) VALUES
(1, 'Botol Plastik (PET)', 'kg', 3500.00),
(2, 'Kardus Bekas', 'kg', 2000.00),
(3, 'Kertas HVS / Arsip', 'kg', 2500.00),
(4, 'Kaleng Aluminium / Logam', 'kg', 12000.00);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `assignments`
--
ALTER TABLE `assignments`
  ADD PRIMARY KEY (`assignment_id`),
  ADD KEY `fk_assign_order` (`order_id`),
  ADD KEY `fk_assign_collector` (`collector_id`);

--
-- Indexes for table `auth_sessions`
--
ALTER TABLE `auth_sessions`
  ADD PRIMARY KEY (`session_id`),
  ADD KEY `idx_auth_sessions_expiry` (`expires_at`),
  ADD KEY `fk_sessions_user` (`user_id`);

--
-- Indexes for table `collection_points`
--
ALTER TABLE `collection_points`
  ADD PRIMARY KEY (`point_id`);

--
-- Indexes for table `collectors`
--
ALTER TABLE `collectors`
  ADD PRIMARY KEY (`collector_id`);

--
-- Indexes for table `pickup_details`
--
ALTER TABLE `pickup_details`
  ADD PRIMARY KEY (`detail_id`),
  ADD KEY `fk_detail_order` (`order_id`),
  ADD KEY `fk_detail_category` (`category_id`);

--
-- Indexes for table `pickup_orders`
--
ALTER TABLE `pickup_orders`
  ADD PRIMARY KEY (`order_id`),
  ADD KEY `fk_order_user` (`user_id`),
  ADD KEY `fk_order_point` (`point_id`);

--
-- Indexes for table `transactions`
--
ALTER TABLE `transactions`
  ADD PRIMARY KEY (`transaction_id`),
  ADD KEY `fk_trans_order` (`order_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `user_credentials`
--
ALTER TABLE `user_credentials`
  ADD PRIMARY KEY (`user_id`);

--
-- Indexes for table `waste_categories`
--
ALTER TABLE `waste_categories`
  ADD PRIMARY KEY (`category_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `assignments`
--
ALTER TABLE `assignments`
  MODIFY `assignment_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `collection_points`
--
ALTER TABLE `collection_points`
  MODIFY `point_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `collectors`
--
ALTER TABLE `collectors`
  MODIFY `collector_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `pickup_details`
--
ALTER TABLE `pickup_details`
  MODIFY `detail_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `pickup_orders`
--
ALTER TABLE `pickup_orders`
  MODIFY `order_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `transactions`
--
ALTER TABLE `transactions`
  MODIFY `transaction_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `waste_categories`
--
ALTER TABLE `waste_categories`
  MODIFY `category_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `assignments`
--
ALTER TABLE `assignments`
  ADD CONSTRAINT `fk_assign_collector` FOREIGN KEY (`collector_id`) REFERENCES `collectors` (`collector_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_assign_order` FOREIGN KEY (`order_id`) REFERENCES `pickup_orders` (`order_id`) ON DELETE CASCADE;

--
-- Constraints for table `auth_sessions`
--
ALTER TABLE `auth_sessions`
  ADD CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `pickup_details`
--
ALTER TABLE `pickup_details`
  ADD CONSTRAINT `fk_detail_category` FOREIGN KEY (`category_id`) REFERENCES `waste_categories` (`category_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_detail_order` FOREIGN KEY (`order_id`) REFERENCES `pickup_orders` (`order_id`) ON DELETE CASCADE;

--
-- Constraints for table `pickup_orders`
--
ALTER TABLE `pickup_orders`
  ADD CONSTRAINT `fk_order_point` FOREIGN KEY (`point_id`) REFERENCES `collection_points` (`point_id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_order_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `transactions`
--
ALTER TABLE `transactions`
  ADD CONSTRAINT `fk_trans_order` FOREIGN KEY (`order_id`) REFERENCES `pickup_orders` (`order_id`) ON DELETE CASCADE;

--
-- Constraints for table `user_credentials`
--
ALTER TABLE `user_credentials`
  ADD CONSTRAINT `fk_credentials_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
