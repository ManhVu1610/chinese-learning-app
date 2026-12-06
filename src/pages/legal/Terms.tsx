import { Link } from 'react-router-dom'
import { Contact, LEGAL, LegalPage } from './legal'

/** Điều khoản sử dụng, áp dụng pháp luật Việt Nam. */
export default function Terms() {
  const s = LEGAL.site
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      intro={
        <p>
          Điều khoản này quy định việc sử dụng website {s} (sau đây gọi là "dịch vụ"). Khi truy cập hoặc sử dụng dịch vụ, bạn đồng ý
          với các điều khoản dưới đây và với{' '}
          <Link to="/chinh-sach-bao-mat" className="font-semibold text-brick underline underline-offset-2">
            Chính sách bảo mật
          </Link>
          . Nếu không đồng ý, vui lòng ngừng sử dụng dịch vụ.
        </p>
      }
      sections={[
        {
          id: 'dich-vu',
          title: 'Giới thiệu dịch vụ',
          body: (
            <p>
              {s} là công cụ học tiếng Trung trực tuyến miễn phí dành cho người Việt: từ vựng và ngữ pháp HSK, flashcard, tra cứu chữ
              Hán, luyện nghe, nói, viết, gõ, trò chơi và bài luyện theo video. Dịch vụ do {LEGAL.owner} vận hành. {s} có thể thêm,
              thay đổi hoặc ngừng một phần tính năng mà không cần báo trước.
            </p>
          ),
        },
        {
          id: 'tai-khoan',
          title: 'Tài khoản',
          body: (
            <>
              <p>
                Bạn có thể dùng hầu hết tính năng mà không cần tài khoản. Đăng nhập bằng Google là tuỳ chọn, dùng để đồng bộ thẻ ôn
                tập giữa các thiết bị. Bạn chịu trách nhiệm giữ an toàn cho tài khoản Google của mình.
              </p>
              <p>
                Người dưới 16 tuổi cần có sự đồng ý của cha mẹ hoặc người giám hộ trước khi đăng nhập. Bạn có thể xoá tài khoản bất cứ
                lúc nào tại trang{' '}
                <Link to="/xoa-tai-khoan" className="font-semibold text-brick underline underline-offset-2">
                  Xoá tài khoản
                </Link>
                .
              </p>
            </>
          ),
        },
        {
          id: 'hanh-vi',
          title: 'Hành vi không được phép',
          body: (
            <>
              <p>Khi sử dụng dịch vụ, bạn không được:</p>
              <ul>
                <li>sử dụng dịch vụ để thực hiện hành vi vi phạm pháp luật Việt Nam, trong đó có các hành vi bị cấm theo Luật An ninh mạng;</li>
                <li>tấn công, dò quét, làm quá tải, can thiệp trái phép hoặc tìm cách vượt qua các biện pháp bảo vệ của hệ thống;</li>
                <li>dùng công cụ tự động để sao chép hàng loạt nội dung, dữ liệu của dịch vụ;</li>
                <li>giả mạo người khác hoặc dùng tài khoản của người khác khi chưa được phép.</li>
              </ul>
              <p>{s} có quyền tạm ngừng hoặc chấm dứt quyền truy cập của người vi phạm và phối hợp với cơ quan chức năng khi cần.</p>
            </>
          ),
        },
        {
          id: 'so-huu-tri-tue',
          title: 'Nội dung và quyền sở hữu trí tuệ',
          body: (
            <>
              <p>
                Giao diện, mã nguồn, bài học và nội dung do {s} biên soạn thuộc quyền của {s}. Bạn được dùng để tự học, không được sao
                chép, phân phối lại hoặc dùng vào mục đích thương mại khi chưa có sự đồng ý bằng văn bản.
              </p>
              <p>
                Một số dữ liệu (nét chữ, phông chữ…) được dùng theo giấy phép mở của tác giả; video ở phần Shadowing được nhúng từ
                YouTube và thuộc quyền của chủ sở hữu video. Nếu bạn cho rằng nội dung nào trên {s} vi phạm quyền của mình, hãy liên
                hệ qua <Contact /> để được xem xét và gỡ bỏ.
              </p>
              <p>Dữ liệu bạn tự tạo (sổ tay, ghi chú, bộ từ) thuộc về bạn.</p>
            </>
          ),
        },
        {
          id: 'mien-tru',
          title: 'Giới hạn trách nhiệm',
          body: (
            <>
              <p>
                Dịch vụ được cung cấp miễn phí theo hiện trạng. Nội dung học, bản dịch máy và đề luyện tập chỉ mang tính tham khảo, có
                thể còn sai sót, và không thay thế tài liệu hay kỳ thi chính thức. {s} không bảo đảm dịch vụ luôn hoạt động liên tục
                hay không có lỗi.
              </p>
              <p>
                Dữ liệu lưu trên trình duyệt có thể mất khi bạn xoá dữ liệu trình duyệt hoặc đổi thiết bị; hãy dùng chức năng xuất
                dữ liệu (ở Sổ tay) hoặc đăng nhập để đồng bộ thẻ ôn tập. Trong phạm vi pháp luật cho phép, {s} không chịu trách nhiệm
                với thiệt hại gián tiếp phát sinh từ việc sử dụng dịch vụ.
              </p>
            </>
          ),
        },
        {
          id: 'ben-thu-ba',
          title: 'Dịch vụ của bên thứ ba',
          body: (
            <p>
              Dịch vụ có dùng hoặc liên kết tới dịch vụ của bên thứ ba (Google, YouTube, Cloudflare, MyMemory…). Việc bạn sử dụng các
              dịch vụ đó tuân theo điều khoản và chính sách riêng của họ.
            </p>
          ),
        },
        {
          id: 'thay-doi',
          title: 'Thay đổi điều khoản',
          body: (
            <p>
              {s} có thể cập nhật điều khoản này; ngày cập nhật được ghi ở đầu trang. Việc bạn tiếp tục sử dụng dịch vụ sau khi điều
              khoản thay đổi được hiểu là bạn đồng ý với điều khoản mới.
            </p>
          ),
        },
        {
          id: 'luat',
          title: 'Luật áp dụng và giải quyết tranh chấp',
          body: (
            <p>
              Điều khoản này được điều chỉnh bởi pháp luật nước Cộng hoà xã hội chủ nghĩa Việt Nam. Tranh chấp phát sinh trước hết được
              giải quyết bằng thương lượng; nếu không thương lượng được, các bên có quyền đưa ra Toà án có thẩm quyền tại Việt Nam.
            </p>
          ),
        },
        {
          id: 'lien-he',
          title: 'Liên hệ',
          body: (
            <p>
              Mọi câu hỏi về điều khoản xin gửi qua <Contact />.
            </p>
          ),
        },
      ]}
    />
  )
}
