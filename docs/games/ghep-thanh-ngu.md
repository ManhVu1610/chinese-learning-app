# Ghép thành ngữ (`/games/idioms`)

Trò học thành ngữ 4 chữ (成语) kiểu xếp quân mạt chược nhiều tầng. Ngày 2026-12-03 người dùng yêu cầu bỏ tiêu đề phụ 汉字消消乐, nhãn "Xếp tầng · thành ngữ" và bảng xếp hạng, cho giao diện giống các trò có từ trước (Nối thẻ, Bắt sâu, Solitaire…): màn bắt đầu là `Page` + `SettingsSection` + `Choice`, màn chơi trong `GameFrame` + `Stat`, màn kết quả là `GameOver` (đều ở `src/games/shared.tsx`), chỉ dùng màu của app.

## Màn bắt đầu
- `Page` với tên và mô tả lấy từ `game.idioms.*` (locales/games.*.json).
- Hộp "Cách chơi" (4 dòng luật, hằng `RULES` trong Idioms.tsx).
- "Tuỳ chọn": `Choice` Độ khó Dễ / Thường / Khó, dòng "tầng · quân · khay · cao nhất" (`idioms_best`).
- Nút "Chơi tiếp bàn đang dở" nếu có ván lưu ở `idioms_current`; nút `btn-accent` "Bắt đầu · {độ khó}".
- Độ khó: Dễ 1 tầng · 8 quân · khay 3 (2 thành ngữ) · Thường 2 tầng · 16 quân · khay 5 (4) · Khó 3 tầng · 40 quân · khay 7 (10).

## Màn chơi (`GameFrame`)
- Thanh trên: tên trò, Stat số hàng đã xong, Stat đồng hồ (dừng khi tab ẩn), nút tắt tiếng, nút thoát (về màn bắt đầu, ván vẫn lưu để chơi tiếp).
- Thanh tiến độ chia đoạn theo tầng (màu sage) + "Tầng x/y".
- Bàn là hộp `box` nền giấy: hàng đang chơi (quân lớn), hàng kế (quân nhỏ, ô khuyết "?" mờ), các hàng sâu là quân úp mặt màu sage xếp chồng lấp ló. Ô sáng nền sand, "?" màu brick, nhấp nháy viền (tắt khi giảm chuyển động).
- Khay nền sand: N quân, luôn có chữ đúng, phím 1–7; trên điện thoại ghim ở cuối màn hình.
- Đúng: chữ bay vào ô. Sai: quân rung, banner apricot "Chưa đúng…". Xong hàng: pháo giấy nhẹ, banner sage "Chính xác!" + pinyin + nghĩa, đọc thành ngữ.
- Nút Gợi ý (2 lần/ván): điền giúp cả hàng, hàng đó 0 điểm.

## Màn kết quả (`GameOver`)
Ô số: Điểm, Thành ngữ, Thưởng thời gian, Thời gian, Lần chọn sai (−điểm bị trừ), Cao nhất theo độ khó. Danh sách thành ngữ của bàn (hàng sai hoặc dùng gợi ý lên đầu, tô đỏ), nút Chơi lại / Đổi cài đặt / Trò khác.

## Điểm (`idiomsEngine.ts`)
- Điểm tối đa của hàng i (1-based) trong n hàng: `700 × i / (1+2+…+n)`.
- Mỗi lần sai trừ 10% điểm tối đa của chính hàng đó; sàn 10%. Dùng gợi ý: 0 điểm.
- Thưởng thời gian: `300 × e^(−t / (21,25 s × n))`. Tổng tối đa 1000.

## Dựng bàn
- Seed ngẫu nhiên mỗi ván (mulberry32). Dễ ưu tiên thành ngữ HSK 6, Thường trộn, Khó lấy cả kho.
- Ô khuyết: hàng đầu 1 ô, hàng cuối 3 ô, ở giữa tăng dần; vị trí và thứ tự sáng ngẫu nhiên.
- Khay: chữ đúng + chữ nhiễu từ các thành ngữ khác, không trùng chữ đúng, xáo vị trí.
- `idiomsEngine.ts` vẫn còn hàm bảng xếp hạng (`board`, `submit`) nhưng giao diện không dùng nữa.

## Dữ liệu
`data-src/idioms/idioms.tsv` → `npm run idioms` (`scripts/build-idioms.mjs`) → `public/games/idioms.json` `{ id, chars, pinyin, vi, level }`: 254 thành ngữ.

## Kiểm tra
Bản build + `vite preview`: màn bắt đầu theo khung chung; chơi hết bàn Dễ với 1 lần sai → 923 điểm (thành ngữ 677, thưởng +246), màn GameOver hiện đủ ô số và 2 thành ngữ.
