# Đóng góp vào dự án

## Quy trình đề xuất

1. Đồng bộ nhánh `main`.
2. Tạo nhánh theo dạng `feature/<ten-ngan>`, `fix/<ten-ngan>` hoặc `docs/<ten-ngan>`.
3. Giữ mỗi commit tập trung vào một thay đổi có ý nghĩa.
4. Chạy build/test liên quan trước khi push.
5. Tạo pull request, mô tả mục tiêu, cách kiểm thử và ảnh hưởng cấu hình/database.
6. Chờ review trước khi merge.

## Không được commit

- Secret, token, password, connection string thật hoặc file `.env`.
- Thư mục build/cache như `bin`, `obj`, `node_modules`, `dist`.
- Database dump, log hoặc dữ liệu cá nhân.
- Cấu hình local chỉ phù hợp với máy của một thành viên.

Nếu một secret bị commit nhầm, dừng chia sẻ secret đó, thông báo nhóm và thu hồi/cấp lại ngay. Chỉ xóa file khỏi commit mới là chưa đủ.

