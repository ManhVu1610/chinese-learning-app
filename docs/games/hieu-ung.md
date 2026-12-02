# Hiệu ứng chuyển động của mục Trò chơi

Thêm ngày 2026-11-29 theo yêu cầu "làm hiệu ứng animation cho sinh động, không cứng nhắc". Toàn bộ keyframe nằm trong `src/games/games.css` (tách khỏi `index.css` của cả app; được import ở `src/games/shared.tsx` và `src/pages/Games.tsx`). Máy bật "giảm chuyển động" thì `index.css` đã tắt mọi animation.

## Bộ hiệu ứng dùng chung

| Lớp CSS | Dùng để |
| --- | --- |
| `g-card-in` | thẻ xuất hiện: rơi xuống, hơi nghiêng, nảy nhẹ (chia bài, thẻ đặt sang chỗ mới, lá sen lúc chia ao) |
| `g-flip-in` | lật thẻ quanh trục dọc (thẻ úp vừa lật ngửa) |
| `g-slide-in` | thẻ trượt từ chồng bài sang bài lật khi rút |
| `g-pop` | nảy một nhịp khi một con số đổi (điểm, số lượt, bộ đếm ô đích) |
| `g-fade-up` | hiện dần từ dưới lên, có độ trễ lần lượt (danh sách trò, danh sách màn, ô kết quả) |
| `g-bounce-in` | bật mạnh (biểu tượng thắng / thua, ô chữ ẩn vừa tìm được) |
| `g-ring`, `g-spark` | vòng sáng lan ra + tia lấp lánh — component `Burst` trong shared.tsx |
| `g-confetti` | pháo giấy rơi — component `Confetti` trong shared.tsx |
| `g-breathe` | viền vàng "thở" ở chỗ Gợi ý chỉ tới |

## Áp vào từng trò

- **Danh sách trò chơi** (`/games`): các thẻ trò hiện dần lần lượt.
- **Màn kết thúc (mọi trò)**: thắng thì pháo giấy rơi, biểu tượng 🎉 bật lên; các ô chỉ số hiện dần lần lượt.
- **Xếp từ**: chia bài — thẻ rơi xuống lần lượt theo cột; thẻ được chuyển sang cột khác nảy vào chỗ mới; thẻ úp vừa lộ ra thì lật; rút bài thì thẻ trượt từ chồng bài sang; bộ đếm ô đích nảy mỗi khi nhận thẻ; dọn xong một nhóm thì ô đích nổ sáng; số lượt nảy mỗi nước; chỗ Gợi ý chỉ tới có viền vàng nhấp nháy; danh sách màn hiện dần.
- **Nối thẻ**: lá sen nảy vào lần lượt khi chia ao; nối đúng thì hai lá lóe sáng rồi nở hoa; nối sai thì lá rung.
- **Tìm chữ**: tìm đúng một chữ ẩn thì ô chữ lớn lóe sáng xanh và ô chữ ẩn bật lên.
- **Diệt bọ**: diệt được bọ thì nổ sáng tại chỗ con bọ; điểm nảy.
- **Bắn từ**: bắn trúng thì đèn lồng nổ sáng; điểm nảy.

## Ghi chú kỹ thuật

- Hiệu ứng chạy khi phần tử được gắn vào trang (mount), nên dùng `key` để chạy lại: vd số lượt `key={movesLeft}`, thẻ bài lật `key={wasteTop.id}`, ô đích `key={cat-count}`.
- Thẻ vừa lật ngửa trong Xếp từ: sau mỗi lần vẽ, `prevDown` ghi lại id các thẻ còn úp; thẻ nào lần trước úp mà lần này ngửa thì nhận `g-flip-in`.
- Độ trễ chia bài chỉ áp dụng khi ván chưa có nước nào (`state.moves === 0` và chưa có lịch sử).
- Các hiệu ứng dùng `transform`, còn trạng thái "đang chọn" dùng thuộc tính `translate` riêng của Tailwind v4, nên không đè nhau.
- Kiểm tra trong Chrome không giao diện: chụp lúc đang chia bài (thẻ đang rơi), lúc một nhóm vừa hoàn thành (vòng sáng ở ô đích), lúc thắng (pháo giấy), lúc nối đúng ở Nối thẻ; 5 trò mở và chơi không có lỗi console.

## Âm thanh (thêm 2026-11-29)

`src/games/gameSfx.ts`: bộ âm thanh riêng cho trò chơi, tổng hợp bằng Web Audio (không dùng tệp âm thanh) — mỗi âm ghép từ vài nốt ngắn và/hoặc tiếng xào xạc (nhiễu trắng qua bộ lọc thông dải). Dùng chung công tắc âm báo của cả app (`sfx_on`, nút "Âm báo đúng/sai" ở màn cài đặt): tắt là im hết.

| Âm | Khi nào |
| --- | --- |
| `deal` | chia bài (Xếp từ: mỗi thẻ trên cột một tiếng "tạch", khớp nhịp thẻ rơi), chia ao (Nối thẻ) |
| `pick` | cầm một thẻ (Xếp từ) |
| `place` | đặt thẻ xuống cột |
| `flip` | thẻ úp vừa lật ngửa |
| `draw` / `shuffle` | rút bài / xếp lại chồng bài |
| `slot` | thẻ lên ô đích |
| `groupDone` | hoàn thành một nhóm (Xếp từ), tìm đủ chữ ẩn của một lượt (Tìm chữ) |
| `hint` / `undo` | bấm Gợi ý / Hoàn tác |
| `whoosh` + `pop` | bắn tên trúng đèn (Bắn từ) |
| `squash` | diệt được bọ (Diệt bọ): phát tệp `public/sounds/splat.mp3` do người dùng gửi (dự phòng: âm tổng hợp) |
| `win` / `lose` | màn kết thúc của mọi trò (kèn vui khi thắng, hai nốt đi xuống khi thua) |

Âm báo đúng/sai cũ (`lib/sfx.ts`) vẫn giữ cho câu trả lời đúng/sai. Kiểm tra: đếm số nút âm thanh tạo ra trong Chrome không giao diện — chia bài Màn 1 (12 thẻ) tạo 12 tiếng, rút bài, gợi ý, cả ván tới lúc thắng đều phát âm, không có lỗi.
