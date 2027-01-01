'use server'

import { revalidatePath } from 'next/cache'
import { getServiceClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import {
  getAgencyOwner as getAnyAgencyOwner,
  getApprovedAgencyOwner as getAgencyOwner,
} from '@/lib/auth'
import {
  getFormString,
  normalizeHttpUrl,
  parseNonNegativeNumber,
  sanitizeInstagramHandle,
  validateDate,
  validateEmail,
  validateHttpUrl,
  validatePassword,
} from '@/lib/validation'
import { content_type, platform_type, task_status, notification_type, transaction_type, transaction_category, work_model_type } from '@prisma/client'
import { normalizeCurrency, normalizeTimezone } from '@/lib/currency'
import { ensureSuperAdminSchema } from '@/lib/super-admin-db'

function isPlatform(value: string): value is platform_type {
  return Object.values(platform_type).includes(value as platform_type)
}

function isContentType(value: string): value is content_type {
  return Object.values(content_type).includes(value as content_type)
}

function isTaskStatus(value: string): value is task_status {
  return Object.values(task_status).includes(value as task_status)
}

// Marka ve müşteri kullanıcısı oluşturur
export async function createCustomerAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const brandName = getFormString(formData, 'brand_name')
  const contactEmail = getFormString(formData, 'contact_email')
  const password = getFormString(formData, 'password')
  const monthlyFeeStr = getFormString(formData, 'monthly_fee')
  const authorizedName = getFormString(formData, 'authorized_name')
  const phone = getFormString(formData, 'phone')
  const sector = getFormString(formData, 'sector')
  const rawWebsite = getFormString(formData, 'website')
  const rawInstagram = getFormString(formData, 'instagram')
  const city = getFormString(formData, 'city')
  const billingTitle = getFormString(formData, 'billing_title')
  const taxId = getFormString(formData, 'tax_id')
  const taxOffice = getFormString(formData, 'tax_office')
  const notes = getFormString(formData, 'notes')

  if (!brandName) return { error: 'Marka adı zorunludur.' }
  if (brandName.length > 255) return { error: 'Marka adı çok uzun.' }
  const emailError = validateEmail(contactEmail)
  if (emailError) return { error: emailError }
  const passwordError = validatePassword(password)
  if (passwordError) return { error: passwordError }
  const websiteErr = validateHttpUrl(rawWebsite, 'Web sitesi', true)
  if (websiteErr) return { error: websiteErr }
  const website = normalizeHttpUrl(rawWebsite, true)
  const instagram = sanitizeInstagramHandle(rawInstagram)

  const agencyOwner = await getAgencyOwner()

  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  // Paket marka/müşteri kotası kontrolü
  const [agencyQuota, currentBrandsCount] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { max_brands: true },
    }),
    prisma.brands.count({ where: { agency_id: agencyOwner.agencyId } }),
  ])
  if (
    agencyQuota?.max_brands !== null &&
    agencyQuota?.max_brands !== undefined &&
    agencyQuota.max_brands > 0 &&
    currentBrandsCount >= agencyQuota.max_brands
  ) {
    return {
      error: `Mevcut paketinizin marka/müşteri limitine (${agencyQuota.max_brands}) ulaştınız. Limit artışı için platform yönetimiyle iletişime geçebilirsiniz.`,
    }
  }

  const monthlyFee = parseNonNegativeNumber(monthlyFeeStr, 'Aylık ücret')
  if (typeof monthlyFee === 'string') return { error: monthlyFee }

  const nameParts = authorizedName.trim().split(/\s+/).filter(Boolean)
  const firstName = nameParts[0] || brandName
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : authorizedName ? '' : '(Müşteri)'

  let serviceClient
  try {
    serviceClient = getServiceClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase bağlantı hatası.'
    return { error: msg }
  }

  const { data: authUser, error: authError } = await serviceClient.auth.admin.createUser({
    email: contactEmail,
    password,
    email_confirm: true,
    user_metadata: {
      brand_name: brandName,
      role: 'customer',
      first_name: firstName,
      last_name: lastName,
      phone: phone || null,
      sector: sector || null,
      website: website || null,
      instagram: instagram || null,
      city: city || null,
      billing_title: billingTitle || null,
      tax_id: taxId || null,
      tax_office: taxOffice || null,
      notes: notes || null,
    },
  })

  if (authError || !authUser.user) {
    const msg = authError?.message ?? 'Kullanıcı hesabı oluşturulamadı.'
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return { error: 'Bu e-posta adresi ile kayıtlı bir kullanıcı zaten var.' }
    }
    return { error: msg }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const brand = await tx.brands.create({
        data: {
          agency_id: agencyOwner.agencyId!,
          name: brandName,
          monthly_fee: monthlyFee,
        }
      })

      await tx.profiles.create({
        data: {
          id: authUser.user.id,
          agency_id: agencyOwner.agencyId!,
          brand_id: brand.id,
          role: 'customer',
          first_name: firstName,
          last_name: lastName,
          is_active: true,
        }
      })
    })

    revalidatePath('/agency/customers')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const { error: deleteErr } = await serviceClient.auth.admin.deleteUser(authUser.user.id)
    if (deleteErr) {
      console.error('createCustomerAction auth rollback failed:', deleteErr.message)
    }
    const msg = err instanceof Error ? err.message : 'Kayıt işlemi tamamlanamadı'
    return { error: `Müşteri ve marka oluşturulamadı: ${msg}` }
  }
}

// Yeni ajans çalışanı oluşturur
export async function createEmployeeAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const firstName = getFormString(formData, 'first_name')
  const lastName = getFormString(formData, 'last_name')
  const email = getFormString(formData, 'email')
  const password = getFormString(formData, 'password')
  const salaryStr = getFormString(formData, 'salary')
  const phone = getFormString(formData, 'phone')
  const department = getFormString(formData, 'department')
  const title = getFormString(formData, 'title')
  const workType = getFormString(formData, 'work_type')
  const startDate = getFormString(formData, 'start_date')
  const city = getFormString(formData, 'city')
  const iban = getFormString(formData, 'iban')
  const emergencyContact = getFormString(formData, 'emergency_contact')
  const notes = getFormString(formData, 'notes')

  if (!firstName || !lastName) return { error: 'Ad ve soyad zorunludur.' }
  const emailError = validateEmail(email)
  if (emailError) return { error: emailError }
  const passwordError = validatePassword(password)
  if (passwordError) return { error: passwordError }

  const agencyOwner = await getAgencyOwner()

  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  // Paket çalışan kotası kontrolü
  const [agencyEmpQuota, currentEmployeesCount] = await Promise.all([
    prisma.agencies.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { max_employees: true },
    }),
    prisma.profiles.count({
      where: { agency_id: agencyOwner.agencyId, role: 'employee' },
    }),
  ])
  if (
    agencyEmpQuota?.max_employees !== null &&
    agencyEmpQuota?.max_employees !== undefined &&
    agencyEmpQuota.max_employees > 0 &&
    currentEmployeesCount >= agencyEmpQuota.max_employees
  ) {
    return {
      error: `Mevcut paketinizin çalışan limitine (${agencyEmpQuota.max_employees}) ulaştınız. Limit artışı için platform yönetimiyle iletişime geçebilirsiniz.`,
    }
  }

  const salary = parseNonNegativeNumber(salaryStr, 'Maaş')
  if (typeof salary === 'string') return { error: salary }

  let serviceClient
  try {
    serviceClient = getServiceClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase bağlantı hatası.'
    return { error: msg }
  }

  const { data: authUser, error: authError } = await serviceClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      role: 'employee',
      phone: phone || null,
      department: department || null,
      title: title || null,
      work_type: workType || null,
      start_date: startDate || null,
      city: city || null,
      iban: iban || null,
      emergency_contact: emergencyContact || null,
      notes: notes || null,
    },
  })

  if (authError || !authUser.user) {
    const msg = authError?.message ?? 'Çalışan hesabı oluşturulamadı.'
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return { error: 'Bu e-posta adresi zaten kullanımda.' }
    }
    return { error: msg }
  }

  const { error: profileError } = await serviceClient.from('profiles').insert({
    id: authUser.user.id,
    agency_id: agencyOwner.agencyId,
    role: 'employee',
    first_name: firstName,
    last_name: lastName,
    salary,
    is_active: true,
  })

  if (profileError) {
    const { error: deleteErr } = await serviceClient.auth.admin.deleteUser(authUser.user.id)
    if (deleteErr) {
      console.error('createEmployeeAction auth rollback failed:', deleteErr.message)
    }
    return { error: `Çalışan profili oluşturulamadı: ${profileError.message}` }
  }

  revalidatePath('/agency/employees')
  revalidatePath('/agency')
  return { success: true }
}


// Ajans için yeni görev oluşturur
export async function createTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const brandId = getFormString(formData, 'brand_id')
  const assigneeId = getFormString(formData, 'assignee_id') || null
  const platform = getFormString(formData, 'platform')
  const content = getFormString(formData, 'content')
  const dueDateStr = getFormString(formData, 'due_date')
  const note = getFormString(formData, 'note')
  const contentUrl = getFormString(formData, 'content_url')

  if (!brandId || !platform || !content || !dueDateStr) {
    return { error: 'Marka, platform, içerik türü ve teslim tarihi zorunludur.' }
  }

  if (!isPlatform(platform) || !isContentType(content)) {
    return { error: 'Geçersiz platform veya içerik türü seçildi.' }
  }
  const dateError = validateDate(dueDateStr)
  if (dateError) return { error: dateError }
  const urlError = validateHttpUrl(contentUrl, 'İçerik linki')
  if (urlError) return { error: urlError }

  const agencyOwner = await getAgencyOwner()

  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const dueDate = new Date(`${dueDateStr}T00:00:00.000Z`)

  const brand = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true, name: true },
  })

  if (!brand) {
    return { error: 'Seçilen marka bu ajansa ait değil.' }
  }

  if (assigneeId) {
    const assignee = await prisma.profiles.findFirst({
      where: {
        id: assigneeId,
        agency_id: agencyOwner.agencyId,
        role: 'employee',
        is_active: true,
      },
      select: { id: true },
    })

    if (!assignee) {
      return { error: 'Seçilen çalışan bu ajansa ait aktif bir çalışan değil.' }
    }
  }

  try {
    const task = await prisma.tasks.create({
      data: {
        agency_id: agencyOwner.agencyId,
        brand_id: brandId,
        assignee_id: assigneeId,
        platform,
        content,
        due_date: dueDate,
        status: assigneeId ? 'assigned' : 'unassigned',
        assignment_note: note || null,
        content_url: contentUrl || null,
      },
    })

    if (assigneeId) {
      try {
        await prisma.notifications.create({
          data: {
            profile_id: assigneeId,
            task_id: task.id,
            type: notification_type.assignment,
            message: `${brand.name} markası için yeni bir ${content.toUpperCase()} (${platform}) görevi size atandı.`,
          },
        })
      } catch {
        // Bildirim hatası görev kaydını engellemez
      }
    }

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Görev oluşturulurken hata oluştu.'
    return { error: msg }
  }
}

// Mevcut görevi günceller
export async function updateTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const brandId = getFormString(formData, 'brand_id')
  const assigneeId = getFormString(formData, 'assignee_id') || null
  const platform = getFormString(formData, 'platform')
  const content = getFormString(formData, 'content')
  const dueDateStr = getFormString(formData, 'due_date')
  const note = getFormString(formData, 'note')
  const contentUrl = getFormString(formData, 'content_url')

  if (!taskId || !brandId || !platform || !content || !dueDateStr) {
    return { error: 'Görev kimliği, marka, platform, içerik türü ve teslim tarihi zorunludur.' }
  }

  if (!isPlatform(platform) || !isContentType(content)) {
    return { error: 'Geçersiz platform veya içerik türü seçildi.' }
  }
  const dateError = validateDate(dueDateStr)
  if (dateError) return { error: dateError }
  const urlError = validateHttpUrl(contentUrl, 'İçerik linki')
  if (urlError) return { error: urlError }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existingTask = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    select: { id: true, brand_id: true, assignee_id: true, status: true },
  })

  if (!existingTask) {
    return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }
  }

  const brand = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true, name: true },
  })

  if (!brand) {
    return { error: 'Seçilen marka bu ajansa ait değil.' }
  }

  if (assigneeId) {
    const assignee = await prisma.profiles.findFirst({
      where: {
        id: assigneeId,
        agency_id: agencyOwner.agencyId,
        role: 'employee',
        is_active: true,
      },
      select: { id: true },
    })

    if (!assignee) {
      return { error: 'Seçilen çalışan bu ajansa ait aktif bir çalışan değil.' }
    }
  }

  const dueDate = new Date(`${dueDateStr}T00:00:00.000Z`)

  let newStatus = existingTask.status
  if (!assigneeId && existingTask.status === 'assigned') {
    newStatus = 'unassigned'
  } else if (assigneeId && existingTask.status === 'unassigned') {
    newStatus = 'assigned'
  }

  try {
    await prisma.tasks.update({
      where: { id: taskId },
      data: {
        brand_id: brandId,
        assignee_id: assigneeId,
        platform,
        content,
        due_date: dueDate,
        status: newStatus,
        assignment_note: note || null,
        content_url: contentUrl || null,
        ...(brandId !== existingTask.brand_id ? { template_id: null } : {}),
      },
    })

    if (assigneeId && assigneeId !== existingTask.assignee_id) {
      try {
        await prisma.notifications.create({
          data: {
            profile_id: assigneeId,
            task_id: taskId,
            type: notification_type.assignment,
            message: `${brand.name} markası için görev size devredildi / atandı.`,
          },
        })
      } catch {
      }
    }

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Görev güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Görevin çalışan atamasını hızlıca değiştirir veya iş havuzuna iade eder
export async function assignTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const assigneeId = getFormString(formData, 'assignee_id') || null

  if (!taskId) return { error: 'Görev kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    include: { brands: { select: { name: true } } },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  if (assigneeId) {
    const assignee = await prisma.profiles.findFirst({
      where: {
        id: assigneeId,
        agency_id: agencyOwner.agencyId,
        role: 'employee',
        is_active: true,
      },
      select: { id: true, first_name: true, last_name: true },
    })

    if (!assignee) {
      return { error: 'Seçilen çalışan bu ajansa ait aktif bir çalışan değil.' }
    }

    const newStatus = task.status === 'unassigned' ? 'assigned' : task.status

    try {
      await prisma.tasks.update({
        where: { id: taskId },
        data: { assignee_id: assigneeId, status: newStatus },
      })

      if (assigneeId !== task.assignee_id) {
        try {
          await prisma.notifications.create({
            data: {
              profile_id: assigneeId,
              task_id: taskId,
              type: notification_type.assignment,
              message: `${task.brands.name} markası için görev size atandı.`,
            },
          })
        } catch {
        }
      }

      revalidatePath('/agency/tasks')
      revalidatePath('/agency')
      return { success: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Atama yapılırken hata oluştu.'
      return { error: msg }
    }
  } else {
    // İş havuzuna iade et
    try {
      await prisma.tasks.update({
        where: { id: taskId },
        data: {
          assignee_id: null,
          status: task.status === 'assigned' ? 'unassigned' : task.status,
        },
      })

      revalidatePath('/agency/tasks')
      revalidatePath('/agency')
      return { success: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Görev havuza alınırken hata oluştu.'
      return { error: msg }
    }
  }
}

// Görevin durumunu günceller (Kanban sütun geçişleri için)
export async function updateTaskStatusAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const status = getFormString(formData, 'status')

  if (!taskId || !status) return { error: 'Görev kimliği ve durum zorunludur.' }
  if (!isTaskStatus(status)) return { error: 'Geçersiz görev durumu.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    include: { brands: { select: { name: true } } },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  try {
    const updateData: { status: task_status; assignee_id?: string | null } = {
      status,
    }

    if (status === 'unassigned') {
      updateData.assignee_id = null
    }

    await prisma.tasks.update({
      where: { id: taskId },
      data: updateData,
    })

    if (status === 'completed' && task.status !== 'completed' && task.assignee_id) {
      try {
        await prisma.notifications.create({
          data: {
            profile_id: task.assignee_id,
            task_id: taskId,
            type: notification_type.approval,
            message: `${task.brands.name} markasına ait ${task.content.toUpperCase()} (${task.platform}) göreviniz onaylandı ve tamamlandı.`,
          },
        })
      } catch {
        // Bildirim hatası ana işlemi engellemez
      }
    }

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Durum güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Görevin içerik/medya bağlantısını günceller
export async function updateTaskContentUrlAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const contentUrl = getFormString(formData, 'content_url')
  const sendToApproval = getFormString(formData, 'send_to_approval') === 'true'

  if (!taskId) return { error: 'Görev kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    select: { id: true, status: true },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  if (contentUrl) {
    if (contentUrl.length > 2048) {
      return { error: 'İçerik linki çok uzun (maksimum 2048 karakter).' }
    }
    try {
      const parsedUrl = new URL(contentUrl)
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return { error: 'İçerik linki geçerli bir HTTP veya HTTPS adresi olmalıdır.' }
      }
    } catch {
      return { error: 'Geçersiz URL formatı.' }
    }
  }
  try {
    await prisma.tasks.update({
      where: { id: taskId },
      data: {
        content_url: contentUrl || null,
        status: sendToApproval ? 'pending_approval' : task.status,
      },
    })

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'İçerik linki güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Göreve revizyon talebi ekler
export async function requestTaskRevisionAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const note = getFormString(formData, 'note')

  if (!taskId || !note) {
    return { error: 'Görev kimliği ve revizyon notu zorunludur.' }
  }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    include: { brands: { select: { name: true } } },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  if (task.status !== 'pending_approval') {
    return { error: 'Bu görev revizyon için uygun durumda değil (sadece onay bekleyen görevler için).' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.task_revisions.create({
        data: {
          task_id: taskId,
          previous_url: task.content_url || '',
          customer_note: note,
        },
      })

      await tx.tasks.update({
        where: { id: taskId },
        data: { status: 'revision_requested' },
      })
    })

    if (task.assignee_id) {
      try {
        await prisma.notifications.create({
          data: {
            profile_id: task.assignee_id,
            task_id: taskId,
            type: notification_type.revision,
            message: `${task.brands.name} görevi için revizyon talep edildi: "${note.slice(0, 80)}"`,
          },
        })
      } catch {
      }
    }

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Revizyon talebi eklenirken hata oluştu.'
    return { error: msg }
  }
}

// Göreve ajans içi yorum ekler
export async function addTaskCommentAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')
  const commentText = getFormString(formData, 'comment_text')

  if (!taskId || !commentText.trim()) {
    return { error: 'Yorum metni boş bırakılamaz.' }
  }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    select: { id: true, assignee_id: true },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  try {
    await prisma.task_comments.create({
      data: {
        task_id: taskId,
        profile_id: agencyOwner.id,
        comment_text: commentText.trim(),
      },
    })

    if (task.assignee_id && task.assignee_id !== agencyOwner.id) {
      try {
        await prisma.notifications.create({
          data: {
            profile_id: task.assignee_id,
            task_id: taskId,
            type: notification_type.comment,
            message: `Görevinize yeni bir ajans içi yorum eklendi.`,
          },
        })
      } catch {
      }
    }

    revalidatePath('/agency/tasks')
    revalidatePath('/employee/tasks')
    revalidatePath('/employee')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Yorum eklenirken hata oluştu.'
    return { error: msg }
  }
}

// Görevi ve bağlı kayıtları güvenle siler
export async function deleteTaskAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const taskId = getFormString(formData, 'task_id')

  if (!taskId) return { error: 'Görev kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const task = await prisma.tasks.findFirst({
    where: { id: taskId, agency_id: agencyOwner.agencyId },
    select: { id: true },
  })

  if (!task) return { error: 'Görev bulunamadı veya bu ajansa ait değil.' }

  try {
    await prisma.tasks.delete({ where: { id: taskId } })

    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Görev silinirken hata oluştu.'
    return { error: msg }
  }
}


// Müşteri markasının adını, ücretini ve tüm kurumsal/iletişim detaylarını günceller
export async function updateCustomerAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const brandId = getFormString(formData, 'brand_id')
  const brandName = getFormString(formData, 'brand_name')
  const monthlyFeeStr = getFormString(formData, 'monthly_fee')
  const authorizedName = getFormString(formData, 'authorized_name')
  const phone = getFormString(formData, 'phone')
  const sector = getFormString(formData, 'sector')
  const rawWebsite = getFormString(formData, 'website')
  const rawInstagram = getFormString(formData, 'instagram')
  const city = getFormString(formData, 'city')
  const billingTitle = getFormString(formData, 'billing_title')
  const taxId = getFormString(formData, 'tax_id')
  const taxOffice = getFormString(formData, 'tax_office')
  const notes = getFormString(formData, 'notes')

  if (!brandId) return { error: 'Marka kimliği gereklidir.' }
  if (!brandName) return { error: 'Marka adı zorunludur.' }
  if (brandName.length > 255) return { error: 'Marka adı çok uzun.' }
  const websiteErr = validateHttpUrl(rawWebsite, 'Web sitesi', true)
  if (websiteErr) return { error: websiteErr }
  const website = normalizeHttpUrl(rawWebsite, true)
  const instagram = sanitizeInstagramHandle(rawInstagram)

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const monthlyFee = parseNonNegativeNumber(monthlyFeeStr, 'Aylık ücret')
  if (typeof monthlyFee === 'string') return { error: monthlyFee }

  const existing = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Marka bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    const customerProfile = await prisma.profiles.findFirst({
      where: { brand_id: brandId, role: 'customer' },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        users: { select: { raw_user_meta_data: true } },
      },
    })

    const nameParts = authorizedName.trim().split(/\s+/).filter(Boolean)
    const firstName = nameParts[0] || (authorizedName.trim() ? authorizedName.trim() : (customerProfile?.first_name || brandName))
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : (authorizedName.trim() ? '' : (customerProfile?.last_name || '(Müşteri)'))

    await prisma.$transaction(async (tx) => {
      await tx.brands.update({
        where: { id: brandId },
        data: { name: brandName, monthly_fee: monthlyFee },
      })

      if (customerProfile) {
        await tx.profiles.update({
          where: { id: customerProfile.id },
          data: { first_name: firstName, last_name: lastName },
        })
      }
    })

    if (customerProfile) {
      const prevMeta =
        customerProfile.users?.raw_user_meta_data &&
        typeof customerProfile.users.raw_user_meta_data === 'object' &&
        !Array.isArray(customerProfile.users.raw_user_meta_data)
          ? (customerProfile.users.raw_user_meta_data as Record<string, unknown>)
          : {}

      const updatedMetadata: Record<string, unknown> = {
        ...prevMeta,
        first_name: firstName,
        last_name: lastName,
        brand_name: brandName,
        phone: formData.has('phone') ? (phone || null) : (prevMeta.phone ?? null),
        sector: formData.has('sector') ? (sector || null) : (prevMeta.sector ?? null),
        website: formData.has('website') ? (website || null) : (prevMeta.website ?? null),
        instagram: formData.has('instagram') ? (instagram || null) : (prevMeta.instagram ?? null),
        city: formData.has('city') ? (city || null) : (prevMeta.city ?? null),
        billing_title: formData.has('billing_title') ? (billingTitle || null) : (prevMeta.billing_title ?? null),
        tax_id: formData.has('tax_id') ? (taxId || null) : (prevMeta.tax_id ?? null),
        tax_office: formData.has('tax_office') ? (taxOffice || null) : (prevMeta.tax_office ?? null),
        notes: formData.has('notes') ? (notes || null) : (prevMeta.notes ?? null),
      }

      const serviceClient = getServiceClient()
      const { error: authSyncError } = await serviceClient.auth.admin.updateUserById(customerProfile.id, {
        user_metadata: updatedMetadata,
      })
      if (authSyncError) {
        return { error: `Marka veritabanında güncellendi ancak kimlik metadatası senkronize edilemedi: ${authSyncError.message}` }
      }
    }

    revalidatePath('/agency/customers')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Marka güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Müşteri hesabını ve markasını kalıcı olarak siler
export async function deleteCustomerAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const brandId = getFormString(formData, 'brand_id')
  const authUserId = getFormString(formData, 'auth_user_id')

  if (!brandId) return { error: 'Marka kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Marka bulunamadı veya bu ajansa ait değil.' }
  }

  let serviceClient
  try {
    serviceClient = getServiceClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase bağlantı hatası.'
    return { error: msg }
  }

  // Bu markaya ve bu ajansa ait tüm müşteri profillerini doğrula (IDOR koruması)
  const customerProfiles = await prisma.profiles.findMany({
    where: {
      brand_id: brandId,
      agency_id: agencyOwner.agencyId,
      role: 'customer',
    },
    select: { id: true },
  })
  const customerUserIds = Array.from(
    new Set([
      ...customerProfiles.map((p) => p.id),
      ...(authUserId && customerProfiles.some((p) => p.id === authUserId) ? [authUserId] : []),
    ])
  )

  try {
    await prisma.$transaction(async (tx) => {
      if (customerUserIds.length > 0) {
        await tx.profiles.deleteMany({
          where: { id: { in: customerUserIds }, agency_id: agencyOwner.agencyId, role: 'customer' },
        })
      }

      await tx.tasks.deleteMany({
        where: { brand_id: brandId },
      })

      await tx.profiles.updateMany({
        where: { brand_id: brandId },
        data: { brand_id: null },
      })

      await tx.brands.delete({ where: { id: brandId } })
    })

    const authDeleteErrors: string[] = []
    for (const uid of customerUserIds) {
      const { error: delErr } = await serviceClient.auth.admin.deleteUser(uid)
      if (delErr) {
        authDeleteErrors.push(delErr.message)
      }
    }
    if (authDeleteErrors.length > 0) {
      return { error: `Marka silindi ancak auth hesabı silinirken hata oluştu: ${authDeleteErrors[0]}` }
    }

    revalidatePath('/agency/customers')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Müşteri silinirken hata oluştu.'
    return { error: msg }
  }
}

// Müşteri profilinin aktiflik durumunu değiştirir
export async function toggleCustomerStatusAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const profileId = getFormString(formData, 'profile_id')
  const isActive = getFormString(formData, 'is_active') === 'true'

  if (!profileId) return { error: 'Profil kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const profile = await prisma.profiles.findFirst({
    where: { id: profileId, agency_id: agencyOwner.agencyId, role: 'customer' },
    select: { id: true },
  })

  if (!profile) {
    return { error: 'Müşteri profili bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    await prisma.profiles.update({
      where: { id: profileId },
      data: { is_active: isActive },
    })

    revalidatePath('/agency/customers')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Durum güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Çalışanın ad, soyad, maaş ve tüm özlük/departman bilgilerini günceller
export async function updateEmployeeAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const employeeId = getFormString(formData, 'employee_id')
  const firstName = getFormString(formData, 'first_name')
  const lastName = getFormString(formData, 'last_name')
  const salaryStr = getFormString(formData, 'salary')
  const phone = getFormString(formData, 'phone')
  const department = getFormString(formData, 'department')
  const title = getFormString(formData, 'title')
  const workType = getFormString(formData, 'work_type')
  const startDate = getFormString(formData, 'start_date')
  const city = getFormString(formData, 'city')
  const iban = getFormString(formData, 'iban')
  const emergencyContact = getFormString(formData, 'emergency_contact')
  const notes = getFormString(formData, 'notes')

  if (!employeeId) return { error: 'Çalışan kimliği gereklidir.' }
  if (!firstName || !lastName) return { error: 'Ad ve soyad zorunludur.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const salary = parseNonNegativeNumber(salaryStr, 'Maaş')
  if (typeof salary === 'string') return { error: salary }

  const existing = await prisma.profiles.findFirst({
    where: { id: employeeId, agency_id: agencyOwner.agencyId, role: 'employee' },
    select: {
      id: true,
      users: { select: { raw_user_meta_data: true } },
    },
  })

  if (!existing) {
    return { error: 'Çalışan bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    await prisma.profiles.update({
      where: { id: employeeId },
      data: { first_name: firstName, last_name: lastName, salary },
    })

    const prevMeta =
      existing.users?.raw_user_meta_data &&
      typeof existing.users.raw_user_meta_data === 'object' &&
      !Array.isArray(existing.users.raw_user_meta_data)
        ? (existing.users.raw_user_meta_data as Record<string, unknown>)
        : {}

    const updatedMetadata: Record<string, unknown> = {
      ...prevMeta,
      first_name: firstName,
      last_name: lastName,
      phone: formData.has('phone') ? (phone || null) : (prevMeta.phone ?? null),
      department: formData.has('department') ? (department || null) : (prevMeta.department ?? null),
      title: formData.has('title') ? (title || null) : (prevMeta.title ?? null),
      work_type: formData.has('work_type') ? (workType || null) : (prevMeta.work_type ?? null),
      start_date: formData.has('start_date') ? (startDate || null) : (prevMeta.start_date ?? null),
      city: formData.has('city') ? (city || null) : (prevMeta.city ?? null),
      iban: formData.has('iban') ? (iban || null) : (prevMeta.iban ?? null),
      emergency_contact: formData.has('emergency_contact') ? (emergencyContact || null) : (prevMeta.emergency_contact ?? null),
      notes: formData.has('notes') ? (notes || null) : (prevMeta.notes ?? null),
    }

    try {
      const serviceClient = getServiceClient()
      await serviceClient.auth.admin.updateUserById(employeeId, {
        user_metadata: updatedMetadata,
      })
    } catch {
      // Supabase metadata güncelleme başarısız olsa bile Prisma güncellemesi yeterlidir
    }

    revalidatePath('/agency/employees')
    revalidatePath('/agency')
    revalidatePath('/employee')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Çalışan güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Çalışanın aktiflik durumunu değiştirir
export async function toggleEmployeeStatusAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const employeeId = getFormString(formData, 'employee_id')
  const isActive = getFormString(formData, 'is_active') === 'true'

  if (!employeeId) return { error: 'Çalışan kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.profiles.findFirst({
    where: { id: employeeId, agency_id: agencyOwner.agencyId, role: 'employee' },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Çalışan bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.profiles.update({
        where: { id: employeeId },
        data: { is_active: isActive },
      })
      if (!isActive) {
        await tx.sessions.deleteMany({ where: { user_id: employeeId } })
      }
    })

    try {
      const serviceClient = getServiceClient()
      await serviceClient.auth.admin.updateUserById(employeeId, {
        ban_duration: isActive ? 'none' : '876600h',
      })
    } catch {
      // Auth ban başarısız olsa bile DB is_active + session temizliği aktiftir
    }

    revalidatePath('/agency/employees')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Durum güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Çalışanın şifresini ajans sahibi tarafından sıfırlar
export async function resetEmployeePasswordAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const employeeId = getFormString(formData, 'employee_id')
  const newPassword = getFormString(formData, 'new_password')

  if (!employeeId) return { error: 'Çalışan kimliği gereklidir.' }
  const passwordError = validatePassword(newPassword, 'Yeni şifre')
  if (passwordError) return { error: passwordError }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.profiles.findFirst({
    where: { id: employeeId, agency_id: agencyOwner.agencyId, role: 'employee' },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Çalışan bulunamadı veya bu ajansa ait değil.' }
  }

  let serviceClient
  try {
    serviceClient = getServiceClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase bağlantı hatası.'
    return { error: msg }
  }

  try {
    const { error: resetError } = await serviceClient.auth.admin.updateUserById(employeeId, {
      password: newPassword,
    })

    if (resetError) {
      return { error: `Şifre sıfırlanamadı: ${resetError.message}` }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Şifre sıfırlanırken hata oluştu.'
    return { error: msg }
  }
}

// Çalışanı ve hesabını siler; üzerindeki görevleri güvenli şekilde iş havuzuna iade eder
export async function deleteEmployeeAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const employeeId = getFormString(formData, 'employee_id')

  if (!employeeId) return { error: 'Çalışan kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.profiles.findFirst({
    where: { id: employeeId, agency_id: agencyOwner.agencyId, role: 'employee' },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Çalışan bulunamadı veya bu ajansa ait değil.' }
  }

  let serviceClient
  try {
    serviceClient = getServiceClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase bağlantı hatası.'
    return { error: msg }
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [payrollCount, txCount] = await Promise.all([
        tx.payroll_records.count({
          where: { employee_id: employeeId, agency_id: agencyOwner.agencyId },
        }),
        tx.transactions.count({
          where: { employee_id: employeeId, agency_id: agencyOwner.agencyId },
        }),
      ])

      if (payrollCount > 0 || txCount > 0) {
        // Geçmiş bordro/finans kayıtlarını korumak için hard-delete yerine arşivle (soft-delete)
        await tx.tasks.updateMany({
          where: {
            assignee_id: employeeId,
            agency_id: agencyOwner.agencyId,
            status: { not: 'completed' },
          },
          data: { assignee_id: null, status: 'unassigned' },
        })
        await tx.profiles.update({
          where: { id: employeeId },
          data: { is_active: false },
        })
        await tx.sessions.deleteMany({ where: { user_id: employeeId } })
        return { archived: true }
      }

      await tx.tasks.updateMany({
        where: { assignee_id: employeeId, agency_id: agencyOwner.agencyId },
        data: { assignee_id: null, status: 'unassigned' },
      })
      await tx.profiles.deleteMany({ where: { id: employeeId, agency_id: agencyOwner.agencyId } })
      return { archived: false }
    })

    if (result.archived) {
      await serviceClient.auth.admin
        .updateUserById(employeeId, { ban_duration: '876600h' })
        .catch(() => {})
    } else {
      const { error: deleteAuthErr } = await serviceClient.auth.admin.deleteUser(employeeId)
      if (deleteAuthErr) {
        return {
          error:
            'Çalışan profili silindi ancak kimlik doğrulama hesabı kaldırılamadı. Lütfen tekrar deneyin.',
        }
      }
    }

    revalidatePath('/agency/employees')
    revalidatePath('/agency/finance')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Çalışan silinirken hata oluştu.'
    return { error: msg }
  }
}

// Yeni içerik şablonu oluşturur
export async function createContentTemplateAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const brandId = getFormString(formData, 'brand_id')
  const dayOfWeekStr = getFormString(formData, 'day_of_week')
  const platform = getFormString(formData, 'platform')
  const content = getFormString(formData, 'content')
  const quantityStr = getFormString(formData, 'quantity')
  const defaultDescription = getFormString(formData, 'default_description')

  if (!brandId) return { error: 'Lütfen bir marka seçin.' }

  const dayOfWeek = parseInt(dayOfWeekStr, 10)
  if (isNaN(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
    return { error: 'Geçerli bir gün seçilmelidir (Pazartesi - Pazar).' }
  }

  if (!isPlatform(platform)) {
    return { error: 'Geçersiz sosyal medya platformu.' }
  }

  if (!isContentType(content)) {
    return { error: 'Geçersiz içerik formatı.' }
  }

  const quantity = quantityStr ? parseInt(quantityStr, 10) : 1
  if (isNaN(quantity) || quantity < 1 || quantity > 20) {
    return { error: 'İçerik adedi 1 ile 20 arasında olmalıdır.' }
  }

  if (defaultDescription.length > 500) {
    return { error: 'Varsayılan açıklama en fazla 500 karakter olabilir.' }
  }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const brand = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true },
  })

  if (!brand) {
    return { error: 'Seçilen marka bu ajansa ait değil veya bulunamadı.' }
  }

  try {
    await prisma.content_templates.create({
      data: {
        brand_id: brandId,
        day_of_week: dayOfWeek,
        platform,
        content,
        quantity,
        default_description: defaultDescription || null,
        is_active: true,
      },
    })

    revalidatePath('/agency/content')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'İçerik şablonu oluşturulurken hata oluştu.'
    return { error: msg }
  }
}

// İçerik şablonunu günceller
export async function updateContentTemplateAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const templateId = getFormString(formData, 'template_id')
  const brandId = getFormString(formData, 'brand_id')
  const dayOfWeekStr = getFormString(formData, 'day_of_week')
  const platform = getFormString(formData, 'platform')
  const content = getFormString(formData, 'content')
  const quantityStr = getFormString(formData, 'quantity')
  const defaultDescription = getFormString(formData, 'default_description')

  if (!templateId) return { error: 'Şablon kimliği gereklidir.' }
  if (!brandId) return { error: 'Lütfen bir marka seçin.' }

  const dayOfWeek = parseInt(dayOfWeekStr, 10)
  if (isNaN(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
    return { error: 'Geçerli bir gün seçilmelidir (Pazartesi - Pazar).' }
  }

  if (!isPlatform(platform)) {
    return { error: 'Geçersiz sosyal medya platformu.' }
  }

  if (!isContentType(content)) {
    return { error: 'Geçersiz içerik formatı.' }
  }

  const quantity = quantityStr ? parseInt(quantityStr, 10) : 1
  if (isNaN(quantity) || quantity < 1 || quantity > 20) {
    return { error: 'İçerik adedi 1 ile 20 arasında olmalıdır.' }
  }

  if (defaultDescription.length > 500) {
    return { error: 'Varsayılan açıklama en fazla 500 karakter olabilir.' }
  }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.content_templates.findFirst({
    where: {
      id: templateId,
      brands: { agency_id: agencyOwner.agencyId },
    },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Şablon bulunamadı veya bu ajansa ait değil.' }
  }

  const targetBrand = await prisma.brands.findFirst({
    where: { id: brandId, agency_id: agencyOwner.agencyId },
    select: { id: true },
  })

  if (!targetBrand) {
    return { error: 'Hedef marka bu ajansa ait değil veya bulunamadı.' }
  }

  try {
    await prisma.content_templates.update({
      where: { id: templateId },
      data: {
        brand_id: brandId,
        day_of_week: dayOfWeek,
        platform,
        content,
        quantity,
        default_description: defaultDescription || null,
      },
    })

    revalidatePath('/agency/content')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Şablon güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// İçerik şablonunun aktiflik durumunu değiştirir
export async function toggleContentTemplateStatusAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const templateId = getFormString(formData, 'template_id')
  if (!templateId) return { error: 'Şablon kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.content_templates.findFirst({
    where: {
      id: templateId,
      brands: { agency_id: agencyOwner.agencyId },
    },
    select: { id: true, is_active: true },
  })

  if (!existing) {
    return { error: 'Şablon bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    await prisma.content_templates.update({
      where: { id: templateId },
      data: { is_active: !existing.is_active },
    })

    revalidatePath('/agency/content')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Şablon durumu güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// İçerik şablonunu siler; bağlı görevlerin template_id referansını güvenle temizler
export async function deleteContentTemplateAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const templateId = getFormString(formData, 'template_id')
  if (!templateId) return { error: 'Şablon kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  const existing = await prisma.content_templates.findFirst({
    where: {
      id: templateId,
      brands: { agency_id: agencyOwner.agencyId },
    },
    select: { id: true },
  })

  if (!existing) {
    return { error: 'Şablon bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    // Bağlı görevlerin template_id ilişkisini null yap, görevleri koru (atomik işlem)
    await prisma.$transaction(async (tx) => {
      await tx.tasks.updateMany({
        where: { template_id: templateId },
        data: { template_id: null },
      })

      await tx.content_templates.delete({
        where: { id: templateId },
      })
    })

    revalidatePath('/agency/content')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Şablon silinirken hata oluştu.'
    return { error: msg }
  }
}

// Aktif içerik şablonlarından seçilen hafta için otomatik görevler üretir
export async function generateTasksFromTemplatesAction(
  prevState: { success?: boolean; error?: string; count?: number; skipped?: number } | null,
  formData: FormData
) {
  const weekStartDate = getFormString(formData, 'week_start_date')
  const brandId = getFormString(formData, 'brand_id')

  const dateError = validateDate(weekStartDate)
  if (dateError) {
    return { error: 'Geçerli bir hafta başlangıç tarihi (YYYY-AA-GG) seçilmelidir.' }
  }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  // Seçilen tarihi Pazartesi gününe hizala
  const [y, m, d] = weekStartDate.split('-').map(Number)
  const monday = new Date(Date.UTC(y, m - 1, d, 0, 0, 0))
  const dayOfWeekIndex = monday.getUTCDay() // 0 = Pazar, 1 = Pazartesi, ..., 6 = Cumartesi
  const diffToMonday = dayOfWeekIndex === 0 ? -6 : 1 - dayOfWeekIndex
  monday.setUTCDate(monday.getUTCDate() + diffToMonday)

  // Aktif şablonları çek
  const templates = await prisma.content_templates.findMany({
    where: {
      brands: { agency_id: agencyOwner.agencyId },
      is_active: true,
      ...(brandId && brandId !== 'all' ? { brand_id: brandId } : {}),
    },
    include: {
      brands: { select: { id: true, name: true } },
    },
  })

  if (templates.length === 0) {
    return { error: 'Seçili kriterlere uygun aktif bir içerik şablonu bulunamadı.' }
  }

  let generatedCount = 0
  let skippedCount = 0

  try {
    const sunday = new Date(monday.getTime())
    sunday.setUTCDate(monday.getUTCDate() + 6)

    const templateIds = templates.map((t) => t.id)

    // 1. Haftanın mevcut görevlerini tek seferde çek (N+1 sorgusunu önler)
    const existingTasks = await prisma.tasks.findMany({
      where: {
        agency_id: agencyOwner.agencyId,
        template_id: { in: templateIds },
        due_date: {
          gte: monday,
          lte: sunday,
        },
        is_active: true,
      },
      select: {
        template_id: true,
        due_date: true,
      },
    })

    const existingKeys = new Set(
      existingTasks.map(
        (t) => `${t.template_id}_${t.due_date.toISOString().slice(0, 10)}`
      )
    )

    const allTasksToCreate: {
      agency_id: string
      brand_id: string
      template_id: string
      platform: platform_type
      content: content_type
      due_date: Date
      status: task_status
      assignment_note: string
      is_active: boolean
    }[] = []

    const MAX_TASKS_PER_RUN = 500
    const processedTemplateIds: string[] = []

    for (const template of templates) {
      const remainingCapacity = MAX_TASKS_PER_RUN - allTasksToCreate.length
      if (remainingCapacity <= 0) break

      const offsetDays = template.day_of_week - 1
      const targetDueDate = new Date(monday.getTime())
      targetDueDate.setUTCDate(monday.getUTCDate() + offsetDays)
      const dateKey = `${template.id}_${targetDueDate.toISOString().slice(0, 10)}`

      const qty = template.quantity && template.quantity > 0 ? template.quantity : 1

      if (existingKeys.has(dateKey)) {
        skippedCount += qty
        continue
      }

      const actualQty = Math.min(qty, remainingCapacity)
      for (let i = 0; i < actualQty; i++) {
        allTasksToCreate.push({
          agency_id: agencyOwner.agencyId,
          brand_id: template.brand_id,
          template_id: template.id,
          platform: template.platform,
          content: template.content,
          due_date: targetDueDate,
          status: task_status.unassigned,
          assignment_note:
            template.default_description ||
            `${template.brands.name} - ${template.platform.toUpperCase()} ${template.content.toUpperCase()} Şablon İşi`,
          is_active: true,
        })
      }

      if (actualQty > 0) {
        processedTemplateIds.push(template.id)
        generatedCount += actualQty
      }
    }

    // 2 & 3. Yeni görevleri oluştur ve şablon tarihlerini atomik olarak güncelle
    await prisma.$transaction(async (tx) => {
      if (allTasksToCreate.length > 0) {
        const CHUNK_SIZE = 100
        for (let i = 0; i < allTasksToCreate.length; i += CHUNK_SIZE) {
          const chunk = allTasksToCreate.slice(i, i + CHUNK_SIZE)
          await tx.tasks.createMany({
            data: chunk,
          })
        }
      }

      if (processedTemplateIds.length > 0) {
        const CHUNK_SIZE = 100
        for (let i = 0; i < processedTemplateIds.length; i += CHUNK_SIZE) {
          const chunk = processedTemplateIds.slice(i, i + CHUNK_SIZE)
          await tx.content_templates.updateMany({
            where: { id: { in: chunk } },
            data: { last_generated_at: new Date() },
          })
        }
      }
    })

    revalidatePath('/agency/content')
    revalidatePath('/agency/tasks')
    revalidatePath('/agency')
    revalidatePath('/employee')
    revalidatePath('/employee/tasks')

    return {
      success: true,
      count: generatedCount,
      skipped: skippedCount,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Görevler üretilirken hata oluştu.'
    return { error: msg }
  }
}


// Ajansın kurumsal profil, iletişim, çalışma modeli ve sosyal medya bilgilerini günceller
export async function updateAgencyDetailsAction(
  prevState: { success?: boolean; error?: string; message?: string } | null,
  formData: FormData
) {
  const name = getFormString(formData, 'name')
  const contactEmail = getFormString(formData, 'contact_email')
  const contactPhone = getFormString(formData, 'contact_phone')
  const establishedYearStr = getFormString(formData, 'established_year')
  const employeeCountStr = getFormString(formData, 'employee_count')
  const workModelStr = getFormString(formData, 'work_model')
  const address = getFormString(formData, 'address')
  const mapsUrl = getFormString(formData, 'maps_url')
  const website = getFormString(formData, 'website')
  const instagram = getFormString(formData, 'instagram')
  const linkedin = getFormString(formData, 'linkedin')
  const sector = getFormString(formData, 'sector')
  const taxOffice = getFormString(formData, 'tax_office')
  const taxId = getFormString(formData, 'tax_id')
  const description = getFormString(formData, 'description')
  const currency = normalizeCurrency(getFormString(formData, 'currency'))
  const timezone = normalizeTimezone(getFormString(formData, 'timezone'))

  if (!name) return { error: 'Ajans adı zorunludur.' }
  if (name.length > 255) return { error: 'Ajans adı çok uzun.' }
  if (contactPhone.length > 30) return { error: 'Telefon numarası en fazla 30 karakter olabilir.' }
  if (address.length > 500) return { error: 'Adres en fazla 500 karakter olabilir.' }
  if (mapsUrl.length > 500) return { error: 'Harita bağlantısı en fazla 500 karakter olabilir.' }
  if (website.length > 255) return { error: 'Web sitesi adresi en fazla 255 karakter olabilir.' }
  if (instagram.length > 100) return { error: 'Instagram kullanıcı adı en fazla 100 karakter olabilir.' }
  if (linkedin.length > 255) return { error: 'LinkedIn bağlantısı en fazla 255 karakter olabilir.' }
  if (sector.length > 100) return { error: 'Sektör alanı en fazla 100 karakter olabilir.' }
  if (taxOffice.length > 100) return { error: 'Vergi dairesi en fazla 100 karakter olabilir.' }
  if (taxId.length > 50) return { error: 'Vergi / TC numarası en fazla 50 karakter olabilir.' }
  if (description.length > 2000) return { error: 'Ajans açıklaması en fazla 2000 karakter olabilir.' }

  const emailError = validateEmail(contactEmail)
  if (emailError) return { error: emailError }

  const agencyOwner = await getAnyAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  let establishedYear: number | null = null
  if (establishedYearStr) {
    const parsedYear = parseInt(establishedYearStr, 10)
    const currentYear = new Date().getFullYear()
    if (isNaN(parsedYear) || parsedYear < 1950 || parsedYear > currentYear + 1) {
      return { error: `Kuruluş yılı 1950 ile ${currentYear} arasında olmalıdır.` }
    }
    establishedYear = parsedYear
  }

  let employeeCount: number | null = null
  if (employeeCountStr) {
    const parsedCount = parseInt(employeeCountStr, 10)
    if (isNaN(parsedCount) || parsedCount < 1 || parsedCount > 10000) {
      return { error: 'Ekip büyüklüğü 1 ile 10.000 arasında olmalıdır.' }
    }
    employeeCount = parsedCount
  }

  const validWorkModels = Object.values(work_model_type) as string[]
  const workModel: work_model_type | null =
    workModelStr && validWorkModels.includes(workModelStr)
      ? (workModelStr as work_model_type)
      : null

  if (mapsUrl) {
    const mapsErr = validateHttpUrl(mapsUrl, 'Harita bağlantısı', false)
    if (mapsErr) return { error: mapsErr }
  }
  const websiteErr = validateHttpUrl(website, 'Web sitesi', true)
  if (websiteErr) return { error: websiteErr }
  const linkedinErr = validateHttpUrl(linkedin, 'LinkedIn', true)
  if (linkedinErr) return { error: linkedinErr }

  const safeWebsite = normalizeHttpUrl(website, true)
  const safeLinkedin = normalizeHttpUrl(linkedin, true)
  const safeInstagram = sanitizeInstagramHandle(instagram)

  try {
    await ensureSuperAdminSchema()
    const currentAgency = await prisma.agencies.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { social_media: true },
    })

    const existingSocial =
      currentAgency?.social_media &&
      typeof currentAgency.social_media === 'object' &&
      !Array.isArray(currentAgency.social_media)
        ? (currentAgency.social_media as Record<string, unknown>)
        : {}

    const socialMedia = {
      ...existingSocial,
      website: safeWebsite || null,
      instagram: safeInstagram || null,
      linkedin: safeLinkedin || null,
      sector: sector || null,
      tax_office: taxOffice || null,
      tax_id: taxId || null,
      description: description || null,
    }

    await prisma.agencies.update({
      where: { id: agencyOwner.agencyId },
      data: {
        name,
        contact_email: contactEmail,
        contact_phone: contactPhone || null,
        established_year: establishedYear,
        employee_count: employeeCount,
        work_model: workModel,
        address: address || null,
        maps_url: mapsUrl || null,
        social_media: socialMedia,
        currency,
        timezone,
      },
    })

    revalidatePath('/agency/organization')
    revalidatePath('/agency/finance')
    revalidatePath('/agency/customers')
    revalidatePath('/agency/employees')
    revalidatePath('/agency')
    revalidatePath('/employee')
    return {
      success: true,
      message: 'Ajans kurumsal bilgileri başarıyla güncellendi.',
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Ajans bilgileri güncellenirken hata oluştu.'
    return { error: msg }
  }
}

// Ajans finansal gelir/gider hareketi (transaction) ekler
export async function createTransactionAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const typeStr = getFormString(formData, 'type')
  const categoryStr = getFormString(formData, 'category')
  const amountStr = getFormString(formData, 'amount')
  const transactionDateStr = getFormString(formData, 'transaction_date')
  const description = getFormString(formData, 'description')

  const validTypes = Object.values(transaction_type) as string[]
  const validCategories = Object.values(transaction_category) as string[]

  if (!validTypes.includes(typeStr)) {
    return { error: 'Geçerli bir işlem türü (Gelir / Gider) seçilmelidir.' }
  }
  if (!validCategories.includes(categoryStr)) {
    return { error: 'Geçerli bir işlem kategorisi seçilmelidir.' }
  }

  const amount = parseNonNegativeNumber(amountStr, 'Tutar')
  if (typeof amount === 'string') return { error: amount }
  if (amount <= 0) return { error: 'İşlem tutarı 0\'dan büyük olmalıdır.' }

  const dateError = validateDate(transactionDateStr)
  if (dateError) return { error: dateError }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }

  try {
    await prisma.transactions.create({
      data: {
        agency_id: agencyOwner.agencyId,
        type: typeStr as transaction_type,
        category: categoryStr as transaction_category,
        amount,
        description: description || null,
        transaction_date: new Date(`${transactionDateStr}T00:00:00.000Z`),
      },
    })

    revalidatePath('/agency/finance')
    revalidatePath('/agency/organization')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Finansal işlem kaydedilirken hata oluştu.'
    return { error: msg }
  }
}

// Ajans finansal gelir/gider hareketini siler (bağlı fatura/bordro/vergiyi güvenli senkronize eder)
export async function deleteTransactionAction(
  prevState: { success?: boolean; error?: string } | null,
  formData: FormData
) {
  const transactionId = getFormString(formData, 'transaction_id')
  if (!transactionId) return { error: 'İşlem kimliği gereklidir.' }

  const agencyOwner = await getAgencyOwner()
  if (!agencyOwner?.agencyId) {
    return { error: 'Bu işlem için yetkili ajans oturumu gereklidir.' }
  }
  const agencyId = agencyOwner.agencyId

  const existing = await prisma.transactions.findFirst({
    where: { id: transactionId, agency_id: agencyId },
    select: {
      id: true,
      invoice_id: true,
      payroll_id: true,
      tax_record_id: true,
    },
  })

  if (!existing) {
    return { error: 'Kayıt bulunamadı veya bu ajansa ait değil.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (existing.invoice_id) {
        await tx.invoices.updateMany({
          where: { id: existing.invoice_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }
      if (existing.payroll_id) {
        await tx.payroll_records.updateMany({
          where: { id: existing.payroll_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }
      if (existing.tax_record_id) {
        await tx.tax_records.updateMany({
          where: { id: existing.tax_record_id, agency_id: agencyId },
          data: { status: 'pending', paid_at: null, updated_at: new Date() },
        })
      }

      await tx.transactions.delete({
        where: { id: existing.id },
      })
    })

    revalidatePath('/agency/finance')
    revalidatePath('/agency/organization')
    revalidatePath('/agency')
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Finansal işlem silinirken hata oluştu.'
    return { error: msg }
  }
}
