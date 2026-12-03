# Tìm chữ trong chữ

Chữ gốc hiện mờ; người chơi chạm hoặc kéo qua các nét để ghép thành những chữ ẩn bên trong rồi bấm **Kiểm tra**. Đường dẫn: `/games/word-search`.

Giao diện theo khung chung của các trò (Page + SettingsSection + Choice khi cài đặt, GameFrame + Stat khi chơi, GameOver khi kết thúc). Ngày 2026-12-03 đã bỏ tên phụ 字中找字, nút chia sẻ, bảng xếp hạng và các chế độ Xếp hạng / Hôm nay theo yêu cầu.

## Cách chơi

1. **Độ khó**: Dễ tìm 3 chữ, Thường 5, Khó 7. **Số màn**: 1, 3 hoặc 5.
2. Chạm một nét để chọn (màu nhấn của app, viền mực), chạm lại để bỏ; kéo qua nhiều nét để chọn liền (kéo bắt đầu từ nét đã chọn thì bỏ chọn). Bàn phím: Tab tới từng nét, Enter/Space để chọn.
3. **Kiểm tra**: khớp bất kỳ chữ ẩn nào (không chỉ N chữ mục tiêu). Mọi chữ thật đều được tính, kể cả 一 và 乙, trừ chính chữ gốc. Sai: báo và rung ô chữ. Trùng: "Chữ này bạn đã tìm rồi".
4. **Trợ giúp**: hiện chữ ẩn đơn giản nhất chưa tìm, kèm pinyin. Chữ này điền vào ô (biểu tượng bóng đèn) nhưng **0 điểm**.
5. Tìm đủ N chữ thì tự hết màn; hoặc **Kết thúc màn** (hỏi lại). Hết màn hiện tất cả chữ ẩn (chữ chưa tìm tô vàng, ghi "chưa tìm ra"), rồi **Màn tiếp theo** / **Xem kết quả**.
6. Màn kết quả chung: điểm, số chữ tự tìm, thời gian, lần sai, trợ giúp, điểm cao nhất (lưu theo độ khó + số màn), và danh sách chữ ẩn (chữ chưa tìm hoặc nhờ trợ giúp đưa lên đầu).

## Điểm

- Điểm tìm chữ: `round(700 × k / N)`, k là số chữ **tự tìm** (không tính trợ giúp).
- Thưởng thời gian: `round(300 × max(0, 1 − giây/180) × k / N)`, giảm tuyến tính trong 3 phút.
- Mỗi màn tối đa 1000 điểm; điểm ván là tổng các màn.

## Dữ liệu (`public/games/find-char.json`)

```json
{
  "puzzles": { "勉": [9, [["免", [[0,1,2,3,4,5,6]]], ["口", [[2,3,4]]], ["力", [[7,8]]], ["一", [[4]]]], 1] },
  "info": { "口": ["kǒu", "KHẨU", "miệng"] }
}
```

- `puzzles[chữ gốc] = [số nét, [[chữ ẩn, strokeSets], …], 1 nếu chữ thông dụng (có trong từ vựng HSK)]`. Mỗi `strokeSets` là danh sách các cách chọn nét (chỉ số nét, đếm từ 0) tạo ra chữ đó; một chữ xuất hiện 2 lần (vd 口 trong 品) có nhiều bộ.
- `info[chữ] = [pinyin, Hán Việt, nghĩa]`.
- Nét vẽ lấy từ `src/lib/strokes.ts` (`public/strokes/*.json`, dự phòng CDN hanzi-writer-data), toạ độ Make Me a Hanzi (khung 1024, lật trục y quanh 900).
- Hiện có 5.403 chữ gốc (2.362 chữ thông dụng). Dễ lấy chữ 5–10 nét, Thường 6–14, Khó từ 10 nét, ưu tiên chữ thông dụng; chữ gốc phải có ít nhất N chữ ẩn.

### Tạo lại dữ liệu

```
npm.cmd run find-char
```

Script `scripts/build-find-char.mjs` đọc (chỉ đọc) thư mục Learn `assets/data`: `hanzi_strokes.db`, `cjk_decomposition.json`, bộ đố `find_character/` và từ vựng (để lấy Hán Việt). Các bước: tách nét theo cây phân tách và so hình; tìm thêm lần xuất hiện thứ 2–3 của cùng một chữ; thêm 一 (mỗi nét ngang) và 乙 (nét gập khớp hình 乙); gộp các bộ đố của Learn.

**Thêm chữ gốc thủ công**: thêm một mục vào `puzzles` theo đúng định dạng trên (chỉ số nét theo thứ tự nét của chữ gốc) và thông tin vào `info`.

## Tệp

- `src/games/FindChar.tsx` – giao diện và luật chơi.
- `src/games/findCharData.ts` – tải dữ liệu, chọn chữ, tính điểm, so hình.
- `src/games/find-char/fc.css` – riêng cho ô chữ (chạm, rung, nảy).
- localStorage: `game_fc_lvl`, `game_fc_rounds`, `game_fc_best`.
