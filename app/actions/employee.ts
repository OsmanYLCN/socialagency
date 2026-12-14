'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getEmployee } from '@/lib/auth'
import { getFormString, isValidUuid, validateHttpUrl } from '@/lib/validation'
import { task_status, notification_type } from '@prisma/client'

// Görevi açık iş havuzundan çalışanın üzerine alır (atomik yarış durumu korumalı)
export async function claimTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')

  if (!isValidUuid(taskId)) {
    return { error: 'Geçerli bir görev kimliği zorunludur.' }
  }

  const employee = await getEmployee()
  if (!employee?.agencyId) {
    return { error: 'Bu işlem için yetkili çalışan oturumu gereklidir.' }
  }

  try {
    const claimed = await prisma.$transaction(async (tx) => {
      const updated = await tx.tasks.updateMany({
        where: {
          id: taskId,
          agency_id: employee.agencyId,
          is_active: true,
          assignee_id: null,
          status: task_status.unassigned,
        },
        data: {
          assignee_id: employee.id,
          status: task_status.assigned,
        },
      })
      if (updated.count !== 1) return null

      return tx.tasks.findFirst({
        where: { id: taskId, agency_id: employee.agencyId },
        include: { brands: { select: { name: true } } },
      })
    })

    if (!claimed) {
      return { error: 'Bu görev artık iş havuzunda değil veya başka bir çalışana atanmış.' }
    }

    // Ajans sahibine bildirim gönder
    const agencyOwner = await prisma.profiles.findFirst({
      where: {
        agency_id: employee.agencyId,
        role: 'agency_owner',
        is_active: true,
      },
      select: { id: true },
    })

    if (agencyOwner) {
      const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ') || 'Bir çalışan'
      try {
        await prisma.notifications.create({
          data: {
            profile_id: agencyOwner.id,
            task_id: taskId,
            type: notification_type.assignment,
            message: `${employeeName}, ${claimed.brands.name} markasına ait görevi iş havuzundan üzerine aldı.`,
          },
        })
      } catch {
        // Bildirim hatası ana işlemi engellemez
      }
    }

    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    return { success: true }
  } catch {
    return { error: 'Görev üstlenilirken bir hata oluştu.' }
  }
}

// Görevi iş havuzuna geri iade eder (yalnızca aktif üretim/revize aşamalarında)
export async function releaseTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')

  if (!isValidUuid(taskId)) {
    return { error: 'Geçerli bir görev kimliği zorunludur.' }
  }

  const employee = await getEmployee()
  if (!employee?.agencyId) {
    return { error: 'Bu işlem için yetkili çalışan oturumu gereklidir.' }
  }

  try {
    const releasedTask = await prisma.$transaction(async (tx) => {
      const existing = await tx.tasks.findFirst({
        where: {
          id: taskId,
          assignee_id: employee.id,
          agency_id: employee.agencyId,
          is_active: true,
        },
        include: {
          brands: { select: { name: true } },
        },
      })
      if (!existing) return { error: 'Görev bulunamadı veya size ait değil.' }

      if (
        existing.status !== task_status.assigned &&
        existing.status !== task_status.revision_requested
      ) {
        return { error: 'Onay bekleyen veya tamamlanmış görevler iş havuzuna geri bırakılamaz.' }
      }

      const updated = await tx.tasks.updateMany({
        where: {
          id: taskId,
          assignee_id: employee.id,
          agency_id: employee.agencyId,
          status: existing.status,
        },
        data: {
          assignee_id: null,
          status: task_status.unassigned,
        },
      })
      if (updated.count !== 1) return { error: 'Görev durumu değiştiği için işlem tamamlanamadı.' }

      return { task: existing }
    })

    if ('error' in releasedTask) {
      return { error: releasedTask.error }
    }

    // Ajans sahibine bildirim gönder
    const agencyOwner = await prisma.profiles.findFirst({
      where: {
        agency_id: employee.agencyId,
        role: 'agency_owner',
        is_active: true,
      },
      select: { id: true },
    })

    if (agencyOwner) {
      const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ') || 'Bir çalışan'
      try {
        await prisma.notifications.create({
          data: {
            profile_id: agencyOwner.id,
            task_id: taskId,
            type: notification_type.system,
            message: `${employeeName}, ${releasedTask.task.brands.name} markasına ait görevi iş havuzuna geri bıraktı.`,
          },
        })
      } catch {
        // Bildirim hatası ana işlemi engellemez
      }
    }

    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    return { success: true }
  } catch {
    return { error: 'Görev havuza bırakılırken hata oluştu.' }
  }
}

// Çalışanın görev içeriğini/linkini güncellemesi ve onaya göndermesi
export async function updateEmployeeTaskContentUrlAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const contentUrl = getFormString(formData, 'content_url')
  const sendToApproval = getFormString(formData, 'send_to_approval') === 'true'

  if (!isValidUuid(taskId)) return { error: 'Geçerli bir görev kimliği gereklidir.' }

  const employee = await getEmployee()
  if (!employee?.agencyId) {
    return { error: 'Bu işlem için yetkili çalışan oturumu gereklidir.' }
  }

  const urlError = validateHttpUrl(contentUrl, 'İçerik bağlantısı')
  if (urlError) return { error: urlError }

  if (sendToApproval && !contentUrl) {
    return { error: 'Görevi onaya göndermeden önce geçerli bir içerik linki (Drive, Figma vb.) eklemelisiniz.' }
  }

  try {
    const task = await prisma.tasks.findFirst({
      where: {
        id: taskId,
        assignee_id: employee.id,
        agency_id: employee.agencyId,
        is_active: true,
      },
      include: {
        brands: { select: { name: true } },
      },
    })

    if (!task) return { error: 'Görev bulunamadı veya üzerinize atanmış değil.' }
    if (task.status === task_status.completed) {
      return { error: 'Tamamlanmış görevlerin içeriği değiştirilemez.' }
    }

    const newStatus = sendToApproval ? task_status.pending_approval : task.status

    const updated = await prisma.tasks.updateMany({
      where: {
        id: taskId,
        assignee_id: employee.id,
        agency_id: employee.agencyId,
        status: { not: task_status.completed },
      },
      data: {
        content_url: contentUrl || null,
        status: newStatus,
      },
    })
    if (updated.count !== 1) {
      return { error: 'Görev güncellenemedi.' }
    }

    if (sendToApproval) {
      const agencyOwner = await prisma.profiles.findFirst({
        where: {
          agency_id: employee.agencyId,
          role: 'agency_owner',
          is_active: true,
        },
        select: { id: true },
      })

      if (agencyOwner) {
        const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ') || 'Ekip üyesi'
        try {
          await prisma.notifications.create({
            data: {
              profile_id: agencyOwner.id,
              task_id: taskId,
              type: notification_type.approval,
              message: `${employeeName}, ${task.brands.name} markasına ait görevi incelemeniz için onaya gönderdi.`,
            },
          })
        } catch {
          // Bildirim hatası ana işlemi engellemez
        }
      }
    }

    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    return { success: true }
  } catch {
    return { error: 'İçerik linki kaydedilirken hata oluştu.' }
  }
}

// Göreve çalışan tarafından yorum eklenmesi
export async function addEmployeeTaskCommentAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const commentText = getFormString(formData, 'comment_text')

  if (!isValidUuid(taskId) || !commentText.trim()) {
    return { error: 'Geçerli görev ve yorum metni zorunludur.' }
  }
  if (commentText.trim().length > 2000) {
    return { error: 'Yorum en fazla 2000 karakter olabilir.' }
  }

  const employee = await getEmployee()
  if (!employee?.agencyId) {
    return { error: 'Bu işlem için yetkili çalışan oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: {
      id: taskId,
      agency_id: employee.agencyId,
      is_active: true,
      OR: [{ assignee_id: employee.id }, { assignee_id: null }],
    },
    include: {
      brands: { select: { name: true } },
    },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu göreve yorum yetkiniz yok.' }

  try {
    await prisma.task_comments.create({
      data: {
        task_id: taskId,
        profile_id: employee.id,
        comment_text: commentText.trim(),
      },
    })

    // Ajans sahibine bildirim gönder
    const agencyOwner = await prisma.profiles.findFirst({
      where: {
        agency_id: employee.agencyId,
        role: 'agency_owner',
        is_active: true,
      },
      select: { id: true },
    })

    if (agencyOwner) {
      const employeeName = [employee.firstName, employee.lastName].filter(Boolean).join(' ') || 'Ekip üyesi'
      try {
        await prisma.notifications.create({
          data: {
            profile_id: agencyOwner.id,
            task_id: taskId,
            type: notification_type.comment,
            message: `${employeeName}, ${task.brands.name} görevine yeni bir yorum yazdı: "${commentText.trim().slice(0, 60)}"`,
          },
        })
      } catch {
        // Bildirim hatası ana işlemi engellemez
      }
    }

    revalidatePath('/employee/tasks')
    revalidatePath('/agency/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Yorum eklenirken hata oluştu.'
    return { error: msg }
  }
}
