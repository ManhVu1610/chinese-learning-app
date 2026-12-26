# Hình màu nước (storybook watercolor) cho các trò chơi

Thêm ngày 2026-12-25. Hình gốc do Mạnh tạo từ bộ prompt, để ở `Downloads\trò chơi`; app chỉ dùng bản đã cắt và nén sang webp.

## Ở đâu

- Hình: `src/games/art/<thư mục trò>/*.webp`. `shared` là phần dùng chung: tim, sao, cúp, chậu cây, hoa giấy, ảnh bìa.
- `src/games/art.ts`: `artMap(...)` lấy hình theo tên file, `usePreloadArt` tải trước, `cover` / `fill` / `frame` là kiểu nền và khung.
- `src/games/shared.tsx`: `Scene` (khung có nền tranh), `ArtIcon`, `Lives`, `Confetti`, `Burst`, `GameOver`.
- Hiệu ứng: `src/games/games.css` (xem `hieu-ung.md`). Bật "giảm chuyển động" thì tắt hết.

## Thay hình

Ghi đè file webp cùng tên, giữ nền trong suốt và tỉ lệ gần như cũ. Không cần sửa code.

## Luyện viết chữ Hán

Thêm ngày 2026-12-26, hình ở `src/games/art/hanzi-write`, khai báo trong `src/games/hanzi-write/art.ts`. Hiệu ứng trong `hanzi-write.css`:

- Bút lông đi theo con trỏ hoặc ngón tay; nét đúng thì mực loang, nét sai thì vệt hồng nhoè (`WritingBoard.tsx`).
- Xong một chữ: quầng vàng quanh tờ giấy. Xong một từ: dấu tích và sao bay.
- Bỏ qua / hết giờ: mảng nước xám. Đồng hồ còn 5 giây trở xuống thì rung.
