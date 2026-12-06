import { Link } from 'react-router-dom'
import { Contact, LEGAL, LegalPage } from './legal'

/**
 * Chính sách bảo mật / Thông báo xử lý dữ liệu cá nhân.
 * Soạn theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và văn bản hướng dẫn, Luật An ninh mạng 2018.
 * Nội dung phải khớp với những gì app thật sự làm; khi thêm tính năng thu thập dữ liệu mới thì cập nhật trang này.
 */
export default function Privacy() {
  const s = LEGAL.site
  return (
    <LegalPage
      title="Chính sách bảo mật"
      intro={
        <>
          <p>
            Chính sách này là thông báo về việc xử lý dữ liệu cá nhân khi bạn dùng website {s}, gồm: dữ liệu nào được thu thập, dùng
            để làm gì, lưu ở đâu, chia sẻ với ai, lưu bao lâu và bạn có những quyền gì.
          </p>
          <p>
            Chính sách được xây dựng theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và các văn bản hướng dẫn, Luật An ninh mạng năm
            2018 và các quy định pháp luật Việt Nam có liên quan.
          </p>
          <p className="rounded-2xl bg-sage/50 px-4 py-3">
            <b>Tóm tắt:</b> Bạn có thể học mà không cần tài khoản; khi đó mọi dữ liệu chỉ nằm trên trình duyệt của bạn. Chỉ khi bạn
            đăng nhập bằng Google, {s} mới lưu tên, email, ảnh đại diện và các thẻ ôn tập của bạn trên máy chủ. {s} không bán dữ liệu,
            không chạy quảng cáo và không dùng công cụ theo dõi hành vi.
          </p>
        </>
      }
      sections={[
        {
          id: 'chu-the',
          title: 'Bên kiểm soát và xử lý dữ liệu',
          body: (
            <>
              <p>
                Bên kiểm soát và xử lý dữ liệu cá nhân: <b>{LEGAL.owner}</b>. Mọi yêu cầu về dữ liệu cá nhân xin gửi qua <Contact />.
              </p>
            </>
          ),
        },
        {
          id: 'du-lieu',
          title: 'Dữ liệu cá nhân được thu thập',
          body: (
            <>
              <p>
                <b>a) Khi bạn đăng nhập bằng Google</b> (không bắt buộc): tên hiển thị, địa chỉ email, ảnh đại diện và mã định danh
                tài khoản do Google cung cấp; các thẻ flashcard và lịch ôn tập của bạn để đồng bộ giữa các thiết bị.
              </p>
              <p>
                <b>b) Dữ liệu chỉ lưu trên trình duyệt của bạn</b> (localStorage, không gửi về máy chủ của {s}): tiến độ khóa học và
                bài ngữ pháp, sổ tay từ vựng, ghi chú, cài đặt, lựa chọn luyện tập, điểm và bảng xếp hạng trò chơi trên máy.
              </p>
              <p>
                <b>c) Bản ghi âm ở phần Luyện nói</b> chỉ được ghi và phát lại ngay trên máy của bạn, không được tải lên hay lưu lại.
              </p>
              <p>
                <b>d) Dữ liệu kỹ thuật</b>: như mọi website, khi tải trang, trình duyệt gửi địa chỉ IP, loại trình duyệt và thời điểm
                truy cập tới máy chủ lưu trữ trang (Cloudflare) và tới các dịch vụ nêu ở mục 5.
              </p>
              <p>
                {s} <b>không</b> thu thập dữ liệu cá nhân nhạy cảm (sức khỏe, sinh trắc học, tài chính, vị trí chính xác…), không
                yêu cầu số điện thoại, số giấy tờ tùy thân hay thông tin thanh toán.
              </p>
            </>
          ),
        },
        {
          id: 'muc-dich',
          title: 'Mục đích xử lý',
          body: (
            <ul>
              <li>Cho phép bạn đăng nhập và nhận diện tài khoản.</li>
              <li>Lưu và đồng bộ thẻ ôn tập, lịch ôn giữa các thiết bị.</li>
              <li>Cung cấp các chức năng học: phát âm, dịch, video, nét chữ, trò chơi.</li>
              <li>Bảo đảm an toàn, phát hiện và ngăn chặn truy cập trái phép.</li>
              <li>Trả lời góp ý, yêu cầu của bạn và thực hiện nghĩa vụ theo quy định pháp luật.</li>
            </ul>
          ),
        },
        {
          id: 'dong-y',
          title: 'Sự đồng ý của bạn',
          body: (
            <>
              <p>
                Bằng việc chủ động đăng nhập, bạn đồng ý cho {s} xử lý dữ liệu nêu ở mục 2a cho các mục đích ở mục 3. Bạn có thể rút
                lại sự đồng ý bất cứ lúc nào bằng cách đăng xuất và{' '}
                <Link to="/xoa-tai-khoan" className="font-semibold text-brick underline underline-offset-2">
                  xoá tài khoản
                </Link>
                ; việc rút lại không ảnh hưởng tới tính hợp pháp của việc xử lý trước đó.
              </p>
              <p>
                Người dưới 16 tuổi chỉ nên đăng nhập khi cha mẹ hoặc người giám hộ đã đồng ý. Nếu bạn là cha mẹ / người giám hộ và
                muốn xoá dữ liệu của trẻ, hãy liên hệ qua <Contact />.
              </p>
            </>
          ),
        },
        {
          id: 'chia-se',
          title: 'Bên thứ ba và chuyển dữ liệu ra nước ngoài',
          body: (
            <>
              <p>{s} dùng các dịch vụ sau; máy chủ của các dịch vụ này có thể đặt ngoài lãnh thổ Việt Nam:</p>
              <ul>
                <li>
                  <b>Google Firebase</b> (Authentication, Cloud Firestore): đăng nhập và lưu thẻ ôn tập khi bạn đăng nhập.
                </li>
                <li>
                  <b>Cloudflare Pages</b>: lưu trữ và phân phối website.
                </li>
                <li>
                  <b>YouTube</b> (chế độ tăng cường quyền riêng tư youtube-nocookie.com): phát video ở phần Shadowing; Google có thể
                  đặt cookie khi bạn bấm phát video.
                </li>
                <li>
                  <b>MyMemory</b> (translated.net): khi bạn dùng chức năng Dịch, đoạn văn bạn nhập được gửi tới dịch vụ này để dịch.
                  Không nhập thông tin cá nhân vào ô dịch.
                </li>
                <li>
                  <b>jsDelivr, Google Fonts</b>: tải dữ liệu nét chữ và phông chữ khi cần.
                </li>
              </ul>
              <p>
                {s} không bán, không cho thuê và không chia sẻ dữ liệu cá nhân của bạn cho bên nào khác vì mục đích quảng cáo. Dữ
                liệu chỉ được cung cấp cho cơ quan nhà nước có thẩm quyền khi có yêu cầu hợp pháp theo quy định pháp luật.
              </p>
            </>
          ),
        },
        {
          id: 'luu-tru',
          title: 'Thời gian lưu trữ',
          body: (
            <ul>
              <li>Dữ liệu tài khoản và thẻ ôn tập: lưu cho tới khi bạn xoá tài khoản.</li>
              <li>Dữ liệu trên trình duyệt: lưu cho tới khi bạn xoá trên trang Xoá tài khoản hoặc xoá dữ liệu trình duyệt.</li>
              <li>Nhật ký kỹ thuật của nhà cung cấp hạ tầng: theo thời hạn lưu của nhà cung cấp đó.</li>
            </ul>
          ),
        },
        {
          id: 'quyen',
          title: 'Quyền của bạn',
          body: (
            <>
              <p>Theo pháp luật về bảo vệ dữ liệu cá nhân, bạn có quyền:</p>
              <ul>
                <li>được biết về hoạt động xử lý dữ liệu cá nhân của mình;</li>
                <li>đồng ý hoặc không đồng ý, và rút lại sự đồng ý;</li>
                <li>xem, chỉnh sửa và yêu cầu cung cấp dữ liệu cá nhân của mình;</li>
                <li>yêu cầu xoá dữ liệu, hạn chế xử lý dữ liệu và phản đối việc xử lý dữ liệu;</li>
                <li>khiếu nại, tố cáo, khởi kiện và yêu cầu bồi thường thiệt hại theo quy định pháp luật;</li>
                <li>tự bảo vệ dữ liệu cá nhân của mình.</li>
              </ul>
              <p>
                Bạn có thể tự xoá ngay tài khoản và dữ liệu tại trang{' '}
                <Link to="/xoa-tai-khoan" className="font-semibold text-brick underline underline-offset-2">
                  Xoá tài khoản
                </Link>
                . Với các yêu cầu khác, hãy gửi qua <Contact />; {s} sẽ phản hồi trong thời hạn pháp luật quy định.
              </p>
            </>
          ),
        },
        {
          id: 'bao-mat',
          title: 'Biện pháp bảo vệ dữ liệu',
          body: (
            <>
              <p>
                Kết nối tới website luôn được mã hoá (HTTPS). Dữ liệu trên Firestore được phân quyền để mỗi tài khoản chỉ đọc và ghi
                được dữ liệu của chính mình. {s} không lưu mật khẩu của bạn; việc đăng nhập do Google thực hiện.
              </p>
              <p>
                Khi xảy ra sự cố lộ, mất dữ liệu cá nhân, {s} sẽ thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Bộ Công an)
                và cho người dùng bị ảnh hưởng theo thời hạn pháp luật quy định.
              </p>
            </>
          ),
        },
        {
          id: 'cookie',
          title: 'Cookie và lưu trữ trên trình duyệt',
          body: (
            <p>
              {s} không dùng cookie quảng cáo hay theo dõi. Website dùng bộ nhớ của trình duyệt (localStorage, IndexedDB) để lưu tiến
              độ học và giữ trạng thái đăng nhập. Video YouTube và dịch vụ Google có thể dùng cookie riêng theo chính sách của Google.
            </p>
          ),
        },
        {
          id: 'thay-doi',
          title: 'Thay đổi chính sách',
          body: (
            <p>
              Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ được đổi. Nếu thay đổi ảnh hưởng đáng kể tới quyền của bạn,{' '}
              {s} sẽ thông báo trên website trước khi áp dụng.
            </p>
          ),
        },
        {
          id: 'lien-he',
          title: 'Liên hệ',
          body: (
            <p>
              Mọi câu hỏi, yêu cầu hoặc khiếu nại về dữ liệu cá nhân xin gửi qua <Contact />.
            </p>
          ),
        },
      ]}
    />
  )
}
