# Luyện viết chữ Hán (`/games/hanzi-write`)

Trò cho người Việt học tiếng Trung: đọc nghĩa tiếng Việt, nghe phát âm, rồi viết lại từng chữ Hán đúng thứ tự nét bằng chuột / cảm ứng / bút. Mỗi lượt 8 từ, mỗi từ tối đa 3★. Giao diện dùng chung với app (theo yêu cầu, không dùng phong cách riêng): màn cấu hình trong khung `Page` + `SettingsSection` + `Choice`, màn chơi trong `GameFrame` với các ô `Stat`, màn kết thúc là `GameOver` chung của mục Trò chơi.

Chạy thử: `npm.cmd run dev` rồi mở http://localhost:5173/games/hanzi-write.

## Cấu trúc mã

| Tệp | Vai trò |
| --- | --- |
| `src/games/HanziWrite.tsx` | Màn chính: ghép các phần, âm thanh, phím Esc, toàn màn hình |
| `src/games/hanzi-write/useGame.ts` | Máy trạng thái `setup → loading → playing ⇄ paused → word-result → finished`, chọn 8 từ, đồng hồ, tính sao, XP |
| `src/games/hanzi-write/WritingBoard.tsx` | Bọc HanziWriter: `quiz()` (chỉ nhận nét đúng thứ tự, `leniency` 1.1, `showHintAfterMisses: false`), `animateCharacter()` khi Bỏ qua / hết giờ, gợi ý nét + huy hiệu số nét |
| `src/games/hanzi-write/SetupCard.tsx` | Màn cấu hình: 5 tab nguồn, thu hẹp chủ đề, Độ khó / Đếm ngược / Hiện pinyin |
| `src/games/hanzi-write/parts.tsx` | `PromptCard`, `CharProgress`, `CountdownRing`, `Stars` |
| `src/games/hanzi-write/data.ts` | Nguồn từ, 27 chủ đề lớn |
| `src/games/hanzi-write/storage.ts` | localStorage: `hw_config`, `hw_xp`, `hw_streak`, `hw_weak`, `hw_muted` |
| `src/games/hanzi-write/hanzi-write.css` | Chỉ các hiệu ứng riêng (gợi ý nét, lật ô, đồng hồ rung, sao bay); màu và khung dùng lớp chung của app |

Màn kết thúc: `GameOver` với các ô Sao (x/24), XP nhận được, Chuỗi ngày, số từ 3★, số từ bỏ qua, tổng XP; từ < 2★ hoặc bỏ qua đứng đầu danh sách (tô đỏ); thêm nút "Ôn lại từ sai". Qua lượt (pháo giấy) khi đạt ≥ 50% số sao.

## Dữ liệu

- **Cấp HSK**: từ điển của app (`src/data/generated/vocabulary.json`, nhập từ Learn). Số trên nút là số từ thật có trong app; cấp chưa có dữ liệu (hiện tại HSK 7–9) bị khoá và ghi "chưa có". Khi từ điển có thêm cấp, nút tự mở.
- **Chủ đề**: 600 bài trong `public/games/topics.json`; mỗi bài được xếp vào 1 hoặc nhiều nhóm trong 27 chủ đề lớn bằng từ khoá trên tên bài (`TOPICS` trong `data.ts`). Dropdown "Thu hẹp theo chủ đề" lọc mọi nguồn khác theo cùng bảng này.
- **Bộ thủ**: 50 bộ thủ thường gặp (`radicals50.json`), lấy từ có chữ chứa bộ đó theo bảng thành phần `chars.json`.
- **Khoá học**: chọn giáo trình HSK 1–6 rồi chọn bài (600 bài chủ đề).
- **Bộ từ**: các bộ trong Sổ tay của người dùng.
- Chỉ lấy từ 1–4 chữ mà **mọi chữ đều có dữ liệu nét** (ưu tiên `public/strokes`, không có thì hanzi-writer-data trên CDN); từ thiếu dữ liệu bị loại.

## Luật chấm sao

- Mỗi từ bắt đầu 3★: mỗi lần Gợi ý nét −1★; có chữ sai ≥ 3 nét −1★; xong khi còn dưới 20% thời gian −1★; Bỏ qua / hết giờ = 0★. Luôn là số nguyên, tối thiểu 0.
- Thời gian mỗi từ: `max(20, 8 + 3 × tổng số nét)` giây. Còn ≤ 5 s vòng tròn đỏ và rung.
- Hết lượt: +5 XP mỗi sao, cập nhật chuỗi ngày; từ được < 2★ được ghi vào `hw_weak` và ưu tiên xuất hiện lại (tối đa 3 từ mỗi lượt).

## Phím

- **Esc**: tạm dừng / tiếp tục (lớp mờ che ô viết để không nhìn trước).
- Mọi nút đều dùng được bằng Tab + Enter.
