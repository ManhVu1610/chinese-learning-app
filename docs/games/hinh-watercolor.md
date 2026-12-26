# Hình màu nước (storybook watercolor) cho các trò chơi

Thêm ngày 2026-12-25. Hình gốc do Mạnh tạo từ bộ prompt, để ở `Downloads\trò chơi`; app chỉ dùng bản đã cắt và nén sang webp.

## Ở đâu

- Hình: `src/games/art/<thư mục trò>/*.webp`. `shared` là phần dùng chung: tim, sao, cúp, chậu cây, hoa giấy, ảnh bìa.
- `src/games/art.ts`: `artMap(...)` lấy hình theo tên file, `usePreloadArt` tải trước, `cover` / `fill` / `frame` là kiểu nền và khung.
- `src/games/shared.tsx`: `Scene` (khung có nền tranh), `ArtIcon`, `Lives`, `Confetti`, `Burst`, `GameOver`.
- Hiệu ứng: `src/games/games.css` (xem `hieu-ung.md`). Bật "giảm chuyển động" thì tắt hết.

## Thay hình

Ghi đè file webp cùng tên, giữ nền trong suốt và tỉ lệ gần như cũ. Không cần sửa code.

## Chưa làm

"Luyện viết chữ Hán" (`HanziWrite.tsx`) mới có ảnh bìa. Bên trong trò vẫn là giao diện cũ, chờ hình.
