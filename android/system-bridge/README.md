# TwinDesk System Bridge v1

Hai module nội bộ trong Gradle của TwinDesk. SDK chứa AIDL và BridgeClient. Service là APK riêng, chỉ được tạo khi có kết nối. V1 chỉ kiểm tra kết nối (HEALTH), chưa cung cấp thao tác đặc quyền. Không dùng mạng, IAM, root hay ROM tùy chỉnh.

## Build trên Windows

Từ gốc repo, dùng JDK 17+, Android SDK Platform 37 và PowerShell.

```powershell
Set-Location android
.\gradlew.bat :system-bridge:sdk:testDebugUnitTest :system-bridge:service:assembleDebug :app:assembleFullDebug
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
Get-ChildItem system-bridge/service/build/outputs/apk/debug, app/build/outputs/apk/full/debug -Filter *.apk
```

Dùng thiết bị thử hoặc hồ sơ sạch. APK ở fork có cùng ID với TwinDesk gốc và có thể khác khóa ký. Không gỡ bản đang dùng nếu chưa sao lưu. Hai APK debug phải được build cùng khóa trên cùng máy. Có thể cài bằng trình quản lý tệp.

## Kiểm thử với Developer Options tắt

1. Cài TwinDesk full debug trước. Mở biểu tượng TwinDesk Bridge Check riêng trên launcher. Kỳ vọng ABSENT. Kiểm tra ứng dụng TwinDesk chính vẫn mở được.
2. Cài APK service cùng hồ sơ. Service không có biểu tượng. Quay lại màn hình kiểm tra, kỳ vọng READY. Nếu quyền chữ ký chưa được cập nhật, cài lại đè APK TwinDesk cùng khóa rồi kiểm tra lại.
3. Gỡ riêng APK service và mở lại màn hình kiểm tra. Kỳ vọng ABSENT. Trên thiết bị thử sạch, thử service ký bằng khóa khác, kỳ vọng UNTRUSTED nếu cài được.
4. Kiểm tra bản release không có biểu tượng kiểm tra. Chỉ debug gọi probe. Không có thao tác nào buộc TwinDesk phải có service.

UNAVAILABLE nghĩa là bind thất bại, mất kết nối, hết thời gian chờ 3 giây hoặc thiếu HEALTH. INCOMPATIBLE nghĩa là phiên bản API chưa tương thích. Timeout ngừng chờ kết quả ở UI, không hủy giao dịch Binder đang chạy.

## Ranh giới bảo mật

Service yêu cầu quyền signature, kiểm tra UID, package duy nhất và chữ ký ở mỗi giao dịch. SDK kiểm tra chữ ký service trước khi bind đích danh. Không dùng shared UID. Không cấp quyền đặc biệt cho khóa debug. Chưa dùng cấu hình release hiện tại để phân phối vì app còn dùng khóa debug. Trước khi phát hành cần cấu hình khóa riêng ổn định chung cho hai APK và kiểm thử nâng cấp.

Giữ nguyên thứ tự phương thức AIDL. Chỉ thêm capability khi đã có triển khai, kiểm tra quyền và cách thu hồi. Không đưa shell hoặc lệnh tùy ý vào giao diện. Khi thêm adapter Xiaomi.eu hoặc LineageOS, đặt sau service và giữ SDK độc lập với ROM.
