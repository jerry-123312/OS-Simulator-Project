# Operating System Lab｜作業系統互動模擬器

用 HTML、CSS 和原生 JavaScript 做的五個作業系統模擬器。可以自己輸入資料，一步一步看排程、同步和記憶體管理怎麼運作。

**GitHub Pages 網址：** `https://jerry-123312.github.io/OS-Simulator-Project/`

不需要後端或資料庫，也沒有引用外部 JavaScript 套件。Node.js 只用來跑測試。

## 1. 專題介紹

作業要求的三個主題是 CPU 排程、程序同步和頁面置換，我另外加了銀行家演算法和連續記憶體配置。畫面會顯示每一步的狀態和原因，不只給最後的數字。

## 2. 已實作功能

### Task 1：CPU 排程
- 可新增、刪除 Process，設定 Arrival Time、Burst Time、Priority 和 MLQ 佇列。
- 演算法有 FCFS、SJF（非搶先）、RR（可調 Time Quantum）、Priority（非搶先，數字越小越優先）、MLQ 和 MLFQ。
- MLQ 分三層：Q1 用 RR q，Q2 用 RR 2q，Q3 用 FCFS。高層會搶先低層。
- MLFQ 分三層，時間片依序是 q、2q、4q。新程序從 Q1 開始，用完時間片就降一層。
- 顯示 Gantt Chart、Ready Queue、排程原因、Waiting Time、Turnaround Time 和 CPU 使用率，並比較六種演算法的結果。

### Task 2：程序同步
- 兩個 Thread 共用 counter，可手動選誰執行 LOAD、ADD、STORE，畫面顯示共享值和暫存值。
- 無鎖模式可以重現 Lost Update。Mutex 模式下，拿不到鎖的 Thread 會進等待佇列。
- Producer–Consumer 用 empty、full、mutex 三個 semaphore。
- Deadlock 實驗可切換兩個 Thread 的拿鎖順序。

### Task 3：頁面置換
- 自訂 Reference String 和 Frame 數量。
- 演算法有 FIFO、LRU、Clock 和 Optimal，顯示每一步的 Frame、Hit／Fault 和被換掉的頁面。
- 可搜尋 FIFO 與 LRU 結果不同的案例，也可比較不同 Frame 數量，觀察 Belady's Anomaly。

### Task 4：銀行家演算法
- 輸入 Available、Allocation、Max，算出 Need 並找 Safe Sequence。
- 可測試某個 Process 的 Request 能不能核准。

### Task 5：連續記憶體配置
- 用同一組區塊和 Process 比較 First Fit、Best Fit、Worst Fit。
- 配置失敗時會標示是外部碎裂還是總空間不足。這個模擬沒有做記憶體釋放。

## 3. 操作方式

從首頁點進任一模組，用預設範例或輸入自己的資料，按執行後可以逐步看或自動播放。頁面上方可回首頁。

## 4. 創意設計

- 排程的每一步都寫出為什麼選這個程序。
- 鎖目前在誰手上、誰在排隊，都直接畫在畫面上。
- Semaphore 和 Deadlock 實驗讓使用者自己製造「卡住」的情況，再看怎麼解開。
- 作業範圍以外，多做了銀行家演算法和記憶體配置兩個模組。

## 5. 測試紀錄

在專案根目錄執行 `node tests/test.js`。除了下表的案例，也用 250 組隨機輸入檢查排程和頁面置換的基本性質。

下表結果由自動測試和 AI（Claude）以無頭瀏覽器操作取得。

| 編號 | 任務與參數 | 預期結果 | 實際結果 |
|---|---|---|---|
| T1-1 | P1(AT=0,BT=5)、P2(1,3)、P3(2,8)、P4(3,6)，FCFS | 平均 Waiting Time = 5.75 | 5.75，符合 |
| T1-2 | 同上，SJF 非搶先 | 順序 P1→P2→P4→P3；平均 Waiting Time = 5.25 | P1→P2→P4→P3，5.25，符合 |
| T1-3 | P1(AT=2,BT=3)、P2(8,2)，FCFS | 時間 0–2 為 CPU Idle | 0–2 顯示 IDLE，符合 |
| T1-4 | P1(0,5,Q2)、P2(1,3,Q1)、P3(2,8,Q3)、P4(3,6,Q2)，MLQ，q=2 | P2 抵達即搶先；平均 Waiting Time = 5.00 | 5.00，符合 |
| T1-5 | 三個 Process 同時抵達，Priority 分別 3、1、2 | 執行順序 P2→P3→P1 | P2→P3→P1，符合 |
| T1-6 | P1(0,5)、P2(1,3)、P3(2,8)、P4(3,6)，MLFQ，q=2 | 完成時間 11、12、22、20；平均 Waiting Time = 9.25 | 11、12、22、20，9.25，符合 |
| T2-1 | No Lock，順序 1 2 1 2 1 2 | 最後 counter = 1，重現 Lost Update | counter = 1，符合 |
| T2-2 | Mutex，自動正確同步 | 兩個 Thread 完成後 counter = 2 | counter = 2，符合 |
| T2-3 | Producer 放入 4 個項目後再放入第 5 個 | Buffer 長度維持 4，Producer 進入 empty 等待佇列 | Buffer 維持 4 個，Producer 等待 empty，符合 |
| T2-4 | 空 Buffer 執行 Consumer | Consumer 進入 full 等待佇列 | Consumer 等待 full，符合 |
| T2-5 | Deadlock，相反順序交錯取得兩把鎖 | 兩個 Thread 都進入等待，形成循環等待 | 顯示 Deadlock 循環等待，符合 |
| T2-6 | Deadlock，相同順序交錯執行 | 兩個 Thread 都完成，不形成死結 | 兩個 Thread 都完成，符合 |
| T3-1 | `7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1`，3 Frames | FIFO = 15 Fault；LRU = 12 Fault | FIFO 15、LRU 12，符合 |
| T3-2 | `1 2 3 4 1 2 5 1 2 3 4 5`，FIFO | 3 Frames = 9 Fault；4 Frames = 10 Fault | 3 Frames 9、4 Frames 10，符合 |
| T3-3 | 教科書序列，3 Frames，Clock | 14 Page Fault | 14 Fault，符合 |
| T3-4 | 教科書序列，3 Frames，Optimal | 9 Page Fault | 9 Fault，符合 |
| T4-1 | 經典 Banker 案例，Available=(3,3,2) | 存在安全序列 P1→P3→P4→P0→P2 | P1→P3→P4→P0→P2，符合 |
| T5-1 | 區塊 100,500,200,300,600；Process 212,417,112,426 | 三種策略均輸出配置結果且資源總量守恆 | First Fit 3 個、Best Fit 4 個、Worst Fit 3 個成功，符合 |

## 6. AI 使用說明

- **使用工具：** Claude、ChatGPT
- **用途：** Claude 協助撰寫和修改程式（包含等待佇列、Semaphore、Deadlock 實驗和 MLQ 的修正）、設計測試案例、實測和整理 README。ChatGPT 協助檢查並提供修改建議。
- **自行修改：**
  - 對照作業規格，決定專案的修改方向。
  - 選定在 Task 2 加入鎖持有者動畫與等待佇列、Semaphore 版 Producer–Consumer，以及 Deadlock 實驗。
  - 依課程教過的排程演算法調整 Task 1：FCFS、SJF、RR、Priority、MLQ、MLFQ。
  - 加入 Banker's Algorithm 與記憶體配置模組，並將模組整理為五個。
  - 自行將專案分次上傳 GitHub，並設定 GitHub Pages。
- **自行驗證：** 在 GitHub Pages 上逐一操作五個模組：
  - 首頁：五個模組入口與返回首頁連結正常。
  - Task 1：六種排程可執行並顯示 Gantt Chart；基本範例的平均等待時間為 FCFS 5.75、SJF 5.25、RR（q=2）9.75、Priority 5.25、MLQ（q=2）5.00、MLFQ（q=2）9.25。
  - Task 2：無鎖時 counter = 1，Mutex 時 counter = 2；Semaphore 的阻塞與喚醒、Deadlock 的兩種拿鎖順序結果正確。
  - Task 3：Reference String 為 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1、3 Frames 時，FIFO 15、LRU 12、Clock 14、Optimal 9 次 Page Fault。
  - Task 4：預設安全範例的 Safe Sequence 為 P1→P3→P4→P0→P2；P1 請求 1 0 0 可立即核准；不安全範例顯示 Unsafe State。
  - Task 5：預設資料下 First Fit 成功 3 個、Best Fit 4 個、Worst Fit 3 個；First Fit 與 Worst Fit 配置失敗的程序標示為外部碎裂。

## 7. 參考資料

- 課程作業說明《OS 彈性學習：GitHub 創意模擬器》
- NITK OS Simulator v2：https://rvbilimagga.github.io/OS-simulator-v2/
- 原始碼庫：https://github.com/RVBilimagga/OS-simulator-v2

NITK 的作品只用來參考功能和介面，沒有直接複製。
