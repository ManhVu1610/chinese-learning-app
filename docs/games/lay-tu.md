# Phần "Lấy từ" dùng chung cho các trò chơi

Từ 2026-12-03 mọi trò cần nguồn từ dùng chung một hộp **Lấy từ** (`src/games/WordSource.tsx`), theo kiểu của Luyện viết chữ Hán:

- **Cấp HSK**: chọn bộ **HSK 3.0** (cấp 1–9, mặc định) hoặc **HSK 2.0** (cấp 1–6), rồi chọn cấp. Dữ liệu là `loadDictionaryV3()` / `loadDictionary()` (cùng nguồn với nút 3.0/2.0 ở trang Từ vựng).
- **Chủ đề**: 27 nhóm chủ đề lấy từ `public/games/topics.json`.
- **Bộ thủ**: 50 bộ thường gặp; lấy các từ có chữ chứa bộ đó (bảng `data/generated/chars.json`).
- **Khoá học**: chưa có, nút làm mờ và không chọn được.
- **Sổ từ**: các bộ trong Sổ tay.
- **Thu hẹp theo chủ đề** (tuỳ chọn) cho mọi tab trừ Chủ đề; dòng cuối báo số từ trong nguồn.

Lựa chọn lưu chung ở localStorage `game_word_source` (Luyện viết chữ Hán vẫn lưu trong `hw_config`).

Dùng ở: các trò qua `GameSetup` (Bắn chữ, Nối thẻ, Bắt bọ, Xếp bài, Thanh điệu), Quiz từ vựng, Luyện viết chữ Hán.
Các trang luyện tập (Nghe, Nói, Gõ, Tổng hợp) vẫn dùng `PracticeSetup` cũ.

API: `useSavedWordSource()` → `[config, setConfig]`; `useWordPool(config, filter?)` → `{ pool, label, loading, … }`; `<WordSourcePanel value onChange data />`.

## Toàn màn hình

`GameFrame` có nút toàn màn hình (`useFullscreen`, `FullscreenButton` trong `src/games/shared.tsx`), nên mọi trò dùng khung chơi chung đều có.
