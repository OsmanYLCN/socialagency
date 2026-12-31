import type { Metadata } from 'next'
import { requireEmployee } from '@/lib/auth'
import { loadAgencyChatData } from '@/lib/chat-loader'
import { AgencyChatClientView } from '@/components/chat/AgencyChatClientView'

export const metadata: Metadata = {
  title: 'Mesajlar – SMAUP',
  description: 'Ajans yöneticiniz ve ekip arkadaşlarınızla anlık mesajlaşın.',
}

export default async function EmployeeMessagesPage() {
  const employee = await requireEmployee()

  const chatData = await loadAgencyChatData({
    userId: employee.id,
    agencyId: employee.agencyId,
    role: 'employee',
  })

  return (
    <div className="mx-auto max-w-7xl pb-12">
      <AgencyChatClientView initialData={chatData} />
    </div>
  )
}
