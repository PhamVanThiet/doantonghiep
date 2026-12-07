import { CheckCircle2, ClipboardList } from 'lucide-react'
import { Button, Modal } from '../../../components/ui'
import type { LoginTaskReminder } from '../models/auth.model'

interface LoginTaskReminderModalProps {
  reminder: LoginTaskReminder | null
  onConfirm: () => void
  onViewTasks?: () => void
}

export function LoginTaskReminderModal({
  reminder,
  onConfirm,
  onViewTasks,
}: LoginTaskReminderModalProps) {
  if (!reminder) return null

  const hasPendingTasks = reminder.pendingTaskCount > 0

  return (
    <Modal
      open={Boolean(reminder)}
      title={reminder.title}
      description="Thông báo trạng thái công việc khi đăng nhập"
      maxWidthClass="max-w-[460px]"
      onClose={onConfirm}
    >
      <div className="space-y-5">
        <div
          className={`flex items-start gap-3.5 rounded-xl border p-4 ${
            hasPendingTasks
              ? 'border-amber-200 bg-amber-50/70 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
          }`}
        >
          <span
            className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${
              hasPendingTasks ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {hasPendingTasks ? <ClipboardList size={20} /> : <CheckCircle2 size={20} />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-6">{reminder.message}</p>
            <p className="mt-1 text-xs text-muted">
              Nội dung này cũng đã được lưu trong mục Thông báo của bạn.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2.5">
          {hasPendingTasks && onViewTasks && (
            <Button variant="secondary" onClick={onViewTasks}>
              Xem công việc
            </Button>
          )}
          <Button variant="primary" onClick={onConfirm}>
            Xác nhận
          </Button>
        </div>
      </div>
    </Modal>
  )
}
