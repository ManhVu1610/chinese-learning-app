# Chọn thanh điệu (`/games/tones`)

Trò luyện phân biệt thanh điệu, trong mục Trò chơi của app. Bản đầu là trang HTML riêng (thư mục `Practice/chon-thanh-dieu/`, giao diện tranh thuỷ mặc + rồng); theo yêu cầu "đồng bộ với app" trò được viết lại bằng React trong app, dùng khung chung của các trò khác (cài đặt lấy từ HSK / Sổ tay, thanh chỉ số, màn kết quả), thẻ viền đậm, màu pastel, font Kai. Thư mục HTML riêng được giữ nguyên, không còn dùng trong app.

## Cách chơi

1. **Cài đặt** (`GameSetup`): chọn nguồn từ (các cấp HSK, các bộ trong Sổ tay), tốc độ (Chậm / Vừa / Nhanh) và số chữ mỗi ván (10, 15, 20; mặc định 15). Lưu ở `game_tones_speed`, `game_tones_count`.
2. Chữ Hán rơi nối đuôi nhau trong sân (tối đa 3 chữ cùng lúc). Mỗi thẻ ghi chữ Hán và nghĩa tiếng Việt nhỏ.
3. Chữ **thấp nhất** là mục tiêu: viền vàng, vòng ngắm nét đứt nhấp nháy, đường chấm vàng nối tới **bệ phóng** (biểu tượng tên lửa) ở vạch dưới; bệ phóng tự trượt ngang theo mục tiêu.
4. Bên dưới sân có 3 nút đáp án pinyin **cùng âm, chỉ khác thanh điệu**; chọn bằng chuột hoặc phím **1, 2, 3**. Nút đổi theo mục tiêu hiện tại.
5. **Đúng**: bệ phóng bắn viên đạn lên, chữ nổ (vòng sáng + tia lấp lánh), đọc chữ Hán, cộng điểm, combo tăng.
6. **Sai**: mất 1 tim, combo về 0; tại chỗ chữ hiện ✕ đỏ, pinyin đúng và "Đúng là: nghĩa" rồi mờ dần.
7. **Chữ chạm vạch đỏ**: mất 1 tim, combo về 0; hiện 💔, pinyin đúng và nghĩa.
8. 5 tim. Hết tim hoặc hết chữ thì sang màn kết quả chung (điểm, số chữ bắn trúng, chuỗi dài nhất, danh sách từ trong ván với nút đọc, từ chưa bắn trúng lên đầu). Tạm dừng: nút ⏸ hoặc phím P / Esc.

## Điểm

`BASE_POINTS + COMBO_BONUS × (combo − 1)` = 40, 50, 60… (hằng số đầu tệp `src/games/Tones.tsx`).

## Logic

- Thời gian rơi tới vạch đỏ (`FALL_MS`): Chậm 13 s, Vừa 9 s, Nhanh 6 s. Chữ mới được thả khi chữ trước đã rơi 34% chiều cao sân (`SPAWN_SPACING`), tối đa 3 chữ (`MAX_ON_SCREEN`).
- **Tách âm tiết**: `splitPinyin` (src/data/lookup.ts) theo số chữ Hán, vd 谢谢 xièxie → xiè · xie. Từ không tách được bị lọc khỏi nguồn.
- **Thanh điệu**: `parseSyllable` nhận thanh từ dấu (ā á ǎ à …, ǖ ǘ ǚ ǜ; không dấu = thanh nhẹ), bỏ dấu lấy âm gốc; `applyTone` đặt dấu theo quy tắc a > o > e, còn lại (iu, ui) đặt ở nguyên âm sau, giữ chữ hoa.
- **Đáp án sai** (`makeOptions`): đổi thanh của một hoặc vài âm tiết sang thanh khác (thanh nhẹ chỉ cho âm tiết không đứng đầu), không trùng nhau, không trùng đáp án đúng; xáo vị trí.
- Vòng lặp `requestAnimationFrame` với delta time, trạng thái ván trong `useRef`, vẽ lại bằng React mỗi khung.
- Âm thanh: `gameSfx.whoosh` (bắn), `gameSfx.pop` + `playCorrect` (nổ), `gameSfx.slot` (lên combo), `playWrong` (sai / chạm vạch); kèn thắng / nốt buồn ở màn kết quả. Tắt bằng công tắc âm báo chung của app.

## Tệp

- `src/games/Tones.tsx`; `src/games/registry.ts` (`tones`, biểu tượng AudioLines); `src/pages/Games.tsx` (route).
- Chữ: `game.tones.*` trong `src/locales/games.vi.json` / `games.en.json`.

## Kiểm tra

Chrome không giao diện: máy tính 1280 px và điện thoại 390 px; bắt đầu từ HSK 1, chữ rơi và vòng ngắm đúng chữ thấp nhất, đáp án như "méi guán xi | měi guān xi | méi guān xi"; chọn sai hiện ✕ + pinyin đúng; chơi tới hết tim thì sang màn kết quả (40 điểm, 1/15, ×1). Trên điện thoại sân thấp hơn (46vh) để 3 nút đáp án không bị thanh điều hướng dưới che.
