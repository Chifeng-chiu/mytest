// ============================================================================
// SQL Server (Ch06–Ch11) 上機實作考 - 35 道 T-SQL 手打實戰題庫與 Schema 定義
// ============================================================================

const PRACTICE_DATA = {
  chapters: [
    { id: 'all', label: '全部章節 (47)' },
    { id: 'exam', label: '🏆 考古題實戰 (12)' },
    { id: 'ch06', label: 'Ch06 資料庫 (4)' },
    { id: 'ch07', label: 'Ch07 資料表 (6)' },
    { id: 'ch08', label: 'Ch08 基本查詢 (6)' },
    { id: 'ch09', label: 'Ch09 進階查詢 (8)' },
    { id: 'ch10', label: 'Ch10 DML異動 (6)' },
    { id: 'ch11', label: 'Ch11 檢視表 (5)' }
  ],

  // 教務系統真實資料表 Schema（供左側可收合參考卡使用）
  schemas: {
    學生: [
      { col: '學號', type: 'char(4)', key: 'PK' },
      { col: '姓名', type: 'varchar(12)', key: 'NOT NULL' },
      { col: '性別', type: 'char(2)', key: '' },
      { col: '電話', type: 'varchar(15)', key: '' },
      { col: '生日', type: 'datetime', key: '可為 NULL' }
    ],
    課程: [
      { col: '課程編號', type: 'char(5)', key: 'PK' },
      { col: '名稱', type: 'varchar(30)', key: '' },
      { col: '學分', type: 'int', key: '' }
    ],
    員工: [
      { col: '身份證字號', type: 'char(10)', key: 'PK' },
      { col: '姓名', type: 'varchar(12)', key: '' },
      { col: '城市', type: 'char(5)', key: '' },
      { col: '街道', type: 'varchar(30)', key: '' },
      { col: '電話', type: 'char(12)', key: '可為 NULL' },
      { col: '薪水', type: 'money', key: '' },
      { col: '保險', type: 'money', key: '' },
      { col: '扣稅', type: 'money', key: '' }
    ],
    教授: [
      { col: '教授編號', type: 'char(4)', key: 'PK' },
      { col: '職稱', type: 'varchar(10)', key: '' },
      { col: '科系', type: 'varchar(5)', key: '' },
      { col: '身份證字號', type: 'char(10)', key: 'FK → 員工' }
    ],
    班級: [
      { col: '教授編號', type: 'char(4)', key: 'PK, FK → 教授' },
      { col: '學號', type: 'char(4)', key: 'PK, FK → 學生' },
      { col: '課程編號', type: 'char(5)', key: 'PK, FK → 課程' },
      { col: '上課時間', type: 'datetime', key: '' },
      { col: '教室', type: 'varchar(8)', key: '' }
    ],
    主管: [
      { col: '員工字號', type: 'char(4)', key: 'PK' },
      { col: '姓名', type: 'varchar(12)', key: 'NOT NULL' },
      { col: '主管字號', type: 'char(4)', key: 'NULL=最高主管' }
    ],
    客戶: [
      { col: '客戶編號', type: 'char(4)', key: 'PK' },
      { col: '姓名', type: 'varchar(12)', key: 'NOT NULL' },
      { col: '電話', type: 'varchar(15)', key: '' }
    ],
    客戶業績: [
      { col: '客戶編號', type: 'char(4)', key: 'PK' },
      { col: '業績目標', type: 'int', key: 'NOT NULL' }
    ],
    記錄業績目標: [
      { col: '編號', type: 'int IDENTITY', key: 'PK' },
      { col: '客戶編號', type: 'char(4)', key: '' },
      { col: '原始目標', type: 'int', key: '' },
      { col: '最新目標', type: 'int', key: '' }
    ],
    // 考古題【圖書銷售】資料庫 Schema
    書店: [
      { col: '書店編號', type: 'char(4)', key: 'PK' },
      { col: '書店名稱', type: 'nvarchar(30)', key: 'NOT NULL' },
      { col: '地址', type: 'nvarchar(60)', key: '' }
    ],
    書籍: [
      { col: '書籍編號', type: 'char(5)', key: 'PK' },
      { col: '書名', type: 'nvarchar(50)', key: 'NOT NULL' },
      { col: '定價', type: 'int', key: '' }
    ],
    訂單: [
      { col: '訂單編號', type: 'char(6)', key: 'PK' },
      { col: '書店編號', type: 'char(4)', key: 'FK → 書店' },
      { col: '訂單日期', type: 'date', key: '' }
    ],
    訂單明細: [
      { col: '訂單編號', type: 'char(6)', key: 'PK, FK → 訂單' },
      { col: '書籍編號', type: 'char(5)', key: 'PK, FK → 書籍' },
      { col: '數量', type: 'int', key: 'NOT NULL' }
    ],
    晴創資訊: [
      { col: '員工編號', type: 'char(4)', key: 'PK' },
      { col: '姓名', type: 'nvarchar(20)', key: 'NOT NULL' },
      { col: '性別', type: 'nchar(1)', key: '男 / 女' },
      { col: '部門', type: 'nvarchar(20)', key: '例：財務部、研發部' },
      { col: '職稱', type: 'nvarchar(20)', key: '例：經理、專員' },
      { col: '薪資', type: 'int', key: '' },
      { col: '年資', type: 'int', key: '' },
      { col: '地址', type: 'nvarchar(60)', key: '前 3 字為縣市' },
      { col: '出生日期', type: 'date', key: '' },
      { col: '加班時數', type: 'int', key: '' }
    ]
  },

  // 上機救急模板抽屜
  templates: [
    {
      title: '1. CREATE DATABASE（多檔案群組）',
      code: `CREATE DATABASE 資料庫名稱
ON PRIMARY
( NAME='邏輯名', FILENAME='C:\\Data\\檔名.mdf', SIZE=8MB, MAXSIZE=10MB, FILEGROWTH=1MB ),
FILEGROUP 自訂群組名
( NAME='次檔邏輯名', FILENAME='C:\\Data\\次檔名.ndf', SIZE=2MB, MAXSIZE=10MB, FILEGROWTH=1MB )
LOG ON
( NAME='記錄邏輯名', FILENAME='C:\\Data\\檔名_log.ldf', SIZE=1MB, MAXSIZE=10MB, FILEGROWTH=10% )`
    },
    {
      title: '2. CREATE TABLE（複合主鍵 + 外鍵 CASCADE + 計算欄位）',
      code: `CREATE TABLE 資料表名稱 (
    編號 int NOT NULL IDENTITY(1000, 1),
    主鍵2 char(4) NOT NULL,
    金額 money NOT NULL DEFAULT 0 CHECK (金額 >= 0),
    計算欄 AS 金額 * 1.05,
    PRIMARY KEY (編號, 主鍵2),
    FOREIGN KEY (主鍵2) REFERENCES 父表(主鍵2) ON DELETE CASCADE
)`
    },
    {
      title: '3. GROUPING SETS / ROLLUP / CUBE',
      code: `SELECT 欄位1, 欄位2, COUNT(*) AS 總數
FROM 資料表
GROUP BY GROUPING SETS ( (欄位1, 欄位2), (欄位1), () )`
    },
    {
      title: '4. OFFSET ... FETCH NEXT 分頁查詢',
      code: `SELECT 欄位清單
FROM 資料表
ORDER BY 排序欄位 ASC
OFFSET 跳過筆數 ROWS
FETCH NEXT 取出筆數 ROWS ONLY`
    },
    {
      title: '5. 遞迴 CTE（組織階層查詢）',
      code: `WITH 遞迴表 AS (
    SELECT 員工字號, 姓名, 1 AS 階層 FROM 主管 WHERE 主管字號 IS NULL
    UNION ALL
    SELECT 主管.員工字號, 主管.姓名, 階層 + 1
    FROM 主管 JOIN 遞迴表 ON 主管.主管字號 = 遞迴表.員工字號
)
SELECT * FROM 遞迴表 ORDER BY 階層, 員工字號`
    },
    {
      title: '6. MERGE 三分支同步（結尾必加分號 ;）',
      code: `MERGE 目的表 AS t
USING 來源表 AS s ON t.主鍵 = s.主鍵
WHEN MATCHED AND 條件 THEN DELETE
WHEN MATCHED THEN UPDATE SET t.欄位 = s.欄位
WHEN NOT MATCHED BY TARGET THEN INSERT (主鍵, 欄位) VALUES (s.主鍵, s.欄位)
;`
    },
    {
      title: '7. UPDATE / DELETE 搭配 OUTPUT Inserted & Deleted',
      code: `UPDATE 資料表 SET 欄位 = '新值'
OUTPUT Inserted.主鍵, Deleted.欄位 AS 更新前, Inserted.欄位 AS 更新後
WHERE 主鍵 = '條件'`
    },
    {
      title: '8. CREATE VIEW 三大選項（ENCRYPTION / SCHEMABINDING / CHECK OPTION）',
      code: `CREATE VIEW 檢視表名稱
WITH ENCRYPTION, SCHEMABINDING AS
SELECT 欄位1, 欄位2 FROM dbo.資料表名稱
WHERE 條件
WITH CHECK OPTION
GO`
    }
  ],

  // --------------------------------------------------------------------------
  // 35 道真實上機實作題（Ch06:4, Ch07:6, Ch08:6, Ch09:8, Ch10:6, Ch11:5）
  // --------------------------------------------------------------------------
  problems: [
    // ==================== Ch06 (4 題) ====================
    {
      id: 'p01', ch: 'ch06', difficulty: '基礎',
      title: '建立多檔案群組資料庫',
      prompt: '請建立名為「代理產品」的資料庫：主資料檔（PRIMARY）邏輯名為「代理產品」、路徑為 C:\\Data\\代理產品.mdf（初始 8MB、最大 10MB、成長 1MB）；另建立檔案群組「代理產品_群組」，內含次資料檔「代理產品_群組_11」（C:\\Data\\代理產品_群組_11.ndf，初始 2MB）；交易記錄檔（LOG ON）邏輯名為「代理產品_log」（C:\\Data\\代理產品_log.ldf，初始 1MB、成長 10%）。',
      tables: [],
      sampleIO: '預期動作：於 SQL Server 建立 1 個 .mdf、1 個 .ndf（歸屬自訂群組）與 1 個 .ldf 交易記錄檔。',
      skeleton: `CREATE DATABASE 代理產品\nON _____\n( NAME='代理產品', FILENAME='C:\\Data\\代理產品.mdf', SIZE=8MB, MAXSIZE=10MB, FILEGROWTH=1MB ),\n_____ 代理產品_群組\n( NAME='代理產品_群組_11', FILENAME='C:\\Data\\代理產品_群組_11.ndf', SIZE=2MB ),\n_____ ON\n( NAME='代理產品_log', FILENAME='C:\\Data\\代理產品_log.ldf', SIZE=1MB, FILEGROWTH=10% )`,
      hints: [
        '使用 CREATE DATABASE，依序撰寫 ON PRIMARY、FILEGROUP 群組名、LOG ON 三大區塊。',
        '必用關鍵字：CREATE DATABASE、ON PRIMARY、FILEGROUP、LOG ON、NAME、FILENAME。',
        '注意 ON PRIMARY 與 FILEGROUP 之間用逗號分隔，LOG ON 前面不需要逗號。'
      ],
      solution: `CREATE DATABASE 代理產品
ON PRIMARY
( NAME='代理產品', FILENAME='C:\\Data\\代理產品.mdf', SIZE=8MB, MAXSIZE=10MB, FILEGROWTH=1MB ),
FILEGROUP 代理產品_群組
( NAME='代理產品_群組_11', FILENAME='C:\\Data\\代理產品_群組_11.ndf', SIZE=2MB )
LOG ON
( NAME='代理產品_log', FILENAME='C:\\Data\\代理產品_log.ldf', SIZE=1MB, FILEGROWTH=10% )`,
      pitfalls: '常見扣分：將 PRIMARY 誤拼為 PRIMART；或在 LOG ON 前面多加逗號導致語法錯誤。',
      checks: [
        { label: '包含 CREATE DATABASE 代理產品', regex: /CREATE\s+DATABASE\s+\[?代理產品\]?/i },
        { label: '指定 ON PRIMARY 主資料檔', regex: /ON\s+PRIMARY/i },
        { label: '包含 FILEGROUP 代理產品_群組', regex: /FILEGROUP\s+\[?代理產品_群組\]?/i },
        { label: '包含 LOG ON 交易記錄檔', regex: /LOG\s+ON/i },
        { label: '同時指定 .mdf / .ndf / .ldf', regex: /\.mdf[\s\S]*\.ndf[\s\S]*\.ldf/i }
      ]
    },
    {
      id: 'p02', ch: 'ch06', difficulty: '基礎',
      title: '修改資料庫檔案大小（邏輯名稱陷阱）',
      prompt: '請使用 ALTER DATABASE 指令，將「代理產品」資料庫中交易記錄檔（邏輯名稱為 代理產品_log）的檔案大小（SIZE）調整為 5MB。',
      tables: [],
      sampleIO: '預期動作：調整邏輯名稱為 代理產品_log 的檔案大小至 5MB。',
      skeleton: `ALTER DATABASE 代理產品 _____ FILE\n( _____ = '代理產品_log', SIZE = 5MB )`,
      hints: [
        '修改既有檔案屬性使用 ALTER DATABASE ... MODIFY FILE。',
        '必用關鍵字：ALTER DATABASE、MODIFY FILE、NAME、SIZE。',
        '括號內必須填寫邏輯名稱 NAME，絕對不可只填實體路徑 FILENAME！'
      ],
      solution: `ALTER DATABASE 代理產品
MODIFY FILE ( NAME = '代理產品_log', SIZE = 5MB )`,
      pitfalls: '上機必考陷阱：MODIFY FILE 必須使用邏輯名稱 (NAME)，誤寫成 FILENAME 會直接報錯。',
      checks: [
        { label: '使用 ALTER DATABASE 代理產品', regex: /ALTER\s+DATABASE\s+\[?代理產品\]?/i },
        { label: '使用 MODIFY FILE', regex: /MODIFY\s+FILE/i },
        { label: '使用邏輯名稱 NAME=\'代理產品_log\'', regex: /NAME\s*=\s*N?'代理產品_log'/i },
        { label: '設定 SIZE = 5MB', regex: /SIZE\s*=\s*5\s*MB/i },
        { label: '未誤用 FILENAME 指定檔案', regex: /FILENAME\s*=/i, mustNotMatch: true }
      ]
    },
    {
      id: 'p03', ch: 'ch06', difficulty: '基礎',
      title: '變更資料庫預設檔案群組',
      prompt: '請將「代理產品」資料庫的預設檔案群組，變更為使用者自訂的「代理產品_群組」。',
      tables: [],
      sampleIO: '預期動作：日後未指定檔案群組的新建資料表將預設存入「代理產品_群組」。',
      skeleton: `ALTER DATABASE 代理產品\n_____ FILEGROUP 代理產品_群組 _____`,
      hints: [
        '使用 ALTER DATABASE 搭配 MODIFY FILEGROUP。',
        '必用關鍵字：ALTER DATABASE、MODIFY FILEGROUP、DEFAULT。',
        '語法：ALTER DATABASE 資料庫名 MODIFY FILEGROUP 群組名 DEFAULT。'
      ],
      solution: `ALTER DATABASE 代理產品
MODIFY FILEGROUP 代理產品_群組 DEFAULT`,
      pitfalls: '不要寫成 SET DEFAULT FILEGROUP，T-SQL 正確關鍵字是 MODIFY FILEGROUP 群組名 DEFAULT。',
      checks: [
        { label: '使用 ALTER DATABASE 代理產品', regex: /ALTER\s+DATABASE\s+\[?代理產品\]?/i },
        { label: '使用 MODIFY FILEGROUP', regex: /MODIFY\s+FILEGROUP/i },
        { label: '指定群組名稱與 DEFAULT', regex: /代理產品_群組\s+DEFAULT/i }
      ]
    },
    {
      id: 'p04', ch: 'ch06', difficulty: '進階',
      title: '卸離與附加資料庫',
      prompt: '請寫出兩段 T-SQL 指令：(1) 使用系統預存程序卸離「圖書」資料庫；(2) 使用 CREATE DATABASE ... FOR ATTACH 語法，從 C:\\Data\\圖書.mdf 重新附加「圖書」資料庫。',
      tables: [],
      sampleIO: '預期動作：先從 master 卸離定義（保留實體檔），再透過 FOR ATTACH 掛載回來。',
      skeleton: `EXEC _____ '圖書'\n\nCREATE DATABASE 圖書\nON PRIMARY ( FILENAME = 'C:\\Data\\圖書.mdf' )\nFOR _____`,
      hints: [
        '卸離用系統預存程序 sp_detach_db；附加用 CREATE DATABASE ... FOR ATTACH。',
        '必用關鍵字：EXEC、sp_detach_db、CREATE DATABASE、ON PRIMARY、FILENAME、FOR ATTACH。',
        '注意卸離不是 DROP DATABASE，實體檔案會被保留。'
      ],
      solution: `EXEC sp_detach_db '圖書'
GO
CREATE DATABASE 圖書
ON PRIMARY ( FILENAME = 'C:\\Data\\圖書.mdf' )
FOR ATTACH`,
      pitfalls: '卸離不可誤寫成 DROP DATABASE；附加語法結尾需有 FOR ATTACH。',
      checks: [
        { label: '呼叫 sp_detach_db 卸離圖書', regex: /sp_detach_db\s+N?'圖書'/i },
        { label: '使用 CREATE DATABASE 圖書', regex: /CREATE\s+DATABASE\s+\[?圖書\]?/i },
        { label: '指定 FILENAME 路徑', regex: /FILENAME\s*=\s*N?'[^']*圖書\.mdf'/i },
        { label: '結尾包含 FOR ATTACH', regex: /FOR\s+ATTACH/i }
      ]
    },

    // ==================== Ch07 (6 題) ====================
    {
      id: 'p05', ch: 'ch07', difficulty: '基礎',
      title: '建立含 IDENTITY、DEFAULT、CHECK 與計算欄位的資料表',
      prompt: '請建立「估價單」資料表，包含：估價單編號（int、IDENTITY(1000,1)、PRIMARY KEY）、總價（decimal(5,1)、NOT NULL、CHECK 須大於 0）、數量（int、NOT NULL、預設值 1）、平均單價（計算欄位，公式為 總價 / 數量）。',
      tables: [],
      sampleIO: '預期動作：建立 4 個欄位，其中「平均單價」為虛擬計算欄位（不可設 NOT NULL 或 DEFAULT）。',
      skeleton: `CREATE TABLE 估價單 (\n    估價單編號 int NOT NULL _____(1000, 1) PRIMARY KEY,\n    總價 decimal(5, 1) NOT NULL _____(總價 > 0),\n    數量 int NOT NULL _____ 1,\n    平均單價 _____ 總價 / 數量\n)`,
      hints: [
        '自動編號用 IDENTITY(1000, 1)；計算欄位用 AS 運算式。',
        '必用關鍵字：CREATE TABLE、IDENTITY、PRIMARY KEY、CHECK、DEFAULT、AS。',
        '切記計算欄位「平均單價」後面不可以加 NOT NULL 或 DEFAULT！'
      ],
      solution: `CREATE TABLE 估價單 (
    估價單編號 int NOT NULL IDENTITY(1000, 1) PRIMARY KEY,
    總價 decimal(5, 1) NOT NULL CHECK (總價 > 0),
    數量 int NOT NULL DEFAULT 1,
    平均單價 AS 總價 / 數量
)`,
      pitfalls: '高頻報錯：幫計算欄位加上資料型別、NOT NULL 或 DEFAULT 都會導致建表失敗。',
      checks: [
        { label: '包含 CREATE TABLE 估價單', regex: /CREATE\s+TABLE\s+\[?估價單\]?/i },
        { label: '設定 IDENTITY(1000, 1)', regex: /IDENTITY\s*\(\s*1000\s*,\s*1\s*\)/i },
        { label: '設定 CHECK (總價 > 0)', regex: /CHECK\s*\(\s*\[?總價\]?\s*>\s*0\s*\)/i },
        { label: '設定 DEFAULT 1', regex: /DEFAULT\s+1/i },
        { label: '正確定義計算欄位 AS 總價 / 數量', regex: /平均單價\s+AS\s+\[?總價\]?\s*\/\s*\[?數量\]?/i }
      ]
    },
    {
      id: 'p06', ch: 'ch07', difficulty: '進階',
      title: '建立複合主鍵與 ON DELETE CASCADE 外鍵',
      prompt: '請建立「班級」資料表，包含：教授編號 char(4) NOT NULL、課程編號 char(5) NOT NULL、學號 char(4) NOT NULL、教室 varchar(8)。設定 (學號, 教授編號, 課程編號) 為複合主鍵，並設定三個外來鍵分別參照 學生(學號)、教授(教授編號)（加上 ON DELETE CASCADE）、課程(課程編號)。',
      tables: ['學生', '教授', '課程'],
      sampleIO: '預期動作：複合主鍵必須寫在資料表層級，教授編號外鍵具連鎖刪除效果。',
      skeleton: `CREATE TABLE 班級 (\n    教授編號 char(4) NOT NULL,\n    課程編號 char(5) NOT NULL,\n    學號 char(4) NOT NULL REFERENCES 學生 (學號),\n    教室 varchar(8),\n    _____ (學號, 教授編號, 課程編號),\n    FOREIGN KEY (教授編號) _____ 教授 (教授編號) ON DELETE _____,\n    FOREIGN KEY (課程編號) REFERENCES 課程 (課程編號)\n)`,
      hints: [
        '複合主鍵必須寫在資料表層級：PRIMARY KEY (欄1, 欄2, 欄3)。',
        '必用關鍵字：PRIMARY KEY、FOREIGN KEY、REFERENCES、ON DELETE CASCADE。',
        '外鍵可寫在欄位層級（直接 REFERENCES）或資料表層級（FOREIGN KEY (...) REFERENCES ...）。'
      ],
      solution: `CREATE TABLE 班級 (
    教授編號 char(4) NOT NULL,
    課程編號 char(5) NOT NULL,
    學號 char(4) NOT NULL REFERENCES 學生 (學號),
    教室 varchar(8),
    PRIMARY KEY (學號, 教授編號, 課程編號),
    FOREIGN KEY (教授編號) REFERENCES 教授 (教授編號) ON DELETE CASCADE,
    FOREIGN KEY (課程編號) REFERENCES 課程 (課程編號)
)`,
      pitfalls: '常見錯誤：把 PRIMARY KEY 分別寫在三個欄位後面（一張表只能有一個 PRIMARY KEY 約束）。',
      checks: [
        { label: '定義資料表層級複合主鍵', regex: /PRIMARY\s+KEY\s*\([^)]+,[^)]+,[^)]+\)/i },
        { label: '參照 學生(學號)', regex: /REFERENCES\s+\[?學生\]?\s*\(\s*\[?學號\]?\s*\)/i },
        { label: '參照 教授(教授編號)', regex: /REFERENCES\s+\[?教授\]?\s*\(\s*\[?教授編號\]?\s*\)/i },
        { label: '包含 ON DELETE CASCADE', regex: /ON\s+DELETE\s+CASCADE/i },
        { label: '參照 課程(課程編號)', regex: /REFERENCES\s+\[?課程\]?\s*\(\s*\[?課程編號\]?\s*\)/i }
      ]
    },
    {
      id: 'p07', ch: 'ch07', difficulty: '基礎',
      title: '使用 sp_rename 修改資料表名稱',
      prompt: '請將資料表「訂單」重新命名為「學校訂單」（注意：必須使用 SQL Server 正確的系統預存程序語法）。',
      tables: [],
      sampleIO: '預期動作：資料表名稱由「訂單」更名為「學校訂單」。',
      skeleton: `EXEC _____ '訂單', '學校訂單'`,
      hints: [
        'SQL Server 改表名不是用 ALTER TABLE！',
        '必用系統預存程序：EXEC sp_rename。',
        '格式：EXEC sp_rename \'舊表名\', \'新表名\'。'
      ],
      solution: `EXEC sp_rename '訂單', '學校訂單'`,
      pitfalls: '極高頻陷阱：寫成 ALTER TABLE 訂單 RENAME TO 學校訂單 在 SQL Server 會直接報錯！',
      checks: [
        { label: '使用 sp_rename 系統預存程序', regex: /sp_rename/i },
        { label: '傳入舊表名與新表名', regex: /N?'訂單'\s*,\s*N?'學校訂單'/i },
        { label: '未誤用 ALTER TABLE', regex: /ALTER\s+TABLE/i, mustNotMatch: true }
      ]
    },
    {
      id: 'p08', ch: 'ch07', difficulty: '基礎',
      title: '使用 ALTER TABLE 新增與修改欄位',
      prompt: '針對「我的訂單」資料表，請寫出兩段指令：(1) 新增欄位「訂單日期」（datetime NOT NULL）；(2) 將「訂單日期」的資料型別修改為 varchar(20) NOT NULL。',
      tables: [],
      sampleIO: '預期動作：先 ADD 欄位，再以 ALTER COLUMN 修改其資料型別。',
      skeleton: `ALTER TABLE 我的訂單 _____ 訂單日期 datetime NOT NULL\n\nALTER TABLE 我的訂單 _____ COLUMN 訂單日期 varchar(20) NOT NULL`,
      hints: [
        '新增欄位用 ALTER TABLE 表名 ADD；修改欄位型別用 ALTER TABLE 表名 ALTER COLUMN。',
        '必用關鍵字：ALTER TABLE、ADD、ALTER COLUMN。',
        '注意新增欄位不需要寫 COLUMN，但修改與刪除欄位要寫 ALTER COLUMN / DROP COLUMN。'
      ],
      solution: `ALTER TABLE 我的訂單 ADD 訂單日期 datetime NOT NULL
ALTER TABLE 我的訂單 ALTER COLUMN 訂單日期 varchar(20) NOT NULL`,
      pitfalls: '常見錯誤：把 ALTER COLUMN 寫成 MODIFY COLUMN（那是 MySQL/Oracle 語法，SQL Server 會報錯）。',
      checks: [
        { label: '新增欄位 ADD 訂單日期', regex: /ALTER\s+TABLE\s+\[?我的訂單\]?\s+ADD\s+\[?訂單日期\]?\s+datetime\s+NOT\s+NULL/i },
        { label: '修改欄位 ALTER COLUMN', regex: /ALTER\s+COLUMN\s+\[?訂單日期\]?\s+varchar\s*\(\s*20\s*\)\s+NOT\s+NULL/i },
        { label: '未誤用 MySQL 的 MODIFY COLUMN', regex: /MODIFY\s+COLUMN/i, mustNotMatch: true }
      ]
    },
    {
      id: 'p09', ch: 'ch07', difficulty: '基礎',
      title: '新增與刪除具名 CHECK 條件約束',
      prompt: '針對「員工」資料表，請寫出兩段指令：(1) 新增名為「薪水_條件」的 CHECK 約束，限制薪水必須大於 18000；(2) 刪除「薪水_條件」條件約束。',
      tables: ['員工'],
      sampleIO: '預期動作：先以 ADD CONSTRAINT 建立約束，再以 DROP CONSTRAINT 移除。',
      skeleton: `ALTER TABLE 員工 ADD _____ 薪水_條件 CHECK (薪水 > 18000)\n\nALTER TABLE 員工 _____ CONSTRAINT 薪水_條件`,
      hints: [
        '使用 ALTER TABLE ... ADD CONSTRAINT 與 DROP CONSTRAINT。',
        '必用關鍵字：ALTER TABLE、ADD CONSTRAINT、CHECK、DROP CONSTRAINT。',
        '刪除約束只需指定約束名稱，不需重寫 CHECK 條件。'
      ],
      solution: `ALTER TABLE 員工 ADD CONSTRAINT 薪水_條件 CHECK (薪水 > 18000)
ALTER TABLE 員工 DROP CONSTRAINT 薪水_條件`,
      pitfalls: '刪除約束是 DROP CONSTRAINT，不可漏掉 CONSTRAINT 關鍵字。',
      checks: [
        { label: '新增具名約束 ADD CONSTRAINT 薪水_條件', regex: /ADD\s+CONSTRAINT\s+\[?薪水_條件\]?\s+CHECK\s*\(\s*\[?薪水\]?\s*>\s*18000\s*\)/i },
        { label: '刪除約束 DROP CONSTRAINT 薪水_條件', regex: /DROP\s+CONSTRAINT\s+\[?薪水_條件\]?/i }
      ]
    },
    {
      id: 'p10', ch: 'ch07', difficulty: '基礎',
      title: '建立區域與全域暫存資料表',
      prompt: '請寫出兩段指令：(1) 建立「區域暫存資料表」#課程，包含 課程編號 char(5)、名稱 varchar(30)；(2) 建立「全域暫存資料表」##教授，包含 教授編號 char(4)、職稱 varchar(10)。',
      tables: [],
      sampleIO: '預期動作：於 tempdb 建立區域 (#) 與全域 (##) 暫存表。',
      skeleton: `CREATE TABLE _____課程 ( 課程編號 char(5), 名稱 varchar(30) )\nCREATE TABLE _____教授 ( 教授編號 char(4), 職稱 varchar(10) )`,
      hints: [
        '區域暫存表以 1 個 # 開頭；全域暫存表以 2 個 ## 開頭。',
        '必用關鍵字：CREATE TABLE、#課程、##教授。',
        '兩者皆自動存放於 tempdb 系統資料庫中。'
      ],
      solution: `CREATE TABLE #課程 ( 課程編號 char(5), 名稱 varchar(30) )
CREATE TABLE ##教授 ( 教授編號 char(4), 職稱 varchar(10) )`,
      pitfalls: '不要搞混 #（限單一 Session）與 ##（跨 Session 共享）。',
      checks: [
        { label: '建立區域暫存表 #課程', regex: /CREATE\s+TABLE\s+#課程\s*\(/i },
        { label: '建立全域暫存表 ##教授', regex: /CREATE\s+TABLE\s+##教授\s*\(/i }
      ]
    },

    // ==================== Ch08 (6 題) ====================
    {
      id: 'p11', ch: 'ch08', difficulty: '基礎',
      title: 'LIKE 萬用字元與範圍比對',
      prompt: '請從【員工】資料表查詢所有「身份證字號以 A 到 D 之間字母開頭」，且「薪水介於 35000 到 80000 之間（含邊界）」的員工，顯示 身份證字號、姓名、薪水。',
      tables: ['員工'],
      sampleIO: '預期輸出：A123456789 陳慶新(80000)、A222222222 楊金欉(80000)、A221304680 郭富城(35000)、D333300333 王心零(50000)',
      skeleton: `SELECT 身份證字號, 姓名, 薪水\nFROM 員工\nWHERE 身份證字號 LIKE '_____' AND 薪水 _____ 35000 AND 80000`,
      hints: [
        '字元範圍用 [A-D]%，數值範圍（含邊界）用 BETWEEN 35000 AND 80000。',
        '必用關鍵字：LIKE \'[A-D]%\'、BETWEEN ... AND ...。',
        '注意字串範本須用單引號，數值不需單引號。'
      ],
      solution: `SELECT 身份證字號, 姓名, 薪水
FROM 員工
WHERE 身份證字號 LIKE '[A-D]%'
  AND 薪水 BETWEEN 35000 AND 80000`,
      pitfalls: 'LIKE 範圍是 [A-D]%，不可漏掉結尾的 %（否則只會比對長度為 1 的字串）。',
      checks: [
        { label: '從 員工 表查詢', regex: /FROM\s+\[?員工\]?/i },
        { label: '使用 LIKE \'[A-D]%\'', regex: /LIKE\s+N?'\[A-D\]%'/i },
        { label: '使用 BETWEEN 35000 AND 80000', regex: /BETWEEN\s+35000\s+AND\s+80000/i }
      ]
    },
    {
      id: 'p12', ch: 'ch08', difficulty: '基礎',
      title: 'TOP ... WITH TIES 處理平手排名',
      prompt: '請從【課程】資料表中，依照「學分」由小到大排序，取出前 3 筆課程；若第 3 筆的學分有平手者，必須一併顯示（顯示所有欄位）。',
      tables: ['課程'],
      sampleIO: '預期輸出：CS213(2學分) 及所有 3 學分的課程（因平手一併列出）。',
      skeleton: `SELECT _____ 3 _____ * \nFROM 課程\n_____ BY 學分`,
      hints: [
        '平手一併顯示使用 TOP 3 WITH TIES。',
        '必用關鍵字：TOP 3 WITH TIES、ORDER BY 學分。',
        '使用 WITH TIES 時，ORDER BY 絕對不能省略！'
      ],
      solution: `SELECT TOP 3 WITH TIES *
FROM 課程
ORDER BY 學分 ASC`,
      pitfalls: '上機必考陷阱：寫了 WITH TIES 卻忘記寫 ORDER BY 會直接語法報錯。',
      checks: [
        { label: '使用 TOP 3 WITH TIES', regex: /TOP\s+3\s+WITH\s+TIES/i },
        { label: '從 課程 表查詢', regex: /FROM\s+\[?課程\]?/i },
        { label: '搭配 ORDER BY 學分', regex: /ORDER\s+BY\s+\[?學分\]?/i }
      ]
    },
    {
      id: 'p13', ch: 'ch08', difficulty: '基礎',
      title: '使用 DATEDIFF 與 GETDATE 計算學生年齡',
      prompt: '請從【學生】資料表查詢 學號、姓名，並使用 T-SQL 日期函數計算每位學生目前的年齡（以年為單位，取別名為「年齡」）。',
      tables: ['學生'],
      sampleIO: '預期輸出：學號 | 姓名 | 年齡（S005 因生日為 NULL，年齡為 NULL）。',
      skeleton: `SELECT 學號, 姓名, _____(year, 生日, _____()) AS 年齡\nFROM 學生`,
      hints: [
        '使用 DATEDIFF(year, 起始日, 結束日) 與 GETDATE() 取得今天日期。',
        '必用關鍵字：DATEDIFF、year、GETDATE()、AS 年齡。',
        '語法：DATEDIFF(year, 生日, GETDATE()) AS 年齡。'
      ],
      solution: `SELECT 學號, 姓名, DATEDIFF(year, 生日, GETDATE()) AS 年齡
FROM 學生`,
      pitfalls: 'DATEDIFF 參數順序是 (單位, 較早日期, 較晚日期)，寫反會變成負數。',
      checks: [
        { label: '使用 DATEDIFF(year, ...)', regex: /DATEDIFF\s*\(\s*(year|yy|yyyy)\s*,\s*\[?生日\]?\s*,\s*GETDATE\s*\(\s*\)\s*\)/i },
        { label: '指定別名 年齡', regex: /(AS\s+)?\[?年齡\]?/i },
        { label: '從 學生 表查詢', regex: /FROM\s+\[?學生\]?/i }
      ]
    },
    {
      id: 'p14', ch: 'ch08', difficulty: '進階',
      title: 'WHERE + GROUP BY + HAVING + ORDER BY 綜合查詢',
      prompt: '請從【班級】資料表中，找出教授編號為 \'I003\' 所教的課程中，修課學生數大於等於 2 人的課程，顯示 課程編號 與 學生數（別名「學生數」），並依學生數由大到小排序。',
      tables: ['班級'],
      sampleIO: '預期輸出：CS203 (4人)、CS213 (2人)。',
      skeleton: `SELECT 課程編號, COUNT(*) AS 學生數\nFROM 班級\n_____ 教授編號 = 'I003'\n_____ BY 課程編號\n_____ COUNT(*) >= 2\nORDER BY 學生數 _____`,
      hints: [
        '先用 WHERE 過濾教授 I003，再 GROUP BY 課程編號，最後用 HAVING 過濾 COUNT(*) >= 2。',
        '必用關鍵字：WHERE、GROUP BY、HAVING、COUNT(*)、ORDER BY ... DESC。',
        '切記 COUNT(*) >= 2 只能寫在 HAVING，不可寫在 WHERE！'
      ],
      solution: `SELECT 課程編號, COUNT(*) AS 學生數
FROM 班級
WHERE 教授編號 = 'I003'
GROUP BY 課程編號
HAVING COUNT(*) >= 2
ORDER BY 學生數 DESC`,
      pitfalls: '上機必考陷阱：把 COUNT(*) >= 2 寫進 WHERE 子句會直接報錯；ORDER BY 記得加 DESC。',
      checks: [
        { label: '使用 WHERE 教授編號 = \'I003\'', regex: /WHERE\s+\[?教授編號\]?\s*=\s*N?'I003'/i },
        { label: '使用 GROUP BY 課程編號', regex: /GROUP\s+BY\s+\[?課程編號\]?/i },
        { label: '使用 HAVING COUNT(*) >= 2', regex: /HAVING\s+COUNT\s*\(\s*(\*|\[?學號\]?)\s*\)\s*>=\s*2/i },
        { label: '依學生數 DESC 排序', regex: /ORDER\s+BY\s+(\[?學生數\]?|COUNT\s*\([^)]+\))\s+DESC/i }
      ]
    },
    {
      id: 'p15', ch: 'ch08', difficulty: '進階',
      title: '使用 GROUPING SETS 產生多層次小計',
      prompt: '請從【班級】資料表中，篩選教授編號為 \'I001\' 與 \'I003\' 的資料，使用 GROUPING SETS 統計 (教授編號, 課程編號) 各組、(教授編號) 小計、以及 () 全部總計的修課人數（COUNT(學號) AS 總數）。',
      tables: ['班級'],
      sampleIO: '預期輸出：等同 WITH ROLLUP 的多層次小計與總計列（小計列的課程編號為 NULL）。',
      skeleton: `SELECT 教授編號, 課程編號, COUNT(學號) AS 總數\nFROM 班級\nWHERE 教授編號 IN ('I001', 'I003')\nGROUP BY _____ (\n    (教授編號, 課程編號),\n    (教授編號),\n    ()\n)`,
      hints: [
        '使用 GROUP BY GROUPING SETS ( (欄1, 欄2), (欄1), () )。',
        '必用關鍵字：IN (\'I001\', \'I003\')、GROUP BY GROUPING SETS、()。',
        '最後的空括號 () 代表全部總計。'
      ],
      solution: `SELECT 教授編號, 課程編號, COUNT(學號) AS 總數
FROM 班級
WHERE 教授編號 IN ('I001', 'I003')
GROUP BY GROUPING SETS (
    (教授編號, 課程編號),
    (教授編號),
    ()
)`,
      pitfalls: '不要漏掉代表全部總計的 ()，且最外層還有一組括號包住整個 GROUPING SETS 清單。',
      checks: [
        { label: '篩選教授 IN (\'I001\', \'I003\')', regex: /IN\s*\(\s*N?'I001'\s*,\s*N?'I003'\s*\)/i },
        { label: '使用 GROUP BY GROUPING SETS', regex: /GROUP\s+BY\s+GROUPING\s+SETS/i },
        { label: '包含 (教授編號, 課程編號) 與 () 總計', regex: /\(\s*\[?教授編號\]?\s*,\s*\[?課程編號\]?\s*\)[\s\S]*\(\s*\)/i }
      ]
    },
    {
      id: 'p16', ch: 'ch08', difficulty: '基礎',
      title: 'AND / OR 優先順序括號實戰',
      prompt: '請從【課程】資料表中，查詢「課程編號包含 \'2\'」，且（「名稱包含 \'程式\'」或「學分 >= 4」）的所有課程。請務必正確使用括號避免 AND 優先於 OR 的邏輯錯誤。',
      tables: ['課程'],
      sampleIO: '預期輸出：CS121(4學分)、CS203(程式語言)、CS213(物件導向程式設計)、CS205(網頁程式設計)。',
      skeleton: `SELECT * FROM 課程\nWHERE 課程編號 LIKE '%2%' AND (_____ LIKE '%程式%' _____ 學分 >= 4)`,
      hints: [
        'AND 優先權高於 OR，因此必須用括號包住 OR 的兩個條件。',
        '必用關鍵字：LIKE \'%2%\'、AND ( ... OR ... )。',
        '沒加括號會變成 (編號含2 AND 名稱含程式) OR 學分>=4，結果會多出 CS101、CS111！'
      ],
      solution: `SELECT * FROM 課程
WHERE 課程編號 LIKE '%2%'
  AND (名稱 LIKE '%程式%' OR 學分 >= 4)`,
      pitfalls: '沒加括號語法不會報錯，但查詢結果會多出不符合「編號含 2」的 4 學分課程，直接扣分！',
      checks: [
        { label: '條件 1：課程編號 LIKE \'%2%\'', regex: /課程編號\s+LIKE\s+N?'%2%'/i },
        { label: '正確使用括號包住 OR 條件', regex: /AND\s*\(\s*\[?名稱\]?\s+LIKE\s+N?'%程式%'\s+OR\s+\[?學分\]?\s*>=\s*4\s*\)/i }
      ]
    },

    // ==================== Ch09 (8 題) ====================
    {
      id: 'p17', ch: 'ch09', difficulty: '基礎',
      title: 'LEFT JOIN 外部合併查詢',
      prompt: '請以【教授】為左表、【員工】為右表，透過「身份證字號」執行 LEFT JOIN，顯示 教授.教授編號、員工.姓名、教授.職稱、員工.薪水（確保即使某教授在員工表無對應資料仍會顯示）。',
      tables: ['教授', '員工'],
      sampleIO: '預期輸出：列出所有教授，若員工表無對應則姓名與薪水顯示 NULL。',
      skeleton: `SELECT 教授.教授編號, 員工.姓名, 教授.職稱, 員工.薪水\nFROM 教授 _____ JOIN 員工\n  ON 教授.身份證字號 = 員工.身份證字號`,
      hints: [
        '保留左表全部資料使用 LEFT JOIN（或 LEFT OUTER JOIN）。',
        '必用關鍵字：FROM 教授 LEFT JOIN 員工 ON 教授.身份證字號 = 員工.身份證字號。',
        '注意左表與右表的擺放順序不可顛倒。'
      ],
      solution: `SELECT 教授.教授編號, 員工.姓名, 教授.職稱, 員工.薪水
FROM 教授 LEFT JOIN 員工
  ON 教授.身份證字號 = 員工.身份證字號`,
      pitfalls: '不要寫成 INNER JOIN（會遺漏無對應員工的教授），且左右表順序決定了 LEFT JOIN 保留誰。',
      checks: [
        { label: '使用 LEFT [OUTER] JOIN', regex: /FROM\s+\[?教授\]?\s+LEFT\s+(OUTER\s+)?JOIN\s+\[?員工\]?/i },
        { label: '正確撰寫 ON 條件', regex: /ON\s+\[?教授\]?\.\[?身份證字號\]?\s*=\s*\[?員工\]?\.\[?身份證字號\]?/i }
      ]
    },
    {
      id: 'p18', ch: 'ch09', difficulty: '進階',
      title: '自身合併查詢（Self-join）',
      prompt: '請對【員工】資料表執行自身合併（Self-join，另一份取別名 員工1），找出「同一個城市有其他員工存在」的員工清單，顯示不重複的 員工.姓名、員工.城市、員工.街道，並依 員工.城市 排序。',
      tables: ['員工'],
      sampleIO: '預期輸出：台北、桃園、新北有多位員工，故這些城市的員工會被列出；基隆僅 1 人不列出。',
      skeleton: `SELECT _____ 員工.姓名, 員工.城市, 員工.街道\nFROM 員工 INNER JOIN 員工 AS 員工1\n  ON (員工.城市 = 員工1.城市 AND 員工.身份證字號 _____ 員工1.身份證字號)\nORDER BY 員工.城市`,
      hints: [
        '自身合併必須替其中一份取別名（AS 員工1），並用 <> 排除自己跟自己配對。',
        '必用關鍵字：DISTINCT、INNER JOIN 員工 AS 員工1、<>（或 !=）、ORDER BY。',
        '若不加 DISTINCT，同城市有 3 人時每個人會重複出現 2 次。'
      ],
      solution: `SELECT DISTINCT 員工.姓名, 員工.城市, 員工.街道
FROM 員工 INNER JOIN 員工 AS 員工1
  ON (員工.城市 = 員工1.城市 AND 員工.身份證字號 <> 員工1.身份證字號)
ORDER BY 員工.城市`,
      pitfalls: '兩大常見失分：忘記加 <> 排除自己配對自己，或忘記加 DISTINCT 導致結果重複。',
      checks: [
        { label: '使用 DISTINCT 去重', regex: /SELECT\s+DISTINCT/i },
        { label: '對 員工 自身 JOIN 並取別名', regex: /FROM\s+\[?員工\]?\s+(INNER\s+)?JOIN\s+\[?員工\]?\s+(AS\s+)?\[?員工1\]?/i },
        { label: '排除相同身份證字號 (<> 或 !=)', regex: /身份證字號\]?\s*(<>|!=)\s*\[?員工1\]?\.\[?身份證字號\]?/i }
      ]
    },
    {
      id: 'p19', ch: 'ch09', difficulty: '基礎',
      title: '集合運算：EXCEPT 差集查詢',
      prompt: '請使用集合運算子，找出「是學生，但不是員工」的所有姓名（即存在於【學生】表，但不存在於【員工】表的姓名）。',
      tables: ['學生', '員工'],
      sampleIO: '預期輸出：排除同時在兩表的張無忌、陳小安、劉得華，回傳其餘 5 位學生姓名。',
      skeleton: `SELECT 姓名 FROM 學生\n_____\nSELECT 姓名 FROM 員工`,
      hints: [
        '差集（A 有而 B 沒有）使用 EXCEPT。',
        '必用關鍵字：SELECT 姓名 FROM 學生 EXCEPT SELECT 姓名 FROM 員工。',
        '注意 EXCEPT 有順序性，學生必須寫在前面！'
      ],
      solution: `SELECT 姓名 FROM 學生
EXCEPT
SELECT 姓名 FROM 員工`,
      pitfalls: '順序寫反會變成「是員工但不是學生」，結果完全不同。',
      checks: [
        { label: '第一段查詢 學生 姓名', regex: /SELECT\s+\[?姓名\]?\s+FROM\s+\[?學生\]?/i },
        { label: '使用 EXCEPT 差集運算子', regex: /\bEXCEPT\b/i },
        { label: '第二段查詢 員工 姓名', regex: /EXCEPT[\s\S]*SELECT\s+\[?姓名\]?\s+FROM\s+\[?員工\]?/i }
      ]
    },
    {
      id: 'p20', ch: 'ch09', difficulty: '進階',
      title: 'FROM 子查詢（衍生資料表）與純量子查詢',
      prompt: '請從【員工】資料表中，使用 WHERE 純量子查詢，找出「薪水大於等於全體員工平均薪水」的員工，顯示 身份證字號、姓名、薪水。',
      tables: ['員工'],
      sampleIO: '預期輸出：高於等於平均薪水 (~50555) 的員工：陳慶新、楊金欉、李鴻章。',
      skeleton: `SELECT 身份證字號, 姓名, 薪水\nFROM 員工\nWHERE 薪水 >= (SELECT _____(薪水) FROM 員工)`,
      hints: [
        'WHERE 不能直接寫 AVG(薪水)，但可以寫在括號內的純量子查詢中。',
        '必用關鍵字：WHERE 薪水 >= (SELECT AVG(薪水) FROM 員工)。',
        '子查詢必須用小括號 () 包起來。'
      ],
      solution: `SELECT 身份證字號, 姓名, 薪水
FROM 員工
WHERE 薪水 >= (SELECT AVG(薪水) FROM 員工)`,
      pitfalls: '直接寫 WHERE 薪水 >= AVG(薪水) 會報錯，必須透過子查詢計算平均值。',
      checks: [
        { label: '主查詢從 員工 選取欄位', regex: /FROM\s+\[?員工\]?/i },
        { label: 'WHERE 搭配子查詢 (SELECT AVG(薪水) FROM 員工)', regex: /WHERE\s+\[?薪水\]?\s*>=\s*\(\s*SELECT\s+AVG\s*\(\s*\[?薪水\]?\s*\)\s+FROM\s+\[?員工\]?\s*\)/i }
      ]
    },
    {
      id: 'p21', ch: 'ch09', difficulty: '進階',
      title: 'EXISTS 關聯子查詢',
      prompt: '請使用 EXISTS 關聯子查詢，從【學生】資料表找出所有「有修 CS222 課程」的學生（顯示所有欄位）。',
      tables: ['學生', '班級'],
      sampleIO: '預期輸出：S001 陳會安、S002 江小魚、S004 陳小安。',
      skeleton: `SELECT * FROM 學生\nWHERE _____ (\n    SELECT * FROM 班級\n    WHERE 課程編號 = 'CS222' AND 學生.學號 = 班級.學號\n)`,
      hints: [
        'EXISTS 只檢查子查詢是否有回傳任何資料列，子查詢內需關聯 學生.學號 = 班級.學號。',
        '必用關鍵字：WHERE EXISTS、FROM 班級、課程編號 = \'CS222\'、學生.學號 = 班級.學號。',
        '若漏掉 學生.學號 = 班級.學號，只要班級有 CS222 就會回傳全部學生！'
      ],
      solution: `SELECT * FROM 學生
WHERE EXISTS (
    SELECT * FROM 班級
    WHERE 課程編號 = 'CS222' AND 學生.學號 = 班級.學號
)`,
      pitfalls: '忘記寫關聯條件 學生.學號 = 班級.學號 會導致 EXISTS 恆為 True，回傳所有學生。',
      checks: [
        { label: '使用 WHERE EXISTS (...)', regex: /WHERE\s+EXISTS\s*\(/i },
        { label: '子查詢篩選 CS222', regex: /課程編號\]?\s*=\s*N?'CS222'/i },
        { label: '包含關聯條件 學生.學號 = 班級.學號', regex: /(學生\]?\.\[?學號\]?\s*=\s*\[?班級\]?\.\[?學號|班級\]?\.\[?學號\]?\s*=\s*\[?學生\]?\.\[?學號)/i }
      ]
    },
    {
      id: 'p22', ch: 'ch09', difficulty: '進階',
      title: 'ALL 運算子與 NOT IN 綜合比較',
      prompt: '請從【員工】資料表中，使用 >= ALL 子查詢，找出「薪水大於等於『所有』台北員工薪水」的員工姓名與薪水。',
      tables: ['員工'],
      sampleIO: '預期輸出：陳慶新(80000)、楊金欉(80000)（因台北最高薪為 80000）。',
      skeleton: `SELECT 姓名, 薪水 FROM 員工\nWHERE 薪水 >= _____ (SELECT 薪水 FROM 員工 WHERE 城市 = '台北')`,
      hints: [
        '大於等於「所有」子查詢結果使用 >= ALL（等同 >= MAX）。',
        '必用關鍵字：>= ALL、SELECT 薪水 FROM 員工 WHERE 城市 = \'台北\'。',
        '若是「任一」則改用 ANY 或 SOME。'
      ],
      solution: `SELECT 姓名, 薪水
FROM 員工
WHERE 薪水 >= ALL (SELECT 薪水 FROM 員工 WHERE 城市 = '台北')`,
      pitfalls: '不要搞混 ALL（全部）與 ANY（任一）。',
      checks: [
        { label: '使用 >= ALL 運算子', regex: />=\s*ALL\s*\(/i },
        { label: '子查詢篩選台北員工薪水', regex: /SELECT\s+\[?薪水\]?\s+FROM\s+\[?員工\]?\s+WHERE\s+\[?城市\]?\s*=\s*N?'台北'/i }
      ]
    },
    {
      id: 'p23', ch: 'ch09', difficulty: '進階',
      title: 'OFFSET ... FETCH NEXT 分頁與 ISNULL 處理',
      prompt: '請從【員工】資料表查詢 身份證字號、姓名、以及將 NULL 電話替換為 \'無電話\' 的欄位（使用 ISNULL，別名「電話」）；依 身份證字號 排序後，跳過前 3 筆，取出接下來的 5 筆資料。',
      tables: ['員工'],
      sampleIO: '預期輸出：第 4～8 筆員工，其中電話為 NULL 者顯示「無電話」。',
      skeleton: `SELECT 身份證字號, 姓名, _____(電話, '無電話') AS 電話\nFROM 員工\nORDER BY 身份證字號\n_____ 3 ROWS\n_____ NEXT 5 ROWS ONLY`,
      hints: [
        '空值替換用 ISNULL(電話, \'無電話\')；分頁用 ORDER BY ... OFFSET 3 ROWS FETCH NEXT 5 ROWS ONLY。',
        '必用關鍵字：ISNULL、ORDER BY、OFFSET 3 ROWS、FETCH NEXT 5 ROWS ONLY。',
        'OFFSET ... FETCH 必須緊接在 ORDER BY 後面！'
      ],
      solution: `SELECT 身份證字號, 姓名, ISNULL(電話, '無電話') AS 電話
FROM 員工
ORDER BY 身份證字號
OFFSET 3 ROWS
FETCH NEXT 5 ROWS ONLY`,
      pitfalls: '漏寫 ORDER BY 會直接語法報錯；ISNULL 兩參數型別須相容（若替代數值欄位為文字須用 CAST）。',
      checks: [
        { label: '使用 ISNULL(電話, \'無電話\')', regex: /ISNULL\s*\(\s*\[?電話\]?\s*,\s*N?'無電話'\s*\)/i },
        { label: '包含 ORDER BY 身份證字號', regex: /ORDER\s+BY\s+\[?身份證字號\]?/i },
        { label: '包含 OFFSET 3 ROWS', regex: /OFFSET\s+3\s+ROWS?/i },
        { label: '包含 FETCH NEXT 5 ROWS ONLY', regex: /FETCH\s+(NEXT|FIRST)\s+5\s+ROWS?\s+ONLY/i }
      ]
    },
    {
      id: 'p24', ch: 'ch09', difficulty: '綜合題',
      title: '遞迴 CTE 組織階層查詢',
      prompt: '請使用遞迴 CTE（命名為 主管_遞迴）查詢【主管】資料表的組織階層：最高層主管（主管字號 IS NULL）階層為 1，其下屬階層依序 +1，最後輸出 員工字號、姓名、階層，並依 階層、員工字號 排序。',
      tables: ['主管'],
      sampleIO: '預期輸出：E001 陳總經理(1) → E002 王經理(2)、E003 林經理(2) → E004 張課長(3) → E005 李專員(4)。',
      skeleton: `WITH 主管_遞迴 AS (\n    SELECT 員工字號, 姓名, 1 AS 階層 FROM 主管 WHERE 主管字號 _____\n    _____\n    SELECT 主管.員工字號, 主管.姓名, 階層 + 1\n    FROM 主管 JOIN 主管_遞迴 ON 主管.主管字號 = 主管_遞迴.員工字號\n)\nSELECT * FROM 主管_遞迴 ORDER BY 階層, 員工字號`,
      hints: [
        '遞迴 CTE 由「錨點成員（WHERE 主管字號 IS NULL）」與「遞迴成員（JOIN 自身）」組成。',
        '必用關鍵字：WITH ... AS、IS NULL、UNION ALL、JOIN 主管_遞迴。',
        '中間連接詞必須是 UNION ALL（不可用 UNION）。'
      ],
      solution: `WITH 主管_遞迴 AS (
    SELECT 員工字號, 姓名, 1 AS 階層
    FROM 主管 WHERE 主管字號 IS NULL
    UNION ALL
    SELECT 主管.員工字號, 主管.姓名, 階層 + 1
    FROM 主管 JOIN 主管_遞迴
      ON 主管.主管字號 = 主管_遞迴.員工字號
)
SELECT * FROM 主管_遞迴
ORDER BY 階層, 員工字號`,
      pitfalls: '兩大必考報錯點：把 IS NULL 寫成 = NULL；把 UNION ALL 寫成 UNION。',
      checks: [
        { label: '使用 WITH 主管_遞迴 AS (...)', regex: /WITH\s+\[?主管_遞迴\]?\s+AS\s*\(/i },
        { label: '錨點條件 WHERE 主管字號 IS NULL', regex: /主管字號\]?\s+IS\s+NULL/i },
        { label: '使用 UNION ALL 連接遞迴成員', regex: /UNION\s+ALL/i },
        { label: '遞迴成員 JOIN 主管_遞迴', regex: /JOIN\s+\[?主管_遞迴\]?/i }
      ]
    },

    // ==================== Ch10 (6 題) ====================
    {
      id: 'p25', ch: 'ch10', difficulty: '基礎',
      title: '記錄建構子：單一 INSERT 新增多筆資料',
      prompt: '請使用單一 INSERT INTO 指令（記錄建構子），一次新增兩筆【客戶】資料：(\'C004\', \'白開心\', \'0944-444444\') 與 (\'C005\', \'王火山\', \'0955-555555\')。',
      tables: ['客戶'],
      sampleIO: '預期動作：一次寫入 2 筆記錄至【客戶】資料表。',
      skeleton: `INSERT INTO 客戶 (客戶編號, 姓名, 電話)\nVALUES\n('C004', '白開心', '0944-444444'),\n('C005', '王火山', '0955-555555')`,
      hints: [
        '在 VALUES 後面以逗號分隔多組小括號即可。',
        '必用關鍵字：INSERT INTO 客戶、VALUES (...), (...)。',
        '不需重複寫兩次 INSERT INTO。'
      ],
      solution: `INSERT INTO 客戶 (客戶編號, 姓名, 電話)
VALUES
('C004', '白開心', '0944-444444'),
('C005', '王火山', '0955-555555')`,
      pitfalls: '兩組括號之間要用逗號 , 分隔，最後一組不要多加逗號。',
      checks: [
        { label: '使用 INSERT [INTO] 客戶', regex: /INSERT\s+(INTO\s+)?\[?客戶\]?/i },
        { label: '使用 VALUES 一次插入兩筆（含逗號分隔）', regex: /VALUES[\s\S]*'C004'[\s\S]*\)\s*,\s*\([\s\S]*'C005'/i }
      ]
    },
    {
      id: 'p26', ch: 'ch10', difficulty: '基礎',
      title: 'SELECT INTO 建立部分備份資料表',
      prompt: '請使用 SELECT INTO 語法，將【課程】資料表中「學分 = 3」的所有記錄，備份成一張全新的資料表「課程備份2」。',
      tables: ['課程'],
      sampleIO: '預期動作：自動建立新表「課程備份2」並寫入 3 學分課程（不複製 PK 與索引）。',
      skeleton: `SELECT *\n_____ 課程備份2\nFROM 課程\nWHERE 學分 = 3`,
      hints: [
        'SELECT ... INTO 新表名 FROM 來源表 WHERE 條件。',
        '必用關鍵字：SELECT * INTO 課程備份2 FROM 課程 WHERE 學分 = 3。',
        '注意新表「課程備份2」不可事先存在。'
      ],
      solution: `SELECT *
INTO 課程備份2
FROM 課程
WHERE 學分 = 3`,
      pitfalls: '不要搞混 INSERT INTO（表須已存在）與 SELECT INTO（表不可事先存在）。',
      checks: [
        { label: '使用 SELECT * INTO 課程備份2', regex: /SELECT\s+\*\s+INTO\s+\[?課程備份2\]?/i },
        { label: '來源為 FROM 課程 WHERE 學分 = 3', regex: /FROM\s+\[?課程\]?\s+WHERE\s+\[?學分\]?\s*=\s*3/i }
      ]
    },
    {
      id: 'p27', ch: 'ch10', difficulty: '進階',
      title: '手動插入 IDENTITY 欄位（IDENTITY_INSERT）',
      prompt: '【記錄業績目標】的「編號」為 IDENTITY 自動編號欄位。請寫出完整三步驟指令：先開啟該表的 IDENTITY_INSERT，手動插入 (編號=99, 客戶編號=\'C001\', 原始目標=100, 最新目標=150)，完成後再關閉 IDENTITY_INSERT。',
      tables: ['記錄業績目標'],
      sampleIO: '預期動作：成功手動寫入編號 99，並恢復預設自動編號模式。',
      skeleton: `SET _____ 記錄業績目標 ON\nINSERT INTO 記錄業績目標 (編號, 客戶編號, 原始目標, 最新目標)\nVALUES (99, 'C001', 100, 150)\nSET _____ 記錄業績目標 OFF`,
      hints: [
        '使用 SET IDENTITY_INSERT 表名 ON / OFF。',
        '必用關鍵字：SET IDENTITY_INSERT、ON、INSERT INTO (須列出欄位清單)、OFF。',
        '手動插入 IDENTITY 時，INSERT INTO 必須明確列出欄位清單！'
      ],
      solution: `SET IDENTITY_INSERT 記錄業績目標 ON
INSERT INTO 記錄業績目標 (編號, 客戶編號, 原始目標, 最新目標)
VALUES (99, 'C001', 100, 150)
SET IDENTITY_INSERT 記錄業績目標 OFF`,
      pitfalls: '開啟 IDENTITY_INSERT 後，INSERT INTO 不可省略欄位清單，否則仍會報錯！',
      checks: [
        { label: '開啟 SET IDENTITY_INSERT ... ON', regex: /SET\s+IDENTITY_INSERT\s+\[?記錄業績目標\]?\s+ON/i },
        { label: 'INSERT 明確列出欄位清單並插入 99', regex: /INSERT\s+(INTO\s+)?\[?記錄業績目標\]?\s*\([^)]*編號[^)]*\)\s*VALUES\s*\(\s*99/i },
        { label: '關閉 SET IDENTITY_INSERT ... OFF', regex: /SET\s+IDENTITY_INSERT\s+\[?記錄業績目標\]?\s+OFF/i }
      ]
    },
    {
      id: 'p28', ch: 'ch10', difficulty: '進階',
      title: 'T-SQL 合併更新與合併刪除（UPDATE/DELETE ... FROM ... JOIN）',
      prompt: '請寫出 T-SQL 合併刪除指令：從【班級】資料表中，刪除所有「由 CIS 科系教授所教，且教室為 \'500-K\'」的班級記錄（需 INNER JOIN 【教授】表）。',
      tables: ['班級', '教授'],
      sampleIO: '預期動作：刪除符合條件的班級記錄（不影響教授表）。',
      skeleton: `DELETE _____\nFROM 班級 INNER JOIN 教授\n  ON 班級.教授編號 = 教授.教授編號\nWHERE 教授.科系 = 'CIS' AND 班級.教室 = '500-K'`,
      hints: [
        'T-SQL 合併刪除必須在 DELETE 後面明確指定目標表名：DELETE 班級 FROM 班級 INNER JOIN ...。',
        '必用關鍵字：DELETE 班級、FROM 班級 INNER JOIN 教授 ON、WHERE。',
        '不可寫成 DELETE FROM 班級 INNER JOIN ...（少一個表名會報錯）。'
      ],
      solution: `DELETE 班級
FROM 班級 INNER JOIN 教授
  ON 班級.教授編號 = 教授.教授編號
WHERE 教授.科系 = 'CIS' AND 班級.教室 = '500-K'`,
      pitfalls: '上機必考語法：T-SQL 合併刪除一定要寫「DELETE 目標表 FROM 目標表 JOIN ...」。',
      checks: [
        { label: '正確寫出 DELETE 班級 FROM 班級', regex: /DELETE\s+\[?班級\]?\s+FROM\s+\[?班級\]?/i },
        { label: 'INNER JOIN 教授 ON 教授編號', regex: /(INNER\s+)?JOIN\s+\[?教授\]?\s+ON/i },
        { label: '篩選科系 CIS 與教室 500-K', regex: /科系\]?\s*=\s*N?'CIS'[\s\S]*教室\]?\s*=\s*N?'500-K'/i }
      ]
    },
    {
      id: 'p29', ch: 'ch10', difficulty: '綜合題',
      title: 'MERGE 三分支同步（必考結尾分號！）',
      prompt: '請以【客戶業績】為目的表（別名 cs）、【客戶】為來源表（別名 c），依 客戶編號 比對執行 MERGE：(1) 若相符且 cs.業績目標 > 250 則 DELETE；(2) 其餘相符者 UPDATE 將業績目標 + 25；(3) 若來源有而目的無（NOT MATCHED BY TARGET）則 INSERT (客戶編號, 業績目標) 值為 (c.客戶編號, 100)。',
      tables: ['客戶業績', '客戶'],
      sampleIO: '預期動作：C001(280) 被刪除；C002(180) 更新為 205；C003 新增業績目標 100。',
      skeleton: `MERGE 客戶業績 AS cs\nUSING 客戶 AS c ON cs.客戶編號 = c.客戶編號\nWHEN MATCHED AND cs.業績目標 > 250 THEN _____\nWHEN MATCHED THEN UPDATE SET 業績目標 = 業績目標 + 25\nWHEN NOT MATCHED BY TARGET THEN\n    INSERT (客戶編號, 業績目標) VALUES (c.客戶編號, 100)\n_____`,
      hints: [
        '使用 MERGE ... USING ... ON ... 搭配三個 WHEN 分支。',
        '必用關鍵字：MERGE、USING、WHEN MATCHED、WHEN NOT MATCHED BY TARGET、以及結尾分號 ;。',
        '千千萬萬不要忘記最後的分號 ;！'
      ],
      solution: `MERGE 客戶業績 AS cs
USING 客戶 AS c ON cs.客戶編號 = c.客戶編號
WHEN MATCHED AND cs.業績目標 > 250 THEN DELETE
WHEN MATCHED THEN UPDATE SET 業績目標 = 業績目標 + 25
WHEN NOT MATCHED BY TARGET THEN
    INSERT (客戶編號, 業績目標) VALUES (c.客戶編號, 100)
;`,
      pitfalls: '最高頻報錯：MERGE 結尾漏掉分號 (;) 在 SQL Server 一定會報語法錯誤！',
      checks: [
        { label: '包含 MERGE 客戶業績 ... USING 客戶', regex: /MERGE\s+\[?客戶業績\]?[\s\S]*USING\s+\[?客戶\]?/i },
        { label: '包含 WHEN MATCHED ... THEN DELETE', regex: /WHEN\s+MATCHED\s+AND[\s\S]*250\s+THEN\s+DELETE/i },
        { label: '包含 WHEN MATCHED THEN UPDATE', regex: /WHEN\s+MATCHED\s+THEN\s+UPDATE/i },
        { label: '包含 WHEN NOT MATCHED ... THEN INSERT', regex: /WHEN\s+NOT\s+MATCHED(\s+BY\s+TARGET)?\s+THEN\s+INSERT/i },
        { label: '★ 結尾必須有分號 (;)', regex: /;\s*$/ }
      ]
    },
    {
      id: 'p30', ch: 'ch10', difficulty: '進階',
      title: 'UPDATE 搭配 OUTPUT Inserted / Deleted',
      prompt: '請將【客戶】表中 客戶編號 = \'C001\' 的電話更新為 \'0938000123\'，並使用 OUTPUT 子句同時回傳 Inserted.客戶編號、Deleted.電話（別名「更新前電話」）、Inserted.電話（別名「更新後電話」）。',
      tables: ['客戶'],
      sampleIO: '預期輸出：C001 | 0911-111111 | 0938000123。',
      skeleton: `UPDATE 客戶 SET 電話 = '0938000123'\n_____\n    Inserted.客戶編號,\n    _____.電話 AS 更新前電話,\n    _____.電話 AS 更新後電話\nWHERE 客戶編號 = 'C001'`,
      hints: [
        'OUTPUT 子句寫在 SET 之後、WHERE 之前。',
        '必用關鍵字：OUTPUT、Deleted.電話、Inserted.電話。',
        'Deleted 存舊值（更新前），Inserted 存新值（更新後）。'
      ],
      solution: `UPDATE 客戶
SET 電話 = '0938000123'
OUTPUT
    Inserted.客戶編號,
    Deleted.電話 AS 更新前電話,
    Inserted.電話 AS 更新後電話
WHERE 客戶編號 = 'C001'`,
      pitfalls: 'OUTPUT 必須放在 WHERE 之前；不要搞反 Deleted（舊值）與 Inserted（新值）。',
      checks: [
        { label: 'UPDATE 客戶 SET 電話', regex: /UPDATE\s+\[?客戶\]?\s+SET\s+\[?電話\]?\s*=\s*N?'0938000123'/i },
        { label: '包含 OUTPUT 子句', regex: /\bOUTPUT\b/i },
        { label: '使用 Deleted.電話 取得舊值', regex: /Deleted\.\[?電話\]?/i },
        { label: '使用 Inserted.電話 取得新值', regex: /Inserted\.\[?電話\]?/i },
        { label: '包含 WHERE 客戶編號 = \'C001\'', regex: /WHERE\s+\[?客戶編號\]?\s*=\s*N?'C001'/i }
      ]
    },

    // ==================== Ch11 (5 題) ====================
    {
      id: 'p31', ch: 'ch11', difficulty: '基礎',
      title: '建立欄子集檢視表（指定欄位別名）',
      prompt: '請建立名為「學生聯絡_檢視」的檢視表，將欄位別名指定為 (學號, 學生姓名, 學生電話)，資料來源為【學生】表的 學號、姓名、電話。',
      tables: ['學生'],
      sampleIO: '預期動作：建立檢視表，查詢時顯示 學號、學生姓名、學生電話。',
      skeleton: `CREATE VIEW 學生聯絡_檢視 (學號, 學生姓名, 學生電話)\nAS\nSELECT 學號, 姓名, 電話 FROM 學生`,
      hints: [
        '在檢視表名稱後方加上括號 (別名1, 別名2, 別名3) AS SELECT ...。',
        '必用關鍵字：CREATE VIEW、AS、SELECT ... FROM 學生。',
        '別名清單的欄位數量必須與 SELECT 欄位數量完全一致。'
      ],
      solution: `CREATE VIEW 學生聯絡_檢視 (學號, 學生姓名, 學生電話)
AS
SELECT 學號, 姓名, 電話 FROM 學生`,
      pitfalls: '別名數量若與 SELECT 欄位數不同會直接報錯。',
      checks: [
        { label: '使用 CREATE VIEW 學生聯絡_檢視', regex: /CREATE\s+VIEW\s+\[?學生聯絡_檢視\]?/i },
        { label: '指定欄位別名清單', regex: /\(\s*\[?學號\]?\s*,\s*\[?學生姓名\]?\s*,\s*\[?學生電話\]?\s*\)/i },
        { label: '從 學生 表選取三個欄位', regex: /AS\s+SELECT\s+\[?學號\]?\s*,\s*\[?姓名\]?\s*,\s*\[?電話\]?\s+FROM\s+\[?學生\]?/i }
      ]
    },
    {
      id: 'p32', ch: 'ch11', difficulty: '進階',
      title: '建立 WITH ENCRYPTION + WITH SCHEMABINDING 檢視表',
      prompt: '請建立名為「高薪員工聯絡_檢視」的檢視表，同時啟用「定義加密（ENCRYPTION）」與「結構描述繫結（SCHEMABINDING）」，從員工表選取 身份證字號、姓名、電話，條件為 薪水 > 50000。',
      tables: ['員工'],
      sampleIO: '預期動作：建立加密且繫結結構的檢視表（不可用 SELECT *，且必加 dbo.）。',
      skeleton: `CREATE VIEW 高薪員工聯絡_檢視\nWITH _____, _____ AS\nSELECT 身份證字號, 姓名, 電話 FROM _____.員工\nWHERE 薪水 > 50000`,
      hints: [
        '同時啟用兩選項寫成 WITH ENCRYPTION, SCHEMABINDING AS。',
        '必用關鍵字：WITH ENCRYPTION、SCHEMABINDING、FROM dbo.員工。',
        'SCHEMABINDING 兩大鐵律：1. 不可寫 SELECT *；2. 表名必須加上 dbo.！'
      ],
      solution: `CREATE VIEW 高薪員工聯絡_檢視
WITH ENCRYPTION, SCHEMABINDING AS
SELECT 身份證字號, 姓名, 電話
FROM dbo.員工
WHERE 薪水 > 50000`,
      pitfalls: '上機必考雙陷阱：忘記寫 dbo.員工，或是偷懶寫成 SELECT *，兩者都會直接報錯！',
      checks: [
        { label: '包含 ENCRYPTION 與 SCHEMABINDING', regex: /WITH\s+(ENCRYPTION\s*,\s*SCHEMABINDING|SCHEMABINDING\s*,\s*ENCRYPTION)/i },
        { label: '表名必須加上結構描述 dbo.員工', regex: /FROM\s+\[?dbo\]?\.\[?員工\]?/i },
        { label: '不可使用 SELECT *', regex: /SELECT\s+\*/i, mustNotMatch: true },
        { label: '包含 WHERE 薪水 > 50000', regex: /WHERE\s+\[?薪水\]?\s*>\s*50000/i }
      ]
    },
    {
      id: 'p33', ch: 'ch11', difficulty: '進階',
      title: '建立統計摘要檢視表（GROUP BY + HAVING）',
      prompt: '請建立名為「高學分_檢視」的統計摘要檢視表，合併【學生】、【課程】、【班級】，依 學生.學號 分群，統計修課數（COUNT(*) AS 修課數）與總學分（SUM(課程.學分) AS 學分數），僅保留總學分 >= 6 的學生。',
      tables: ['學生', '課程', '班級'],
      sampleIO: '預期動作：建立唯讀的統計摘要檢視表（聚合欄位必須指定別名）。',
      skeleton: `CREATE VIEW 高學分_檢視 AS\nSELECT 學生.學號, COUNT(*) AS 修課數, SUM(課程.學分) AS 學分數\nFROM 學生, 課程, 班級\nWHERE 學生.學號 = 班級.學號 AND 課程.課程編號 = 班級.課程編號\nGROUP BY 學生.學號\n_____ SUM(課程.學分) >= 6`,
      hints: [
        '檢視表中的聚合函數欄位「必須」指定別名，否則 CREATE VIEW 會報錯。',
        '必用關鍵字：CREATE VIEW、COUNT(*) AS 修課數、SUM(課程.學分) AS 學分數、GROUP BY、HAVING。',
        '篩選總學分 >= 6 必須寫在 HAVING。'
      ],
      solution: `CREATE VIEW 高學分_檢視 AS
SELECT 學生.學號, COUNT(*) AS 修課數, SUM(課程.學分) AS 學分數
FROM 學生, 課程, 班級
WHERE 學生.學號 = 班級.學號
  AND 課程.課程編號 = 班級.課程編號
GROUP BY 學生.學號
HAVING SUM(課程.學分) >= 6`,
      pitfalls: '檢視表的計算/聚合欄位沒給別名會直接報錯；此類統計檢視表只能查詢，不可編輯。',
      checks: [
        { label: '建立檢視表 CREATE VIEW 高學分_檢視', regex: /CREATE\s+VIEW\s+\[?高學分_檢視\]?/i },
        { label: '聚合欄位皆有指定別名', regex: /COUNT\s*\(\s*\*\s*\)\s+(AS\s+)?\[?修課數\]?[\s\S]*SUM\s*\([^)]*學分[^)]*\)\s+(AS\s+)?\[?學分數\]?/i },
        { label: '使用 GROUP BY 與 HAVING SUM(...) >= 6', regex: /GROUP\s+BY[\s\S]*HAVING\s+SUM\s*\([^)]*學分[^)]*\)\s*>=\s*6/i }
      ]
    },
    {
      id: 'p34', ch: 'ch11', difficulty: '基礎',
      title: '建立含 WITH CHECK OPTION 的檢視表',
      prompt: '請建立名為「生日_檢視_有主鍵」的檢視表，從【學生】表選取 學號、姓名、生日，並在結尾加上 WITH CHECK OPTION 確保日後透過檢視表異動資料時強制檢查完整性條件。',
      tables: ['學生'],
      sampleIO: '預期動作：建立含主鍵與 CHECK OPTION 的可更新檢視表。',
      skeleton: `CREATE VIEW 生日_檢視_有主鍵 AS\nSELECT 學號, 姓名, 生日 FROM 學生\nWITH _____`,
      hints: [
        'WITH CHECK OPTION 寫在整個 SELECT 敘述的最後面。',
        '必用關鍵字：CREATE VIEW、SELECT 學號, 姓名, 生日 FROM 學生、WITH CHECK OPTION。',
        '注意不要把 WITH CHECK OPTION 寫到 AS 前面！'
      ],
      solution: `CREATE VIEW 生日_檢視_有主鍵 AS
SELECT 學號, 姓名, 生日 FROM 學生
WITH CHECK OPTION`,
      pitfalls: '位置陷阱：WITH ENCRYPTION / SCHEMABINDING 寫在 AS 前面，但 WITH CHECK OPTION 寫在 SELECT 最後面！',
      checks: [
        { label: '建立 CREATE VIEW 生日_檢視_有主鍵', regex: /CREATE\s+VIEW\s+\[?生日_檢視_有主鍵\]?\s+AS/i },
        { label: '選取 學號, 姓名, 生日', regex: /SELECT\s+\[?學號\]?\s*,\s*\[?姓名\]?\s*,\s*\[?生日\]?\s+FROM\s+\[?學生\]?/i },
        { label: '結尾加上 WITH CHECK OPTION', regex: /WITH\s+CHECK\s+OPTION/i }
      ]
    },
    {
      id: 'p35', ch: 'ch11', difficulty: '基礎',
      title: '修改檢視表（ALTER VIEW）與刪除檢視表（DROP VIEW）',
      prompt: '請寫出兩段指令：(1) 使用 ALTER VIEW 修改「學生聯絡_檢視」，改為從【學生】表選取 學號、姓名、性別、電話；(2) 使用 DROP VIEW 刪除「學生聯絡_檢視」（僅刪定義，不刪基底表資料）。',
      tables: ['學生'],
      sampleIO: '預期動作：先重新定義檢視表，再移除檢視表定義（基底表【學生】資料完整保留）。',
      skeleton: `_____ VIEW 學生聯絡_檢視 AS\nSELECT 學號, 姓名, 性別, 電話 FROM 學生\nGO\n_____ VIEW 學生聯絡_檢視`,
      hints: [
        '修改用 ALTER VIEW，刪除用 DROP VIEW。',
        '必用關鍵字：ALTER VIEW、DROP VIEW。',
        '切記 DELETE FROM 檢視表會刪除基底表資料，DROP VIEW 才只刪檢視表定義！'
      ],
      solution: `ALTER VIEW 學生聯絡_檢視 AS
SELECT 學號, 姓名, 性別, 電話 FROM 學生
GO
DROP VIEW 學生聯絡_檢視`,
      pitfalls: '不要把 DROP VIEW 寫成 DELETE FROM 檢視表（後者會清空基底資料表【學生】！）。',
      checks: [
        { label: '使用 ALTER VIEW 學生聯絡_檢視', regex: /ALTER\s+VIEW\s+\[?學生聯絡_檢視\]?\s+AS/i },
        { label: '包含 性別 欄位', regex: /SELECT[\s\S]*性別[\s\S]*FROM\s+\[?學生\]?/i },
        { label: '使用 DROP VIEW 學生聯絡_檢視', regex: /DROP\s+VIEW\s+\[?學生聯絡_檢視\]?/i }
      ]
    },

    // ==================== 🏆 考古題實戰 (12 題，取自 DatabaseFinalExam (1).pdf) ====================
    {
      id: 'e01', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 1-(1)】以自己姓名建立資料庫（容量與成長規範）',
      prompt: '用自己姓名為名稱建立一資料庫（範例以「王小明」為名），且符合下面規範：資料檔初始容量 25MB、每次以 5MB 成長、最大容量限制 105MB；TRANSACTION LOG 檔初始容量 2MB、每次以 25% 成長、最大容量限制 300MB。',
      tables: [],
      sampleIO: '預期動作：建立 1 個 .mdf（25MB / 5MB / 105MB）與 1 個 .ldf（2MB / 25% / 300MB）。',
      skeleton: `CREATE DATABASE 王小明\nON PRIMARY\n( NAME = '王小明_data', FILENAME = 'C:\\Data\\王小明.mdf', SIZE = 25MB, MAXSIZE = 105MB, FILEGROWTH = 5MB )\nLOG ON\n( NAME = '王小明_log', FILENAME = 'C:\\Data\\王小明_log.ldf', SIZE = 2MB, MAXSIZE = 300MB, FILEGROWTH = 25% )`,
      hints: [
        '使用 CREATE DATABASE ... ON PRIMARY (...) LOG ON (...)。',
        '必用參數：NAME、FILENAME、SIZE、MAXSIZE、FILEGROWTH（注意 LOG 檔成長量為 25%）。',
        '資料檔副檔名為 .mdf，交易記錄檔副檔名為 .ldf。'
      ],
      solution: `CREATE DATABASE 王小明
ON PRIMARY
(
    NAME = '王小明_data',
    FILENAME = 'C:\\Data\\王小明.mdf',
    SIZE = 25MB,
    MAXSIZE = 105MB,
    FILEGROWTH = 5MB
)
LOG ON
(
    NAME = '王小明_log',
    FILENAME = 'C:\\Data\\王小明_log.ldf',
    SIZE = 2MB,
    MAXSIZE = 300MB,
    FILEGROWTH = 25%
)`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔本題完全空白未附解答！上機時請務必記熟 ON PRIMARY (...) 與 LOG ON (...) 的 5 個參數，且 LOG ON 前面不可加逗號。',
      checks: [
        { label: '包含 CREATE DATABASE 與 ON PRIMARY', regex: /CREATE\s+DATABASE[\s\S]*ON\s+PRIMARY/i },
        { label: '資料檔規格：SIZE=25MB、MAXSIZE=105MB、FILEGROWTH=5MB', regex: /SIZE\s*=\s*25\s*MB[\s\S]*MAXSIZE\s*=\s*105\s*MB[\s\S]*FILEGROWTH\s*=\s*5\s*MB/i },
        { label: '包含 LOG ON 區塊', regex: /LOG\s+ON/i },
        { label: '記錄檔規格：SIZE=2MB、MAXSIZE=300MB、FILEGROWTH=25%', regex: /SIZE\s*=\s*2\s*MB[\s\S]*MAXSIZE\s*=\s*300\s*MB[\s\S]*FILEGROWTH\s*=\s*25%/i }
      ]
    },
    {
      id: 'e02', ch: 'exam', difficulty: '綜合題',
      title: '【考古題 Part 1-(2)】建立客戶資料表與主外鍵約束（多處原檔除錯！）',
      prompt: '以自己姓名建立「王小明客戶」資料表，符合：(a) 客戶編號為 INT IDENTITY PRIMARY KEY，身份證字號為 CHAR(10) NOT NULL UNIQUE；(b) 年齡為 INT，預設值 25，且滿足 0 < 年齡 < 300；(c) 地址與電話皆不可為空值（NOT NULL）；(d) 雜誌編號參照 雜誌種類(雜誌編號)，且 (雜誌編號, 訂戶編號) 複合外鍵參照 雜誌訂戶(雜誌編號, 訂戶編號)。',
      tables: [],
      sampleIO: '預期動作：建立含 IDENTITY 主鍵、UNIQUE、CHECK (年齡 > 0 AND 年齡 < 300)、NOT NULL 與單一/複合外鍵的資料表。',
      skeleton: `CREATE TABLE 王小明客戶 (\n    客戶編號 INT IDENTITY PRIMARY KEY,\n    身份證字號 CHAR(10) NOT NULL _____,\n    年齡 INT DEFAULT 25 CHECK (年齡 > 0 _____ 年齡 < 300),\n    地址 VARCHAR(50) _____,\n    電話 VARCHAR(12) _____,\n    雜誌編號 INT REFERENCES 雜誌種類(雜誌編號),\n    訂戶編號 INT NOT NULL,\n    FOREIGN KEY (雜誌編號, 訂戶編號) REFERENCES 雜誌訂戶(雜誌編號, 訂戶編號)\n)`,
      hints: [
        '年齡條件在 SQL 不能連寫 0 < 年齡 < 300，必須拆成 CHECK (年齡 > 0 AND 年齡 < 300)。',
        '必用關鍵字：CREATE TABLE、IDENTITY PRIMARY KEY、UNIQUE、DEFAULT 25、CHECK、NOT NULL、FOREIGN KEY ... REFERENCES。',
        '地址與電話「不能為空值」直接各自加上 NOT NULL 即可！'
      ],
      solution: `CREATE TABLE 王小明客戶 (
    客戶編號 INT IDENTITY PRIMARY KEY,
    身份證字號 CHAR(10) NOT NULL UNIQUE,
    年齡 INT DEFAULT 25 CHECK (年齡 > 0 AND 年齡 < 300),
    地址 VARCHAR(50) NOT NULL,
    電話 VARCHAR(12) NOT NULL,
    雜誌編號 INT REFERENCES 雜誌種類(雜誌編號),
    訂戶編號 INT NOT NULL,
    FOREIGN KEY (雜誌編號, 訂戶編號) REFERENCES 雜誌訂戶(雜誌編號, 訂戶編號)
)`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔解答有 4 大錯誤：① CREATE 拼成 CREAT；② 年齡 CHECK 多了一個右括號且漏掉 < 300；③ 提早用 ) 關閉了 CREATE TABLE 導致後面的訂戶編號與外鍵都在括號外；④ 把地址與電話非空值寫成 CHECK(地址 IS NOT NULL OR 電話 IS NOT NULL)，用 OR 會變成「擇一填寫即可」，與題意不符！',
      checks: [
        { label: '正確拼寫 CREATE TABLE（非 CREAT）', regex: /CREATE\s+TABLE/i },
        { label: '身份證字號具 UNIQUE 約束', regex: /身份證字號[\s\S]*UNIQUE/i },
        { label: '年齡 CHECK 同時限制 > 0 AND < 300', regex: /CHECK\s*\(\s*年齡\s*>\s*0\s+AND\s+年齡\s*<\s*300\s*\)/i },
        { label: '地址與電話皆為 NOT NULL（未誤用 OR）', regex: /地址\s+VARCHAR\s*\(\s*50\s*\)\s+NOT\s+NULL[\s\S]*電話\s+VARCHAR\s*\(\s*12\s*\)\s+NOT\s+NULL/i },
        { label: '包含複合外鍵 FOREIGN KEY (雜誌編號, 訂戶編號)', regex: /FOREIGN\s+KEY\s*\(\s*雜誌編號\s*,\s*訂戶編號\s*\)\s*REFERENCES/i }
      ]
    },
    {
      id: 'e03', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 2-1】查詢訂購過資料庫類別書籍的訂單（不重複）',
      prompt: '查詢【圖書銷售】資料庫中，哪些訂單有訂購過資料庫類別的書籍（書名包含「資料庫」或「SQL」），顯示不重複的 訂單編號。',
      tables: ['訂單', '訂單明細', '書籍'],
      sampleIO: '預期輸出：OD0001、OD0002、OD0003、OD0004（使用 DISTINCT 去除重複訂單編號）。',
      skeleton: `SELECT _____ 訂單.訂單編號\nFROM 訂單\nJOIN 訂單明細 ON 訂單.訂單編號 = 訂單明細.訂單編號\nJOIN 書籍 ON 訂單明細.書籍編號 = 書籍.書籍編號\nWHERE 書籍.書名 LIKE '%資料庫%' OR 書籍.書名 LIKE '%SQL%'`,
      hints: [
        '串連 訂單 → 訂單明細 → 書籍 三張表，並用 DISTINCT 去重。',
        '必用關鍵字：SELECT DISTINCT、JOIN ... ON、WHERE ... LIKE \'%資料庫%\' OR ... LIKE \'%SQL%\'。',
        '注意資料表與欄位之間是點號「.」，不是逗號「,」！'
      ],
      solution: `SELECT DISTINCT 訂單.訂單編號
FROM 訂單
JOIN 訂單明細 ON 訂單.訂單編號 = 訂單明細.訂單編號
JOIN 書籍 ON 訂單明細.書籍編號 = 書籍.書籍編號
WHERE 書籍.書名 LIKE '%資料庫%' OR 書籍.書名 LIKE '%SQL%'`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔解答中把點號「.」誤打成逗號「,」（如 訂單,訂單編號），上機手打務必用「.」！',
      checks: [
        { label: '使用 SELECT DISTINCT 訂單.訂單編號', regex: /SELECT\s+DISTINCT\s+訂單\.訂單編號/i },
        { label: '正確 JOIN 訂單明細 與 書籍', regex: /JOIN\s+訂單明細[\s\S]*JOIN\s+書籍/i },
        { label: 'WHERE 條件包含 %資料庫% 與 %SQL%', regex: /LIKE\s+N?'%資料庫%'[\s\S]*OR[\s\S]*LIKE\s+N?'%SQL%'/i }
      ]
    },
    {
      id: 'e04', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 2-2】查詢訂貨量超過 85 本的書籍',
      prompt: '在【訂單明細】中查詢哪些書籍的總訂貨量超過 85 本，顯示 書籍編號 與 總訂貨量（別名「總訂貨量」）。',
      tables: ['訂單明細'],
      sampleIO: '預期輸出：BK001 (95)、BK004 (95)。',
      skeleton: `SELECT 書籍編號, SUM(數量) AS 總訂貨量\nFROM 訂單明細\nGROUP BY 書籍編號\n_____ SUM(數量) > 85`,
      hints: [
        '依 書籍編號 分群，並以 SUM(數量) 計算總訂貨量。',
        '必用關鍵字：SUM(數量) AS 總訂貨量、GROUP BY 書籍編號、HAVING SUM(數量) > 85。',
        '聚合函數條件必須寫在 HAVING，不可寫在 WHERE。'
      ],
      solution: `SELECT 書籍編號, SUM(數量) AS 總訂貨量
FROM 訂單明細
GROUP BY 書籍編號
HAVING SUM(數量) > 85`,
      pitfalls: '注意題目是「超過 85 本」（> 85），不是 >= 85；且不可在 HAVING 中直接寫別名「總訂貨量 > 85」。',
      checks: [
        { label: '計算 SUM(數量) AS 總訂貨量', regex: /SUM\s*\(\s*數量\s*\)\s+(AS\s+)?總訂貨量/i },
        { label: '使用 GROUP BY 書籍編號', regex: /GROUP\s+BY\s+書籍編號/i },
        { label: '使用 HAVING SUM(數量) > 85', regex: /HAVING\s+SUM\s*\(\s*數量\s*\)\s*>\s*85/i }
      ]
    },
    {
      id: 'e05', ch: 'exam', difficulty: '進階',
      title: '【考古題 Part 2-3】統計各縣市員工數並依人數遞減排序',
      prompt: '從【晴創資訊】統計員工住在哪個縣市（取地址前 3 個字元，別名「縣市」）以及各縣市員工數（別名「員工數」），並依員工數由多到少（遞減）排序顯示。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出：台北市 (4)、新北市 (3)、桃園市 (1)、台中市 (1)。',
      skeleton: `SELECT _____(地址, 1, 3) AS 縣市, COUNT(*) AS 員工數\nFROM 圖書銷售.dbo.晴創資訊\nGROUP BY _____(地址, 1, 3)\nORDER BY 員工數 _____`,
      hints: [
        '擷取地址前 3 字元使用 SUBSTRING(地址, 1, 3)（或 LEFT(地址, 3)）。',
        '必用關鍵字：SUBSTRING(地址, 1, 3)、COUNT(*) AS 員工數、GROUP BY、ORDER BY 員工數 DESC。',
        'GROUP BY 必須重複寫 SUBSTRING(地址, 1, 3)，不可寫別名「縣市」！'
      ],
      solution: `SELECT
    SUBSTRING(地址, 1, 3) AS 縣市,
    COUNT(*) AS 員工數
FROM 圖書銷售.dbo.晴創資訊
GROUP BY SUBSTRING(地址, 1, 3)
ORDER BY 員工數 DESC`,
      pitfalls: 'GROUP BY 執行順序早於 SELECT，因此 GROUP BY 內不能寫別名「縣市」，必須重寫 SUBSTRING(地址, 1, 3)。',
      checks: [
        { label: '擷取前 3 字元 (SUBSTRING 或 LEFT)', regex: /(SUBSTRING\s*\(\s*地址\s*,\s*1\s*,\s*3\s*\)|LEFT\s*\(\s*地址\s*,\s*3\s*\))/i },
        { label: '統計 COUNT(*) AS 員工數', regex: /COUNT\s*\(\s*\*\s*\)\s+(AS\s+)?員工數/i },
        { label: 'GROUP BY 縣市運算式', regex: /GROUP\s+BY\s+(SUBSTRING|LEFT)/i },
        { label: '依員工數 DESC 排序', regex: /ORDER\s+BY\s+(員工數|COUNT\s*\(\s*\*\s*\))\s+DESC/i }
      ]
    },
    {
      id: 'e06', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 2-4】查詢年資超過 25 年員工並依各部門年資由高而低排序',
      prompt: '查詢【晴創資訊】年資超過 25 年的員工 姓名、部門 及 年資，並依各部門年資由高而低顯示（先依 部門 排序，同部門再依 年資 DESC 排序）。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出：人資部 蔡佳穎(26)、研發部 林雅婷(28)、研發部 陳志豪(26)、業務部 王建國(27)。',
      skeleton: `SELECT 姓名, 部門, 年資\nFROM 圖書銷售.dbo.晴創資訊\nWHERE 年資 > 25\nORDER BY _____, 年資 _____`,
      hints: [
        '篩選 WHERE 年資 > 25。',
        '必用關鍵字：WHERE 年資 > 25、ORDER BY 部門, 年資 DESC。',
        '注意「依各部門年資由高而低」是指先排部門，再排年資 DESC。'
      ],
      solution: `SELECT 姓名, 部門, 年資
FROM 圖書銷售.dbo.晴創資訊
WHERE 年資 > 25
ORDER BY 部門, 年資 DESC`,
      pitfalls: 'ORDER BY 部門, 年資 DESC 中，DESC 只作用在「年資」上，部門預設為 ASC。',
      checks: [
        { label: '選取 姓名, 部門, 年資', regex: /SELECT\s+姓名\s*,\s*部門\s*,\s*年資/i },
        { label: '篩選 WHERE 年資 > 25', regex: /WHERE\s+年資\s*>\s*25/i },
        { label: '排序 ORDER BY 部門, 年資 DESC', regex: /ORDER\s+BY\s+部門(\s+ASC)?\s*,\s*年資\s+DESC/i }
      ]
    },
    {
      id: 'e07', ch: 'exam', difficulty: '進階',
      title: '【考古題 Part 2-5】查詢沒有下訂單的書局（LEFT JOIN + IS NULL）',
      prompt: '從【書店】與【訂單】中查詢哪些書局「沒有下過任何訂單」，顯示 書店編號 與 書店名稱。',
      tables: ['書店', '訂單'],
      sampleIO: '預期輸出：B005 敦煌書局台中店。',
      skeleton: `SELECT 書店.書店編號, 書店.書店名稱\nFROM dbo.書店 AS 書店\n_____ JOIN dbo.訂單 AS 訂單 ON 書店.書店編號 = 訂單.書店編號\nWHERE 訂單.書店編號 _____`,
      hints: [
        '以【書店】為左表 LEFT JOIN 【訂單】，再篩選右表對應鍵值為 NULL 者。',
        '必用關鍵字：LEFT JOIN ... ON 書店.書店編號 = 訂單.書店編號、WHERE 訂單.書店編號 IS NULL。',
        '切記判斷空值要用 IS NULL，不可用 = NULL！'
      ],
      solution: `SELECT 書店.書店編號, 書店.書店名稱
FROM dbo.書店 書店
LEFT JOIN dbo.訂單 訂單 ON 書店.書店編號 = 訂單.書店編號
WHERE 訂單.書店編號 IS NULL`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔解答把 ON 與 WHERE 中的點號誤植成逗號或漏打點號！上機請務必確認寫成「書店.書店編號 = 訂單.書店編號」與「訂單.書店編號 IS NULL」。',
      checks: [
        { label: '使用 LEFT [OUTER] JOIN 訂單', regex: /LEFT\s+(OUTER\s+)?JOIN\s+(dbo\.)?訂單/i },
        { label: 'ON 條件正確使用點號 (.)', regex: /書店\.書店編號\s*=\s*訂單\.書店編號/i },
        { label: '使用 WHERE 訂單.書店編號 IS NULL', regex: /WHERE\s+訂單\.(書店編號|訂單編號)\s+IS\s+NULL/i }
      ]
    },
    {
      id: 'e08', ch: 'exam', difficulty: '進階',
      title: '【考古題 Part 2-6】女性經理薪資高於其他男性經理（> ANY vs > ALL 語意提醒）',
      prompt: '從【晴創資訊】找出「女性經理」的薪資會高於其他「男性經理」的薪資（任一位男性經理），顯示 姓名、部門、職稱 與 薪資。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出（> ANY，即高於最低薪男性經理 79000）：林雅婷 (研發部 經理 88000)。',
      skeleton: `SELECT 姓名, 部門, 職稱, 薪資\nFROM 圖書銷售.dbo.晴創資訊\nWHERE 職稱 = '經理' AND 性別 = '女'\n  AND 薪資 > _____ (\n      SELECT 薪資 FROM 圖書銷售.dbo.晴創資訊\n      WHERE 職稱 = '經理' AND 性別 = '男'\n  )`,
      hints: [
        '主查詢篩選 職稱 = \'經理\' AND 性別 = \'女\'，子查詢找出所有男性經理的薪資。',
        '必用關鍵字：WHERE 職稱 = \'經理\' AND 性別 = \'女\'、> ANY（或 > ALL 視題意）。',
        '注意：> ANY 等同於 > MIN（高於任一位）；> ALL 等同於 > MAX（高於所有男性經理）。'
      ],
      solution: `SELECT 姓名, 部門, 職稱, 薪資
FROM 圖書銷售.dbo.晴創資訊
WHERE 職稱 = '經理'
  AND 性別 = '女'
  AND 薪資 > ANY (
      SELECT 薪資
      FROM 圖書銷售.dbo.晴創資訊
      WHERE 職稱 = '經理' AND 性別 = '男'
  )`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔寫的是「>= ANY」，但題目說「高於」嚴格來說不含等號，應寫「> ANY」（等同 > MIN）；若老師出題意指「高於所有男性經理」，則應改用「> ALL」（等同 > MAX）！考試時請留意題目是「任一 (ANY)」還是「所有 (ALL)」以及是否含等號。',
      checks: [
        { label: '主查詢篩選女性經理', regex: /職稱\s*=\s*N?'經理'[\s\S]*性別\s*=\s*N?'女'/i },
        { label: '使用 > ANY / >= ANY / > ALL 搭配子查詢', regex: /薪資\s*>=?\s*(ANY|SOME|ALL)\s*\(/i },
        { label: '子查詢篩選男性經理薪資', regex: /SELECT\s+薪資[\s\S]*職稱\s*=\s*N?'經理'[\s\S]*性別\s*=\s*N?'男'/i }
      ]
    },
    {
      id: 'e09', ch: 'exam', difficulty: '進階',
      title: '【考古題 Part 2-7】非財務部員工薪資大於財務部所有員工（> MAX / > ALL）',
      prompt: '查詢【晴創資訊】財務部以外的不同部門的員工 姓名、部門 與 薪資，且該員工薪資至少必須大於財務部的任何一位員工薪資（即大於財務部最高薪）。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出（財務部最高薪為 72000）：林雅婷(88000)、陳志豪(82000)、王建國(79000)、張淑芬(76000)、周怡君(75000)。',
      skeleton: `SELECT 姓名, 部門, 薪資\nFROM 圖書銷售.dbo.晴創資訊\nWHERE 部門 _____ '財務部'\n  AND 薪資 > (SELECT _____(薪資) FROM 圖書銷售.dbo.晴創資訊 WHERE 部門 = '財務部')`,
      hints: [
        '排除財務部使用 WHERE 部門 <> \'財務部\'（或 !=）。',
        '「大於任何一位財務部員工」代表必須比財務部最高薪還高：> (SELECT MAX(薪資) ...) 或 > ALL (SELECT 薪資 ...)。',
        '切記不可漏掉不等於符號 <>！'
      ],
      solution: `SELECT 姓名, 部門, 薪資
FROM 圖書銷售.dbo.晴創資訊
WHERE 部門 <> '財務部'
  AND 薪資 > (SELECT MAX(薪資) FROM 圖書銷售.dbo.晴創資訊 WHERE 部門 = '財務部')`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔在排版時容易看漏不等於符號 <>（務必寫成 WHERE 部門 <> \'財務部\'）。另外「大於任何一位 (everyone)」語意等同於 > ALL（即 > MAX），不要誤寫成 > ANY（> MIN）！',
      checks: [
        { label: '排除財務部：WHERE 部門 <> \'財務部\'', regex: /部門\s*(<>|!=)\s*N?'財務部'/i },
        { label: '薪資大於財務部 MAX(薪資) 或 ALL(薪資)', regex: /薪資\s*>\s*(\(\s*SELECT\s+MAX\s*\(\s*薪資\s*\)|ALL\s*\(\s*SELECT\s+薪資)/i },
        { label: '子查詢篩選 WHERE 部門 = \'財務部\'', regex: /WHERE\s+部門\s*=\s*N?'財務部'/i }
      ]
    },
    {
      id: 'e10', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 2-8】查詢有下過訂單的台北市書店',
      prompt: '查詢有下過訂單的「台北市」書店（地址包含「台北市」），顯示不重複的 書店名稱 與 地址。',
      tables: ['訂單', '書店'],
      sampleIO: '預期輸出：誠品信義書店、金石堂汀州店、三民書局重南店（皆有訂單且在台北市）。',
      skeleton: `SELECT DISTINCT 書店.書店名稱, 書店.地址\nFROM dbo.訂單 訂單\nJOIN dbo.書店 書店 ON 訂單.書店編號 = 書店.書店編號\nWHERE 書店.地址 LIKE '_____'`,
      hints: [
        '以 INNER JOIN 串連 訂單 與 書店，並用 DISTINCT 去除同一書店下多筆訂單的重複列。',
        '必用關鍵字：SELECT DISTINCT、JOIN ... ON 訂單.書店編號 = 書店.書店編號、LIKE \'%台北市%\'。',
        '注意資料表與欄位之間必須使用點號「.」。'
      ],
      solution: `SELECT DISTINCT
    書店.書店名稱,
    書店.地址
FROM dbo.訂單 訂單
JOIN dbo.書店 書店 ON 訂單.書店編號 = 書店.書店編號
WHERE 書店.地址 LIKE '%台北市%'`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔解答中曾出現把「.」誤打成「,」或漏打點號的排版錯誤；上機時務必確認寫成「書店.地址 LIKE \'%台北市%\'」。',
      checks: [
        { label: '使用 SELECT DISTINCT 書店.書店名稱, 書店.地址', regex: /SELECT\s+DISTINCT[\s\S]*書店\.書店名稱[\s\S]*書店\.地址/i },
        { label: 'JOIN 訂單與書店 (ON 訂單.書店編號 = 書店.書店編號)', regex: /JOIN[\s\S]*ON\s+(訂單\.書店編號\s*=\s*書店\.書店編號|書店\.書店編號\s*=\s*訂單\.書店編號)/i },
        { label: '篩選 WHERE 書店.地址 LIKE \'%台北市%\'', regex: /WHERE\s+書店\.地址\s+LIKE\s+N?'%台北市%'/i }
      ]
    },
    {
      id: 'e11', ch: 'exam', difficulty: '基礎',
      title: '【考古題 Part 2-9】查詢 7、8、9、10 月壽星名單與生日',
      prompt: '查詢【晴創資訊】中，7、8、9、10 等四個月的壽星 姓名 與 出生日期，並依出生月份與日期由小到大排序。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出：吳宗憲(07-02)、林雅婷(07-15)、張淑芬(08-09)、李美玲(09-25)、周怡君(10-05)。',
      skeleton: `SELECT 姓名, 出生日期\nFROM 晴創資訊\nWHERE _____(出生日期) IN (7, 8, 9, 10)\nORDER BY _____(出生日期), _____(出生日期)`,
      hints: [
        '使用 MONTH(出生日期) 與 DAY(出生日期) 取出月份與日期。',
        '必用關鍵字：MONTH(出生日期) IN (7, 8, 9, 10)、ORDER BY MONTH(出生日期), DAY(出生日期)。',
        '若直接 ORDER BY 出生日期 會先比年份，無法依「生日月日」排序！'
      ],
      solution: `SELECT 姓名, 出生日期
FROM 晴創資訊
WHERE MONTH(出生日期) IN (7, 8, 9, 10)
ORDER BY MONTH(出生日期), DAY(出生日期)`,
      pitfalls: '直接 ORDER BY 出生日期 會依出生年份排序，排不出 7→8→9→10 月的壽星順序，必須用 MONTH() 與 DAY()。',
      checks: [
        { label: '使用 WHERE MONTH(出生日期) IN (7, 8, 9, 10)', regex: /WHERE\s+MONTH\s*\(\s*出生日期\s*\)\s+IN\s*\(\s*7\s*,\s*8\s*,\s*9\s*,\s*10\s*\)/i },
        { label: '依 MONTH(出生日期), DAY(出生日期) 排序', regex: /ORDER\s+BY\s+MONTH\s*\(\s*出生日期\s*\)\s*,\s*DAY\s*\(\s*出生日期\s*\)/i }
      ]
    },
    {
      id: 'e12', ch: 'exam', difficulty: '進階',
      title: '【考古題 Part 2-10】查詢加班時數最多的部門（TOP 1 WITH TIES）',
      prompt: '查詢【晴創資訊】中，總加班時數最多的部門，顯示 部門 與 總加班時數（SUM(加班時數) AS 總加班時數）。',
      tables: ['晴創資訊'],
      sampleIO: '預期輸出：研發部 (105 小時)。',
      skeleton: `SELECT TOP 1 WITH TIES 部門, SUM(加班時數) AS 總加班時數\nFROM 晴創資訊\nGROUP BY 部門\nORDER BY 總加班時數 _____`,
      hints: [
        '依 部門 分群計算 SUM(加班時數)，再依 總加班時數 DESC 排序並取 TOP 1。',
        '必用關鍵字：TOP 1 (建議加 WITH TIES)、SUM(加班時數) AS 總加班時數、GROUP BY 部門、ORDER BY 總加班時數 DESC。',
        '加上 WITH TIES 可避免兩個部門並列第一時漏掉其中一個！'
      ],
      solution: `SELECT TOP 1 WITH TIES
    部門,
    SUM(加班時數) AS 總加班時數
FROM 晴創資訊
GROUP BY 部門
ORDER BY 總加班時數 DESC`,
      pitfalls: '【原檔踩雷提醒】PDF 原檔寫的是「SELECT TOP 1」，實務上若剛好有兩個部門總加班時數「並列第一」，TOP 1 只會隨機顯示一個，改用「TOP 1 WITH TIES」更保險！',
      checks: [
        { label: '使用 TOP 1（或 TOP 1 WITH TIES）', regex: /SELECT\s+TOP\s+1(\s+WITH\s+TIES)?/i },
        { label: '計算 SUM(加班時數) AS 總加班時數', regex: /SUM\s*\(\s*加班時數\s*\)\s+(AS\s+)?總加班時數/i },
        { label: '使用 GROUP BY 部門', regex: /GROUP\s+BY\s+部門/i },
        { label: '依總加班時數 DESC 排序', regex: /ORDER\s+BY\s+(總加班時數|SUM\s*\(\s*加班時數\s*\))\s+DESC/i }
      ]
    }
  ]
};
