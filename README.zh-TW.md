# Variloom

用一句話做出一整牆的設計，挑兩張標星，就能混合你喜歡的特徵，繁殖出下一代。[English](README.md)

工具免費，MIT 授權。沒有 Codex 也能先試，會在你的電腦上畫幾何色塊，讓你走完整個流程。用 Codex 生真圖時，提示詞會送到 Codex，並使用你的方案額度。

![四十片風格一致的台灣老磁磚](docs/hero.jpg)

四十片磁磚出自[同一張配方](examples/tiles.json)，用 `--source codex` 產生。釉色和光線一致，花紋沒有重複。

| 一句話 | 一面牆 | 挑兩張 | 下一代 |
| --- | --- | --- | --- |
| 「香水瓶，8 張」 | 一起看瓶身、玻璃與瓶蓋 | 挑兩款輪廓不同的琥珀色霧面瓶 | 保留霧面琥珀色，重新搭配瓶身與瓶蓋 |

## 從 GitHub 執行

先裝好 Node.js 20 以上和 Git，再到你想存檔的資料夾打開終端機。在 Windows，可以在檔案總管的網址列輸入 `cmd` 再按 Enter。Variloom 尚未發布到 npm。

```sh
npx github:ppcvote/variloom
```

1. 看到「你想要一整牆的什麼？」時，輸入 `香水瓶，8 張`。沒寫張數就預設 12 張。配方會存到本機。若偵測到你已登入 Codex，先看待產生的張數和方案額度提醒，輸入 `y` 才會送出提示詞。按 Enter 或未偵測到登入時，會用 mock 在本機畫幾何色塊，讓你先試流程。想生真圖，要先自己裝好並登入 Codex CLI。
2. 打開終端機列出的 `out/<批次>/board.html`。`<批次>` 是自動取的資料夾名，用檔案總管找到檔案，點兩下就會在瀏覽器打開。點圖放大，用 ← 和 → 切換篩選後的圖片，按 Esc 返回。按圖片上的 ☆ 標星，至少挑兩張。只要瀏覽器允許本機儲存，重新整理同一批看板就會保留星選。

![在第一代看板選兩張圖](docs/gen1.jpg)

這張是用 Codex 生的磁磚。用 mock 時，你看到的會是幾何色塊。

3. 按「複製繁殖指令」，回到 `out/` 所在的資料夾，在終端機貼上，按 Enter。指令已包含星選編號，會寫出 `next.json`。如果說檔案已經存在，在指令最後加上 `--out another.json`，下面那行也改用這個檔名。接著執行下面這行。已經登入 Codex 的，可以把 `mock` 改成 `codex` 生真圖，再確認張數。

```sh
npx github:ppcvote/variloom run next.json --source mock
```

4. 第二代會存成另一個看板。照終端機新列出的路徑打開，重新整理第一代的頁面不會出現。每張圖下方都會列出親代縮圖和編號。展開「特徵與提示詞」就能追溯每個特徵的來源。

![第二代作品與親代縮圖](docs/gen2.jpg)
![從一句話到第二代的操作示範](docs/demo.gif)

看板把圖片和提示詞都放進單一 HTML，可以單獨離線開啟。分享前請先確認內容。續跑或繁殖時仍需要原始檔案和批次紀錄。

## 下一代會留下什麼

所有入選圖都用同一種配色，下一代就會保留它。瓶身等有分歧的軸會從入選值混搭。一張圖最多突變一個有分歧的軸，從原配方挑一個親代都沒用過的值。目標約每百張有十五張突變，有候選值時按比例向上取整。小家族可能只剩突變可選。

展開「特徵與提示詞」可以看家譜。每個特徵旁有來源編號，✦ 代表突變。一張圖可以有多個親代。繁殖會沿用限制、排除和親代完全相同的組合。組合不夠時，這一批的張數會變少。試著挑幾張在不同軸上有差異的圖。要再繁殖一代，在新看板再按「複製繁殖指令」。也可以按「匯出星選」備份，把最新的 `stars.json` 放在與 `out/` 同一層，執行 `npx github:ppcvote/variloom breed stars.json --out third.json`。這個流程混合的是提示詞裡的特徵，實際畫面由生圖工具決定。

## 更多作品牆

![十二座紙雕城市](docs/skyline.jpg)

[紙雕城市](examples/skyline.json)，12 張。

![十六隻有工作的貓](docs/cats.jpg)

[貓咪職業圖鑑](examples/cats.json)，16 張。這裡每一張都是工具直接產出，沒有挑過。

## 指令

以下指令的 `variloom` 可以換成 `npx github:ppcvote/variloom`。你也可以在專案內用 `npm link` 建立 `variloom` 指令，也可以直接把以下的 `variloom` 換成 `node bin/variloom.js`。請在可信任的資料夾操作。專案檔案使用相對路徑，正斜線和反斜線都能用。建立配方時不會蓋掉舊檔。

| 指令 | 用途 |
| --- | --- |
| `variloom doctor [--port 8188]` | 檢查 Node 版本、Codex CLI 是否已安裝，以及本機 ComfyUI 是否開啟。檢查時不生圖。 |
| `variloom new "海岸郵票，24 張" [--out recipe.json] [--offline]` | 請已安裝的 Codex CLI 建議風格與軸，找不到才試 Claude Code。主題可能送到對應服務並使用額度。沒有可用的回應就改問你固定風格與額外圖案。`--offline` 直接用本機範本，非互動模式採預設值。 |
| `variloom run [recipe.json] [--source mock] [--jobs 2] [--retries 1]` | 同時跑 1 到 32 個工作，每個工作當次可重試 0 到 5 次。多張或使用真實來源都會先問你。`--yes` 代表你已確認這一批。 |
| `variloom run examples/tiles.json --dry` | 只列出待跑的提示詞、種子和預估張數。記得選擇打算使用的來源，才能看到該批次的進度。 |
| `variloom breed stars.json [--count 張數] [--seed 種子] [--out next.json]` | 產生下一代配方。預設沿用張數並將種子加一。 |
| `variloom breed --batch ID --picks "0001,0002"` | 用看板複製的批次與星選編號繁殖，可加上同樣的選項。檔名重複時加上 `--out another.json`，再用新檔名執行。 |

每張完成後，程式會記錄在 `manifest.json`。額度不足就停止派新工作，已送出的工作仍可能完成。你可以先看部分完成的看板。用相同指令續跑時，會檢查圖檔與摘要，只補缺少、損壞或失敗的工作。更改配方、來源、工作流或來源設定可能開始另一批。請勿同時啟動兩次同批工作。若中斷發生在圖檔存好之前，請先到來源確認是否已扣額度。

## 配方

輸入[活字海報](examples/letterpress.json)試字陣和套色、[香水瓶](examples/perfume.json)試瓶身和光影，或用[登山徽章](examples/badges.json)搭配山景和繡框。你也可以把 JSON 下載到工作資料夾，直接修改配方。另有[台灣老磁磚](examples/tiles.json)、[紙雕城市天際線](examples/skyline.json)與[貓咪職業圖鑑](examples/cats.json)。

還有八張可以直接拿去改，目前只用 `--dry` 檢查過格式，還沒用真的生圖工具跑過：[麵包店菜單插圖](examples/bakery-menu-drawings.json)、[手拉坏茶杯](examples/ceramic-tea-cups.json)、[葉片圖卡](examples/botanical-leaf-cards.json)、[2027 羊年窗花](examples/lny-2027-window-cutouts.json)是中文，[咖啡袋貼紙](examples/coffee-bag-stickers.json)、[礦物標本](examples/mineral-specimens-grid.json)、[動詞圖卡](examples/everyday-verb-flashcards.json)、[情人節封蠟](examples/valentines-wax-seals.json)是英文。

```json
{
  "topic": "種子圖書館標籤",
  "style": "{{print 赭褐}}。正面視角，素色背景。",
  "count": 3,
  "seed": 17,
  "fragments": {
    "ink": { "params": ["tone"], "text": "{{$tone}}油墨" },
    "print": { "params": ["color"], "text": "木刻版畫，{{ink $color}}" }
  },
  "axes": {
    "植物": ["亞麻", {"value": "罌粟", "weight": 2}],
    "外框": ["橢圓", "長方形"]
  },
  "exclude": [{"植物": "亞麻", "外框": "橢圓"}]
}
```

- `topic` 和 `style` 固定不變。`axes` 有 1 到 12 個軸，每軸有 1 到 128 個展開後相異的值。軸名以文字或底線開頭，也可以包含數字和連字號。`seed` 是整數，`count` 是 1 到 1000。
- `fragments` 裡每個片段有 `params` 和 `text`。用 `{{print 赭褐}}` 傳入參數，多個參數用空白分隔。`{{$tone}}` 插入參數，`{{ink $color}}` 傳給另一個片段。軸值也能用片段。
- `exclude` 每個物件列出一組不能同時出現的值，請填展開前的原文。軸值可以寫成 `{"value":"罌粟","weight":2}`。權重預設為 1，必須大於 0 且不超過 1000。
- 選圖時會優先涵蓋沒出現的值，再考慮新配對與權重。組合太多就用固定種子抽一批候選，無法保證涵蓋所有值或精確比例。同版本、配方和種子能重現提示詞與工作種子。實際生圖可能不同。
- `family` 由繁殖指令寫入。配方無法指定執行指令、生圖來源或輸出位置。使用別人分享的配方時，請先用 `--dry` 讀過提示詞。

## 接上自己的工具

**Codex 已用真實帳號驗證。**在 Windows 搭配 `codex-cli 0.180.0` 執行 `--source codex`，四批分別為 8、6、6、6 張，全數完成。當時同時跑 2 到 3 個工作，每批約 2 到 3 分鐘。挑兩張繁殖第二代也成功，親代標示正確。這是當次實測結果，時間與額度用量可能不同。

**ComfyUI 與 command 尚未連接實際生圖工具驗證。**先準備 `count` 為 1 的配方，用 `--jobs 1 --retries 0 --dry` 預覽。確認後移除 `--dry`。各工具有自己的權限、儲存位置與收費方式。

**Codex** 用 `--source codex`。程式啟動你已登入的 `codex app-server`，要求唯讀工作階段並停用 shell 工具。請確認你信任已啟用的擴充功能。Variloom 不讀登入檔，只接收內建生圖工具的 `imageGeneration` 完成事件，取出影像資料或相符的本機 `savedPath`。只有文字、遠端檔案識別碼或不相容的回應時會停下來。[官方協定](https://developers.openai.com/codex/app-server/)與[事件型別](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/ImageGenerationItem.ts)可供核對。

**ComfyUI 與 command** 只從你的使用者家目錄讀取個人設定 `.variloom.json`。請自行建立，只填你要用的區塊。下面的節點與路徑要換成你自己的。請勿安裝來路不明的設定、工作流或執行檔。

```json
{
  "command": { "file": "C:/tools/render.exe", "args": ["--png"] },
  "comfyui": {
    "port": 8188,
    "workflow": "workflow.json",
    "prompt": ["6", "text"],
    "seed": ["3", "seed"],
    "output": "9"
  }
}
```

**ComfyUI** 用 `--source comfyui`。把可信任的 API 格式工作流放進專案，每次產生一張。用「節點編號、輸入欄名」設定提示詞與選填的種子，再指定輸出節點。程式只連 127.0.0.1，送出工作、查進度、取回指定節點第一張圖。工作流本身可能另存圖片或執行其他操作。可查閱 [ComfyUI 本機 API](https://docs.comfy.org/development/comfyui-server/comms_routes)。

**command** 用 `--source command`。提供執行檔絕對路徑與固定參數。工具從標準輸入讀取 UTF-8 純文字提示詞，標準輸出只寫一張 PNG、JPEG 或 WebP，診斷訊息寫到標準錯誤。結束碼 75 表示暫停。程式不經 shell 拼接參數。

## 開發

請參閱[貢獻指南](CONTRIBUTING.md)與[版本紀錄](CHANGELOG.md)。執行 `npm test`。執行和測試都不需要額外套件。[MIT 授權](LICENSE)

想用對話或語音操作，請把[技能檔](skill/SKILL.md)複製到 [Codex](https://developers.openai.com/codex/skills/) 的 `.agents/skills/variloom/SKILL.md` 或 [Claude Code](https://code.claude.com/docs/en/skills) 的 `.claude/skills/variloom/SKILL.md`。試著說「用 Variloom 做 24 張紙雕城市，保留夕陽光，先看色塊」。
