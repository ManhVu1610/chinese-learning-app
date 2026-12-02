import type { Story } from './stories'

/**
 * Truyện cười ngắn cho mục "Truyện".
 * Ý truyện chọn từ sách "Học tiếng Trung qua những câu truyện cười" (Gia Linh, NXB Từ điển Bách khoa) theo yêu cầu người dùng.
 * Sách còn bản quyền nên KHÔNG chép nguyên văn: chữ Hán, bản dịch, từ mới đều do Claude viết mới, chỉ giữ ý truyện
 * (phần lớn là truyện cười dân gian), có truyện đổi chi tiết hoặc đổi kết.
 */
export const jokeStories: Story[] = [
  // ---------------- HSK 1 ----------------
  {
    id: 'joke-feel',
    level: 1,
    title: '有感觉吗？',
    title_vi: 'Có cảm giác không?',
    title_en: 'Do you feel anything?',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '医院', pinyin: 'yīyuàn', vi: 'bệnh viện' },
      { hanzi: '医生', pinyin: 'yīshēng', vi: 'bác sĩ' },
      { hanzi: '坐', pinyin: 'zuò', vi: 'ngồi' },
      { hanzi: '肚子', pinyin: 'dùzi', vi: 'cái bụng' },
      { hanzi: '感觉', pinyin: 'gǎnjué', vi: 'cảm giác' },
      { hanzi: '按', pinyin: 'àn', vi: 'ấn, nhấn' },
    ],
    paragraphs: [
      [
        ['一个人去医院看医生。', 'Một người đến bệnh viện khám bệnh.'],
        ['医生说：“请坐，我看看。”', 'Bác sĩ nói: "Mời ngồi, để tôi xem."'],
      ],
      [
        ['医生按了按他的肚子，问：“有感觉吗？”', 'Bác sĩ ấn ấn vào bụng anh ta, hỏi: "Có cảm giác không?"'],
        ['“有。”', '"Có ạ."'],
        ['“什么感觉？”', '"Cảm giác gì?"'],
        ['“我觉得有人在按我的肚子。”', '"Tôi thấy có người đang ấn vào bụng tôi."'],
      ],
    ],
  },
  {
    id: 'joke-minute-nine',
    level: 1,
    title: '从第九分钟开始',
    title_vi: 'Bắt đầu từ phút thứ chín',
    title_en: 'Start at minute nine',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '学校', pinyin: 'xuéxiào', vi: 'trường học' },
      { hanzi: '只', pinyin: 'zhǐ', vi: 'chỉ' },
      { hanzi: '分钟', pinyin: 'fēnzhōng', vi: 'phút' },
      { hanzi: '知道', pinyin: 'zhīdào', vi: 'biết' },
      { hanzi: '开始', pinyin: 'kāishǐ', vi: 'bắt đầu' },
      { hanzi: '第', pinyin: 'dì', vi: 'thứ (số thứ tự)' },
    ],
    paragraphs: [
      [
        ['今天，一位先生来我们学校说话。', 'Hôm nay, có một ông đến trường chúng tôi nói chuyện.'],
        ['他只有十分钟。', 'Ông ấy chỉ có mười phút.'],
      ],
      [
        ['他说：“我只有十分钟，我不知道从哪儿开始。”', 'Ông nói: "Tôi chỉ có mười phút, tôi không biết nên bắt đầu từ đâu."'],
        ['一个学生说：“您从第九分钟开始吧！”', 'Một học sinh nói: "Thầy bắt đầu từ phút thứ chín đi ạ!"'],
      ],
    ],
  },
  {
    id: 'joke-window',
    level: 1,
    title: '我开了窗户',
    title_vi: 'Tôi đã mở cửa sổ',
    title_en: 'I opened the window',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '房间', pinyin: 'fángjiān', vi: 'căn phòng' },
      { hanzi: '开', pinyin: 'kāi', vi: 'mở' },
      { hanzi: '窗户', pinyin: 'chuānghu', vi: 'cửa sổ' },
      { hanzi: '工作', pinyin: 'gōngzuò', vi: 'làm việc' },
      { hanzi: '船', pinyin: 'chuán', vi: 'con tàu, thuyền' },
      { hanzi: '下面', pinyin: 'xiàmiàn', vi: 'bên dưới' },
    ],
    paragraphs: [
      [
        ['一个人做了不好的事，现在住在一个小房间里，不能回家。', 'Một người làm chuyện không tốt, giờ phải ở trong một căn phòng nhỏ, không được về nhà.'],
        ['新来的人问他：“你做了什么？”', 'Người mới đến hỏi anh ta: "Anh đã làm gì?"'],
      ],
      [
        ['他说：“我工作的时候开了窗户。”', 'Anh ta nói: "Lúc làm việc tôi đã mở cửa sổ."'],
        ['“开窗户？这有什么不对？”', '"Mở cửa sổ? Thế thì có gì sai?"'],
        ['“我在水下面的船上工作。”', '"Tôi làm việc trên một con tàu ở dưới nước."'],
      ],
    ],
  },

  // ---------------- HSK 2 ----------------
  {
    id: 'joke-big-box',
    level: 2,
    title: '大箱子里的药',
    title_vi: 'Thuốc trong cái thùng to',
    title_en: 'The medicine in the big box',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '药店', pinyin: 'yàodiàn', vi: 'hiệu thuốc' },
      { hanzi: '箱子', pinyin: 'xiāngzi', vi: 'cái thùng, hòm' },
      { hanzi: '旁边', pinyin: 'pángbiān', vi: 'bên cạnh' },
      { hanzi: '病人', pinyin: 'bìngrén', vi: 'người bệnh' },
      { hanzi: '清楚', pinyin: 'qīngchu', vi: 'rõ ràng' },
      { hanzi: '拿', pinyin: 'ná', vi: 'lấy, cầm' },
    ],
    paragraphs: [
      [
        ['小王是药店新来的学生。', 'Tiểu Vương là sinh viên thực tập mới đến hiệu thuốc.'],
        ['一天，他问老师：“桌子旁边那个大箱子里是什么药？”', 'Một hôm, cậu hỏi thầy: "Trong cái thùng to cạnh bàn là thuốc gì ạ?"'],
      ],
      [
        ['老师笑着说：“这个箱子很有用。”', 'Thầy cười nói: "Cái thùng này có ích lắm."'],
        ['“病人给我的药单，要是上面的字我看不清楚，我就从这个箱子里拿药。”', '"Đơn thuốc người bệnh đưa, nếu chữ trên đó thầy đọc không rõ, thầy liền lấy thuốc trong thùng này."'],
      ],
    ],
  },
  {
    id: 'joke-bear',
    level: 2,
    title: '跑得比你快',
    title_vi: 'Chạy nhanh hơn cậu',
    title_en: 'Faster than you',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '照相', pinyin: 'zhàoxiàng', vi: 'chụp ảnh' },
      { hanzi: '熊', pinyin: 'xióng', vi: 'con gấu' },
      { hanzi: '河', pinyin: 'hé', vi: 'con sông' },
      { hanzi: '跑步', pinyin: 'pǎobù', vi: 'chạy bộ' },
      { hanzi: '鞋', pinyin: 'xié', vi: 'giày' },
      { hanzi: '只要', pinyin: 'zhǐyào', vi: 'chỉ cần' },
    ],
    paragraphs: [
      [
        ['两个朋友去山里照相。', 'Hai người bạn vào núi chụp ảnh.'],
        ['他们看见一只大熊在河边吃鱼，就一直照相。', 'Họ thấy một con gấu to đang ăn cá bên sông, liền chụp lia lịa.'],
      ],
      [
        ['这时候，熊看见了他们，向他们跑过来了！', 'Đúng lúc ấy, con gấu nhìn thấy họ và chạy về phía họ!'],
        ['一个人马上换上了跑步鞋。', 'Một người lập tức thay giày chạy bộ.'],
      ],
      [
        ['另一个人说：“你穿上跑步鞋，也跑不过熊啊！”', 'Người kia nói: "Cậu đi giày chạy bộ thì cũng không chạy nhanh hơn gấu được đâu!"'],
        ['他说：“我不用跑得比熊快，只要跑得比你快就行了。”', 'Anh ta đáp: "Tớ đâu cần chạy nhanh hơn gấu, chỉ cần chạy nhanh hơn cậu là được."'],
      ],
    ],
  },
  {
    id: 'joke-cow',
    level: 2,
    title: '画一头牛',
    title_vi: 'Vẽ một con bò',
    title_en: 'Drawing a cow',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '旅游', pinyin: 'lǚyóu', vi: 'du lịch' },
      { hanzi: '服务员', pinyin: 'fúwùyuán', vi: 'người phục vụ' },
      { hanzi: '牛奶', pinyin: 'niúnǎi', vi: 'sữa bò' },
      { hanzi: '明白', pinyin: 'míngbai', vi: 'hiểu' },
      { hanzi: '画', pinyin: 'huà', vi: 'vẽ' },
      { hanzi: '票', pinyin: 'piào', vi: 'vé' },
    ],
    paragraphs: [
      [
        ['两个人去国外旅游。', 'Hai người đi du lịch nước ngoài.'],
        ['他们去饭馆吃饭，可是服务员听不懂他们说的话。', 'Họ vào nhà hàng ăn, nhưng người phục vụ không hiểu họ nói gì.'],
      ],
      [
        ['他们想喝牛奶，用手比了半天，服务员还是不明白。', 'Họ muốn uống sữa bò, ra hiệu mãi mà người phục vụ vẫn không hiểu.'],
        ['一个人想了想，在纸上画了一头牛。', 'Một người nghĩ một lúc, rồi vẽ lên giấy một con bò.'],
      ],
      [
        ['服务员笑了，马上跑了出去。', 'Người phục vụ bật cười, lập tức chạy ra ngoài.'],
        ['“你看，画画儿比说话好用吧！”', '"Thấy chưa, vẽ còn dễ dùng hơn nói!"'],
        ['一会儿，服务员回来了，可是她拿来的不是牛奶，是两张看斗牛的票。', 'Một lát sau người phục vụ quay lại, nhưng thứ cô mang đến không phải sữa bò, mà là hai vé xem đấu bò.'],
      ],
    ],
  },
  {
    id: 'joke-piano',
    level: 2,
    title: '原来是你！',
    title_vi: 'Hóa ra là cô!',
    title_en: "So it's you!",
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '法官', pinyin: 'fǎguān', vi: 'thẩm phán' },
      { hanzi: '以前', pinyin: 'yǐqián', vi: 'trước đây' },
      { hanzi: '教', pinyin: 'jiāo', vi: 'dạy' },
      { hanzi: '钢琴', pinyin: 'gāngqín', vi: 'đàn piano' },
      { hanzi: '原来', pinyin: 'yuánlái', vi: 'hóa ra' },
      { hanzi: '加', pinyin: 'jiā', vi: 'cộng thêm' },
    ],
    paragraphs: [
      [
        ['法官看了看面前的女人，好像在哪儿见过她。', 'Thẩm phán nhìn người phụ nữ trước mặt, hình như đã gặp ở đâu rồi.'],
        ['法官问：“我们以前见过吗？”', 'Thẩm phán hỏi: "Trước đây chúng ta gặp nhau chưa?"'],
        ['女人高兴地说：“见过！十年前，我教您的儿子弹钢琴。”', 'Người phụ nữ mừng rỡ: "Gặp rồi ạ! Mười năm trước, tôi dạy con trai ngài chơi piano."'],
      ],
      [
        ['法官想起来了：“啊，原来是你！”', 'Thẩm phán nhớ ra: "À, hóa ra là cô!"'],
        ['“那一年，我们家每天晚上都睡不好觉。”', '"Năm đó, nhà tôi tối nào cũng không ngủ được."'],
        ['“再加十年！”', '"Thêm mười năm tù!"'],
      ],
    ],
  },

  // ---------------- HSK 3 ----------------
  {
    id: 'joke-flea',
    level: 3,
    title: '跳蚤听不见了',
    title_vi: 'Con bọ chét bị điếc',
    title_en: 'The deaf flea',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '科学家', pinyin: 'kēxuéjiā', vi: 'nhà khoa học' },
      { hanzi: '跳蚤', pinyin: 'tiàozao', vi: 'con bọ chét' },
      { hanzi: '剪', pinyin: 'jiǎn', vi: 'cắt (bằng kéo)' },
      { hanzi: '当然', pinyin: 'dāngrán', vi: 'đương nhiên' },
      { hanzi: '认真', pinyin: 'rènzhēn', vi: 'nghiêm túc' },
      { hanzi: '耳朵', pinyin: 'ěrduo', vi: 'cái tai' },
    ],
    paragraphs: [
      [
        ['一位科学家把一只跳蚤放在手上，对它说：“跳！”', 'Một nhà khoa học đặt con bọ chét lên tay, nói với nó: "Nhảy!"'],
        ['跳蚤马上跳了起来。', 'Con bọ chét lập tức nhảy lên.'],
      ],
      [
        ['然后，他把跳蚤的腿剪掉了，又把它放在手上，说：“跳！”', 'Sau đó, ông cắt chân con bọ chét, lại đặt nó lên tay và nói: "Nhảy!"'],
        ['跳蚤当然不跳了。', 'Con bọ chét đương nhiên không nhảy nữa.'],
      ],
      [
        ['科学家认真地在本子上写下：', 'Nhà khoa học nghiêm túc ghi vào sổ:'],
        ['“跳蚤没有腿以后，耳朵就听不见了。”', '"Bọ chét sau khi mất chân thì tai không nghe được nữa."'],
      ],
    ],
  },
  {
    id: 'joke-old-coins',
    level: 3,
    title: '旧硬币',
    title_vi: 'Mấy đồng xu cũ',
    title_en: 'The old coins',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '硬币', pinyin: 'yìngbì', vi: 'đồng xu' },
      { hanzi: '不小心', pinyin: 'bù xiǎoxīn', vi: 'sơ ý' },
      { hanzi: '检查', pinyin: 'jiǎnchá', vi: 'kiểm tra, khám' },
      { hanzi: '手术', pinyin: 'shǒushù', vi: 'phẫu thuật' },
      { hanzi: '着急', pinyin: 'zháojí', vi: 'sốt ruột' },
      { hanzi: '早就', pinyin: 'zǎo jiù', vi: 'từ lâu đã' },
    ],
    paragraphs: [
      [
        ['一个孩子不小心把三个旧硬币吃进了肚子里。', 'Một đứa trẻ sơ ý nuốt ba đồng xu cũ vào bụng.'],
        ['爸爸马上带他去了医院。', 'Bố lập tức đưa bé đến bệnh viện.'],
      ],
      [
        ['医生检查以后说：“不用做手术。”', 'Bác sĩ khám xong nói: "Không cần phẫu thuật."'],
        ['爸爸着急地问：“为什么？”', 'Ông bố sốt ruột hỏi: "Sao lại thế ạ?"'],
        ['医生说：“这几个硬币早就不能用了，拿出来也没有用啊。”', 'Bác sĩ đáp: "Mấy đồng xu này từ lâu đã không tiêu được nữa, lấy ra cũng chẳng để làm gì."'],
      ],
    ],
  },
  {
    id: 'joke-candy',
    level: 3,
    title: '只寄糖就可以了',
    title_vi: 'Chỉ cần gửi kẹo thôi',
    title_en: 'Just send the candy',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '作家', pinyin: 'zuòjiā', vi: 'nhà văn' },
      { hanzi: '寄', pinyin: 'jì', vi: 'gửi (qua bưu điện)' },
      { hanzi: '小说', pinyin: 'xiǎoshuō', vi: 'tiểu thuyết' },
      { hanzi: '糖', pinyin: 'táng', vi: 'kẹo, đường' },
      { hanzi: '编辑', pinyin: 'biānjí', vi: 'biên tập viên' },
      { hanzi: '以后', pinyin: 'yǐhòu', vi: 'sau này' },
    ],
    paragraphs: [
      [
        ['一位年轻的作家给出版社寄去了一本小说。', 'Một nhà văn trẻ gửi tới nhà xuất bản cuốn tiểu thuyết của mình.'],
        ['和小说一起寄去的，还有一盒很好吃的杏仁糖。', 'Gửi kèm theo tiểu thuyết còn có một hộp kẹo hạnh nhân rất ngon.'],
      ],
      [
        ['几天以后，编辑给她回了一封信：', 'Vài ngày sau, biên tập viên viết thư trả lời:'],
        ['“您的杏仁糖非常好吃，我们留下了；您的小说我们看完了，还给您。”', '"Kẹo hạnh nhân của cô rất ngon, chúng tôi xin giữ lại; tiểu thuyết của cô chúng tôi đọc xong rồi, xin gửi trả."'],
        ['“以后您只寄糖就可以了。”', '"Lần sau cô chỉ cần gửi kẹo là được."'],
      ],
    ],
  },
  {
    id: 'joke-way-out',
    level: 3,
    title: '发明一条出路',
    title_vi: 'Phát minh một lối ra',
    title_en: 'Inventing a way out',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '发明家', pinyin: 'fāmíngjiā', vi: 'nhà phát minh' },
      { hanzi: '参加', pinyin: 'cānjiā', vi: 'tham gia' },
      { hanzi: '晚会', pinyin: 'wǎnhuì', vi: 'bữa tiệc tối' },
      { hanzi: '主人', pinyin: 'zhǔrén', vi: 'chủ nhà' },
      { hanzi: '最近', pinyin: 'zuìjìn', vi: 'gần đây' },
      { hanzi: '出路', pinyin: 'chūlù', vi: 'lối ra, lối thoát' },
    ],
    paragraphs: [
      [
        ['有一位发明家，很不喜欢参加晚会。', 'Có một nhà phát minh rất không thích dự tiệc.'],
        ['有一次，他在晚会上觉得没意思，想早点儿回去工作。', 'Có lần, đang ở bữa tiệc ông thấy chán quá, muốn về sớm để làm việc.'],
      ],
      [
        ['他正在门口走来走去，主人看见了，高兴地说：“您能来，我们太高兴了！”', 'Ông đang đi tới đi lui ở cửa thì chủ nhà trông thấy, vui vẻ nói: "Ông đến được, chúng tôi mừng quá!"'],
        ['“您最近又在发明什么新东西吗？”', '"Gần đây ông lại đang phát minh thứ gì mới à?"'],
      ],
      [['发明家点点头：“是的，我正在想办法发明一条出路。”', 'Nhà phát minh gật đầu: "Phải, tôi đang nghĩ cách phát minh ra một lối thoát."']],
    ],
  },

  // ---------------- HSK 4 ----------------
  {
    id: 'joke-applause',
    level: 4,
    title: '鼓掌',
    title_vi: 'Vỗ tay',
    title_en: 'Applause',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '学者', pinyin: 'xuézhě', vi: 'học giả' },
      { hanzi: '报告', pinyin: 'bàogào', vi: 'bài báo cáo' },
      { hanzi: '鼓掌', pinyin: 'gǔzhǎng', vi: 'vỗ tay' },
      { hanzi: '礼貌', pinyin: 'lǐmào', vi: 'lịch sự' },
      { hanzi: '忍不住', pinyin: 'rěn bu zhù', vi: 'không nhịn được' },
      { hanzi: '翻译', pinyin: 'fānyì', vi: 'dịch' },
    ],
    paragraphs: [
      [
        ['一位英国学者到巴黎做报告。', 'Một học giả người Anh đến Paris thuyết trình.'],
        ['他讲完以后，下面只有几个人鼓掌，他心里很难过。', 'Ông nói xong, bên dưới chỉ lác đác vài người vỗ tay, ông buồn lắm.'],
      ],
      [
        ['接着，一个法国人上台讲话。', 'Tiếp đó, một người Pháp lên bục phát biểu.'],
        ['英国学者想：“我要让你们看看，什么叫有礼貌。”', 'Học giả người Anh nghĩ: "Ta phải cho các người thấy thế nào là lịch sự."'],
        ['于是，法国人每说一句，他就用力鼓掌。', 'Thế là cứ mỗi câu người Pháp nói, ông lại vỗ tay thật to.'],
      ],
      [
        ['坐在旁边的人终于忍不住了，小声对他说：', 'Người ngồi bên cạnh cuối cùng không nhịn được, nói nhỏ với ông:'],
        ['“先生，要是我是您，就不会这样鼓掌。台上那位正在把您刚才的报告翻译成法语呢。”', '"Thưa ông, nếu là ông thì tôi sẽ không vỗ tay như vậy đâu. Người trên bục đang dịch bài báo cáo vừa nãy của ông sang tiếng Pháp đấy."'],
      ],
    ],
  },
  {
    id: 'joke-watch',
    level: 4,
    title: '高科技手表',
    title_vi: 'Chiếc đồng hồ công nghệ cao',
    title_en: 'The high-tech watch',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '赶', pinyin: 'gǎn', vi: 'đuổi kịp, cho kịp' },
      { hanzi: '戴', pinyin: 'dài', vi: 'đeo' },
      { hanzi: '所有', pinyin: 'suǒyǒu', vi: 'tất cả' },
      { hanzi: '羡慕', pinyin: 'xiànmù', vi: 'ngưỡng mộ, thèm muốn' },
      { hanzi: '付', pinyin: 'fù', vi: 'trả (tiền)' },
      { hanzi: '电池', pinyin: 'diànchí', vi: 'pin' },
    ],
    paragraphs: [
      [
        ['机场里，一个男人要赶六点的飞机，可是忘了戴手表。', 'Ở sân bay, một người đàn ông phải kịp chuyến bay lúc sáu giờ nhưng lại quên đeo đồng hồ.'],
        ['他看见旁边有个人拉着两个大箱子，手上戴着一块非常漂亮的手表。', 'Anh thấy bên cạnh có người kéo hai cái vali to, tay đeo một chiếc đồng hồ rất đẹp.'],
      ],
      [
        ['“请问，现在几点了？”', '"Xin hỏi, bây giờ mấy giờ rồi?"'],
        ['“你想知道哪个国家的时间？”', '"Anh muốn biết giờ của nước nào?"'],
        ['“它能看所有国家的时间？”', '"Nó xem được giờ của tất cả các nước à?"'],
        ['“不只这些，它还能上网、发邮件、看电视。”', '"Không chỉ thế, nó còn lên mạng, gửi thư điện tử, xem tivi được."'],
      ],
      [
        ['男人羡慕极了：“您能把它卖给我吗？”', 'Người đàn ông thèm lắm: "Anh bán nó cho tôi được không?"'],
        ['“好吧，九百美元。”男人马上付了钱。', '"Được thôi, chín trăm đô." Người đàn ông lập tức trả tiền.'],
      ],
      [['那个人把手表给了他，又指着地上的两个大箱子说：“这两个也是你的，它们是手表的电池。”', 'Người kia đưa đồng hồ cho anh, rồi chỉ hai cái vali to dưới đất: "Hai cái này cũng là của anh, chúng là pin của đồng hồ."']],
    ],
  },
  {
    id: 'joke-poet',
    level: 4,
    title: '诗人的痛苦',
    title_vi: 'Nỗi khổ của nhà thơ',
    title_en: "The poet's pain",
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '诗人', pinyin: 'shīrén', vi: 'nhà thơ' },
      { hanzi: '首', pinyin: 'shǒu', vi: 'bài (lượng từ cho thơ, bài hát)' },
      { hanzi: '杂志', pinyin: 'zázhì', vi: 'tạp chí' },
      { hanzi: '痛苦', pinyin: 'tòngkǔ', vi: 'đau khổ' },
      { hanzi: '收到', pinyin: 'shōudào', vi: 'nhận được' },
      { hanzi: '回信', pinyin: 'huíxìn', vi: 'thư trả lời' },
    ],
    paragraphs: [
      [
        ['一位诗人把自己写的一首长诗寄给了杂志的编辑。', 'Một nhà thơ gửi bài thơ dài mình viết cho biên tập viên của một tạp chí.'],
        ['他在信里写道：“请您好好看看。我所有的痛苦，都写在这首诗里了。”', 'Trong thư ông viết: "Xin ông đọc kỹ giúp. Mọi nỗi đau khổ của tôi đều nằm cả trong bài thơ này."'],
      ],
      [
        ['几天以后，诗人收到了回信。', 'Vài hôm sau, nhà thơ nhận được thư trả lời.'],
        ['编辑写道：“您的诗我读完了。现在，您所有的痛苦都跑到我的头上来了。”', 'Biên tập viên viết: "Tôi đã đọc xong bài thơ của ông. Giờ thì mọi nỗi khổ của ông đã chạy hết sang đầu tôi rồi."'],
      ],
    ],
  },

  // ---------------- HSK 5 ----------------
  {
    id: 'joke-tomatoes',
    level: 5,
    title: '竞选演说',
    title_vi: 'Bài diễn văn tranh cử',
    title_en: 'The campaign speech',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '议员', pinyin: 'yìyuán', vi: 'nghị sĩ' },
      { hanzi: '竞选', pinyin: 'jìngxuǎn', vi: 'tranh cử' },
      { hanzi: '扔', pinyin: 'rēng', vi: 'ném' },
      { hanzi: '慌', pinyin: 'huāng', vi: 'hoảng, luống cuống' },
      { hanzi: '保证', pinyin: 'bǎozhèng', vi: 'cam đoan' },
      { hanzi: '农产品', pinyin: 'nóngchǎnpǐn', vi: 'nông sản' },
    ],
    paragraphs: [
      [
        ['一位议员到农村发表竞选演说。', 'Một nghị sĩ về nông thôn đọc diễn văn tranh cử.'],
        ['他刚讲了一半，不少农民就向他扔起了西红柿和烂水果。', 'Ông mới nói được một nửa, không ít nông dân đã ném cà chua và hoa quả thối vào ông.'],
      ],
      [
        ['议员一点儿也不慌，一边擦着身上的果汁，一边笑着说：', 'Nghị sĩ chẳng hề luống cuống, vừa lau nước quả trên người vừa cười nói:'],
        ['“我也许没办法马上解决大家所有的困难，', '"Có lẽ tôi chưa thể giải quyết ngay mọi khó khăn của bà con,'],
        ['但是我向大家保证：农产品太多、卖不出去的问题，我一定能帮你们解决！”', 'nhưng tôi xin cam đoan: chuyện nông sản thừa không bán được, tôi nhất định giúp bà con giải quyết!"'],
      ],
    ],
  },
  {
    id: 'joke-correction',
    level: 5,
    title: '更正',
    title_vi: 'Đính chính',
    title_en: 'The correction',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '去世', pinyin: 'qùshì', vi: 'qua đời' },
      { hanzi: '消息', pinyin: 'xiāoxi', vi: 'tin tức' },
      { hanzi: '更正', pinyin: 'gēngzhèng', vi: 'đính chính' },
      { hanzi: '矛盾', pinyin: 'máodùn', vi: 'mâu thuẫn' },
      { hanzi: '信誉', pinyin: 'xìnyù', vi: 'uy tín' },
      { hanzi: '重新', pinyin: 'chóngxīn', vi: 'lại từ đầu' },
    ],
    paragraphs: [
      [
        ['约翰在报纸上看到了自己去世的消息，气坏了。', 'John đọc thấy tin mình qua đời trên báo, tức điên lên.'],
        ['他马上给报社打电话：“我明明还活着，你们为什么说我死了？请马上更正！”', 'Ông lập tức gọi điện cho tòa soạn: "Tôi rõ ràng vẫn còn sống, sao các anh lại nói tôi chết? Đính chính ngay đi!"'],
      ],
      [
        ['编辑说：“真对不起，可是更正是不可能的。”', 'Biên tập viên nói: "Thật xin lỗi ông, nhưng đính chính là chuyện không thể."'],
        ['“为什么？”', '"Tại sao?"'],
        ['“我们报纸从来不登前后矛盾的消息，这关系到我们的信誉。”', '"Báo chúng tôi xưa nay không đăng tin trước sau mâu thuẫn, chuyện này liên quan đến uy tín của chúng tôi."'],
      ],
      [
        ['“不过，我们可以想个别的办法补救一下。”', '"Có điều, chúng tôi có thể nghĩ cách khác để bù đắp."'],
        ['“明天我们在‘新生儿’一栏里登出您的名字，让您重新做人。”', '"Ngày mai chúng tôi sẽ đăng tên ông ở mục \'Em bé chào đời\', để ông được làm người lại từ đầu."'],
      ],
    ],
  },
  {
    id: 'joke-detective-sign',
    level: 5,
    title: '门口的牌子',
    title_vi: 'Tấm biển trước cửa',
    title_en: 'The sign on the door',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '显眼', pinyin: 'xiǎnyǎn', vi: 'nổi bật, dễ thấy' },
      { hanzi: '侦探', pinyin: 'zhēntàn', vi: 'thám tử' },
      { hanzi: '预约', pinyin: 'yùyuē', vi: 'hẹn trước' },
      { hanzi: '调查', pinyin: 'diàochá', vi: 'điều tra' },
      { hanzi: '行业', pinyin: 'hángyè', vi: 'nghề, ngành' },
      { hanzi: '吓唬', pinyin: 'xiàhu', vi: 'dọa' },
    ],
    paragraphs: [
      [['一位四十岁、一直一个人住的女士，在公寓门口挂了一块很显眼的牌子：“侦探事务所”。', 'Một quý cô bốn mươi tuổi vẫn sống một mình treo trước cửa căn hộ một tấm biển rất nổi bật: "Văn phòng thám tử".']],
      [
        ['一天，一位太太敲开了她的门：', 'Một hôm, có một bà gõ cửa nhà cô:'],
        ['“对不起，我没有预约就来了。我看到了门口的牌子，想请您帮我调查一下我丈夫最近在做什么。”', '"Xin lỗi, tôi đến mà không hẹn trước. Tôi thấy tấm biển trước cửa, muốn nhờ cô điều tra giúp dạo này chồng tôi đang làm gì."'],
      ],
      [
        ['女士回答：“真抱歉，我不是做这个行业的。”', 'Cô đáp: "Thật xin lỗi, tôi không làm nghề này."'],
        ['“那块牌子，只是用来吓唬小偷的。”', '"Tấm biển đó chỉ để dọa bọn trộm thôi."'],
      ],
    ],
  },

  // ---------------- HSK 6 ----------------
  {
    id: 'joke-precise',
    level: 6,
    title: '精确',
    title_vi: 'Chính xác',
    title_en: 'Precision',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '讲究', pinyin: 'jiǎngjiu', vi: 'chú trọng, cầu kỳ' },
      { hanzi: '逐字逐句', pinyin: 'zhú zì zhú jù', vi: 'từng chữ từng câu' },
      { hanzi: '注视', pinyin: 'zhùshì', vi: 'chăm chú nhìn' },
      { hanzi: '胡说八道', pinyin: 'hú shuō bā dào', vi: 'nói nhảm' },
      { hanzi: '勃然大怒', pinyin: 'bó rán dà nù', vi: 'nổi giận đùng đùng' },
      { hanzi: '恰好', pinyin: 'qiàhǎo', vi: 'vừa hay' },
    ],
    paragraphs: [
      [
        ['某报社的编辑部主任办事极其讲究精确，要求同事们写稿也必须一字不差。', 'Trưởng ban biên tập của một tòa báo làm việc cực kỳ chú trọng sự chính xác, yêu cầu đồng nghiệp viết bài cũng phải chuẩn từng chữ.'],
        ['一次，一位记者交来一篇会议报道，他逐字逐句地审阅起来。', 'Một lần, một phóng viên nộp bài tường thuật hội nghị, ông bắt đầu duyệt từng chữ từng câu.'],
      ],
      [
        ['读到“三千九百九十九只眼睛注视着台上的演讲者”这一句时，他猛地抬起头来。', 'Đọc đến câu "ba nghìn chín trăm chín mươi chín con mắt chăm chú nhìn diễn giả trên bục", ông bỗng ngẩng phắt lên.'],
        ['“简直是胡说八道！”主任勃然大怒。', '"Đúng là nói nhảm!" ông trưởng ban nổi giận đùng đùng.'],
      ],
      [['记者不慌不忙地解释：“这可不是胡说，先生。据我观察，与会者当中恰好有一位先生只有一只眼睛。”', 'Phóng viên thong thả giải thích: "Không phải nói nhảm đâu ạ. Theo tôi quan sát, trong số người dự họp vừa hay có một vị chỉ có một mắt."']],
    ],
  },
  {
    id: 'joke-statistician',
    level: 6,
    title: '统计学家带孩子',
    title_vi: 'Nhà thống kê trông con',
    title_en: 'The statistician babysits',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '统计学家', pinyin: 'tǒngjìxuéjiā', vi: 'nhà thống kê học' },
      { hanzi: '勉强', pinyin: 'miǎnqiǎng', vi: 'miễn cưỡng' },
      { hanzi: '活泼', pinyin: 'huópō', vi: 'hoạt bát, hiếu động' },
      { hanzi: '平均', pinyin: 'píngjūn', vi: 'trung bình' },
      { hanzi: '寿命', pinyin: 'shòumìng', vi: 'tuổi thọ' },
      { hanzi: '坚持', pinyin: 'jiānchí', vi: 'kiên quyết, khăng khăng' },
      { hanzi: '一辈子', pinyin: 'yíbèizi', vi: 'cả đời' },
    ],
    paragraphs: [
      [['有位统计学家从来没管过孩子。一个星期六下午，妻子要出门买东西，他只好勉强答应照看家里四个活泼好动的孩子。', 'Có một nhà thống kê học chưa bao giờ trông con. Một chiều thứ Bảy, vợ ông phải ra ngoài mua đồ, ông đành miễn cưỡng nhận trông bốn đứa con hiếu động.']],
      [
        ['妻子回家后，他递给她一张纸，上面工工整整地写着：', 'Vợ về, ông đưa cho bà một tờ giấy, trên đó ghi ngay ngắn:'],
        ['“擦眼泪十一次；系鞋带十五次；给每个孩子吹气球各五次，每个气球的平均寿命为十秒钟；', '"Lau nước mắt: 11 lần. Buộc dây giày: 15 lần. Thổi bóng bay cho mỗi đứa: 5 lần, tuổi thọ trung bình mỗi quả bóng: 10 giây.'],
        ['警告孩子不要横穿马路二十六次；孩子坚持要横穿马路二十六次。', 'Cảnh cáo bọn trẻ không được chạy băng qua đường: 26 lần. Bọn trẻ nhất quyết chạy băng qua đường: 26 lần.'],
        ['像这样的星期六，我希望一辈子只有零次。”', 'Những ngày thứ Bảy như thế này, tôi mong cả đời chỉ có 0 lần."'],
      ],
    ],
  },
  {
    id: 'joke-adjectives',
    level: 6,
    title: '形容词',
    title_vi: 'Tính từ',
    title_en: 'Adjectives',
    source: 'joke',
    origin: 'Truyện cười',
    words: [
      { hanzi: '描写', pinyin: 'miáoxiě', vi: 'miêu tả' },
      { hanzi: '打比方', pinyin: 'dǎ bǐfang', vi: 'so sánh, ví von' },
      { hanzi: '熟透', pinyin: 'shútòu', vi: 'chín mọng' },
      { hanzi: '稿子', pinyin: 'gǎozi', vi: 'bản thảo' },
      { hanzi: '附', pinyin: 'fù', vi: 'đính kèm' },
      { hanzi: '吃饱', pinyin: 'chībǎo', vi: 'ăn no' },
    ],
    paragraphs: [
      [
        ['有个年轻人写小说时特别喜欢打比方，描写一位姑娘时，他这样写道：', 'Có một chàng trai viết truyện rất thích dùng so sánh. Khi tả một cô gái, anh viết thế này:'],
        ['“她的头发像刚煮好的面条一样又长又亮，脸蛋像熟透的苹果，眼睛像两颗黑葡萄，', '"Mái tóc cô dài và bóng như sợi mì vừa luộc chín, má hồng như quả táo chín mọng, đôi mắt như hai quả nho đen,'],
        ['鼻子像一个小小的饺子，嘴巴像一片红红的西瓜……”', 'chiếc mũi như một cái sủi cảo nho nhỏ, cái miệng như một miếng dưa hấu đỏ au…"'],
      ],
      [
        ['半个月后，杂志社把稿子退了回来，还附了一张纸条：', 'Nửa tháng sau, tòa soạn trả lại bản thảo, còn kèm theo một mẩu giấy:'],
        ['“建议您以后写作之前，先把饭吃饱。”', '"Đề nghị lần sau anh ăn no rồi hãy viết."'],
      ],
    ],
  },
]
