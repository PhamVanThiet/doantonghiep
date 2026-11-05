import { useState, useRef } from 'react'
import { AlertCircle, ArrowLeft, KeyRound, LogOut, BookOpen, Camera, Upload, Trash2 } from 'lucide-react'
import { Button, Input, ConfirmDialog, toast } from '../../../components/ui'
import { changePassword, logoutAll } from '../../auth/services/auth.service'
import type { User } from '../models/user.model'
import { UserGuideModal } from './UserGuideModal'

interface ProfileSettingsViewProps {
  user: User
  onBack: () => void
  onSuccessLogoutAll: () => void
  onOpenGuide?: () => void
}

export function ProfileSettingsView({ user, onBack, onSuccessLogoutAll, onOpenGuide }: ProfileSettingsViewProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [showGuide, setShowGuide] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const avatarStorageKey = `avatar_${user.id}`
  const [avatar, setAvatar] = useState<string | null>(() => localStorage.getItem(avatarStorageKey))

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP)')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Kích thước ảnh tối đa là 5MB')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      setAvatar(dataUrl)
      localStorage.setItem(avatarStorageKey, dataUrl)
      window.dispatchEvent(new CustomEvent('avatar:updated', { detail: { userId: user.id, avatarUrl: dataUrl } }))
      toast.success('Đã tải và cập nhật ảnh đại diện thành công!')
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveAvatar = () => {
    setAvatar(null)
    localStorage.removeItem(avatarStorageKey)
    if (fileInputRef.current) fileInputRef.current.value = ''
    window.dispatchEvent(new CustomEvent('avatar:updated', { detail: { userId: user.id, avatarUrl: null } }))
    toast.info('Đã xóa ảnh đại diện')
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      await changePassword({ currentPassword, newPassword, confirmPassword })
      setSuccess('Đổi mật khẩu thành công')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi đổi mật khẩu')
    } finally {
      setLoading(false)
    }
  }

  const handleLogoutAll = async () => {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      await logoutAll()
      onSuccessLogoutAll() // triggers redirect to login via controller
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi đăng xuất')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="flex h-14 items-center justify-between bg-brand-black px-5 text-white shadow-sm md:px-6">
        <div className="flex items-center gap-3">
          <Button
            as="button"
            variant="ghost"
            aria-label="Quay lại"
            title="Quay lại"
            onClick={onBack}
            className="!text-white hover:!bg-white/20 font-medium"
            size="sm"
            leadingIcon={<ArrowLeft size={18} />}
          >
            Quay lại
          </Button>
          <div className="h-5 w-px bg-white/20 mx-1 hidden sm:block" />
          <h1 className="text-base sm:text-lg font-semibold tracking-wide">Hồ sơ cá nhân & Cài đặt tài khoản</h1>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onBack}
          leadingIcon={<ArrowLeft size={15} />}
        >
          Trở về trang trước
        </Button>
      </header>

      <main className="mx-auto max-w-2xl p-6 md:p-10">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-6 border-b border-line pb-6">
            <div className="flex flex-wrap items-center gap-5">
              {/* Avatar with Camera badge */}
              <div className="relative group">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-3xl font-extrabold text-white uppercase shadow-md overflow-hidden cursor-pointer border-2 border-line/60 hover:opacity-90 transition"
                  title="Bấm để tải ảnh đại diện mới"
                >
                  {avatar ? (
                    <img src={avatar} alt={user.username} className="size-full object-cover" />
                  ) : (
                    user.username.charAt(0)
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 grid size-7 place-items-center rounded-full bg-brand text-white border-2 border-white shadow-sm hover:scale-110 transition cursor-pointer"
                  title="Thay đổi ảnh đại diện"
                >
                  <Camera size={14} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              <div>
                <h2 className="text-xl font-bold text-ink">{user.username}</h2>
                <p className="text-sm text-muted">{user.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-full bg-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-brand">
                    Vai trò: {user.role}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="!py-1 !px-2.5 !text-xs font-semibold"
                    leadingIcon={<Upload size={13} />}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Tải ảnh lên
                  </Button>
                  {avatar && (
                    <Button
                      type="button"
                      variant="ghost"
                      tone="danger"
                      size="sm"
                      className="!py-1 !px-2 !text-xs font-semibold"
                      leadingIcon={<Trash2 size={13} />}
                      onClick={handleRemoveAvatar}
                    >
                      Xóa ảnh
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onBack}
              leadingIcon={<ArrowLeft size={15} />}
            >
              Quay lại trang trước
            </Button>
          </div>

          <div className="space-y-8">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger font-medium">
                <AlertCircle size={16} />
                <p>{error}</p>
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm text-success border border-success/20">
                <KeyRound size={16} />
                <p>{success}</p>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <h4 className="font-semibold border-b border-line pb-2">Đổi mật khẩu</h4>
              <Input
                type="password"
                label="Mật khẩu hiện tại"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                type="password"
                label="Mật khẩu mới"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
              <Input
                type="password"
                label="Xác nhận mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onBack}
                  leadingIcon={<ArrowLeft size={15} />}
                >
                  Quay lại (Không thay đổi)
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={loading}
                  disabled={loading || !currentPassword || !newPassword || !confirmPassword}
                >
                  Cập nhật mật khẩu
                </Button>
              </div>
            </form>

            <div className="space-y-4 pt-4 border-t border-line">
              <h4 className="font-semibold border-b border-line pb-2">
                Trợ giúp & Hướng dẫn sử dụng
              </h4>
              <p className="text-sm text-muted">
                Xem quy trình vận hành dự án từ lúc khởi tạo đến khi đóng Sprint (A → Z), phân quyền từng vai trò và chi tiết các tính năng hệ thống.
              </p>
              <Button
                type="button"
                variant="secondary"
                className="w-full justify-center"
                leadingIcon={<BookOpen size={16} />}
                onClick={() => onOpenGuide ? onOpenGuide() : setShowGuide(true)}
              >
                Xem Hướng dẫn sử dụng dự án (A → Z)
              </Button>
            </div>

            <div className="space-y-4 pt-4">
              <h4 className="font-semibold border-b border-line pb-2">Bảo mật</h4>
              <p className="text-sm text-body">
                Đăng xuất tài khoản khỏi tất cả các thiết bị và trình duyệt khác. Bạn sẽ phải đăng nhập lại trên các thiết bị đó.
              </p>
              <Button
                type="button"
                variant="danger"
                className="w-full justify-center"
                leadingIcon={<LogOut size={16} />}
                onClick={() => setShowLogoutConfirm(true)}
              >
                Đăng xuất khỏi tất cả thiết bị
              </Button>
            </div>

            <div className="pt-6 border-t border-line flex justify-center">
              <Button
                type="button"
                variant="ghost"
                className="w-full text-muted hover:text-ink font-semibold"
                leadingIcon={<ArrowLeft size={16} />}
                onClick={onBack}
              >
                Quay lại trang làm việc trước đó
              </Button>
            </div>
          </div>
        </div>
      </main>

      <UserGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
      />

      <ConfirmDialog
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        title="Xác nhận đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi tất cả thiết bị không? Thao tác này sẽ yêu cầu bạn đăng nhập lại ở mọi nơi."
        confirmLabel="Đăng xuất ngay"
        onConfirm={handleLogoutAll}
      />
    </div>
  )
}
