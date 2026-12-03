# Quiz từ vựng (`/games/quiz`)

Trắc nghiệm từ vựng, giao diện riêng **"Bảng ôn chữ"**: nền giấy kẻ ô điền chữ (田字格), thẻ trắng viền mực có dải 4 màu, con dấu "词" làm logo, nút 3D lún xuống khi bấm, 4 đáp án mang 4 màu của app (sky, sage, sand, lilac). Không dùng ảnh nền hay linh vật.

## Màn cấu hình

- **Nguồn câu hỏi** (5 tab, chọn đúng một mục, số bên phải là số từ):
  - *Cấp HSK*: từ điển HSK 1–6 (`src/data/generated/vocabulary.json`).
  - *Chủ đề*: 27 chủ đề; từ của tài liệu chủ đề + từ điển + từ mẫu có cùng chủ đề.
  - *Bộ thủ*: 50 bộ thủ thường dùng (từ ví dụ của bộ + từ có chứa chữ đó).
  - *Khoá học*: HSK 1 — Làm quen … HSK 9 — Thành thạo (tài liệu chủ đề `public/games/topics.json` theo cấp + từ mẫu; HSK 7–9 chưa có dữ liệu).
  - *Bộ từ*: bộ mẫu trong `quiz-words.json` + các bộ trong Sổ tay.
- **Thu hẹp theo chủ đề** (tuỳ chọn), **Chiều hỏi** (Việt → Trung / Trung → Việt / Trộn), **Đếm ngược** (3s / 5s / 8s).
- Nút **Bắt đầu · {tên bộ}**. Dưới 4 từ: báo "Bộ này chưa đủ từ để chơi".
- Cấu hình lưu ở `localStorage.game_quiz_cfg` (try/catch), XP ở `game_quiz_xp`.

## Một lượt

Máy trạng thái `config → countdown (3-2-1) → question → reveal → … → result`, một hẹn giờ duy nhất cho mỗi trạng thái (dọn khi đổi trạng thái / tạm dừng / hỏi thoát).

1. Lọc nguồn (và chủ đề), bỏ trùng chữ Hán, xáo Fisher–Yates, lấy 10 từ.
2. Mỗi câu 4 đáp án = 1 đúng + 3 "dễ nhầm" (`pickDistractors` trong `src/games/quiz/quizData.ts`): chung chữ Hán (chỉ lấy từ gần cấp ±1) → cùng chủ đề / cùng cấp → cùng loại từ / cùng số chữ → ngẫu nhiên. Không trùng chữ / nghĩa.
3. Trong lúc đếm ngược: bấm (hoặc phím 1–4) để chọn, ô chọn tô vàng viền hồng, đổi được tới khi hết giờ.
4. Hết giờ: đúng = xanh, chọn sai = đỏ + rung, còn lại mờ và hiện nghĩa (Việt → Trung) hoặc chữ Hán + pinyin (Trung → Việt). Phát âm từ đúng (Web Speech, zh-CN) trừ khi tắt tiếng. Thanh dưới: Chính xác! / Sai rồi / Hết giờ!, nút loa, nút Câu tiếp; thanh 3 giây tự sang câu.
5. Đúng: tăng "đúng n", giấy màu rơi, âm "ting"; sai: âm "bùm".
6. Tạm dừng (nút hoặc Esc) làm mờ thẻ, nút Tiếp tục. ✕ hỏi xác nhận rồi về màn cấu hình. Có nút toàn màn hình.

## Kết quả

Điểm lớn "n/10", câu động viên (0–4 / 5–7 / 8–10), danh sách "Từ cần ôn" (sai + hết giờ) có nút loa, +XP (10 mỗi câu đúng, +20 nếu đúng hết). Nút "Lượt mới · {tên bộ}" và "Đổi bộ câu hỏi".

## Thay / thêm dữ liệu

`public/games/quiz-words.json`:

```json
{
  "wordSets": { "mau-hsk12": "Bộ mẫu · HSK 1–2" },
  "words": [
    { "id": "s001", "hanzi": "但是", "pinyin": "dàn shì", "meaningVi": "nhưng", "hsk": 2,
      "topic": "co-ban", "radical": "亻", "course": "hsk2", "wordSet": "mau-hsk12", "type": "Liên từ" }
  ]
}
```

- `topic` là slug trong `TOPICS` (quizData.ts), `course` là `hsk1`…`hsk9`, `radical` và `type` tuỳ chọn. Tệp cũng có thể là một mảng từ trần.
- Muốn lấy từ API: sửa `loadQuizBank()` trong quizData.ts (chỉ cần trả về các danh sách `QuizWord`).
- Chủ đề của tài liệu `topics.json` được xếp vào 27 nhóm theo từ khoá trong tên (`topicSlugFor`).

## Tệp

- `src/games/Quiz.tsx` — giao diện + máy trạng thái.
- `src/games/quiz/quizData.ts` — nạp / gộp dữ liệu, 27 chủ đề, 9 khoá học, chọn đáp án dễ nhầm.
- `src/games/quiz/quiz.css` — giao diện "Bảng ôn chữ".
- `public/games/quiz-words.json` — 104 từ mẫu HSK 1–2.
- Chữ: `quiz.*` trong `src/locales/games.vi.json` / `games.en.json`.
