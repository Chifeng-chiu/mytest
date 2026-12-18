-- ============================================================================
-- 資料庫系統管理 考古題實戰專用測試庫（圖書銷售）初始化腳本
-- 涵蓋資料表：書店、訂單、訂單明細、書籍、晴創資訊
-- 使用方式：在 SSMS 開啟本檔案後按 F5 執行，即可測試考古題 Part 2 第 1～10 題。
-- ============================================================================

USE master;
GO

IF EXISTS (SELECT name FROM sys.databases WHERE name = N'圖書銷售')
BEGIN
    ALTER DATABASE [圖書銷售] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE [圖書銷售];
END
GO

CREATE DATABASE [圖書銷售];
GO

USE [圖書銷售];
GO

-- 1. 書店資料表
CREATE TABLE dbo.[書店] (
    [書店編號] char(4) NOT NULL PRIMARY KEY,
    [書店名稱] nvarchar(30) NOT NULL,
    [地址] nvarchar(60) NULL
);
GO

-- 2. 書籍資料表
CREATE TABLE dbo.[書籍] (
    [書籍編號] char(5) NOT NULL PRIMARY KEY,
    [書名] nvarchar(50) NOT NULL,
    [定價] int NULL
);
GO

-- 3. 訂單資料表
CREATE TABLE dbo.[訂單] (
    [訂單編號] char(6) NOT NULL PRIMARY KEY,
    [書店編號] char(4) NOT NULL REFERENCES dbo.[書店]([書店編號]),
    [訂單日期] date NULL
);
GO

-- 4. 訂單明細資料表
CREATE TABLE dbo.[訂單明細] (
    [訂單編號] char(6) NOT NULL REFERENCES dbo.[訂單]([訂單編號]),
    [書籍編號] char(5) NOT NULL REFERENCES dbo.[書籍]([書籍編號]),
    [數量] int NOT NULL,
    PRIMARY KEY ([訂單編號], [書籍編號])
);
GO

-- 5. 晴創資訊（員工資料表）
CREATE TABLE dbo.[晴創資訊] (
    [員工編號] char(4) NOT NULL PRIMARY KEY,
    [姓名] nvarchar(20) NOT NULL,
    [性別] nchar(1) NOT NULL,
    [部門] nvarchar(20) NOT NULL,
    [職稱] nvarchar(20) NOT NULL,
    [薪資] int NOT NULL,
    [年資] int NOT NULL,
    [地址] nvarchar(60) NOT NULL,
    [出生日期] date NOT NULL,
    [加班時數] int NOT NULL
);
GO

-- ===================== 插入合理測試資料 =====================

INSERT INTO dbo.[書店] VALUES
('B001', N'誠品信義書店', N'台北市信義區松高路11號'),
('B002', N'金石堂汀州店', N'台北市中正區汀州路三段184號'),
('B003', N'墊腳石中壢店', N'桃園市中壢區中正路89號'),
('B004', N'三民書局重南店', N'台北市中正區重慶南路一段61號'),
('B005', N'敦煌書局台中店', N'台中市西屯區中港路二段60號'); -- 刻意無訂單（測第5題）
GO

INSERT INTO dbo.[書籍] VALUES
('BK001', N'SQL Server 資料庫設計與實務', 620),
('BK002', N'資料庫系統概論', 580),
('BK003', N'Python 程式設計入門', 490),
('BK004', N'T-SQL 進階查詢技巧', 550),
('BK005', N'網頁前端開發實戰', 520);
GO

INSERT INTO dbo.[訂單] VALUES
('OD0001', 'B001', '2026-10-01'),
('OD0002', 'B001', '2026-10-05'),
('OD0003', 'B002', '2026-10-12'),
('OD0004', 'B003', '2026-10-18'),
('OD0005', 'B004', '2026-10-25');
GO

INSERT INTO dbo.[訂單明細] VALUES
('OD0001', 'BK001', 50),
('OD0001', 'BK002', 40),
('OD0002', 'BK001', 45), -- BK001 總訂貨量 95 > 85（測第2題）
('OD0003', 'BK003', 30),
('OD0003', 'BK004', 60),
('OD0004', 'BK004', 35), -- BK004 總訂貨量 95 > 85（測第2題）
('OD0004', 'BK005', 20),
('OD0005', 'BK003', 15);
GO

INSERT INTO dbo.[晴創資訊] VALUES
('E001', N'林雅婷', N'女', N'研發部', N'經理',   88000, 28, N'台北市大安區仁愛路100號', '1975-07-15', 32),
('E002', N'陳志豪', N'男', N'研發部', N'經理',   82000, 26, N'台北市信義區忠孝東路88號', '1978-03-22', 28),
('E003', N'張淑芬', N'女', N'業務部', N'經理',   76000, 18, N'新北市板橋區文化路50號', '1982-08-09', 20),
('E004', N'王建國', N'男', N'業務部', N'經理',   79000, 27, N'台北市中山區南京東路12號', '1976-11-30', 15),
('E005', N'李美玲', N'女', N'財務部', N'經理',   72000, 22, N'桃園市桃園區中正路66號', '1980-09-25', 10),
('E006', N'黃俊傑', N'男', N'財務部', N'專員',   55000,  8, N'新北市新店區北新路20號', '1993-02-14', 12),
('E007', N'周怡君', N'女', N'研發部', N'工程師', 75000, 12, N'台北市內湖區瑞光路33號', '1989-10-05', 45),
('E008', N'吳宗憲', N'男', N'業務部', N'專員',   62000, 10, N'台中市西區台灣大道99號', '1991-07-02', 25),
('E009', N'蔡佳穎', N'女', N'人資部', N'專員',   58000, 26, N'新北市永和區中正路18號', '1977-05-19',  8);
GO

PRINT N'考古題專用測試庫【圖書銷售】初始化完成！';
GO
