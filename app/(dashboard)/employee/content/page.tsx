import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { requireEmployee } from '@/lib/auth'
import { getIstanbulDateString } from '@/lib/utils'
import {
  EmployeeCalendarClientView,
  type EmployeeCalendarTaskDTO,
} from './_components/EmployeeCalendarClientView'

export const metadata: Metadata = {
  title: 'İçerik Takvimi – SMAUP',
  description: 'Ajans genelindeki aylık içerik ve yayın takvimini görüntüleyin.',
}

export default async function EmployeeContentCalendarPage() {
  const employee = await requireEmployee()
  const todayYmd = getIstanbulDateString()

  const [brandsRaw, tasksRaw] = await Promise.all([
    prisma.brands.findMany({
      where: { agency_id: employee.agencyId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.tasks.findMany({
      where: {
        agency_id: employee.agencyId,
        is_active: true,
      },
      include: {
        brands: { select: { name: true } },
        profiles: { select: { first_name: true, last_name: true } },
      },
      orderBy: { due_date: 'asc' },
      take: 600,
    }),
  ])

  const tasks: EmployeeCalendarTaskDTO[] = tasksRaw.map((t) => ({
    id: t.id,
    brandId: t.brand_id,
    brandName: t.brands.name,
    assigneeId: t.assignee_id,
    assigneeName: t.profiles
      ? [t.profiles.first_name, t.profiles.last_name].filter(Boolean).join(' ') || 'Çalışan'
      : 'İş Havuzu',
    platform: t.platform,
    content: t.content,
    status: t.status ?? 'unassigned',
    dueDate: t.due_date.toISOString().slice(0, 10),
    note: t.assignment_note ?? null,
  }))

  return (
    <div className="mx-auto max-w-7xl pb-12">
      <EmployeeCalendarClientView
        tasks={tasks}
        brands={brandsRaw}
        currentEmployeeId={employee.id}
        todayYmd={todayYmd}
      />
    </div>
  )
}
