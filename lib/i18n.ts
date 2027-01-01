// Uygulama Geneli Türkçe <-> İngilizce (TR / EN) Çeviri Sözlüğü ve Canlı DOM Çeviri Motoru

import type { LanguageMode } from './settings'

const MONTHS_TR_TO_EN: Record<string, string> = {
  Ocak: 'January',
  Şubat: 'February',
  Mart: 'March',
  Nisan: 'April',
  Mayıs: 'May',
  Haziran: 'June',
  Temmuz: 'July',
  Ağustos: 'August',
  Eylül: 'September',
  Ekim: 'October',
  Kasım: 'November',
  Aralık: 'December',
}

const SHORT_MONTHS_TR_TO_EN: Record<string, string> = {
  Oca: 'Jan',
  Şub: 'Feb',
  Mar: 'Mar',
  Nis: 'Apr',
  May: 'May',
  Haz: 'Jun',
  Tem: 'Jul',
  Ağu: 'Aug',
  Eyl: 'Sep',
  Eki: 'Oct',
  Kas: 'Nov',
  Ara: 'Dec',
}

export const TR_TO_EN_EXACT: Record<string, string> = {
  // Navigasyon & Roller
  Menü: 'Menu',
  Dashboard: 'Dashboard',
  Müşteriler: 'Clients',
  Çalışanlar: 'Team',
  'Görev Yönetimi': 'Task Management',
  'İçerik Planı': 'Content Plan',
  'Finans Yönetimi': 'Finance Management',
  'Ajans Bilgileri': 'Agency Profile',
  Mesajlar: 'Messages',
  Toplantılar: 'Meetings',
  Görevlerim: 'My Tasks',
  İçeriklerim: 'My Content',
  Ajanslar: 'Agencies',
  Kullanıcılar: 'Users',
  'Süper Admin': 'Super Admin',
  'Ajans Sahibi': 'Agency Owner',
  'Ajans Yöneticisi': 'Agency Manager',
  Çalışan: 'Employee',
  'Ekip Üyesi': 'Team Member',
  Müşteri: 'Client',
  Kullanıcı: 'User',
  Ayarlar: 'Settings',
  Profil: 'Profile',
  'Kişisel Bilgiler': 'Personal Info',
  'Çıkış Yap': 'Sign Out',
  'Ana navigasyon': 'Main navigation',
  'Kullanıcı menüsü': 'User menu',
  'Menüyü Daralt': 'Collapse Menu',
  'Menüyü Genişlet': 'Expand Menu',

  // Karşılama, Giriş & Kayıt
  AJANS: 'AGENCY',
  GİRİŞİ: 'PORTAL',
  MÜŞTERİ: 'CLIENT',
  '& ÇALIŞAN': '& TEAM',
  'Giriş Yap': 'Sign In',
  'Giriş yapın': 'Sign in',
  'Giriş yapılıyor...': 'Signing in...',
  'Kayıt Ol': 'Sign Up',
  'Kayıt olun': 'Sign up',
  'Kayıt oluşturuluyor...': 'Creating account...',
  'Hesabınıza Giriş Yapın': 'Sign In to Your Account',
  'E-posta ve şifrenizle platforma erişebilirsiniz.': 'Access the platform with your email and password.',
  'Ajans sahibi misiniz?': 'Are you an agency owner?',
  'Zaten hesabınız var mı?': 'Already have an account?',
  'Ajansınızı Kaydedin': 'Register Your Agency',
  'Ajans sahibi hesabı oluşturun ve platformu yönetmeye başlayın.': 'Create an agency owner account and start managing your workspace.',
  'Ajans / Şirket Adı': 'Agency / Company Name',
  'Adınız Soyadınız': 'Full Name',
  'Kurumsal E-posta': 'Work Email',
  'E-posta Adresi': 'Email Address',
  Şifre: 'Password',
  'Ajansı Kaydet': 'Register Agency',
  'Kayıt olarak': 'By signing up, you agree to the',
  'Kullanım Koşulları': 'Terms of Use',
  ve: 'and',
  'Gizlilik Politikası': 'Privacy Policy',
  'nı kabul etmiş olursunuz.': '.',
  'Ajans Girişi': 'Agency Portal',

  // Ortak Butonlar, Filtreler & Durumlar
  Kaydet: 'Save',
  'Kaydediliyor...': 'Saving...',
  Kaydedildi: 'Saved',
  'Değişiklikleri Kaydet': 'Save Changes',
  Vazgeç: 'Cancel',
  İptal: 'Cancel',
  Kapat: 'Close',
  Sil: 'Delete',
  'Siliniyor...': 'Deleting...',
  Düzenle: 'Edit',
  Güncelle: 'Update',
  'Güncelleniyor...': 'Updating...',
  Ekle: 'Add',
  Oluştur: 'Create',
  Gönder: 'Send',
  Onayla: 'Approve',
  'Onaya Sun': 'Submit for Approval',
  'Kaydet ve Onaya Gönder': 'Save & Submit for Approval',
  Görüntüle: 'View',
  Değiştir: 'Change',
  Kaldır: 'Remove',
  Sıfırla: 'Reset',
  'Sıfırlanıyor...': 'Resetting...',
  'Filtreleri Sıfırla': 'Reset Filters',
  'Tümünü Sıfırla': 'Reset All',
  'Tekrar Dene': 'Try Again',
  'Devam Et': 'Continue',
  Kopyala: 'Copy',
  Kopyalandı: 'Copied',
  'Geri Al': 'Undo',
  '← Geri dön': '← Go back',
  'Ana sayfaya dön': 'Back to home',
  Önceki: 'Previous',
  Sonraki: 'Next',
  Sayfa: 'Page',
  Bugün: 'Today',
  '(Bugün)': '(Today)',
  '(Bugün Son Gün)': '(Due Today)',
  'Bu Hafta': 'This Week',
  Aktif: 'Active',
  aktif: 'active',
  Pasif: 'Inactive',
  Askıda: 'Suspended',
  'Askıya Al': 'Suspend',
  Aktifleştir: 'Activate',
  'Devre Dışı': 'Disabled',
  Etkin: 'Enabled',
  Doğrulandı: 'Verified',
  Kilitli: 'Locked',
  Önerilen: 'Recommended',
  Belirtilmedi: 'Not specified',
  Tanımsız: 'Undefined',
  Atanmadı: 'Unassigned',
  'Yetkili Atanmadı': 'No Contact Assigned',
  'Hesap atanmamış': 'No account assigned',
  'Sektör Belirtilmemiş': 'No Sector Specified',
  Yok: 'None',
  'Kayıt Yok': 'No Records',
  'Eşleşme bulunamadı': 'No matches found',
  Yükleniyor: 'Loading',
  'Yükleniyor...': 'Loading...',
  'Az önce': 'Just now',
  'Yakın zamanda': 'Recently',
  Yeni: 'New',
  yeni: 'new',
  Toplam: 'Total',
  'Toplam:': 'Total:',
  Tutar: 'Amount',
  'Tutar (₺)': 'Amount (₺)',
  'Toplam Tutar (₺)': 'Total Amount (₺)',
  'Toplam Tutar (TL)': 'Total Amount (TRY)',
  Tarih: 'Date',
  Durum: 'Status',
  İşlem: 'Action',
  İşlemler: 'Actions',
  Not: 'Note',
  'Not:': 'Note:',
  Açıklama: 'Description',
  'Açıklama / Not': 'Description / Note',
  Kategori: 'Category',
  Platform: 'Platform',
  Format: 'Format',
  Marka: 'Brand',
  'Marka:': 'Brand:',
  'Marka)': 'Brands)',
  Görev: 'Task',
  'Görev)': 'Tasks)',
  Görevler: 'Tasks',
  'Çalışan)': 'Employees)',
  Kanban: 'Kanban',
  'Kanban Panosu': 'Kanban Board',
  Liste: 'List',
  'Aramayı temizle': 'Clear search',
  'Sağa Kaydır': 'Scroll Right',
  'Sola Kaydır': 'Scroll Left',
  'Sekmeleri sağa kaydır': 'Scroll tabs right',
  'Sekmeleri sola kaydır': 'Scroll tabs left',
  'Önceki Ay': 'Previous Month',
  'Sonraki Ay': 'Next Month',
  'Başarıyla Eklendi!': 'Successfully Added!',
  'Bu işlem geri alınamaz': 'This action cannot be undone',
  'Bu işlem kalıcıdır ve geri alınamaz': 'This action is permanent and cannot be undone',
  'Kalıcı Olarak Sil': 'Delete Permanently',
  '(İsteğe Bağlı)': '(Optional)',
  '(İsteğe bağlı)': '(Optional)',
  'Seçiniz...': 'Select...',
  'Seçiniz (isteğe bağlı)': 'Select (optional)',
  'Panel yüklenemedi': 'Failed to load panel',
  'Ajans paneli yüklenemedi': 'Failed to load agency panel',
  'Panel verileri alınırken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.': 'An unexpected error occurred while loading panel data. Please try again.',
  'Ajans verileri alınırken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.': 'An unexpected error occurred while loading agency data. Please try again.',

  // Günler & Aylar
  Pazartesi: 'Monday',
  'Pazartesi (Varsayılan)': 'Monday (Default)',
  Salı: 'Tuesday',
  Çarşamba: 'Wednesday',
  Perşembe: 'Thursday',
  Cuma: 'Friday',
  Cumartesi: 'Saturday',
  Pazar: 'Sunday',
  Pzt: 'Mon',
  Sal: 'Tue',
  Çar: 'Wed',
  Per: 'Thu',
  Cum: 'Fri',
  Cmt: 'Sat',
  Paz: 'Sun',
  Ocak: 'January',
  Şubat: 'February',
  Mart: 'March',
  Nisan: 'April',
  Mayıs: 'May',
  Haziran: 'June',
  Temmuz: 'July',
  Ağustos: 'August',
  Eylül: 'September',
  Ekim: 'October',
  Kasım: 'November',
  Aralık: 'December',
  Oca: 'Jan',
  Şub: 'Feb',
  Mar: 'Mar',
  Nis: 'Apr',
  May: 'May',
  Haz: 'Jun',
  Tem: 'Jul',
  Ağu: 'Aug',
  Eyl: 'Sep',
  Eki: 'Oct',
  Kas: 'Nov',
  Ara: 'Dec',

  // Ajans Dashboard
  'Genel Bakış': 'Overview',
  'Aktif Müşteri': 'Active Clients',
  'Çalışan Sayısı': 'Team Members',
  'Bugünkü Görevler': "Today's Tasks",
  'Onay Bekleyen İşler': 'Pending Approvals',
  'Yeni Görev Ata': 'Assign New Task',
  'Yeni Müşteri Ekle': 'Add New Client',
  'Yeni Çalışan Ekle': 'Add New Member',
  'Hızlı Onay Masası': 'Quick Approval Desk',
  'Bekleyen Teslim': 'Pending Delivery',
  'Tüm Görev Panosunu Aç →': 'Open Full Task Board →',
  'Tüm Görev Panosunu Aç &rarr;': 'Open Full Task Board →',
  'İçeriği İncele': 'Inspect Deliverable',
  'Link Eklenmemiş': 'No Link Attached',
  'Revizyon İste': 'Request Revision',
  'Revizyonu Gönder': 'Send Revision',
  'Görevli:': 'Assignee:',
  'Teslim:': 'Due:',
  'Aylık Müşteri Artışı': 'Monthly Client Growth',
  'Görev Tamamlama Oranı': 'Task Completion Rate',
  'Yüksek Başarı': 'High Performance',
  'İyi Durumda': 'On Track',
  İlerlemede: 'In Progress',
  'Görev Yok': 'No Tasks',
  Tamamlanan: 'Completed',
  'Toplam Görev': 'Total Tasks',
  'İçerik Dağılımı': 'Content Breakdown',
  'Reels / Shorts': 'Reels / Shorts',
  'Post / Tweet': 'Post / Tweet',
  'Carousel (Kaydırmalı)': 'Carousel',
  'Görev Pipeline & Akış Durumu': 'Task Pipeline & Workflow',
  'İş Havuzu': 'Task Pool',
  'Atanmamış görev yok': 'No unassigned tasks',
  Üretimde: 'In Production',
  'Üretimde görev yok': 'No tasks in production',
  'Onay Bekliyor': 'Pending Approval',
  'Onay bekleyen yok': 'None pending approval',
  Revizyonda: 'In Revision',
  'Revizyonda iş yok': 'No tasks in revision',
  Tamamlandı: 'Completed',
  'Tamamlanan yok': 'None completed yet',
  'daha fazla →': 'more →',
  'daha fazla &rarr;': 'more →',
  'Haftalık İçerik Takvimi': 'Weekly Content Schedule',
  'İçerik Planını Aç': 'Open Content Plan',
   Açık: 'Open',
  'Aktif Müşteriler': 'Active Clients',
  'Tüm Müşteriler': 'All Clients',
  'Henüz Kayıtlı Müşteri Bulunmuyor': 'No Registered Clients Yet',
  'Müşterilerinizi eklemek, düzenlemek ve sözleşmelerini yönetmek için sol menüdeki': 'To add, edit, and manage client contracts, use the',
  'bölümünü kullanabilirsiniz.': 'section in the left sidebar.',
  'Yetkili:': 'Contact:',
  'Aktif Görev': 'Active Tasks',
  'Son Aktiviteler': 'Recent Activity',
  'Henüz Bir Aktivite Kaydı Bulunmuyor': 'No Activity Recorded Yet',
  'Yeni bir görev atandığında, müşteri eklendiğinde veya onay süreçlerinde gerçekleşen anlık hareketler burada listelenecektir.': 'Real-time events from task assignments, client onboarding, and approvals will appear here.',
  'Ajans portföyüne katıldı': 'Joined agency portfolio',
  'Marka Seçin': 'Select Brand',
  'Bir marka seçin...': 'Choose a brand...',
  'İçerik Türü': 'Content Type',
  'Tweet / Metin': 'Tweet / Text',
  'Teslim Tarihi': 'Due Date',
  'Atanan Çalışan': 'Assigned Member',
  'Atama Yapma (Boşta)': 'Leave Unassigned (Task Pool)',
  '(Henüz kayıtlı marka yok, önce Müşteriler sayfasından marka ekleyin)': '(No brands yet — add a brand on the Clients page first)',
  'Görev Notu / Brief': 'Task Note / Brief',
  'Görev Ekleniyor...': 'Creating Task...',
  'Görevi Ata': 'Assign Task',

  // Görev Yönetimi (Agency & Employee)
  'Yeni Görev Oluştur': 'Create New Task',
  'Üretim Aşamasında': 'In Production',
  'Devam Eden': 'In Progress',
  'Onay & Revizyon': 'Approval & Revision',
  'İnceleme Bekleyen': 'Awaiting Review',
  'Geciken Görevler': 'Overdue Tasks',
  'Acil Eylem Gerekli': 'Urgent Action Needed',
  Zamanında: 'On Schedule',
  'Tüm Markalar': 'All Brands',
  'Tüm Markalar (': 'All Brands (',
  'Tüm Ekip & Havuz': 'All Team & Pool',
  '📋 İş Havuzu (Atanmamış)': '📋 Task Pool (Unassigned)',
  '📋 İş Havuzu': '📋 Task Pool',
  '📋 Havuz': '📋 Pool',
  'Tüm Platformlar': 'All Platforms',
  'Tüm Durumlar': 'All Statuses',
  '📅 Bugün Teslim': '📅 Due Today',
  '🗓️ Bu Hafta Teslim': '🗓️ Due This Week',
  '⚠️ Sadece Gecikenler': '⚠️ Overdue Only',
  'İş Havuzunda': 'In Task Pool',
  'İş Havuzunda (Atanmamış)': 'In Task Pool (Unassigned)',
  'Revizyon İsteniyor': 'Revision Requested',
  Gecikti: 'Overdue',
  '(Gecikti)': '(Overdue)',
  Gecikmiş: 'Overdue',
  '(Gecikmiş)': '(Overdue)',
  'Bu aşamada görev yok': 'No tasks in this stage',
  'Personele Ata': 'Assign to Member',
  'Görevliyi Değiştir': 'Change Assignee',
  'Görevliyi değiştir': 'Change assignee',
  '📋 İş Havuzuna Gönder': '📋 Move to Task Pool',
  '📋 İş Havuzuna Gönder (Atanmamış)': '📋 Move to Task Pool (Unassigned)',
  'Filtrelere uygun görev bulunamadı': 'No tasks match your filters',
  'Kriterlere uygun görev bulunamadı': 'No tasks match your criteria',
  'Arama kriterlerinizi değiştirmeyi deneyin.': 'Try adjusting your search or filter criteria.',
  'Arama veya filtrelerinizi değiştirerek tekrar deneyebilirsiniz.': 'Try changing your search query or active filters.',
  'Platform & Format': 'Platform & Format',
  'Platform & Format:': 'Platform & Format:',
  'Marka & Brief Notu': 'Brand & Brief Note',
  'Marka & Brief': 'Brand & Brief',
  'Görevli Personel': 'Assigned Member',
  'Aşama / Durum': 'Stage / Status',
  'İçerik Linki': 'Content Link',
  'Brief girilmemiş': 'No brief provided',
  'Brief açıklaması girilmemiş': 'No brief description provided',
  'Bu görev için brief açıklaması girilmemiş.': 'No brief description was provided for this task.',
  'Bu görev için ek bir not veya brief belirtilmemiş.': 'No additional notes or brief specified for this task.',
  'Linki Aç': 'Open Link',
  'Bağlantıyı Aç': 'Open Link',
  'Mevcut Linki Aç': 'Open Current Link',
  Link: 'Link',
  'Yeni İçerik Görevi Oluştur': 'Create New Content Task',
  'Marka Seçiniz...': 'Select Brand...',
  'Personel seçmezseniz görev İş Havuzunda toplanır.': 'If left empty, the task is placed in the Task Pool.',
  'Sosyal Medya Platformu': 'Social Media Platform',
  'İçerik Formatı': 'Content Format',
  'Teslim / Prodüksiyon Tarihi': 'Delivery / Production Date',
  'Referans / Çalışma Bağlantısı': 'Reference / Deliverable URL',
  'Kreatif Brief & Prodüksiyon Notu': 'Creative Brief & Production Notes',
  'Taslak koruma aktif — girdiğiniz bilgiler otomatik saklanır.': 'Draft protection active — your input is saved automatically.',
  'Taslağı Temizle': 'Clear Draft',
  'Görevi Kaydet': 'Save Task',
  'Görevi Düzenle': 'Edit Task',
  'Görevi Düzenle —': 'Edit Task —',
  'Görev Durumu': 'Task Status',
  'Tasarım / İçerik Linki': 'Design / Content URL',
  'Görevi Sil': 'Delete Task',
  'Bu içerik görevini sistemden kalıcı olarak kaldırmak üzeresiniz.': 'You are about to permanently remove this content task from the workspace.',
  'Bağlı Öğeler:': 'Linked Records:',
  'yorum silinecek': 'comments will be deleted',
  'revizyon silinecek': 'revisions will be deleted',
  'Evet, Görevi Sil': 'Yes, Delete Task',
  'Görev Bilgileri': 'Task Details',
  'Görev Detayı': 'Task Details',
  'Teslim Tarihi:': 'Due Date:',
  'Aşama Değiştir': 'Change Stage',
  'Aşama Değiştir:': 'Change Stage:',
  'Üretime Al': 'Move to Production',
  'Üretilen İçerik / Tasarım Bağlantısı': 'Deliverable / Design Link',
  'Kaydedildiğinde görevi doğrudan "Onay Bekliyor" aşamasına taşı': 'Automatically move task to "Pending Approval" upon saving',
  'Kaydederken görevi doğrudan ajans onayına gönder': 'Submit task directly for agency approval upon saving',
  'İçerik linki başarıyla kaydedildi!': 'Content link saved successfully!',
  '+ Revizyon Talep Et': '+ Request Revision',
  'Revizyon Notu Yazın': 'Write Revision Feedback',
  'Önceki Tasarım Bağlantısı': 'Previous Deliverable URL',
  'Önceki link:': 'Previous link:',
  'Revizyona Gönder': 'Send for Revision',
  'Revizyon Geçmişi (': 'Revision History (',
  'Revizyon #': 'Revision #',
  'Revizyon Notu:': 'Revision Note:',
  'Revizyon:': 'Revision:',
  'Bu görev için henüz revizyon talebi girilmemiş.': 'No revision requests have been submitted for this task yet.',
  'Ajans İçi Yorumlar (': 'Internal Comments (',
  'Ekip İçi Yorumlar (': 'Team Comments (',
  'Bu görevde henüz bir yorum bulunmuyor.': 'No comments on this task yet.',
  'Henüz yorum yazılmamış.': 'No comments yet.',

  // İçerik Planı & Takvim
  'İçerik Planı & Strateji': 'Content Plan & Strategy',
  'Şablon Matrisi': 'Template Matrix',
  'Canlı Takvim': 'Live Calendar',
  'Yeni Şablon Ekle': 'Add Template',
  'Haftalık Görevleri Üret': 'Generate Weekly Tasks',
  'Haftalık İçerik Hedefi': 'Weekly Content Target',
  'İçerik / Hafta': 'Items / Week',
  'Aktif Rutin Şablon': 'Active Routine Templates',
  Şablon: 'Templates',
  Şablonlar: 'Templates',
  'Bu Ayki Üretim': 'Monthly Production',
  'Lider Platform': 'Top Platform',
  'Şablon Ekle': 'Add Template',
  'Adet:': 'Qty:',
  'Şablonu Düzenle': 'Edit Template',
  'Şablonu Sil': 'Delete Template',
  'Şablonu aktifleştir': 'Enable template',
  'Şablonu duraklat': 'Pause template',
  'Yeni İçerik Şablonu Ekle': 'Add New Content Template',
  'İçerik Şablonunu Düzenle': 'Edit Content Template',
  'Yayınlanacağı Gün': 'Scheduled Day',
  'Yayın Günü:': 'Publish Day:',
  'Yayın Platformu': 'Target Platform',
  'Haftalık Paylaşım Adedi': 'Weekly Post Quantity',
  'Belirtilen gün içinde bu formattan kaç adet üretileceğini belirler (Genelde 1).': 'Number of deliverables to generate on the selected day (usually 1).',
  'Varsayılan Brief / Strateji Notu': 'Default Brief / Strategy Note',
  'Şablonu Kaydet': 'Save Template',
  'Bu kural haftalık plandan kaldırılacak': 'This rule will be removed from the weekly plan',
  'Bu işlem içerik şablonunu haftalık plandan silecektir.': 'This action will remove the content template from the weekly schedule.',
  'Bilgilendirme:': 'Note:',
  'Geçmişte bu şablondan üretilmiş olan mevcut görevleriniz silinmez ve korunur.': 'Existing tasks previously generated from this template will remain untouched.',
  'Görevlerin Açılacağı Hedef Hafta': 'Target Week for Task Generation',
  'Kapsam Marka': 'Target Brand Scope',
  'Kapsamdaki Aktif Şablonlar:': 'Active Templates in Scope:',
  'Üretilecek Toplam Görev Sayısı:': 'Estimated Tasks to Generate:',
  'Akıllı Mükerrer Koruması:': 'Smart Duplicate Guard:',
  'Hedef hafta için daha önce açılmış görevler otomatik tespit edilir ve çift görev açılması engellenir. Üretilen tüm işler "İş Havuzu"nda bekler.': 'Tasks already generated for the target week are automatically skipped to prevent duplicates. New tasks are placed in the "Task Pool".',
  'Görevler Üretiliyor...': 'Generating Tasks...',
  Üret: 'Generate',
  'Görevler Başarıyla Oluşturuldu!': 'Tasks Generated Successfully!',
  'başarıyla açılarak': 'successfully created and added to',
  'yeni görev': 'new tasks',
  "'na aktarıldı.": '.',
  '&apos;na aktarıldı.': '.',
  'görev bu hafta için daha önce açılmış olduğu için mükerrer olmaması adına atlandı)': 'tasks skipped as they were already generated for this week)',
  'Sırada Ne Var?': 'What Happens Next?',
  'Görev Yönetimi sayfasındaki "İş Havuzu" sütunundan yeni üretilen bu içerikleri ekip üyelerinize atayabilir veya ekiplerin kendi görevlerini havuzdan almasını sağlayabilirsiniz.': 'Assign newly generated deliverables to your team from the "Task Pool" column in Task Management, or let team members claim them directly.',
  'Görev Yönetimine Git': 'Go to Task Management',
  'içerik daha': 'more items',
  'Bu tarihte henüz bir içerik görevi bulunmuyor': 'No content tasks scheduled for this date',
  'Şablon Matrisi üzerinden rutin ekleyebilir veya toplu görev üretebilirsiniz.': 'Add routines via the Template Matrix or generate weekly tasks in bulk.',
  'Yönetimde Aç': 'Open in Tasks',

  // Müşteriler & Çalışanlar
  'Toplam Marka': 'Total Brands',
  'Aktif Markalar': 'Active Brands',
  'Aylık Toplam Gelir': 'Total Monthly Retainer',
  'Aktif Görevler': 'Active Tasks',
  'Müşteri ve Marka Yönetimi': 'Client & Brand Directory',
  'Tüm Sektörler': 'All Sectors',
  'Sektör seçin...': 'Filter by sector...',
  'Yüksek Bütçe': 'Highest Retainer',
  'Düşük Bütçe': 'Lowest Retainer',
  'En Çok İş': 'Most Active Tasks',
  'Henüz Müşteri Eklenmemiş': 'No Clients Added Yet',
  'Yukarıdaki butonu kullanarak ilk müşteri ve markayı ekleyebilirsiniz.': 'Use the button above to onboard your first client and brand.',
  'İlk Müşteriyi Ekle': 'Add First Client',
  'Müşteri / Marka': 'Client / Brand',
  'Marka Yetkilisi': 'Brand Contact',
  'Aylık Hizmet Bedeli': 'Monthly Retainer',
  'Aylık Hizmet Bedeli (₺)': 'Monthly Retainer (₺)',
  'Ücret yok': 'No fee set',
  'Dosyayı Düzenle': 'Edit Record',
  'Hesabı askıya al': 'Suspend account',
  'Hesabı aktifleştir': 'Activate account',
  'Markayı Sil': 'Delete Brand',
  'Müşteriyi ve Markayı Sil': 'Delete Client & Brand',
  'markasını silmek üzeresiniz.': 'is about to be permanently deleted.',
  'Müşteri giriş hesabı (': 'Client portal account (',
  ') kalıcı olarak silinir.': ') will be permanently deleted.',
  'Markaya ait tüm aktif ve geçmiş görevler silinir.': 'All active and past tasks for this brand will be deleted.',
  'İçerik takvimi ve şablonlar kaldırılır.': 'Content schedules and routine templates will be removed.',
  'Onaylamak için lütfen kutuya': 'To confirm, please type',
  'Onaylamak için': 'To confirm, type',
  'yazın:': 'below:',
  'Müşteriler Listesine Dön': 'Back to Clients',
  'Yeni Müşteri & Marka Kaydı': 'New Client & Brand Onboarding',
  'Müşteriyi ve Markayı Kaydet': 'Save Client & Brand',
  'Müşteri Oluşturuluyor...': 'Creating Client...',
  'Müşteri ve marka profili başarıyla oluşturuldu! Müşteriler sayfasına yönlendiriliyorsunuz...': 'Client and brand profile created! Redirecting to Clients...',
  'Marka & Şirket Profili': 'Brand & Company Profile',
  'Marka Adı': 'Brand Name',
  'Faaliyet Alanı / Sektör': 'Industry / Sector',
  'Faaliyet Sektörü': 'Industry Sector',
  'Sektör / Faaliyet Alanı': 'Sector / Industry',
  'Sektör Seçiniz (Opsiyonel)': 'Select Sector (Optional)',
  'Web Sitesi': 'Website',
  'Instagram / Sosyal Medya': 'Instagram / Social Handle',
  'Instagram Kullanıcı Adı': 'Instagram Username',
  'Şehir / Bölge': 'City / Region',
  'Şehir / Lokasyon': 'City / Location',
  'Şehir / Adres': 'City / Address',
  'Yetkili & İletişim': 'Contact Person & Details',
  'Yetkili Bilgileri': 'Contact Person',
  'Yetkili Adı & Soyadı': 'Contact Full Name',
  'Yetkili Telefon Numarası': 'Contact Phone Number',
  'İletişim Telefonu': 'Contact Phone',
  'Operasyonel süreçlerde ve revizyon bildirimlerinde kullanılır.': 'Used for operational coordination and revision notifications.',
  'Finans & Fatura': 'Billing & Retainer',
  'Fatura & Vergi Bilgileri': 'Billing & Tax Details',
  'Fatura Şirket Ünvanı': 'Legal Billing Title',
  'Resmi Ticari Ünvan': 'Official Legal Title',
  'Vergi No / T.C.': 'Tax ID / National ID',
  'Vergi No / TCKN': 'Tax ID',
  'Vergi Dairesi': 'Tax Office',
  'Hizmet Notları & Kapsam': 'Service Scope & Notes',
  'Ajans İçi Marka Brief & Notları': 'Internal Brand Brief & Notes',
  'Ajans İçi Marka Notları & Özel Brief': 'Internal Brand Notes & Custom Brief',
  'Müşteri Giriş Hesabı': 'Client Portal Account',
  'Müşteri Portalı Hesabı': 'Client Portal Account',
  'Giriş Hesabı': 'Login Account',
  'Giriş E-postası': 'Login Email',
  'Portal Giriş E-postası': 'Portal Login Email',
  'Giriş Şifresi': 'Login Password',
  'En az 6 karakter, harf ve rakam içermesi önerilir.': 'Recommended: at least 6 characters with letters and numbers.',
  'Kayıt tamamlandığında müşteri için bir hesap oluşturulur. Müşteri kendi paneline girerek üretilen içerikleri inceleyebilir ve onaylayabilir.': 'Upon saving, a client portal account is created so the client can review and approve deliverables.',
  'Bu şifreyi müşterinizle paylaşarak onay ve içerik panelini kullanmasını sağlayabilirsiniz.': 'Share this password with your client so they can sign in to their review portal.',
  'Marka & Müşteri Dosyasını Düzenle': 'Edit Brand & Client File',
  'İletişim & Dijital Kanallar': 'Contact & Digital Channels',
  'Bu markaya henüz giriş hesabı atanmamış.': 'No portal login account is linked to this brand yet.',
  'Markaya Ait Görevler (': 'Brand Tasks (',
  'Bu markaya ait aktif görev bulunmuyor.': 'No active tasks for this brand.',

  // Çalışanlar
  'Ekip & Çalışanlar': 'Team & Employees',
  'Toplam Ekip': 'Total Team',
  'Aktif Personel': 'Active Staff',
  'Aylık Toplam Bordro': 'Monthly Payroll Base',
  'Atanmış Aktif İşler': 'Assigned Active Tasks',
  'Departman seçin...': 'Filter by department...',
  'Model seçin...': 'Work model...',
  'Yüksek Maaş': 'Highest Salary',
  'Düşük Maaş': 'Lowest Salary',
  'Henüz Çalışan Eklenmemiş': 'No Team Members Added Yet',
  'Yukarıdaki butonu kullanarak ilk ekip üyesini ekleyebilirsiniz.': 'Use the button above to add your first team member.',
  'İlk Çalışanı Ekle': 'Add First Member',
  'Çalışan & Departman': 'Employee & Department',
  Departman: 'Department',
  'Departman / Birim': 'Department / Unit',
  'Departman / Uzmanlık Alanı': 'Department / Specialty',
  'Departman Seçiniz (Opsiyonel)': 'Select Department (Optional)',
  'Pozisyon / Ünvan': 'Role / Title',
  'Görev Unvanı / Pozisyon': 'Job Title / Position',
  'Çalışma Modeli': 'Work Model',
  'Çalışma Şekli & Modeli': 'Employment & Work Model',
  'Çalışma Modeli Seçiniz': 'Select Work Model',
  'Aylık Net Maaş': 'Monthly Net Salary',
  'Aylık Net Maaş (₺)': 'Monthly Net Salary (₺)',
  'Maaş yok': 'No salary set',
  'Üzerindeki İşler': 'Assigned Workload',
  'Aktif / Tamamlanan': 'Active / Completed',
  'Şifre Sıfırla': 'Reset Password',
  'Şifreyi Sıfırla': 'Reset Password',
  'için yeni şifre tanımlayın': '— set a new login password',
  'Yeni şifre tanımladıktan sonra çalışanı bilgilendirmeniz gerekir. Şifreyi kopyalamayı unutmayın.': 'Make sure to copy and share the new password with the team member after resetting.',
  'Çalışanı Sil': 'Remove Employee',
  'adlı çalışanı silmek üzeresiniz.': 'is about to be permanently removed.',
  'Çalışanın giriş hesabı kalıcı olarak silinir.': "The employee's login account will be permanently deleted.",
  'Üzerindeki tüm aktif ve bekleyen görevler': 'All active and pending tasks assigned to them will be returned to the',
  'atanmamış iş havuzuna': 'unassigned task pool',
  'iade edilir; görevler silinmez.': '; tasks are never deleted.',
  'Bu çalışanın': 'This member has',
  'aktif görevi iş havuzuna düşecek.': 'active tasks that will return to the pool.',
  'Ekip Listesine Dön': 'Back to Team List',
  'Yeni Çalışan & Personel Kaydı': 'New Team Member Onboarding',
  'Çalışanı Kaydet': 'Save Employee',
  'Çalışan Oluşturuluyor...': 'Creating Employee...',
  'Çalışan hesabı başarıyla oluşturuldu! Ekip sayfasına yönlendiriliyorsunuz...': 'Employee account created! Redirecting to Team page...',
  'Kişisel & İletişim Bilgileri': 'Personal & Contact Details',
  Ad: 'First Name',
  Soyad: 'Last Name',
  'Telefon Numarası': 'Phone Number',
  Telefon: 'Phone',
  'Cep Telefonu': 'Mobile Phone',
  'Şehir / İkamet': 'City / Residence',
  'İşe Başlama Tarihi': 'Start Date',
  'Departman & Görev Pozisyonu': 'Department & Role',
  'Departman & Özlük Bilgileri': 'Department & HR Details',
  'Maaş & İK Bilgileri': 'Compensation & HR Details',
  'Bu bilgi yalnızca ajans sahibi tarafından görüntülenebilir; çalışan göremez.': 'Visible strictly to the agency owner; hidden from employees.',
  'Banka IBAN Numarası': 'Bank IBAN',
  'Acil Durum İletişim Kişisi & Tel': 'Emergency Contact & Phone',
  'Acil Durum İletişim Kişisi': 'Emergency Contact',
  'Acil Durum Kişisi': 'Emergency Contact',
  'Personel Notları & Portfolyo': 'Staff Notes & Portfolio',
  'Ajans İçi Personel Notu': 'Internal Staff Note',
  'Yetkinlik & Yönetici Notu': 'Skills & Manager Notes',
  'Çalışan Giriş Hesabı': 'Employee Login Account',
  'Personel Yetkilendirmesi:': 'Staff Access:',
  'Oluşturulan çalışan hesabı ile personel, kendi paneline giriş yapabilir; kendine atanmış iş havuzundaki görevleri üretir ve onaya sunar.': 'Allows the team member to sign in to the Employee Portal, claim tasks from the pool, and submit deliverables for approval.',
  'Bu şifreyi personele ileterek görev paneline giriş yapmasını sağlayabilirsiniz.': 'Share this password with the employee so they can sign in to their workspace.',
  'Çalışan & Özlük Dosyasını Düzenle': 'Edit Employee & HR File',
  'İsimsiz Çalışan': 'Unnamed Employee',
  'Atanmış Görevler (': 'Assigned Tasks (',
  'Bu çalışana henüz görev atanmamış.': 'No tasks assigned to this team member yet.',

  // Finans Modülü
  '— Finans Yönetimi': '— Finance Management',
  'CSV İndir': 'Export CSV',
  'Seçili dönemin finansal hareketlerini Excel uyumlu CSV olarak indir': 'Download financial transactions for the selected period as Excel-compatible CSV',
  'Gelir / Gider Ekle': 'Add Income / Expense',
  'Yeni Gelir / Gider Ekle': 'Add Income / Expense',
  'Yeni Fatura Kes / Ekle': 'New Invoice',
  'Genel Bakış & Nakit Akışı': 'Overview & Cash Flow',
  'Faturalar & Tahsilat': 'Invoices & Receivables',
  'Çalışan Maaş & Bordro': 'Payroll & Salaries',
  'Personel Maaş & Bordro': 'Staff Payroll & Salaries',
  'Giderler & Vergiler': 'Expenses & Taxes',
  'Müşteri Kârlılık Analizi': 'Client Profitability',
  'Seçili Ay': 'Selected Month',
  'Son 3 Ay': 'Last 3 Months',
  'Tüm Yıl': 'Full Year',
  'Tüm Zamanlar': 'All Time',
  'Tüm Dönemler': 'All Periods',
  'Tahsil Edilen Gelir': 'Collected Revenue',
  'Toplam Gider Çıkışı': 'Total Expense Outflow',
  'Net Nakit Kârı': 'Net Cash Profit',
  Marj: 'Margin',
  'Açık Vergi & Geciken': 'Unpaid Tax & Overdue',
  '6 Aylık Nakit Akışı (Gelir vs Gider)': '6-Month Cash Flow (Income vs Expense)',
  Gelir: 'Income',
  Gider: 'Expense',
  'Gider Dağılımı (': 'Expense Breakdown (',
  'Bu dönemde ödenmiş gider kaydı yok': 'No paid expenses recorded in this period',
  'Maaş, fatura veya gider eklediğinizde dağılım otomatik hesaplanır.': 'Breakdown calculates automatically as payroll, bills, or expenses are recorded.',
  'Yaklaşan & Gecikmiş Faturalar': 'Upcoming & Overdue Invoices',
  'Tüm Faturalar': 'All Invoices',
  'Yakın vadeli veya gecikmiş açık fatura bulunmuyor.': 'No upcoming or overdue open invoices.',
  'Tahsilat Bekliyor': 'Awaiting Collection',
  'Ödeme Bekliyor': 'Payment Pending',
  'Vadesi Geçti': 'Overdue',
  Yaklaşıyor: 'Due Soon',
  'Yaklaşan Vergi & SGK Yükümlülükleri': 'Upcoming Tax & Social Security',
  'Vergi Merkezi': 'Tax Center',
  'Önümüzdeki 10 gün içinde vadesi gelen açık vergi kaydı yok.': 'No open tax obligations due within the next 10 days.',
  Bekliyor: 'Pending',
  Ödendi: 'Paid',
  'Aylık Sözleşme Faturalarını Otomatik Üret (': 'Auto-Generate Monthly Retainer Invoices (',
  'Sözleşme Faturalarını Üret': 'Generate Retainer Invoices',
  'Manuel Fatura Ekle': 'Add Manual Invoice',
  'Kesilen Satış Faturaları': 'Issued Sales Invoices',
  'Tahsil Edilen Faturalar': 'Collected Invoices',
  'Gelen Alış / Gider Faturaları': 'Incoming Vendor Bills',
  'Tüm Faturalar (Giden + Gelen)': 'All Invoices (Outgoing + Incoming)',
  'Giden (Müşteri Satış Faturası)': 'Outgoing (Client Sales Invoice)',
  'Gelen (Tedarikçi / Gider Faturası)': 'Incoming (Vendor / Expense Bill)',
  'Ödendi / Tahsil Edildi': 'Paid / Collected',
  'Tahsil Edildi / Ödendi': 'Collected / Paid',
  'Vadesi Bekliyor': 'Pending Due',
  Taslak: 'Draft',
  'Seçili kriterlerde fatura kaydı bulunmuyor': 'No invoices match the selected filters',
  'Yukarıdaki butonla ayın sözleşme faturalarını otomatik üretebilir veya manuel fatura ekleyebilirsiniz.': 'Generate monthly client retainer invoices automatically above or add a manual invoice.',
  'Fatura No & Tür': 'Invoice No & Type',
  'Muhatap / Hizmet': 'Counterparty / Service',
  'Tarih / Vade': 'Issue / Due Date',
  'Net + KDV': 'Net + VAT',
  'Genel Toplam': 'Grand Total',
  'Genel Toplam:': 'Grand Total:',
  'Satış Faturası': 'Sales Invoice',
  'Alış / Gider': 'Vendor Bill',
  'Giden Satış Faturası': 'Outgoing Sales Invoice',
  'Gelen Gider Faturası': 'Incoming Expense Bill',
  'Tahsil Edildi / Ödendi Olarak İşaretle': 'Mark as Paid / Collected',
  'Tahsilatı Geri Al (Bekliyor Yap)': 'Revert Collection (Set Pending)',
  'Fatura Özeti Görüntüle / Yazdır (PDF)': 'Preview / Print Invoice Summary (PDF)',
  'Faturayı Sil': 'Delete Invoice',
  'Öde': 'Pay',
  'Personel Maaş & Bordro Listesi (': 'Staff Salary & Payroll List (',
  'Dönem Bordrosunu Oluştur': 'Generate Monthly Payroll',
  'Bekleyenleri Öde (': 'Pay All Pending (',
  'Baz Maaş Toplamı': 'Total Base Salary',
  'Baz Maaş': 'Base Salary',
  'Baz Maaş (₺)': 'Base Salary (₺)',
  'Prim (+) / Kesinti (-)': 'Bonus (+) / Deduction (-)',
  'Prim / Kesinti': 'Bonus / Deduction',
  'Ödenecek Net Maaş': 'Total Net Payable',
  'Net Ödenecek': 'Net Payable',
  'Ödenen Maaş Çıkışı': 'Paid Payroll Outflow',
  'SGK / Vergi': 'Employer Tax/SSK',
  'için henüz bordro kaydı oluşturulmamış': 'has no payroll records generated yet',
  '“Dönem Bordrosunu Oluştur” butonuna tıklayarak çalışanlarınızın tanımlı maaşlarını bu aya aktarabilirsiniz.': 'Click "Generate Monthly Payroll" to import your active employees and their base salaries for this period.',
  '&ldquo;Dönem Bordrosunu Oluştur&rdquo; butonuna tıklayarak çalışanlarınızın tanımlı maaşlarını bu aya aktarabilirsiniz.': 'Click "Generate Monthly Payroll" to import your active employees and their base salaries for this period.',
  'IBAN Kopyala': 'Copy IBAN',
  'Maaşı Öde': 'Pay Salary',
  'Prim, Kesinti veya SGK Düzenle': 'Edit Bonus, Deduction or Tax',
  'Bordro Kaydını Sil': 'Delete Payroll Entry',
  'Canlı KDV Mahsup Özeti (': 'Live VAT Offset Summary (',
  'Vergi / SGK Tahakkuku Ekle': 'Add Tax / SSK Accrual',
  'Vergi & SGK Tahakkuku Ekle': 'Add Tax & SSK Accrual',
  'Hesaplanan KDV (Satış)': 'Output VAT (Sales)',
  'İndirilecek KDV (Gider)': 'Input VAT (Expenses)',
  'Ödenecek Net KDV': 'Net Payable VAT',
  'Devreden KDV': 'Carried-Forward VAT',
  'Vergi & SGK Beyan / Ödeme Takvimi (': 'Tax & Social Security Filing Schedule (',
  'Kayıtlı vergi veya SGK tahakkuku bulunmuyor': 'No tax or social security accruals recorded',
  'Muhasebecinizden gelen tahakkuk fişlerini vade tarihiyle buraya ekleyip takip edebilirsiniz.': 'Add tax and social security accrual slips from your accountant to track due dates.',
  'Vergi Türü & Dönem': 'Tax Type & Period',
  'Tahakkuk / Not': 'Reference / Note',
  'Son Ödeme Tarihi': 'Due Date',
  'Ödendi İşaretle': 'Mark Paid',
  'Nakit Akışı & Operasyonel Gider Defteri (': 'Cash Flow & Operating Ledger (',
  'Tüm Hareketler (Gelir + Gider)': 'All Transactions (Income + Expense)',
  'Sadece Giderler (-)': 'Expenses Only (-)',
  'Sadece Gelirler (+)': 'Income Only (+)',
  'Tüm Kategoriler': 'All Categories',
  'Bu dönemde filtrelere uygun nakit hareketi bulunmuyor': 'No cash transactions match your filters for this period',
  'Kategori & Açıklama': 'Category & Description',
  'Kaynak / Kanal': 'Source / Channel',
  'KDV Payı': 'VAT Portion',
  'Aylık Sabit': 'Monthly Recurring',
  Fatura: 'Invoice',
  Bordro: 'Payroll',
  Vergi: 'Tax',
  'Hareketi Sil': 'Delete Transaction',
  'Sabit Gider Karşılama Oranı': 'Fixed Burn Coverage Ratio',
  'Aylık Sözleşme:': 'Monthly Retainer:',
  '• Sabit Yük:': '• Fixed Burn:',
  Karşılama: 'Coverage',
  'Ort. Sözleşme Değeri': 'Avg. Retainer Value',
  'Müşteri & Marka Bazlı Gelir, Tahsilat ve Net Katkı (': 'Client & Brand Revenue, Collection & Net Contribution (',
  'Henüz kayıtlı müşteri markası bulunmuyor': 'No client brands registered yet',
  'Aylık Sözleşme': 'Monthly Retainer',
  Faturalanan: 'Invoiced',
  'Tahsil Edilen': 'Collected',
  'Açık Bakiye': 'Open Balance',
  'Marka Gideri': 'Brand Expense',
  'Net Katkı': 'Net Contribution',
  'Tahsilat %': 'Collection %',
  // Finans Modalları & Sabit Etiketler
  'Müşteri Tahsilatı & Hizmet Bedeli': 'Client Payment & Retainer',
  'Yazılım & SaaS Abonelik': 'Software & SaaS Subscriptions',
  'Ofis, Kira & Genel Gider': 'Office, Rent & Overhead',
  'Reklam & Medya Harcaması': 'Ad Spend & Media Buying',
  'Freelance & Dış Prodüksiyon': 'Freelance & Outsourced Production',
  'Vergi & SGK Ödemesi': 'Tax & Social Security Payment',
  'Ekipman & Donanım': 'Equipment & Hardware',
  'Diğer Gelir / Gider': 'Other Income / Expense',
  'Diğer Gider': 'Other Expense',
  'KDV Beyannamesi': 'VAT Return (KDV)',
  'Muhtasar & Stopaj': 'Withholding Tax',
  'SGK Prim Ödemesi': 'Social Security Premium (SGK)',
  'Geçici Vergi': 'Provisional Corporate Tax',
  'Kurumlar / Gelir Vergisi': 'Corporate / Income Tax',
  'Damga Vergisi': 'Stamp Tax',
  'Diğer Vergi & Harç': 'Other Taxes & Fees',
  'Banka Havale / EFT': 'Bank Wire / EFT',
  'Kurumsal Kredi Kartı': 'Corporate Credit Card',
  'Nakit / Kasa': 'Cash / Petty Cash',
  'Diğer Ödeme Kanalı': 'Other Payment Method',
  'Yeni Fatura Kaydı Oluştur': 'Create New Invoice',
  'Giden Fatura (Müşteriye Satış +)': 'Outgoing Invoice (Client Sale +)',
  'Gelen Fatura (Alış / Gider -)': 'Incoming Bill (Vendor Expense -)',
  'Fatura Numarası': 'Invoice Number',
  'Müşteri Markası (Otomatik Doldur)': 'Client Brand (Auto-Fill)',
  'Bağımsız / Marka Seçiniz...': 'Independent / Select Brand...',
  'Gider Kategorisi': 'Expense Category',
  'Muhatap / Resmi Unvan': 'Counterparty / Legal Name',
  'VKN / TCKN': 'Tax ID (VKN)',
  'Fatura Kalem Başlığı / Açıklaması': 'Invoice Line Title / Description',
  'KDV Hariç Net Tutar (₺)': 'Subtotal Excl. VAT (₺)',
  'KDV Oranı (%)': 'VAT Rate (%)',
  '%20 KDV': '20% VAT',
  '%10 KDV': '10% VAT',
  '%1 KDV': '1% VAT',
  '%0 (KDV İstisna)': '0% (VAT Exempt)',
  '%20 KDV Dahil': '20% VAT Incl.',
  '%10 KDV Dahil': '10% VAT Incl.',
  '%1 KDV Dahil': '1% VAT Incl.',
  '%0 / Fişsiz': '0% / No VAT',
  'Stopaj / Tevkifat Kesintisi (₺)': 'Withholding Deduction (₺)',
  'Net:': 'Net:',
  '+ KDV:': '+ VAT:',
  '- Stopaj:': '- Withholding:',
  'Fatura Tarihi': 'Issue Date',
  'Son Ödeme (Vade)': 'Due Date',
  'Ödeme Durumu': 'Payment Status',
  'Ödeme Yöntemi': 'Payment Method',
  'Ödeme Kanalı': 'Payment Channel',
  'İç Not / Açıklama': 'Internal Note',
  'Faturayı Kaydet': 'Save Invoice',
  'Hizmet / Açıklama:': 'Service / Item:',
  'Fatura / Vade Tarihi:': 'Issue / Due Date:',
  'Vergi Dairesi / VKN:': 'Tax Office / ID:',
  'Net Tutar:': 'Subtotal:',
  'Stopaj Kesintisi:': 'Withholding:',
  'Yazdır / PDF Olarak Kaydet': 'Print / Save as PDF',
  'Yeni Gelir / Gider Hareketi': 'New Income / Expense Entry',
  'Gider Çıkışı (-)': 'Expense Outflow (-)',
  'Gelir Girişi (+)': 'Income Inflow (+)',
  'İlgili Marka (Opsiyonel)': 'Related Brand (Optional)',
  'Genel Ajans Hareketi': 'General Agency Overhead',
  'İçindeki KDV': 'Included VAT',
  'KDV Mahsup Payı:': 'VAT Offset Portion:',
  'otomatik ayrıştırılacak.': 'will be separated automatically.',
  'Aylık Tekrarlayan Sabit Gider': 'Monthly Recurring Fixed Cost',
  'Vergi / Prim Türü': 'Tax / Filing Type',
  'Vergilendirme Dönemi': 'Tax Period',
  'Tahakkuk / Barkod No': 'Assessment / Reference No',
  'Tahakkuku Kaydet': 'Save Tax Record',
  'Bordro Düzenle —': 'Edit Payroll —',
  'Prim / Mesai (+)': 'Bonus / Overtime (+)',
  'Avans / Kesinti (-)': 'Advance / Deduction (-)',
  'İşveren SGK/Vergi': 'Employer SSK/Tax',
  'Baz maaşın yaklaşık %22.5 SGK işveren payını hesapla': 'Calculate approx. 22.5% employer social security cost',
  'Çalışana Net Ödenecek:': 'Net Payable to Employee:',
  'Toplam Ajans Maliyeti (Net + SGK):': 'Total Agency Cost (Net + SSK):',
  'Bordro Notu': 'Payroll Note',

  // Ajans Bilgileri (Organization)
  '— Ajans Bilgileri': '— Agency Profile',
  'Finans Yönetimine Git': 'Go to Finance Management',
  'Kurumsal Kimlik & Operasyon Yapısı': 'Corporate Identity & Operations',
  'Ajans Adı': 'Agency Name',
  'Uzmanlık / Ana Sektör': 'Specialty / Primary Sector',
  'Kuruluş Yılı': 'Founded Year',
  'Kapasite (Kişi)': 'Team Capacity',
  'Ekip Büyüklüğü': 'Team Size',
  'Kurumsal Tanıtım & Vizyon Notu': 'Company Bio & Vision',
  'İletişim, Merkez Ofis Adresi & Lokasyon': 'Contact, Headquarters & Location',
  'Resmi İletişim E-postası': 'Official Contact Email',
  'Kurumsal Telefon': 'Corporate Phone',
  'Açık Merkez Ofis Adresi': 'Headquarters Street Address',
  'Google Maps Konum Bağlantısı (URL)': 'Google Maps Location URL',
  'Dijital Varlıklar & Sosyal Medya': 'Digital Presence & Social Media',
  'Resmi Web Sitesi': 'Official Website',
  'Instagram Hesabı': 'Instagram Handle',
  'LinkedIn Şirket Sayfası': 'LinkedIn Company Page',
  'Vergi & Resmi Fatura Bilgileri': 'Tax & Official Billing Info',
  'Vergi Numarası / VKN': 'Tax Identification Number (VKN)',
  'Kurumsal Bilgileri Kaydet': 'Save Agency Profile',
  'Ajans içi ve müşterilerle anlık mesajlaşma modülü.': 'Internal team and client real-time messaging module.',
  'Ajans İçi & Müşteri Mesajlaşması': 'Team & Client Messaging',
  'Online Görüşmeler & Takvim': 'Online Meetings & Video Rooms',
  'Bu modül çok yakında kullanıma açılacaktır.': 'This module will be available very soon.',

  // Çalışan Paneli
  'Merhaba,': 'Hello,',
  'Tüm Görevlerim': 'All My Tasks',
  'Üretimdeki Görevler': 'Tasks in Production',
  'Revizyon Talepleri': 'Revision Requests',
  'Acil Düzeltme': 'Urgent Fix',
  Temiz: 'Clear',
  'Onay Aşamasındakiler': 'Awaiting Approval',
  İncelemede: 'In Review',
  'Tamamlanan İşler': 'Completed Work',
  'İncele ve Düzelt': 'Review & Fix',
  'İş akışının aksamaması için lütfen öncelikle bu görevlerin durumunu güncelleyin veya revize içerikleri sisteme yükleyin.': 'Please update these tasks or upload revised deliverables first to keep production moving smoothly.',
  'Aktif Görevlerim & Üretim Akışı': 'My Active Tasks & Production Queue',
  'Tümü (': 'All (',
  'Revizyondakiler (': 'Revisions (',
  'Üretimde (': 'In Production (',
  'Onayda (': 'In Approval (',
  'Bu kategoride bekleyen bir görev bulunmuyor': 'No pending tasks in this category',
  'İş havuzundan yeni bir görev alabilir veya tamamlanan işlerinizi inceleyebilirsiniz.': 'Claim a new task from the open pool or review your completed deliverables.',
  'İş Havuzuna Git': 'Go to Task Pool',
  'İncele / Teslim Et': 'Inspect / Submit',
  'Açık İş Havuzu (Ajans Görevleri)': 'Open Task Pool (Agency Queue)',
  'Tümünü Gör (': 'View All (',
  'Üzerime Al': 'Claim Task',
  'Bu Görevi Üzerime Al': 'Claim This Task',
  'Alınıyor...': 'Claiming...',
  'Şu an ajans iş havuzunda boşta bekleyen görev bulunmuyor.': 'There are currently no unassigned tasks waiting in the agency pool.',
  'İş havuzunda şu an açık görev yok': 'No open tasks in the pool right now',
  'Ajans yöneticiniz yeni bir içerik görevi ürettiğinde burada listelenecektir.': 'New content tasks generated by your agency manager will appear here.',
  'Haftalık Teslim Takvimim': 'My Weekly Delivery Schedule',
  'Yaklaşan Teslimler': 'Upcoming Deliveries',
  'Bu hafta bekleyen teslim göreviniz yok.': 'You have no pending deliveries due this week.',
  'Son Bildirimler & Geri Bildirimler': 'Recent Notifications & Feedback',
  'Henüz yeni bir bildiriminiz bulunmuyor.': 'You have no new notifications yet.',
  'Tıklayarak ilgili göreve hızlıca gidebilirsiniz': 'Click any item to jump directly to the related task',
  'Görevlerim & İş Havuzu': 'My Tasks & Open Pool',
  'Ajans İş Havuzu (': 'Agency Task Pool (',
  'Tüm Formatlar': 'All Formats',
  '⏳ Üretimde': '⏳ In Production',
  '📤 Onaya Sun': '📤 Submit for Approval',
  '✅ Tamamlandı': '✅ Completed',
  'İş Havuzuna Bırak': 'Return to Pool',
  'Mevcut İçerik Linki': 'Current Deliverable Link',
  'İçerik / Referans Linki': 'Deliverable / Reference Link',
  'İçerik Linki Teslim Et (Drive / Figma / WeTransfer)': 'Submit Deliverable Link (Drive / Figma / WeTransfer)',
  'Teslimi Güncelle': 'Update Submission',
  'İçerik Yükle': 'Submit Content',
  'Detay Gör & Yorum': 'Details & Comments',
  'Detay →': 'Details →',

  // Bildirimler, Profil & Ayarlar
  Bildirimler: 'Notifications',
  'Tümünü Okundu Say': 'Mark All as Read',
  'Henüz bir bildiriminiz yok': 'No notifications yet',
  'Görev atamaları ve revizyonlar burada listelenir.': 'Task assignments, comments, and revisions appear here.',
  'görevi görüntüle →': 'view task →',
  'Hesap & Profil Yönetimi': 'Account & Profile Settings',
  'Şifre Değiştir': 'Change Password',
  'Profil Fotoğrafı': 'Profile Photo',
  'PNG, JPG veya WEBP (Maksimum 5MB)': 'PNG, JPG or WEBP (Max 5MB)',
  'Fotoğraf Ekle': 'Upload Photo',
  'Fotoğrafı Değiştir': 'Change Photo',
  'Fotoğrafı Konumlandır': 'Position Photo',
  Konumlandır: 'Position',
  Yakınlaştırma: 'Zoom',
  Yakınlaştır: 'Zoom In',
  Uzaklaştır: 'Zoom Out',
  Döndür: 'Rotate',
  '90 Derece Döndür': 'Rotate 90°',
  'Kırp ve Uygula': 'Crop & Apply',
  'Ad ve soyad bilginiz ajans yöneticiniz tarafından tanımlanmıştır ve değiştirilemez.': 'Your first and last name are managed by your agency owner and cannot be modified here.',
  'E-posta adresinizi değiştirdiğinizde giriş bilgileriniz de güncellenir.': 'Updating your email address also updates your sign-in credentials.',
  'Henüz bir telefon numarası eklenmemiş.': 'No phone number added yet.',
  'Numara Ekle': 'Add Number',
  'Başında 0 olmadan boşluksuz 10 hane girin': 'Enter 10 digits without a leading 0',
  'Telefon numarası 5 ile başlamalıdır.': 'Phone number must start with 5.',
  '✓ 10 haneli geçerli numara formatı.': '✓ Valid 10-digit phone number.',
  'Bilgileri Düzenle': 'Edit Details',
  'Hesap Güvenliği': 'Account Security',
  'Hesabınızı korumak için en az 6 karakterden oluşan güçlü bir şifre belirleyin.': 'Use a strong password of at least 6 characters to keep your account secure.',
  'Mevcut Şifre': 'Current Password',
  'Yeni Şifre': 'New Password',
  'Yeni Şifre (Tekrar)': 'Confirm New Password',
  'Şifre en az 6 karakter olmalıdır.': 'Password must be at least 6 characters.',
  'Şifreler eşleşmiyor.': 'Passwords do not match.',
  '✓ Şifreler eşleşiyor.': '✓ Passwords match.',
  'Şifreyi Güncelle': 'Update Password',
  'Şifreyi göster': 'Show password',
  'Şifreyi gizle': 'Hide password',
  'Şifreyi kopyala': 'Copy password',
  'Güvenli şifre üret': 'Generate strong password',

  // Sistem Ayarları (SettingsShell & Sekmeler)
  'Sistem Ayarları': 'System Settings',
  'Tüm ayarları sıfırla': 'Reset all settings',
  'Görünüm & Tema': 'Appearance & Theme',
  'Dil & Bölge': 'Language & Region',
  'Bildirim Tercihleri': 'Notifications',
  'Güvenlik & Oturumlar': 'Security & Sessions',
  'Çalışma Alanı': 'Workspace',
  'Kaydedilmemiş değişiklikleriniz var.': 'You have unsaved changes.',
  'Ayarlarınız tarayıcıya ve hesabınıza kaydedildi.': 'Your settings have been saved to your browser and account.',
  'Değişiklikler başarıyla kaydedildi.': 'Changes saved successfully.',
  'Ayarlar varsayılan değerlere sıfırlandı.': 'Settings have been reset to factory defaults.',
  'Arayüz Teması': 'Interface Theme',
  'Açık Tema': 'Light Theme',
  'Koyu Tema': 'Dark Theme',
  'Sistem Teması': 'System Theme',
  'Arayüz Yoğunluğu': 'Interface Density',
  'Rahat (Comfortable)': 'Comfortable',
  'Geniş boşluklar, standart kart boyutları ve ferah yerleşim.': 'Spacious padding, standard card sizing, and airy layout.',
  'Kompakt (Compact)': 'Compact',
  'Sıkıştırılmış satırlar ve tek ekranda daha fazla bilgi görünümü.': 'Tighter spacing to fit more rows and information on screen.',
  'Akıcı Animasyonlar': 'Smooth Animations',
  'Sayfa geçişleri, menü daralma ve mikro etkileşim animasyonlarını etkinleştirir.': 'Enables page transitions, sidebar animations, and micro-interactions.',
  'Arayüz Dili': 'Interface Language',
  Türkçe: 'Turkish',
  English: 'English',
  'Saat Dilimi (Timezone)': 'Timezone',
  'İstanbul (GMT+3)': 'Istanbul (GMT+3)',
  'Londra (GMT+0)': 'London (GMT+0)',
  'Berlin / Paris (GMT+1)': 'Berlin / Paris (GMT+1)',
  'New York (GMT-5)': 'New York (GMT-5)',
  'Dubai (GMT+4)': 'Dubai (GMT+4)',
  'Tokyo (GMT+9)': 'Tokyo (GMT+9)',
  'Tarih Formatı': 'Date Format',
  'Gün.Ay.Yıl': 'Day.Month.Year',
  'Yıl-Ay-Gün': 'Year-Month-Day',
  'Ay/Gün/Yıl': 'Month/Day/Year',
  'Haftanın Başlangıç Günü': 'First Day of Week',
  'E-posta Bildirimleri': 'Email Notifications',
  'Yeni Görev Atamaları': 'New Task Assignments',
  'Size veya ekibinize yeni bir görev atandığında anında e-posta gönder.': 'Send an instant email when a new task is assigned to you or your team.',
  'Görev Durumu Değişiklikleri': 'Task Status Updates',
  'Görevler revizeye gönderildiğinde veya tamamlandığında e-posta bildirimi al.': 'Receive email alerts when tasks are sent for revision or completed.',
  'İçerik Planı Onay & Revize': 'Content Approval & Revisions',
  'Müşteri bir içerik taslağını onayladığında veya geri bildirim bıraktığında haber ver.': 'Notify when a client approves a draft or submits revision feedback.',
  'Haftalık Performans Özeti': 'Weekly Performance Digest',
  'Her pazartesi sabahı haftalık ajans aktivite ve görev özet raporunu ilet.': 'Deliver a weekly agency activity and task digest every Monday morning.',
  'Uygulama İçi ve Masaüstü Bildirimleri': 'In-App & Desktop Notifications',
  'Bildirim Sesleri': 'Notification Sounds',
  'Yeni bir mesaj, görev veya bildirim geldiğinde hafif bir ses uyarısı çal.': 'Play a subtle chime when a new notification or task update arrives.',
  'Masaüstü Anlık Bildirimleri': 'Desktop Push Notifications',
  'Platform sekmesi arka planda kalsa dahi masaüstünüze anlık bildirim kutucuğu gönder.': 'Show desktop notification banners even when the browser tab is in the background.',
  'Hesap Güvenlik Durumu': 'Account Security Status',
  'E-posta & Kimlik Onayı': 'Email & Identity Verification',
  'Oturum Kalkanı (Anti-Spoofing)': 'Session Shield (Anti-Spoofing)',
  'Şu anda aktif': 'Active now',
  'Şu Anda Aktif': 'Active Now',
  'Aktif Cihazlar & Açık Oturumlar (': 'Active Devices & Open Sessions (',
  'Diğer Oturumları Kapat': 'Sign Out Other Sessions',
  'Mevcut cihazınız dışında açık başka bir oturum bulunamadı.': 'No other active sessions were found outside your current device.',
  'Aktif oturumlar yükleniyor...': 'Loading active sessions...',
  'Mevcut Tarayıcı Oturumu': 'Current Browser Session',
  'En Güncel Oturum': 'Most Recent Session',
  'Web Tarayıcısı': 'Web Browser',
  Bilgisayar: 'Desktop',
  'Görev Yönetimi Varsayılan Görünümü': 'Default Task Management View',
  'Görsel sütunlar ve kartlar üzerinden iş akışı takibi.': 'Visual workflow tracking across status columns and cards.',
  'Liste Tablosu': 'Table List',
  'Kompakt veri satırları ve hızlı sıralanabilir tablo görünümü.': 'Compact data rows for fast scanning and sorting.',
  'İçerik Planı Varsayılan Görünümü': 'Default Content Plan View',
  '7 Günlük Haftalık Matris': '7-Day Weekly Matrix',
  'Günlük içerik slotları ve haftalık planlama matrisi.': 'Daily content slots organized in a weekly routine grid.',
  'Aylık Takvim': 'Monthly Calendar',
  'Tüm ayı tek bakışta gösteren geniş takvim ızgarası.': 'Full-month calendar grid with daily deliverable breakdown.',
  'Otomatik Taslak Kaydetme': 'Auto-Save Form Drafts',
  'İçerik yazarken veya görev formu doldururken değişiklikleri anlık olarak tarayıcı taslağına kaydet.': 'Automatically save task and brief form inputs locally while typing.',
  'Varsayılan Ayarlara Dön': 'Reset to Factory Defaults',
  'Tüm tema, dil, bildirim ve çalışma alanı ayarlarınızı ilk fabrika değerlerine sıfırlar.': 'Resets all theme, language, notification, and workspace preferences to defaults.',

  // Sektörler, Departmanlar & Çalışma Modelleri
  'Teknoloji & Yazılım (SaaS)': 'Technology & Software (SaaS)',
  'E-Ticaret & Perakende': 'E-Commerce & Retail',
  'E-Ticaret Danışmanlığı': 'E-Commerce Consulting',
  'Moda & Tekstil & Perakende': 'Fashion, Apparel & Retail',
  'Moda & Giyim': 'Fashion & Apparel',
  'Sağlık & Kozmetik & Estetik': 'Healthcare, Cosmetics & Aesthetics',
  'Sağlık & Medikal': 'Healthcare & Medical',
  'Kozmetik & Güzellik': 'Cosmetics & Beauty',
  'Yiyecek & İçecek / Restoran': 'Food & Beverage / Restaurant',
  'Gastronomi & Restoran': 'Gastronomy & Restaurant',
  'Gayrimenkul & İnşaat': 'Real Estate & Construction',
  'Eğitim & Akademi': 'Education & Academy',
  'Finans & Sigorta & Yatırım': 'Finance, Insurance & Investment',
  'Finans & Fintech': 'Finance & Fintech',
  'Otomotiv & Yedek Parça': 'Automotive & Mobility',
  Otomotiv: 'Automotive',
  'Turizm & Otelcilik': 'Tourism & Hospitality',
  'Mobilya & Ev Yaşam': 'Furniture & Home Living',
  'Medya & Eğlence & Prodüksiyon': 'Media, Entertainment & Production',
  'Hukuk & Danışmanlık': 'Legal & Consulting',
  'Spor & Fitness': 'Sports & Fitness',
  Diğer: 'Other',
  'Sosyal Medya Yönetimi': 'Social Media Management',
  'Kreatif & Grafik Tasarım': 'Creative & Graphic Design',
  'Grafik Tasarım & Kreatif': 'Graphic Design & Creative',
  'Video Prodüksiyon & Reels / Motion': 'Video Production & Motion',
  'Fotoğrafçılık & Prodüksiyon': 'Photography & Production',
  'Metin Yazarlığı & İçerik Stratejisi': 'Copywriting & Content Strategy',
  'Reklam & Medya Satın Alma (Meta/Google)': 'Paid Media & Ads (Meta/Google)',
  'Medya Satın Alma': 'Media Buying',
  'SEO & Arama Motoru Pazarlaması': 'SEO & Search Marketing',
  'Müşteri İlişkileri & Hesap Yönetimi (Account)': 'Client Relations & Account Management',
  'Web & Mobil Geliştirme': 'Web & Mobile Development',
  'Yazılım & Web Geliştirme': 'Software & Web Development',
  'Halkla İlişkiler (PR)': 'Public Relations (PR)',
  'Marka Danışmanlığı': 'Brand Consulting',
  'Yönetim & Operasyon': 'Management & Operations',
  'Tam Zamanlı (Ofis)': 'Full-Time (On-Site)',
  'Tam Zamanlı Ofis': 'Full-Time On-Site',
  'Hibrit (Ofis + Remote)': 'Hybrid (Office + Remote)',
  Hibrit: 'Hybrid',
  'Tam Zamanlı (Uzaktan / Remote)': 'Full-Time (Remote)',
  'Uzaktan (Remote)': 'Remote',
  'Yarı Zamanlı (Part-time)': 'Part-Time',
  'Freelance / Proje Bazlı': 'Freelance / Project-Based',
  Stajyer: 'Intern',
  '2–5 kişi': '2–5 people',
  '6–10 kişi': '6–10 people',
  '11–30 kişi': '11–30 people',
  '31–50 kişi': '31–50 people',
  '51–100 kişi': '51–100 people',
  '100+ kişi': '100+ people',

  // Diğer Sayfalar (Admin / Customer iskeletleri)
  'Müşteri Paneli': 'Client Portal',
  'Süper Admin Paneli': 'Super Admin Panel',
  'Hoş Geldiniz, Müşteri Paneline giriş yaptınız. İçerikler buraya eklenecektir.': 'Welcome to the Client Portal. Deliverables will appear here.',
  'Hoş Geldiniz, Süper Admin Paneline giriş yaptınız. İçerikler buraya eklenecektir.': 'Welcome to the Super Admin Panel.',

  // Ek JSX Parçaları & Bildirim / Durum Metinleri
  'Ajans Detayları': 'Agency Details',
  Ajansım: 'My Agency',
  'Brief & İçerik Notu': 'Brief & Content Note',
  'Canlı Akış': 'Live Feed',
  'Doğrulanmış Oturum • Son işlem: Az önce': 'Verified Session • Last active: Just now',
  '• Son aktivite:': '• Last activity:',
  'Dönem:': 'Period:',
  'Son Giriş:': 'Last Sign-In:',
  'Son Ödeme:': 'Due Date:',
  'Vade:': 'Due:',
  'Tahakkuk:': 'Ref:',
  'VKN:': 'Tax ID:',
  'Görev yok': 'No tasks',
  'Görseli sürükleyerek daire içerisine istediğiniz gibi hizalayın': 'Drag the image to center it inside the circle',
  'Güvenlik Önerisi': 'Security Tip',
  'Haftalık Şablon': 'Weekly Templates',
  'Haftalık Rutin': 'Weekly Routine',
  'İçerik Üretimi': 'Content Production',
  İçerik: 'Content',
  Tüm: 'All',
  'Tüm Görevleri Yönet': 'Manage All Tasks',
  'Tamamlamak için': 'To complete,',
  'Müşteri veya ajansınızdan': 'From your client or agency:',
  'adet revizyon talebi geldi!': 'revision request(s) received!',
  'Teslim tarihi geçmiş': 'Overdue:',
  'adet göreviniz bulunuyor.': 'task(s) past due date.',
  'Dikkat:': 'Attention:',
  'revizyon talebi ve': 'revision request(s) and',
  'gecikmiş göreviniz var!': 'overdue task(s)!',
  'görev listeleniyor': 'tasks listed',
  'sonuç bulundu': 'results found',
  tamamlandı: 'completed',
  'hane daha girin.': 'more digits required.',
  '" için sonuç bulunamadı. Farklı bir arama deneyin.': '" returned no results. Try a different search.',
  'İsim & Telefon': 'Name & Phone',
  'İçerik linki eklendi': 'Deliverable link attached',
  '(Müşteri)': '(Client)',
  'Sosyal Medya Ajansı': 'Social Media Agency',
  'Reklam Ajansı': 'Advertising Agency',
  'Bilgileriniz başarıyla güncellendi.': 'Your profile details have been updated.',
  'Kişisel bilgileriniz başarıyla güncellendi.': 'Your personal information has been updated.',
  'Şifreniz başarıyla güncellendi.': 'Your password has been updated successfully.',
  'Şifreniz güvenli bir şekilde güncellendi.': 'Your password has been securely updated.',
  'Ajans kurumsal bilgileri başarıyla güncellendi.': 'Agency corporate profile updated successfully.',
  'Bordro kaydı silindi.': 'Payroll entry deleted.',
  'Finansal hareket başarıyla kaydedildi.': 'Financial transaction saved successfully.',
  'Finansal hareket silindi.': 'Financial transaction deleted.',
  'Vergi / SGK tahakkuk kaydı eklendi.': 'Tax / social security accrual added.',
  'Vergi kaydı silindi.': 'Tax record deleted.',
  'Dil tercihiniz güncellendi.': 'Language preference updated.',
  'Language updated to English.': 'Language updated to English.',
  'Ferah ve aydınlık çalışma ortamı': 'Clean and bright workspace',
  'Gözü yormayan modern karanlık mod': 'Eye-friendly modern dark interface',
  'Cihaz ayarınıza göre otomatik değişir': 'Syncs automatically with your OS theme',
  'Arayüz teması, yoğunluk ve animasyonlar': 'Theme, density, and motion preferences',
  'Arayüz dili, saat dilimi ve tarih formatı': 'Interface language, timezone, and date format',
  'E-posta ve uygulama içi bildirim kanalları': 'Email and in-app notification channels',
  'İki adımlı doğrulama ve aktif cihazlar': 'Session verification and active devices',
  'Varsayılan panolar ve iş akışı tercihleri': 'Default board views and workflow preferences',
  'HİZMET SATIŞ FATURA ÖZETİ': 'SALES INVOICE SUMMARY',
  'GİDER / ALIŞ FATURA ÖZETİ': 'VENDOR / EXPENSE BILL SUMMARY',
  'Fotoğraf boyutu en fazla 15MB olabilir.': 'Maximum photo size is 15MB.',
  'Lütfen geçerli bir görsel dosyası (PNG, JPG, WEBP) seçin.': 'Please select a valid image file (PNG, JPG, WEBP).',
  'Lütfen revizyon nedenini kısaca belirtin.': 'Please briefly describe the reason for revision.',
  'Geçerli bir e-posta adresi girilmelidir.': 'Please enter a valid email address.',
  'Geçerli bir tarih seçilmelidir.': 'Please select a valid date.',
  'Telefon numarası başında 0 olmadan 10 haneli olmalı ve 5 ile başlamalıdır.': 'Phone number must be 10 digits starting with 5 (no leading 0).',
  'Müşteriler & Markalar – SMAUP': 'Clients & Brands – SMAUP',
  'Ekip & Çalışanlar – SMAUP': 'Team & Employees – SMAUP',
  'Görevlerim & İş Havuzu – SMAUP': 'My Tasks & Pool – SMAUP',
  'Yeni Müşteri & Marka Ekle – SMAUP': 'Add Client & Brand – SMAUP',
  'Yeni Çalışan & Personel Ekle – SMAUP': 'Add Team Member – SMAUP',
  'Çalışan Paneli – SMAUP': 'Employee Portal – SMAUP',
  'Panel – SMAUP': 'Dashboard – SMAUP',
  'Ajans Sistemi – B2B Sosyal Medya Yönetim Platformu': 'SMAUP – B2B Social Media Agency Management Platform',
  'SMAUP – B2B Sosyal Medya Ajans Yönetim Platformu': 'SMAUP – B2B Social Media Agency Management Platform',
  'Gelecek Hafta': 'Next Week',
  '2 Hafta Sonra': 'In 2 Weeks',
  'Bilinmeyen Marka': 'Unknown Brand',

  // Toplantılar & Teams Planner Modülü
  'Toplantılar & Planner – SMAUP': 'Meetings & Planner – SMAUP',
  'Toplantılarım – SMAUP': 'My Meetings – SMAUP',
  'Toplantılar & Talepler – SMAUP': 'Meetings & Requests – SMAUP',
  'Toplantılar & Planner': 'Meetings & Planner',
  'Toplantılar & Talepler': 'Meetings & Requests',
  '— Toplantılar & Planner': '— Meetings & Planner',
  '— Toplantılar & Talepler': '— Meetings & Requests',
  'Yeni Toplantı Oluştur': 'Create New Meeting',
  'Toplantıyı Düzenle': 'Edit Meeting',
  'Müşteri Talebini Onayla & Planla': 'Approve & Schedule Client Request',
  'Yaklaşan Toplantı': 'Upcoming Meetings',
  'Bugün Planlanan': 'Scheduled Today',
  'Müşteri Talepleri': 'Client Requests',
  'Planner Panosu': 'Planner Board',
  'Haftalık Takvim': 'Weekly Calendar',
  'Ajanda Listesi': 'Agenda List',
  'Müşteri Görüşmesi': 'Client Meeting',
  'İçerik & Revize Onayı': 'Content & Revision Review',
  'İç Ekip Sync': 'Internal Team Sync',
  'Aylık Raporlama': 'Monthly Reporting',
  'Genel / Planlama': 'General / Planning',
  'Toplantı yok': 'No meetings',
  '+ Planla': '+ Schedule',
  Katıl: 'Join',
  'Toplantıya Katıl': 'Join Meeting',
  'Link girilmedi': 'No link added',
  'Bağlantı bekleniyor': 'Awaiting link',
  'Onayla & Çalışan Seç': 'Approve & Assign Team',
  'Onayla ve Planla': 'Approve & Schedule',
  'Toplantıyı Oluştur': 'Create Meeting',
  Reddet: 'Decline',
  'Diğer Bağlantı': 'Other Link',
  'Talep Bekliyor': 'Request Pending',
  Planlandı: 'Scheduled',
  'İptal Edildi': 'Cancelled',
  Reddedildi: 'Declined',
  'Tarih & Saat': 'Date & Time',
  'Toplantı & Marka': 'Meeting & Brand',
  'Katılımcı Çalışanlar': 'Assigned Team',
  'Bağlantı & İşlem': 'Link & Actions',
  'Bu filtrede toplantı kaydı bulunmuyor.': 'No meetings match this filter.',
  'Toplantı Başlığı / Gündem': 'Meeting Title / Agenda',
  'Saat (TR)': 'Time (TR)',
  Süre: 'Duration',
  '15 Dakika': '15 Minutes',
  '30 Dakika': '30 Minutes',
  '45 Dakika': '45 Minutes',
  '1 Saat': '1 Hour',
  '1.5 Saat': '1.5 Hours',
  '2 Saat': '2 Hours',
  'Görüşme Platformu': 'Meeting Platform',
  'Toplantı Bağlantısı (URL)': 'Meeting Link (URL)',
  'Müşteri / Marka (Opsiyonel)': 'Client / Brand (Optional)',
  'Ajans İçi / Genel Toplantı': 'Internal Agency / General Meeting',
  'Planner Kategorisi': 'Planner Bucket',
  'Toplantı Durumu': 'Meeting Status',
  'Tümünü Seç': 'Select All',
  'Tümünü Kaldır': 'Clear All',
  'Henüz aktif çalışan bulunmuyor.': 'No active team members found.',
  'Toplantı Notu / Gündem Maddeleri': 'Meeting Notes / Agenda Items',
  'Dahil Olduğum Toplantılar': 'My Meetings',
  Planlanan: 'Scheduled',
  Planner: 'Planner',
  'Şu anda dahil edildiğiniz bir toplantı bulunmuyor.': 'You are not currently invited to any meetings.',
  'Toplantı Talep Et': 'Request Meeting',
  'Ajans Sahibinden Toplantı Talep Et': 'Request a Meeting from Agency Owner',
  'Görüşme Konusu': 'Meeting Subject',
  'Tercih Edilen Tarih': 'Preferred Date',
  'Tahmini Süre': 'Estimated Duration',
  'Tercih Edilen Platform': 'Preferred Platform',
  'Talep Notu (Opsiyonel)': 'Request Note (Optional)',
  'Talep Gönder': 'Send Request',
  'Toplantı Talebiniz İletildi!': 'Meeting Request Sent!',
  'Ajans yöneticisi talebinizi onaylayıp görüşme linkini oluşturduğunda bildirim alacaksınız.': 'You will be notified once the agency owner approves your request and adds a meeting link.',
  'Ajans yöneticisi onayı ve bağlantı linki bekleniyor': 'Awaiting agency approval and meeting link',
  'Henüz planlanmış bir toplantınız bulunmuyor': 'You have no scheduled meetings yet',
  'Toplantılar & Talep Ekranına Git': 'Go to Meetings & Requests',
  'Ajans yöneticinizden yeni toplantı talep edebilir ve planlanan görüşmelerinize tek tıkla katılabilirsiniz.': 'Request a new meeting from your agency manager and join scheduled calls in one click.',
  'Müşteri Talebi': 'Client Request',

  // Süper Admin Paneli, Navigasyon & Doğrulama (Mavi Tik)
  'Ajanslar & Onay': 'Agencies & Approvals',
  'Operasyon & Gözetim': 'Operations & Oversight',
  'İletişim & Duyuru': 'Messages & Broadcasts',
  'Platform Kontrolleri': 'Platform Controls',
  'İşlem Geçmişi': 'Activity Log',
  'Platform Yöneticisi': 'Platform Administrator',
  'Platform Yönetimi': 'Platform Management',
  'Platform Yönetim Merkezi': 'Platform Command Center',
  'Süper Admin Paneli – SMAUP': 'Super Admin Panel – SMAUP',
  'Ajanslar & Onay Merkezi – SMAUP': 'Agencies & Approvals – SMAUP',
  'Ajans Detay Yönetimi – SMAUP': 'Agency Management – SMAUP',
  'Kullanıcı Yönetimi – SMAUP': 'User Management – SMAUP',
  'Operasyon & Gözetim – Süper Admin – SMAUP': 'Operations & Oversight – Super Admin – SMAUP',
  'İletişim & Duyuru Merkezi – SMAUP': 'Messages & Broadcasts – SMAUP',
  'Platform Kontrolleri – Süper Admin – SMAUP': 'Platform Controls – Super Admin – SMAUP',
  'İşlem Geçmişi – SMAUP': 'Activity Log – SMAUP',
  'Mesajlar & Destek – SMAUP': 'Messages & Support – SMAUP',
  'Sistem Ayarları – SMAUP': 'System Settings – SMAUP',
  'Kayıt Ol – SMAUP': 'Sign Up – SMAUP',
  'Doğrulanmış Ajans': 'Verified Agency',
  'Onay Bekleniyor (Kısıtlı Mod)': 'Pending Approval (Restricted Mode)',
  'Onay Bekleniyor': 'Pending Approval',
  'Onay Bekleyen': 'Pending Approval',
  'Mavi Tikli Ajans': 'Verified Agencies',
  'Toplam Ajans': 'Total Agencies',
  'Aktif Kullanıcı': 'Active Users',
  'Açık Destek & Ajans Mesajları': 'Open Support & Agency Messages',
  'Merkeze Git': 'Open Center',
  'Şu an açık destek veya iletişim mesajı bulunmuyor.': 'No open support or agency messages right now.',
  'Son Yönetici İşlemleri': 'Recent Admin Activity',
  'Tüm Geçmiş': 'Full History',
  'Henüz kayıtlı yönetici işlemi bulunmuyor.': 'No admin activity recorded yet.',
  'Onay Bekleyen Ajans Başvuruları': 'Pending Agency Applications',
  'Bilgilerini inceleyip tek tıkla Mavi Tik ile onaylayabilirsiniz.': 'Review agency details and approve with a Verified Badge in one click.',
  'Tümünü Yönet →': 'Manage All →',
  'Bekleyen ajans başvurusu yok': 'No pending agency applications',
  'Yeni bir ajans kayıt olduğunda burada ve bildirimlerde görünecektir.': 'New agency registrations will appear here and in your notifications.',
  İncele: 'Review',
  'Onayla & Mavi Tik': 'Approve & Verify',
  'Onayla & Mavi Tik Ver': 'Approve & Grant Blue Tick',
  'Mavi Tik Ver': 'Grant Blue Tick',
  'Mavi Tiki Kaldır': 'Remove Blue Tick',
  'Başvuruyu Reddet': 'Reject Application',
  'Reddetmeyi Onayla': 'Confirm Rejection',
  'Yeniden Onayla & Aktifleştir': 'Re-Approve & Reactivate',
  'Yeniden Aktifleştir': 'Reactivate',
  'Ajansa Mesaj Gönder': 'Message Agency',
  'Ajanslar & Onay Merkezi': 'Agencies & Approvals',
  'Ajans başvurularını inceleyin, paket/kota tanımlayın, yeni ajans oluşturun veya detaylı yönetin.': 'Review agency applications, configure plans and quotas, create agencies, or manage details.',
  'Yeni Ajans Oluştur': 'Create Agency',
  'Onay Bekleyenler': 'Pending',
  'Onaylı & Mavi Tikli': 'Approved & Verified',
  'Askıya Alınanlar': 'Suspended',
  Reddedilenler: 'Rejected',
  Tümü: 'All',
  Onaylı: 'Approved',
  'Bu filtrede görüntülenecek ajans bulunamadı.': 'No agencies match this filter.',
  'Ajans & Sektör': 'Agency & Sector',
  'Paket & Kota': 'Plan & Quotas',
  'Kayıt Tarihi': 'Registered',
  'Sektör belirtilmedi': 'Sector not specified',
  'Hızlı İncele': 'Quick Review',
  Detay: 'Details',
  'Tam Yönet': 'Full Manage',
  'Yönetim Kararı & Doğrulama': 'Verification & Status Actions',
  'Red Gerekçesi (Ajans sahibine girişte gösterilir)': 'Rejection Reason (shown to agency owner)',
  'Askıya Alma Notu (Opsiyonel)': 'Suspension Note (Optional)',
  'Ajans Sahibine Doğrudan Mesaj / Bilgi Talebi': 'Direct Message / Info Request to Agency Owner',
  'Mesajı Gönder': 'Send Message',
  'Kayıtlı Red / Askıya Alma Gerekçesi': 'Recorded Rejection / Suspension Reason',
  'Marka / Müşteri': 'Brands / Clients',
  'Kayıtlı Hesap': 'Registered Accounts',
  'Kurumsal & İletişim Bilgileri': 'Corporate & Contact Details',
  'Telefon girilmemiş': 'No phone provided',
  'Dijital kanal bağlantısı eklenmemiş.': 'No digital channel links added.',
  'İç Yönetici Notları (Sadece Süper Admin Görür)': 'Internal Admin Notes (Super Admin Only)',
  'Ajansla yapılan telefon görüşmeleri veya doğrulama detaylarını not alabilirsiniz.': 'Keep private verification notes or call summaries for this agency.',
  'Notu Kaydet': 'Save Notes',
  'Yeni Ajans & Yetkili Hesabı Oluştur': 'Create New Agency & Owner Account',
  'Telefon veya satış görüşmesiyle gelen bir ajansı doğrudan sisteme açın.': 'Manually onboard an agency directly into the platform.',
  'Yetkili Ad Soyad': 'Owner Full Name',
  'Başlangıç Şifresi': 'Initial Password',
  'Başlangıç Paketi': 'Initial Plan',
  'Deneme (5 Marka / 3 Çalışan)': 'Trial (5 Brands / 3 Staff)',
  'Başlangıç (15 Marka / 8 Çalışan)': 'Starter (15 Brands / 8 Staff)',
  'Profesyonel (50 Marka / 25 Çalışan)': 'Pro (50 Brands / 25 Staff)',
  'Kurumsal (Sınırsız)': 'Enterprise (Unlimited)',
  'Deneme (Trial)': 'Trial',
  Başlangıç: 'Starter',
  Profesyonel: 'Pro',
  'Sektör / Uzmanlık': 'Sector / Specialty',
  Adres: 'Address',
  'Oluştururken hemen onayla ve Mavi Tik rozeti tanımla': 'Approve immediately and grant the Verified Blue Tick upon creation',
  'Ajansı Oluştur': 'Create Agency',

  // Ajans Detay Merkezi (/admin/agencies/[id])
  'Ajanslar Listesine Dön': 'Back to Agencies',
  'Bilgiler & Durum': 'Details & Status',
  Markalar: 'Brands',
  'Ekip & Hesaplar': 'Team & Accounts',
  'Görev & Toplantı': 'Tasks & Meetings',
  'Finans Özeti': 'Finance Summary',
  'Ajans Bilgilerini Düzenle': 'Edit Agency Details',
  'İletişim E-postası': 'Contact Email',
  Sektör: 'Sector',
  Seçilmedi: 'Not selected',
  Ofis: 'On-Site',
  Uzaktan: 'Remote',
  'Vergi / TC No': 'Tax / ID Number',
  'Ekip Kapasitesi': 'Team Capacity',
  'Açıklama / Biyografi': 'Description / Bio',
  'Ajansı Kalıcı Olarak Sil': 'Permanently Delete Agency',
  'Bu işlem ajansı, bağlı tüm markaları, çalışan ve müşteri hesaplarını, görevleri, toplantıları ve finans kayıtlarını geri döndürülemez şekilde siler.': 'This irreversibly deletes the agency, all linked brands, staff and client accounts, tasks, meetings, and financial records.',
  'Canlı Kota Kullanımı': 'Live Quota Usage',
  'Marka / Müşteri Kotası': 'Brand / Client Quota',
  'Çalışan Kotası': 'Employee Quota',
  Sınırsız: 'Unlimited',
  'Aktif Paket:': 'Active Plan:',
  'Bitiş Tarihi:': 'Expiration Date:',
  Süresiz: 'No expiration',
  'Paket & Kullanım Limitlerini Güncelle': 'Update Plan & Usage Limits',
  'Abonelik Paketi': 'Subscription Plan',
  'Abonelik Bitiş Tarihi (Boş = Süresiz)': 'Plan Expiration Date (Empty = Unlimited)',
  'Maksimum Marka / Müşteri (Boş = Sınırsız)': 'Max Brands / Clients (Empty = Unlimited)',
  'Maksimum Çalışan (Boş = Sınırsız)': 'Max Employees (Empty = Unlimited)',
  'Paketi & Kotaları Kaydet': 'Save Plan & Quotas',
  'Bu ajansa bağlı marka bulunmuyor.': 'No brands linked to this agency.',
  'Müşteri Yetkilisi': 'Client Contact',
  'Aylık Ücret': 'Monthly Fee',
  Müdahale: 'Actions',
  Rol: 'Role',
  'Son Giriş': 'Last Sign-In',
  Kontrol: 'Controls',
  'Oturum Kapat': 'Revoke Sessions',
  'Oturumu Kapat': 'Sign Out',
  'Pasife Al': 'Deactivate',
  'Son Görevler': 'Recent Tasks',
  'Görev kaydı yok.': 'No task records.',
  'Son Toplantılar': 'Recent Meetings',
  'Toplantı kaydı yok.': 'No meeting records.',
  'Toplam Tahsilat': 'Total Collected',
  'Toplam Gider': 'Total Expenses',
  'Net Nakit': 'Net Cash',
  'Bekleyen Alacak / Kayıt': 'Pending Receivables / Items',

  // Kullanıcı Yönetimi (/admin/users)
  'Kullanıcı Yönetimi': 'User Management',
  'Tüm kullanıcıları düzenleyin, oturumlarını uzaktan kapatın, şifre sıfırlayın veya yeni Süper Admin ekleyin.': 'Edit users, remotely revoke sessions, reset passwords, or add new Super Admins.',
  'Yeni Süper Admin Ekle': 'Add Super Admin',
  'Tüm Roller': 'All Roles',
  'Aktif Hesaplar': 'Active Accounts',
  'Pasif Hesaplar': 'Inactive Accounts',
  'Eşleşen kullanıcı bulunamadı.': 'No matching users found.',
  'Bağlı Ajans / Marka': 'Linked Agency / Brand',
  'Kayıt / Son Giriş': 'Joined / Last Sign-In',
  Siz: 'You',
  'Kayıt:': 'Joined:',
  'Son giriş:': 'Last sign-in:',
  'Geçici Şifre Tanımla': 'Set Temporary Password',
  'Yeni Süper Admin Tanımla': 'Create New Super Admin',
  'Platform yönetim paneline tam erişimli yeni bir yönetici ekleyin.': 'Add a new administrator with full access to the platform control center.',
  'E-posta': 'Email',
  'Yöneticiyi Oluştur': 'Create Admin',
  'Kullanıcı Bilgilerini Düzenle': 'Edit User Details',
  'Kullanıcıyı Kalıcı Sil': 'Permanently Delete User',
  'hesabı sistemden kalıcı olarak kaldırılacaktır. Üzerindeki görevler iş havuzuna aktarılır.': 'account will be permanently removed. Any assigned tasks will return to the task pool.',
  'Onaylamak için e-posta adresini yazın:': 'Type the email address to confirm:',
  'Kalıcı Sil': 'Delete Permanently',

  // Global Operasyon & Gözetim (/admin/operations)
  'Aktif Sekmeyi CSV İndir': 'Export Active Tab CSV',
  'Geciken Görev': 'Overdue Tasks',
  'Markalar & Müşteriler': 'Brands & Clients',
  'Tüm Ajanslar': 'All Agencies',
  'Yalnızca Gecikenler': 'Overdue Only',
  Onayda: 'In Approval',
  Revize: 'Revision',
  'Talep Edildi': 'Requested',
  'Bağlı Ajans': 'Agency',
  Kayıt: 'Created',
  Ajans: 'Agency',
  'Kriterlere uyan marka bulunamadı.': 'No brands match your criteria.',
  'Ajans / Marka': 'Agency / Brand',
  Sorumlu: 'Assignee',
  Teslim: 'Due Date',
  Havuzda: 'In Pool',
  'Kriterlere uyan görev bulunamadı.': 'No tasks match your criteria.',
  'Toplantı Başlığı': 'Meeting Title',
  'İç Toplantı': 'Internal Meeting',
  'Yüz Yüze': 'In Person',
  'Kriterlere uyan toplantı bulunamadı.': 'No meetings match your criteria.',

  // Platform Kontrolleri (/admin/platform)
  'Son güncelleme:': 'Last updated:',
  'Bakım Modu': 'Maintenance Mode',
  'Şu an aktif — panel erişimi kilitli': 'Active — workspace access is locked',
  'Kapalı — sistem normal çalışıyor': 'Off — platform operating normally',
  'Kullanıcılara Gösterilecek Bakım Mesajı': 'Maintenance Message Shown to Users',
  'Bakım modu açıldığında tüm ajanslar, çalışanlar ve müşteriler bakım ekranını görür; Süper Admin hesapları paneli kullanmaya devam eder.': 'When enabled, all agencies, employees, and clients see the maintenance screen; Super Admins retain full access.',
  'Yeni Ajans Kayıtları': 'New Agency Registrations',
  'Açık — yeni ajanslar kayıt formuyla başvurabilir': 'Open — new agencies can sign up',
  'Kapalı — kayıt sayfası geçici olarak durduruldu': 'Closed — sign-up page temporarily paused',
  'Kayıtlar Kapalıyken Gösterilecek Mesaj': 'Message Shown When Registrations Are Closed',
  'Kayıtlar kapalı olsa bile Süper Admin olarak “Ajanslar” sayfasından manuel ajans oluşturabilirsiniz.': 'Even when sign-ups are closed, Super Admins can manually create agencies from the Agencies page.',
  'Kayıtlar kapalı olsa bile Süper Admin olarak "Ajanslar" sayfasından manuel ajans oluşturabilirsiniz.': 'Even when sign-ups are closed, Super Admins can manually create agencies from the Agencies page.',
  'Global Üst Duyuru Bandı': 'Global Top Announcement Banner',
  'Tüm giriş yapmış kullanıcıların ekranının en üstünde sabit duyuru şeridi yayınlayın.': 'Display a persistent announcement bar across the top of every signed-in user screen.',
  'Duyuru Metni': 'Announcement Text',
  'Band Rengi / Önem Derecesi': 'Banner Style / Severity',
  'Bilgi (Mavi)': 'Info (Blue)',
  'Uyarı (Sarı)': 'Warning (Amber)',
  'Başarı (Yeşil)': 'Success (Green)',
  'Kritik (Kırmızı)': 'Critical (Red)',
  'Canlı Önizleme': 'Live Preview',
  'Duyuru metni yazdığınızda burada önizlemesini görürsünüz.': 'Type an announcement message above to preview it here.',
  'Ayarları Kaydet ve Anında Uygula': 'Save & Apply Immediately',
  'Ajans Paket & Abonelik Dağılımı': 'Agency Plan & Subscription Distribution',
  'Varsayılan:': 'Default:',
  marka: 'brands',
  ekip: 'staff',
  'Bitiş Tarihi Tanımlı Abonelikler': 'Subscriptions with Expiration Dates',
  'Bitiş tarihi tanımlanmış ajans aboneliği bulunmuyor.': 'No agencies have a scheduled plan expiration date.',
  'Bugün bitiyor': 'Expires today',
  Yönet: 'Manage',
  'Kota Sınırına Yaklaşan Ajanslar (%80+)': 'Agencies Approaching Quota Limits (80%+)',
  'Kota sınırına yaklaşan veya limitini dolduran ajans bulunmuyor.': 'No agencies are approaching or at their quota limits.',
  'Kota Artır': 'Adjust Quota',
  'Ekip:': 'Staff:',
  'Planlı Bakım Çalışması': 'Scheduled Maintenance',
  'Bakım Modu Aktif — Şu anda sisteme yalnızca Süper Admin hesapları erişebiliyor.': 'Maintenance Mode Active — Only Super Admin accounts can currently access the platform.',
  'Yeni Kayıtlar Geçici Olarak Kapalı': 'New Registrations Temporarily Closed',

  // İletişim & Duyuru Merkezi (/admin/messages) + Ajans Destek (/agency/messages)
  'İletişim & Duyuru Merkezi': 'Messages & Broadcast Center',
  'Ajans sahipleriyle doğrudan yazışın veya platform geneline bildirim ve duyuru yayınlayın.': 'Message agency owners directly or broadcast announcements platform-wide.',
  'Ajans Mesajları': 'Agency Messages',
  'Toplu Duyurular': 'Broadcasts',
  'Ajansa Mesaj': 'New Message',
  Yanıtlandı: 'Answered',
  Çözüldü: 'Resolved',
  İnceleniyor: 'In Review',
  'Onay & Mavi Tik': 'Verification & Blue Tick',
  'Ajans Onayı & Mavi Tik': 'Agency Verification & Blue Tick',
  'Hesap & Erişim': 'Account & Access',
  'Teknik Destek': 'Technical Support',
  'Abonelik & Finans': 'Billing & Plans',
  'Genel İletişim': 'General Inquiry',
  'Tüm Kullanıcılar': 'All Users',
  'Tüm Ajans Sahipleri': 'All Agency Owners',
  'Tüm Çalışanlar': 'All Employees',
  'Seçili Ajans': 'Selected Agency',
  'Henüz bu filtrede konuşma bulunmuyor.': 'No conversations match this filter yet.',
  'Bir konuşma seçin veya ajansa yeni mesaj başlatın': 'Select a conversation or start a new message to an agency',
  'Yeni Platform Duyurusu Yayınla': 'Publish Platform Announcement',
  'Seçilen kullanıcıların bildirim ziline anında düşer.': 'Delivered immediately to the notification bell of selected users.',
  'Hedef Kitle': 'Target Audience',
  'Tüm Kullanıcılar (Ajans + Çalışan + Müşteri)': 'All Users (Agencies + Employees + Clients)',
  'Yalnızca Ajans Sahipleri': 'Agency Owners Only',
  'Yalnızca Çalışanlar': 'Employees Only',
  'Yalnızca Müşteriler': 'Clients Only',
  'Belirli Bir Ajans': 'Specific Agency',
  'Hedef Ajans': 'Target Agency',
  'Ajans seçin...': 'Select an agency...',
  'Duyuru Başlığı': 'Announcement Title',
  'Duyuruyu Yayınla': 'Publish Announcement',
  'Gönderilen Duyurular': 'Sent Announcements',
  'Henüz gönderilmiş bir platform duyurusu bulunmuyor.': 'No platform announcements have been sent yet.',
  'Ajans Sahibine Mesaj Gönder': 'Send Message to Agency Owner',
  'Ajans Seçin': 'Select Agency',
  'Konu Başlığı': 'Subject',
  Mesajınız: 'Your Message',
  'Platform Destek & İletişim': 'Platform Support & Contact',
  'Ajans başvurunuz ve Mavi Tik onay süreci hakkında platform yöneticimize doğrudan yazabilirsiniz.': 'Message our platform administrator directly regarding your agency application and verification.',
  'Platform yöneticisi ile destek taleplerinizi ve yazışmalarınızı buradan takip edebilirsiniz.': 'Track your support requests and conversations with platform administration here.',
  'Yeni Mesaj / Talep Oluştur': 'New Support Message',
  Konuşmalarım: 'My Conversations',
  'Henüz mesajınız yok. Platform yöneticimize ilk mesajınızı gönderebilirsiniz.': 'No messages yet. Send your first message to our platform administrator.',
  'Platform Yönetimi Destek Hattı': 'Platform Administration Support',
  'Onay süreci, hesap yönetimi veya platform hakkında sorularınız için yeni bir mesaj başlatabilirsiniz.': 'Start a new conversation for questions about verification, account setup, or the platform.',
  'Platform Yöneticisine Mesaj Gönder': 'Message Platform Administrator',
  'Talebiniz doğrudan platform yöneticimize iletilecektir.': 'Your request will be sent directly to our platform administrator.',
  'Konu Kategorisi': 'Topic Category',

  // İşlem Geçmişi (/admin/activity)
  'Platform genelinde yapılan ajans onayları, hesap güncellemeleri ve duyuru kayıtları.': 'Record of agency approvals, account updates, and platform broadcasts.',
  'Tüm İşlemler': 'All Actions',
  'İletişim & Destek': 'Messages & Support',
  Duyuru: 'Broadcast',
  İletişim: 'Support',
  Sistem: 'System',
  'Gösterilecek işlem kaydı bulunamadı.': 'No activity records found.',

  // Onay Bekleyen Ajans Ekranları (PendingAgencyGate & PendingAgencyDashboard)
  'Ajans Onayı Bekleniyor': 'Awaiting Agency Approval',
  'Ajans başvurunuz platform yöneticimiz tarafından incelenmektedir. Bilgileriniz onaylanıp Mavi Tik rozetiniz tanımlandığında bu modül otomatik olarak açılacaktır.': 'Your agency application is under review. Once approved and granted the Verified Badge, this module will unlock automatically.',
  'Ajans Bilgilerini Tamamla': 'Complete Agency Profile',
  'Platform Yöneticisine Yaz': 'Message Platform Admin',
  'Genel Bakışa Dön': 'Back to Overview',
  'Onay Sonrası Mavi Tik & Tam Erişim': 'Verified Blue Tick & Full Access After Approval',
  'Ajans başvurunuz platform yöneticimiz tarafından inceleniyor': 'Your agency application is currently under review',
  'Ajans Bilgilerini Güncelle': 'Update Agency Profile',
  'Yöneticiyle İletişime Geç': 'Contact Administrator',
  'Onay Hazırlık Profili': 'Approval Readiness Profile',
  'Eksiksiz kurumsal profil başvurunuzun hızlı onaylanmasını sağlar.': 'A complete corporate profile helps speed up your approval.',
  'Ajans hesabı oluşturuldu': 'Agency account created',
  'Kurumsal telefon numarası eklendi': 'Corporate phone number added',
  'Ajans adresi girildi': 'Agency address added',
  'Web sitesi veya sosyal medya hesabı eklendi': 'Website or social media link added',
  'Sektör / uzmanlık alanı belirtildi': 'Sector / specialty specified',
  'Vergi dairesi ve vergi numarası dolduruldu': 'Tax office and tax ID completed',
  'Sorunuz mu var?': 'Have a question?',
  'Başvurunuzla ilgili ek bilgi paylaşmak veya onay süreci hakkında soru sormak için platform yöneticimize doğrudan mesaj gönderebilirsiniz.': 'Send a direct message to our platform administrator to share extra details or ask about your approval.',
  'Destek Mesajı Gönder': 'Send Support Message',
  'Onay & Mavi Tik Sonrası Açılacak Modüller': 'Modules Unlocking Upon Approval',
  '6 modül kilitli': '6 modules locked',
  'Müşteriler & Markalar': 'Clients & Brands',
  'Müşteri hesapları oluşturun, sözleşme tutarlarını ve marka panellerini yönetin.': 'Create client accounts, manage retainers, and oversee brand portals.',
  'Çalışanlar & Ekip': 'Employees & Team',
  'Ekip arkadaşlarınızı davet edin, departman ve maaş kayıtlarını düzenleyin.': 'Invite team members and manage departments and payroll records.',
  'Kanban panosu ve iş havuzu üzerinden içerik üretim akışını yönetin.': 'Manage content production workflows via Kanban board and task pool.',
  'İçerik Planı & Takvim': 'Content Plan & Calendar',
  'Haftalık rutin şablonlar oluşturun ve tek tıkla otomatik görev üretin.': 'Create weekly routine templates and generate tasks in one click.',
  'Finans & Muhasebe': 'Finance & Accounting',
  'Faturalar, personel bordroları, vergi takvimi ve kârlılık analizini takip edin.': 'Track invoices, staff payroll, tax schedules, and profitability.',
  'Müşteri taleplerini yönetin, Google Meet / Teams / Zoom toplantıları planlayın.': 'Manage client requests and schedule Google Meet, Teams, or Zoom calls.',

  // SMAUP Medya Kasası (Cloudflare R2)
  'Medya Kasası': 'Media Vault',
  'Medya Kasası – SMAUP': 'Media Vault – SMAUP',
  'Yeni Klasör': 'New Folder',
  'Yeni Klasör Oluştur': 'Create New Folder',
  'Çöp Kutusunu Boşalt': 'Empty Trash',
  'Çöp Kutusu': 'Trash',
  'Dosya Yükle': 'Upload Files',
  'Ajansa Dosya Yükle': 'Upload to Agency',
  'Tüm Dosyalar': 'All Files',
  'Ajans Geneli': 'Agency General',
  'Marka Klasörleri': 'Brand Folders',
  'Marka Kiti': 'Brand Kit',
  'Ham Çekimler': 'Raw Footage',
  'Tasarım & Kurgu': 'Design & Edits',
  Onaylananlar: 'Approved',
  'Müşteri Yüklemeleri': 'Client Uploads',
  'Depolama Kotası': 'Storage Quota',
  'Medya Kasası Depolama': 'Media Vault Storage',
  'Maksimum Medya Depolama — GB (Boş = Sınırsız)': 'Max Media Storage — GB (Empty = Unlimited)',
  'Yükleme Durumu': 'Upload Queue',
  'Listeyi Temizle': 'Clear List',
  'İptal edildi': 'Cancelled',
  Hata: 'Error',
  Video: 'Video',
  Görsel: 'Image',
  Tasarım: 'Design',
  Belge: 'Document',
  'Dosyaları buraya bırakın': 'Drop files here',
  'Doğrudan Cloudflare R2 kasasına güvenle yüklenecek': 'Files will upload directly and securely to Cloudflare R2',
  'Çöp kutusu boş': 'Trash is empty',
  'Bu klasörde henüz dosya bulunmuyor': 'No files in this folder yet',
  'Video, görsel, PSD/AI veya belgeleri buraya sürükleyip bırakabilir ya da yukarıdaki butondan seçebilirsiniz.': 'Drag and drop videos, images, PSD/AI, or documents here, or use the upload button above.',
  Önizle: 'Preview',
  İndir: 'Download',
  'Orijinal İndir': 'Download Original',
  İç: 'Internal',
  Dosya: 'File',
  Konum: 'Location',
  Boyut: 'Size',
  'Dosya Adını Değiştir': 'Rename File',
  'Medya Kasası Teslimleri': 'Media Vault Deliverables',
  'Dosyalar yükleniyor...': 'Loading files...',
  'Henüz bu göreve doğrudan dosya yüklenmemiş. Drive linki yerine video veya görseli buradan yükleyebilirsiniz.': 'No files uploaded directly to this task yet. Upload videos or visuals here instead of using Drive links.',
  'Cloudflare R2 bağlantısı bekleniyor': 'Waiting for Cloudflare R2 Configuration',
  'Cloudflare R2 anahtarları eklendiğinde doğrudan dosya yükleme aktif olacaktır.': 'Direct file uploads will activate automatically once Cloudflare R2 keys are configured.',

  // Mesajlaşma Sistemi & Çalışan Aylık İçerik Takvimi
  'Mesajlar – SMAUP': 'Messages – SMAUP',
  'İçerik Takvimi': 'Content Calendar',
  'İçerik Takvimi – SMAUP': 'Content Calendar – SMAUP',
  'Ekip & Müşteri': 'Team & Clients',
  'Platform Desteği': 'Platform Support',
  'Genel Ekip': 'General Team',
  'Marka Kanalı': 'Brand Channel',
  'Marka Sohbet Kanalı Oluştur': 'Create Brand Chat Channel',
  'Yeni Sohbet': 'New Chat',
  'Yeni Sohbet Başlat': 'Start New Chat',
  'Kanal Adı': 'Channel Name',
  'Katılımcıları Seçin': 'Select Participants',
  'Kanalı Oluştur': 'Create Channel',
  'Sohbet bulunamadı.': 'No conversations found.',
  'Bir kanal seçin veya yeni sohbet başlatın': 'Select a channel or start a new conversation',
  'Henüz mesaj yok. İlk mesajı göndererek sohbeti başlatabilirsiniz.': 'No messages yet. Send the first message to start chatting.',
  'Mesajlaşabileceğiniz kayıtlı ekip üyesi veya kişi bulunmuyor.': 'No team members or contacts available to message.',
  Yaz: 'Message',
  'Tüm Ajans': 'All Agency',
  'Benim Görevlerim': 'My Tasks',
  'Size atandı': 'Assigned to you',

  // Globalleştirme (Çoklu Para Birimi, Saat Dilimi, Uluslararası Telefon) & İzleme
  'Varsayılan Para Birimi': 'Default Currency',
  'Finans, fatura, bordro, müşteri ve ekip tutarlarında kullanılır.': 'Used across finance, invoices, payroll, clients, and team salaries.',
  'Ajans Saat Dilimi': 'Agency Timezone',
  'Türk Lirası (TRY - ₺)': 'Turkish Lira (TRY - ₺)',
  'ABD Doları (USD - $)': 'US Dollar (USD - $)',
  'Euro (EUR - €)': 'Euro (EUR - €)',
  'İngiliz Sterlini (GBP - £)': 'British Pound (GBP - £)',
  'Uluslararası format (+90, +1, +44...) veya yerel numara girebilirsiniz.': 'Enter an international number (+90, +1, +44...) or a local phone number.',
  '✓ Geçerli uluslararası telefon numarası.': '✓ Valid international phone number.',
  'Geçerli bir telefon numarası girin (örn. +90 5XX XXX XX XX veya +1 415 555 0199).': 'Please enter a valid phone number (e.g. +90 5XX XXX XX XX or +1 415 555 0199).',
  'Uluslararası telefon numarası ülke kodu dahil 7 ile 15 rakam arasında olmalıdır (örn. +90 5XX XXX XX XX).': 'International phone numbers must contain 7 to 15 digits including country code (e.g. +1 415 555 0199).',
  'Telefon numarası 7 ile 15 rakam arasında olmalıdır (örn. +90 5XX XXX XX XX).': 'Phone number must be between 7 and 15 digits (e.g. +1 415 555 0199).',
  'Beklenmeyen bir hata oluştu': 'An unexpected error occurred',
  'Uygulama yüklenirken teknik bir sorunla karşılaşıldı. Hata otomatik olarak kayıt altına alındı.': 'A technical issue occurred while loading the application. The error has been logged automatically.',
  'Para Birimi': 'Currency',
}

const TR_TO_EN_ATTR: Record<string, string> = {
  'Marka, görevli, brief veya platformda ara...': 'Search brand, assignee, brief, or platform...',
  'Marka adı, görev notu veya platform ara...': 'Search brand name, task note, or platform...',
  'Marka adı, sektör, şehir, yetkili veya e-posta ile ara...': 'Search brand, sector, city, contact, or email...',
  'Ad, soyad, departman, ünvan veya e-posta ile ara...': 'Search name, department, title, or email...',
  'Fatura no, müşteri unvanı, marka veya açıklamada ara...': 'Search invoice no, client title, brand, or description...',
  'Açıklama, yazılım adı, marka veya kategoride ara...': 'Search description, software, brand, or category...',
  'Ekip için not veya yorum yazın...': 'Write a comment or note for the team...',
  'Görekle ilgili bir soru veya not yazın...': 'Write a question or note about this task...',
  'Çalışana iletilecek revizyon notunu yazın (Örn: Kapak görselindeki tipografiyi büyütelim)...': 'Describe requested revisions for the assignee (e.g., enlarge cover typography)...',
  "Müşterinin veya ajansın talep ettiği düzeltmeler (örn: kapak görseli fontu değişecek, saniye 5'teki logo büyütülecek)...": 'Describe requested changes (e.g., update cover font, enlarge logo at 0:05)...',
  'Video kurgu talimatları, metin taslağı, kullanılacak müzik veya kreatif yönlendirmeler...': 'Video editing instructions, caption draft, audio track, or creative direction...',
  'Örn: Haftalık ürün tanıtım videosu veya eğlenceli reels konsepti...': 'e.g., Weekly product showcase video or behind-the-scenes Reels concept...',
  'Aylık 12 Reels, 8 post, haftalık raporlama...': '12 Reels/mo, 8 posts, weekly analytics reporting...',
  'Kullandığı yazılımlar, portfolyo linki, özel yetkinlikler...': 'Software stack, portfolio URL, special skills...',
  'Yetkinlikler, kullanılan yazılımlar...': 'Skills, tools & software...',
  'Markanın iletişim dili, renk kodları veya sözleşme özel şartları...': 'Brand tone of voice, color palette, or special contract terms...',
  'Ajansınızın hizmet kapsamı ve operasyonel çalışma prensipleri...': 'Your agency service scope and operational principles...',
  'İçerik hakkında detaylar...': 'Details about the deliverable...',
  'Opsiyonel tahsilat veya sözleşme notu...': 'Optional collection or contract note...',
  'Opsiyonel GİB / SGK tahakkuk no': 'Optional tax / filing reference number',
  'Opsiyonel açıklama...': 'Optional note...',
  'Kasım 2026 veya 2026 Q4': 'November 2026 or 2026 Q4',
  'Örn: Kasım 2026 Sosyal Medya Yönetimi & Video Prodüksiyon Hizmeti': 'e.g., Monthly Social Media Management & Video Production Retainer',
  'Örn: Adobe Creative Cloud Ekip Lisansı / Ofis Kirası': 'e.g., Adobe Creative Cloud Team License / Office Rent',
  'Örn: Proje teslim primi eklendi': 'e.g., Project delivery bonus included',
  'Örn: 360° Dijital Pazarlama & Sosyal Medya': 'e.g., 360° Digital Marketing & Social Media',
  'Örn: Kıdemli Sosyal Medya Yöneticisi, Lead Video Editor': 'e.g., Senior Social Media Manager, Lead Video Editor',
  'Örn: Kıdemli Video Editörü': 'e.g., Senior Video Editor',
  '10 Haneli Vergi No': '10-Digit Tax ID',
  'En az 6 karakter': 'At least 6 characters',
  'Mevcut şifreniz': 'Your current password',
  'Şifrenizi tekrar girin': 'Re-enter new password',
  'Marka adını girin': 'Enter brand name',
  Adınız: 'First name',
  Soyadınız: 'Last name',
  'Kanban Panosu Görünümü': 'Kanban Board View',
  'Liste / Tablo Görünümü': 'List / Table View',
  'Liste Görünümü': 'List View',
  'Yorum Gönder': 'Post Comment',
  'Kırpılacak görsel': 'Image to crop',
  'Örn: Aralık Ayı İçerik Stratejisi & Onay Görüşmesi': 'e.g., December Content Strategy & Approval Call',
  'Görüşmede konuşulacak başlıklar, hazırlanması gereken dosyalar...': 'Topics to discuss, files to prepare...',
  'Örn: Yeni Kampanya Brifi & İçerik Planlama': 'e.g., New Campaign Brief & Content Planning',
  'Görüşmede konuşmak istediğiniz konuları veya alternatif saatlerinizi yazabilirsiniz...': 'Share topics to discuss or alternative time slots...',
  'Bu Kategoriye Toplantı Ekle': 'Add Meeting to This Bucket',
  'Tamamlandı Olarak İşaretle': 'Mark as Completed',
  'Ajans adı, yetkili, e-posta, sektör...': 'Search agency, owner, email, or sector...',
  'Ad soyad, e-posta, ajans veya marka ara...': 'Search name, email, agency, or brand...',
  'Ajans, marka, içerik veya yetkili ara...': 'Search agency, brand, content, or contact...',
  'Ajans veya konu ara...': 'Search agency or subject...',
  'Ajans, kullanıcı veya işlem açıklaması ara...': 'Search agency, user, or action summary...',
  'Ajans sahibine iletmek istediğiniz mesajı yazın...': 'Write your message to the agency owner...',
  'Ajans sahibine yanıtınızı yazın...': 'Write your reply to the agency owner...',
  'Yanıtınızı yazın...': 'Write your reply...',
  'Mesajınızı buraya yazın...': 'Type your message here...',
  'Kullanıcılara iletmek istediğiniz kısa ve anlaşılır duyuruyu yazın...': 'Write a clear announcement message for users...',
  'Ajans hakkında dahili notlar...': 'Internal notes about this agency...',
  'Örn: Cumartesi 02:00-03:00 arası kısa planlı güncelleme yapılacaktır.': 'e.g., Brief scheduled maintenance on Saturday from 02:00 to 03:00.',
  'Örn: Vergi bilgileri veya ajans web sitesi doğrulanamadı.': 'e.g., Tax details or agency website could not be verified.',
  'Örn: Hesap incelemesi nedeniyle geçici olarak askıya alındı.': 'e.g., Temporarily suspended pending account review.',
  'Örn: Nova Dijital Ajans': 'e.g., Nova Digital Agency',
  'Örn: Mehmet Kaya': 'e.g., Alex Morgan',
  'Örn: 360° Dijital Pazarlama': 'e.g., 360° Digital Marketing',
  'İlçe / İl': 'City / Country',
  'Örn: Yeni Toplantılar Modülü Yayında': 'e.g., New Meetings Module Now Live',
  'Örn: Eksik belge / bilgilendirme': 'e.g., Additional info / verification update',
  'Örn: Başvuru onayı hakkında bilgi': 'e.g., Question about agency approval',
  'Ajans onayından sonra açılır': 'Unlocks after agency approval',
  'Doğrulanmış Ajans (Mavi Tik)': 'Verified Agency (Blue Tick)',
  'Süper Admin tarafından doğrulanmış ajans': 'Verified by Super Admin',
  'Tüm Cihazlardan Çıkış Yaptır': 'Sign Out From All Devices',
  'Tüm cihazlardan çıkış yaptır': 'Sign out from all devices',
  'Hesabı Pasife Al': 'Deactivate Account',
  'Hesabı Aktifleştir': 'Activate Account',
  'Ajans filtresi': 'Filter by agency',
  'Görev durum filtresi': 'Filter by task status',
  'Toplantı durum filtresi': 'Filter by meeting status',
  'Dosya adı, marka veya yükleyen ara...': 'Search file name, brand, or uploader...',
  'Örn: Ocak Kampanya Çekimleri': 'e.g., January Campaign Footage',
  'Izgara Görünümü': 'Grid View',
  'Yüklemeyi İptal Et': 'Cancel Upload',
  'Geri Yükle': 'Restore',
  'Yeniden Adlandır': 'Rename',
  'Çöp Kutusuna Taşı': 'Move to Trash',
  'Klasörleri aç': 'Toggle folders',
  'Kanal veya kişi ara...': 'Search channel or person...',
  'Mesajınızı yazın... (Enter ile gönder)': 'Type a message... (Press Enter to send)',
  'Örn: Marka X Prodüksiyon': 'e.g., Brand X Production',
  'Marka filtresi': 'Filter by brand',
  'Platform filtresi': 'Filter by platform',
}

function replaceTurkishMonths(str: string): string {
  let out = str
  for (const [tr, en] of Object.entries(MONTHS_TR_TO_EN)) {
    if (out.includes(tr)) {
      out = out.replace(new RegExp(tr, 'g'), en)
    }
  }
  for (const [tr, en] of Object.entries(SHORT_MONTHS_TR_TO_EN)) {
    if (out.includes(tr)) {
      out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${tr}(?![\\p{L}\\p{N}_])`, 'gu'), en)
    }
  }
  return out
}

const TR_PATTERNS: Array<[RegExp, (...m: string[]) => string]> = [
  // Yüzdeli rozetler (%85 Tamamlandı, %33, (%85), %100 Oran, %35 Marj, %120 Karşılama, %90 Başarı)
  [/^%(\d+(?:[.,]\d+)?)$/, (_, n) => `${n}%`],
  [/^\(%(\d+(?:[.,]\d+)?)\)$/, (_, n) => `(${n}%)`],
  [/^(\d+)\s+yeni görev$/, (_, n) => `${n} new tasks`],
  [
    /^\((\d+)\s+görev bu hafta için daha önce açılmış olduğu için mükerrer olmaması adına atlandı\)$/,
    (_, n) => `(${n} tasks skipped as they were already generated for this week)`,
  ],
  [/^%(\d+(?:[.,]\d+)?)\s+Tamamlandı$/, (_, n) => `${n}% Completed`],
  [/^%(\d+(?:[.,]\d+)?)\s+Oran$/, (_, n) => `${n}% Ratio`],
  [/^%(\d+(?:[.,]\d+)?)\s+Marj$/, (_, n) => `${n}% Margin`],
  [/^%(\d+(?:[.,]\d+)?)\s+Karşılama$/, (_, n) => `${n}% Coverage`],
  [/^%(\d+(?:[.,]\d+)?)\s+Başarı$/, (_, n) => `${n}% Success`],
  [/^\(%(\d+(?:[.,]\d+)?)\)$/, (_, n) => `(${n}%)`],

  // Sayılı ifadeler (3 Aktif, 5 Marka, 4 Görev, / 8 Şablon, +3 içerik daha, 2 rev)
  [/^(\d+)\s+Aktif$/, (_, n) => `${n} Active`],
  [/^(\d+)\s+Marka$/, (_, n) => `${n} ${Number(n) === 1 ? 'Brand' : 'Brands'}`],
  [/^(\d+)\s+Görev$/, (_, n) => `${n} ${Number(n) === 1 ? 'Task' : 'Tasks'}`],
  [/^(\d+)\s+Bekleyen Teslim$/, (_, n) => `${n} Pending`],
  [/^Toplam:\s*(\d+)\s+Görev$/, (_, n) => `Total: ${n} Tasks`],
  [/^\/\s*(\d+)\s+Şablon$/, (_, n) => `/ ${n} Templates`],
  [/^\+(\d+)\s+içerik daha$/, (_, n) => `+${n} more`],
  [/^(\d+)\s+rev$/, (_, n) => `${n} rev`],
  [/^(\d+)\s+kez revizyon istendi$/, (_, n) => `Requested ${n} revision(s)`],
  [/^(\d+)\s+yorum$/, (_, n) => `${n} comment(s)`],
  [/^(\d+)\s+sonuç bulundu$/, (_, n) => `${n} results found`],
  [/^(\d+)\s+görev listeleniyor$/, (_, n) => `${n} tasks listed`],
  [/^(\d+)\s+hane daha girin\.$/, (_, n) => `Enter ${n} more digit(s).`],

  // Zaman ifadeleri (5 dk önce, 2 sa önce, 3 gün önce)
  [/^(\d+)\s+dk önce$/, (_, n) => `${n}m ago`],
  [/^(\d+)\s+sa önce$/, (_, n) => `${n}h ago`],
  [/^(\d+)\s+gün önce$/, (_, n) => `${n}d ago`],

  // Başlık & Etiket birleşimleri
  [/^(.+?)\s+Genel Bakış$/, (_, name) => `${name} Overview`],
  [/^(.+?)\s+—\s+Finans Yönetimi$/, (_, name) => `${name} — Finance Management`],
  [/^(.+?)\s+—\s+Ajans Bilgileri$/, (_, name) => `${name} — Agency Profile`],
  [/^(.+?)\s+—\s+Toplantılar & Planner$/, (_, name) => `${name} — Meetings & Planner`],
  [/^(.+?)\s+—\s+Toplantılar & Talepler$/, (_, name) => `${name} — Meetings & Requests`],
  [/^Müşteri Toplantı Talepleri \((\d+)\)$/, (_, n) => `Client Meeting Requests (${n})`],
  [/^Katılacak Çalışanlar \((\d+)\s+seçili\)$/, (_, n) => `Assigned Team (${n} selected)`],
  [/^Görevi Düzenle\s+—\s+(.+)$/, (_, name) => `Edit Task — ${name}`],
  [/^Bordro Düzenle\s+—\s+(.+)$/, (_, rest) => `Edit Payroll — ${replaceTurkishMonths(rest)}`],
  [/^Canlı KDV Mahsup Özeti \((.+)\)$/, (_, p) => `Live VAT Offset Summary (${replaceTurkishMonths(p)})`],
  [/^Gider Dağılımı \((.+)\)$/, (_, p) => `Expense Breakdown (${replaceTurkishMonths(p)})`],
  [
    /^Müşteri & Marka Bazlı Gelir, Tahsilat ve Net Katkı \((.+)\)$/,
    (_, p) => `Client & Brand Revenue, Collection & Net Contribution (${replaceTurkishMonths(p)})`,
  ],
  [
    /^Aylık Sözleşme Faturalarını Otomatik Üret \((.+)\)$/,
    (_, p) => `Auto-Generate Monthly Retainer Invoices (${replaceTurkishMonths(p)})`,
  ],
  [
    /^([A-ZaİĞÜŞÖÇ][a-zçğıöşü]+\s+\d{4})\s+Personel Maaş & Bordro Listesi\s*\((\d+)\s+Çalışan\)$/,
    (_, period, count) => `${replaceTurkishMonths(period)} Staff Salary & Payroll List (${count} Staff)`,
  ],
  [
    /^Vergi & SGK Beyan \/ Ödeme Takvimi \((\d+)\)$/,
    (_, n) => `Tax & Social Security Filing Schedule (${n})`,
  ],
  [
    /^Nakit Akışı & Operasyonel Gider Defteri \((\d+)\)$/,
    (_, n) => `Cash Flow & Operating Ledger (${n})`,
  ],
  [/^Aktif Cihazlar & Açık Oturumlar \((\d+)\)$/, (_, n) => `Active Devices & Open Sessions (${n})`],
  [/^Ajans İş Havuzu \((\d+)\s+Görev\)$/, (_, n) => `Agency Task Pool (${n} Tasks)`],

  // Vade / Dönem / Son Ödeme / Son Giriş satırları
  [
    /^Vade:\s*(.+?)\s*•\s*(Tahsilat Bekliyor|Ödeme Bekliyor)$/,
    (_, d, st) => `Due: ${d} • ${st === 'Tahsilat Bekliyor' ? 'Awaiting Collection' : 'Payment Pending'}`,
  ],
  [/^Son Ödeme:\s*(.+)$/, (_, d) => `Due Date: ${d}`],
  [/^Teslim:\s*(.+)$/, (_, d) => `Due: ${d}`],
  [/^Dönem:\s*(.+)$/, (_, p) => `Period: ${replaceTurkishMonths(p)}`],
  [/^Tahakkuk:\s*(.+)$/, (_, r) => `Ref: ${r}`],
  [/^Son Giriş:\s*(.+)$/, (_, d) => `Last Sign-In: ${replaceTurkishMonths(d)}`],
  [/^KDV \(%(\d+)\):$/, (_, r) => `VAT (${r}%):`],

  // Çalışan acil uyarıları
  [
    /^Dikkat:\s*(\d+)\s+revizyon talebi ve\s+(\d+)\s+gecikmiş göreviniz var!$/,
    (_, r, o) => `Attention: You have ${r} revision request(s) and ${o} overdue task(s)!`,
  ],
  [
    /^Müşteri veya ajansınızdan\s+(\d+)\s+adet revizyon talebi geldi!$/,
    (_, r) => `You have ${r} revision request(s) from your agency or client!`,
  ],
  [
    /^Teslim tarihi geçmiş\s+(\d+)\s+adet göreviniz bulunuyor\.$/,
    (_, o) => `You have ${o} overdue task(s) past their delivery date.`,
  ],

  // Aktivite ve Bildirim mesaj şablonları
  [/^Yeni görev:\s*(.+)$/, (_, b) => `New task: ${b}`],
  [/^Müşteri eklendi:\s*(.+)$/, (_, b) => `Client added: ${b}`],
  [/^([a-zA-Z0-9_]+)\s+için\s+([a-zA-Z0-9_]+)\s+oluşturuldu$/, (_, p, c) => `${c} created for ${p}`],
  [
    /^(.+?)\s+markası için yeni bir\s+(.+?)\s+görevi size atandı\.$/,
    (_, b, c) => `A new ${c} task for ${b} has been assigned to you.`,
  ],
  [
    /^(.+?)\s+markası için görev size devredildi \/ atandı\.$/,
    (_, b) => `A task for ${b} has been assigned to you.`,
  ],
  [
    /^(.+?)\s+markası için görev size atandı\.$/,
    (_, b) => `A task for ${b} has been assigned to you.`,
  ],
  [
    /^(.+?)\s+markasına ait\s+(.+?)\s+göreviniz onaylandı ve tamamlandı\.$/,
    (_, b, c) => `Your ${c} deliverable for ${b} has been approved and completed.`,
  ],
  [
    /^(.+?)\s+görevi için revizyon talep edildi:\s*(.+)$/,
    (_, b, note) => `Revision requested for ${b}: ${note}`,
  ],
  [/^Görevinize yeni bir ajans içi yorum eklendi\.$/, () => 'A new internal comment was added to your task.'],
  [
    /^(.+?),\s+(.+?)\s+markasına ait görevi iş havuzundan üzerine aldı\.$/,
    (_, emp, b) => `${emp} claimed the ${b} task from the open pool.`,
  ],
  [
    /^(.+?),\s+(.+?)\s+markasına ait görevi iş havuzuna geri bıraktı\.$/,
    (_, emp, b) => `${emp} returned the ${b} task to the open pool.`,
  ],
  [
    /^(.+?),\s+(.+?)\s+markasına ait görevi incelemeniz için onaya gönderdi\.$/,
    (_, emp, b) => `${emp} submitted the ${b} task for your approval.`,
  ],
  [
    /^(.+?),\s+(.+?)\s+görevine yeni bir yorum yazdı:\s*(.+)$/,
    (_, emp, b, c) => `${emp} commented on ${b}: ${c}`,
  ],
  [
    /^Yaklaşan Toplantı \((.+?)\):\s*(.+)$/,
    (_, timing, rest) =>
      `Upcoming Meeting (${timing.replace(/\s+dk sonra$/, ' min left').replace(/^saat\s+(.+)'da$/, 'at $1')}): ${rest}`,
  ],
  [/^Yeni toplantı planlandı \((.+?)\):\s*(.+)$/, (_, when, rest) => `New meeting scheduled (${when}): ${rest}`],
  [/^Toplantı talebi onaylandı \((.+?)\):\s*(.+)$/, (_, when, rest) => `Meeting request approved (${when}): ${rest}`],
  [/^Toplantıya dahil edildiniz \((.+?)\):\s*(.+)$/, (_, when, rest) => `Added to meeting (${when}): ${rest}`],
  [/^(.+?)\s+yeni toplantı talebi gönderdi \((.+?)\):\s*(.+)$/, (_, sender, when, title) => `${sender} requested a meeting (${when}): ${title}`],
  [/^Toplantı talebiniz uygun görülmedi:\s*(.+)$/, (_, rest) => `Meeting request declined: ${rest}`],
  [/^İstenen Zaman:\s*(.+)$/, (_, rest) => `Preferred Time: ${replaceTurkishMonths(rest).replace(/\bdk\b/g, 'min')}`],
  [/^(\d{1,2}:\d{2})\s*•\s*(\d+)\s+dk$/, (_, t, m) => `${t} • ${m} min`],
  [/^(\d{1,2}:\d{2})\s*\((\d+)\s+dk\)$/, (_, t, m) => `${t} (${m} min)`],
  [
    /^(\d{1,2})\s+(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s*,?\s*(Pzt|Sal|Çar|Per|Cum|Cmt|Paz)$/,
    (_, d, m, wd) => `${SHORT_MONTHS_TR_TO_EN[m] ?? m} ${d} • ${TR_TO_EN_EXACT[wd] ?? wd}`,
  ],

  // Tarih & Ay kombinasyonları ("2 Aralık 2026, Çarşamba", "2 Aralık 2026", "2 Aralık - 8 Aralık", "Kasım 2026", "15 Kas", "2 Ara 2026 14:30", "30.11.2026 • Pazartesi")
  [
    /^(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+(\d{4}),\s*(Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar)$/,
    (_, d, m, y, day) => `${TR_TO_EN_EXACT[day] ?? day}, ${MONTHS_TR_TO_EN[m] ?? m} ${d}, ${y}`,
  ],
  [
    /^(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+(\d{4})$/,
    (_, d, m, y) => `${MONTHS_TR_TO_EN[m] ?? m} ${d}, ${y}`,
  ],
  [
    /^(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s*[-–]\s*(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)$/,
    (_, d1, m1, d2, m2) =>
      `${MONTHS_TR_TO_EN[m1] ?? m1} ${d1} - ${MONTHS_TR_TO_EN[m2] ?? m2} ${d2}`,
  ],
  [
    /^(\d{1,2})\s+(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\s+(\d{4}),?\s*(\d{1,2}:\d{2})$/,
    (_, d, m, y, t) => `${SHORT_MONTHS_TR_TO_EN[m] ?? m} ${d}, ${y} ${t}`,
  ],
  [
    /^(\d{1,2})\s+(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara),?\s*(\d{1,2}:\d{2})$/,
    (_, d, m, t) => `${SHORT_MONTHS_TR_TO_EN[m] ?? m} ${d}, ${t}`,
  ],
  [
    /^IP:\s*(.+?)\s*•\s*Son aktivite:\s*(.+)$/,
    (_, ip, dt) => `IP: ${ip} • Last active: ${replaceTurkishMonths(dt)}`,
  ],
  [
    /^(Google Chrome|Microsoft Edge|Mozilla Firefox|Apple Safari|Web Tarayıcısı)\s*\((.+)\)$/,
    (_, browser, os) =>
      `${browser === 'Web Tarayıcısı' ? 'Web Browser' : browser} (${os === 'Bilgisayar' ? 'Desktop' : os})`,
  ],
  [
    /^(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+(\d{4})$/,
    (_, m, y) => `${MONTHS_TR_TO_EN[m] ?? m} ${y}`,
  ],
  [
    /^(\d{1,2})\s+(Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)$/,
    (_, d, m) => `${SHORT_MONTHS_TR_TO_EN[m] ?? m} ${d}`,
  ],
  [
    /^(.+?)\s*•\s*(Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar)$/,
    (_, dt, day) => `${dt} • ${TR_TO_EN_EXACT[day] ?? day}`,
  ],

  // Finans aksiyon geri bildirimleri
  [
    /^Fatura #(.+?) ödendi olarak işaretlendi ve nakit akışına işlendi\.$/,
    (_, no) => `Invoice #${no} marked as paid and recorded in cash flow.`,
  ],
  [
    /^Fatura #(.+?) tekrar bekleyen duruma alındı\.$/,
    (_, no) => `Invoice #${no} reverted to pending status.`,
  ],
  [/^Fatura #(.+?) silindi\.$/, (_, no) => `Invoice #${no} deleted.`],
  [/^Fatura #(.+?) başarıyla kaydedildi\.$/, (_, no) => `Invoice #${no} saved successfully.`],

  // Süper Admin dinamik kalıplar
  [/^(\d+)\s+yeni$/, (_, n) => `${n} new`],
  [/^(\d+)\s+gün kaldı$/, (_, n) => `${n}d left`],
  [/^(\d+)\s+gün geçti$/, (_, n) => `${n}d overdue`],
  [/^(\d+)\s+kişiye ulaştı$/, (_, n) => `Delivered to ${n} recipient(s)`],
  [/^(\d+)\s+üye$/, (_, n) => `${n} members`],
  [/^(\d+)\s+katılımcı$/, (_, n) => `${n} participants`],
  [/^Yeni mesaj \((.+?)\):\s*(.+)$/, (_, ch, body) => `New message (${ch === '#Genel Ekip' ? '#General Team' : ch}): ${body}`],
  [/^Başvuru:\s*(.+)$/, (_, d) => `Applied: ${d}`],
  [/^Kayıt:\s*(.+)$/, (_, d) => `Joined: ${d}`],
  [/^Son giriş:\s*(.+)$/, (_, d) => `Last sign-in: ${d === 'Yok' ? 'Never' : d}`],
  [/^Son güncelleme:\s*(.+)$/, (_, d) => `Last updated: ${d}`],
  [/^Marka:\s*(.+)$/, (_, b) => `Brand: ${b}`],
  [/^Ajans:\s*(.+)$/, (_, a) => `Agency: ${a}`],
  [/^Onay için ajans adını yazın:\s*(.+)$/, (_, n) => `Type agency name to confirm: ${n}`],
  [/^(.+?)\s+Modülü Şu An Kilitli$/, (_, m) => `${TR_TO_EN_EXACT[m] ?? m} Module Is Currently Locked`],
  [/^Hoş Geldiniz,\s*(.+)$/, (_, n) => `Welcome, ${n}`],
  [/^(.+?)\s+—\s+Kısıtlı Önizleme Modu$/, (_, a) => `${a} — Restricted Preview Mode`],
  [/^(.+?)\s+\(Onay Bekleniyor\)$/, (_, l) => `${TR_TO_EN_EXACT[l] ?? l} (Pending Approval)`],
  [
    /^(.+?)\s*\(Platform Yönetimi\)$/,
    (_, name) => `${name === 'Platform Yöneticisi' ? 'Platform Administrator' : name} (Platform Management)`,
  ],
  [
    /^SMAUP Platform Yönetimi\s*•\s*(.+)$/,
    (_, cat) => `SMAUP Platform Management • ${TR_TO_EN_EXACT[cat] ?? cat}`,
  ],
  [
    /^(.+?)\s*\((Onay Bekliyor|Onaylı|Askıda|Reddedildi)\)$/,
    (_, name, st) => `${name} (${TR_TO_EN_EXACT[st] ?? st})`,
  ],
  [
    /^Kuruluş:\s*(.+?)\s*•\s*Ekip Kapasitesi:\s*(.+)$/,
    (_, y, c) => `Founded: ${y} • Team Capacity: ${c}`,
  ],
  [/^Vergi:\s*(.+)$/, (_, v) => `Tax: ${v}`],
  [
    /^Marka:\s*(.+?)\s*•\s*Ekip:\s*(.+)$/,
    (_, b, e) => `Brands: ${b} • Staff: ${e}`,
  ],
  [
    /^Varsayılan:\s*(.+?)\s+marka\s*•\s*(.+?)\s+ekip$/,
    (_, b, e) =>
      `Default: ${b === 'Sınırsız' ? 'Unlimited' : b} brands • ${e === 'Sınırsız' ? 'Unlimited' : e} staff`,
  ],
  [
    /^(\d+)\s+Fatura\s*•\s*(\d+)\s+Bordro\s*•\s*(\d+)\s+Vergi$/,
    (_, i, p, t) => `${i} Invoices • ${p} Payroll • ${t} Taxes`,
  ],
  [
    /^Çok fazla istek gönderildi\. Lütfen (\d+) dakika sonra tekrar deneyin\.$/,
    (_, m) => `Too many requests. Please try again in ${m} minute(s).`,
  ],
  [
    /^Çok fazla istek gönderildi\. Lütfen (\d+) saniye sonra tekrar deneyin\.$/,
    (_, s) => `Too many requests. Please try again in ${s} second(s).`,
  ],
  [/^Referans Kodu:\s*(.+)$/, (_, d) => `Reference ID: ${d}`],
  [/^Aylık Hizmet Bedeli \(([$€£₺])\)$/, (_, sym) => `Monthly Retainer (${sym})`],
  [/^Aylık Net Maaş \(([$€£₺])\)$/, (_, sym) => `Monthly Net Salary (${sym})`],
  [/^Baz Maaş \(([$€£₺])\)$/, (_, sym) => `Base Salary (${sym})`],
  [/^KDV Hariç Net Tutar \(([$€£₺])\)$/, (_, sym) => `Subtotal Excl. VAT (${sym})`],
  [/^Stopaj \/ Tevkifat Kesintisi \(([$€£₺])\)$/, (_, sym) => `Withholding Deduction (${sym})`],
  [/^Toplam Tutar \(([$€£₺])\)$/, (_, sym) => `Total Amount (${sym})`],
  [/^Tutar \(([$€£₺])\)$/, (_, sym) => `Amount (${sym})`],
  [
    /^(.+?)\s*\((\d+)\)$/,
    (_, label, n) => (TR_TO_EN_EXACT[label.trim()] ? `${TR_TO_EN_EXACT[label.trim()]} (${n})` : `${label} (${n})`),
  ],
]

export function translateStringToEn(raw: string, isAttr = false): string {
  if (!raw || !/[a-zA-ZçğıöşüÇĞİÖŞÜ%]/.test(raw)) return raw

  const leadingMatch = raw.match(/^\s*/)
  const trailingMatch = raw.match(/\s*$/)
  const leading = leadingMatch ? leadingMatch[0] : ''
  const trailing = trailingMatch ? trailingMatch[0] : ''
  const trimmed = raw.trim()

  if (!trimmed) return raw

  if (isAttr && TR_TO_EN_ATTR[trimmed]) {
    return `${leading}${TR_TO_EN_ATTR[trimmed]}${trailing}`
  }

  if (TR_TO_EN_EXACT[trimmed]) {
    return `${leading}${TR_TO_EN_EXACT[trimmed]}${trailing}`
  }

  if (TR_TO_EN_ATTR[trimmed]) {
    return `${leading}${TR_TO_EN_ATTR[trimmed]}${trailing}`
  }

  if (isAttr) {
    const exampleMatch = trimmed.match(/^Örn(?:ek)?:\s*(.+)$/)
    if (exampleMatch) {
      return `${leading}e.g., ${exampleMatch[1]}${trailing}`
    }
  }

  for (const [regex, replacer] of TR_PATTERNS) {
    const match = trimmed.match(regex)
    if (match) {
      return `${leading}${replacer(...match)}${trailing}`
    }
  }

  // JSX interpolasyonlarından kalan basit noktalama sarmalayıcılarını kontrol et (örn. "— Finans Yönetimi", "Markalar (")
  const wrapperMatch = trimmed.match(/^([—–•+\-/(\s]*?)(.+?)([:()\s→•]*?)$/)
  if (wrapperMatch) {
    const [, prefix, core, suffix] = wrapperMatch
    if ((prefix || suffix) && TR_TO_EN_EXACT[core]) {
      return `${leading}${prefix}${TR_TO_EN_EXACT[core]}${suffix}${trailing}`
    }
  }

  // Sayfa başlığı ("Görev Yönetimi – SMAUP")
  if (trimmed.endsWith('– SMAUP')) {
    const pageTitle = trimmed.slice(0, -7).trim()
    if (TR_TO_EN_EXACT[pageTitle]) {
      return `${leading}${TR_TO_EN_EXACT[pageTitle]} – SMAUP${trailing}`
    }
  }

  return raw
}

// ============================================================================
// Canlı ve Geri Döndürülebilir (TR <-> EN) DOM Çeviri Motoru
// ============================================================================

const textCache = new WeakMap<Text, { tr: string; en: string }>()
const attrCache = new WeakMap<Element, Record<string, { tr: string; en: string }>>()
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const

let currentActiveLang: LanguageMode = 'tr'
let domObserver: MutationObserver | null = null
let headObserver: MutationObserver | null = null
let isInternalMutation = false
let scheduledPass = false
const pendingMutationRoots = new Set<Node>()
let originalTitleTr: string | null = null
let lastTitleEn: string | null = null

function shouldSkipElement(el: Element | null, isAttr = false): boolean {
  if (!el) return true
  const tag = el.tagName
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'NOSCRIPT' ||
    tag === 'CODE' ||
    tag === 'PRE' ||
    (!isAttr && tag === 'TEXTAREA')
  ) {
    return true
  }
  const skipSelector = isAttr
    ? 'script, style, noscript, code, pre, [data-no-translate="true"]'
    : 'script, style, noscript, code, pre, textarea, [data-no-translate="true"]'
  return Boolean(el.closest(skipSelector))
}

function translateTextNodeToEn(node: Text): void {
  if (shouldSkipElement(node.parentElement, false)) return
  const val = node.nodeValue
  if (!val || !val.trim()) return

  const cached = textCache.get(node)
  if (cached) {
    if (val === cached.en) return
    if (val === cached.tr) {
      if (cached.en !== cached.tr) {
        node.nodeValue = cached.en
      }
      return
    }
  }

  const en = translateStringToEn(val, false)
  textCache.set(node, { tr: val, en })
  if (en !== val) {
    node.nodeValue = en
  }
}

function restoreTextNodeToTr(node: Text): void {
  const cached = textCache.get(node)
  if (!cached) return
  if (node.nodeValue === cached.en && cached.tr !== cached.en) {
    node.nodeValue = cached.tr
  }
}

function translateElementAttrsToEn(el: Element): void {
  if (shouldSkipElement(el, true)) return
  let map = attrCache.get(el)

  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr)
    if (!val || !val.trim()) continue

    const existing = map?.[attr]
    if (existing) {
      if (val === existing.en) continue
      if (val === existing.tr) {
        if (existing.en !== existing.tr) {
          el.setAttribute(attr, existing.en)
        }
        continue
      }
    }

    const en = translateStringToEn(val, true)
    if (!map) {
      map = {}
      attrCache.set(el, map)
    }
    map[attr] = { tr: val, en }
    if (en !== val) {
      el.setAttribute(attr, en)
    }
  }
}

function restoreElementAttrsToTr(el: Element): void {
  const map = attrCache.get(el)
  if (!map) return
  for (const attr of TRANSLATABLE_ATTRS) {
    const entry = map[attr]
    if (entry && el.getAttribute(attr) === entry.en && entry.tr !== entry.en) {
      el.setAttribute(attr, entry.tr)
    }
  }
}

function translateSubtreeToEn(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNodeToEn(root as Text)
    return
  }

  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
    return
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    translateElementAttrsToEn(root as Element)
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let current = walker.nextNode()
  while (current) {
    translateTextNodeToEn(current as Text)
    current = walker.nextNode()
  }

  if ('querySelectorAll' in root) {
    const elements = (root as ParentNode).querySelectorAll('[placeholder], [title], [aria-label]')
    elements.forEach((el) => translateElementAttrsToEn(el))
  }
}

function syncDocumentTitle(lang: LanguageMode): void {
  if (typeof document === 'undefined' || !document.title) return
  if (lang === 'en') {
    if (document.title !== lastTitleEn) {
      originalTitleTr = document.title
      const enTitle = translateStringToEn(document.title, false)
      lastTitleEn = enTitle
      if (enTitle !== document.title) {
        document.title = enTitle
      }
    }
  } else if (originalTitleTr && document.title === lastTitleEn) {
    document.title = originalTitleTr
  }
}

function runEnglishPass(): void {
  if (typeof document === 'undefined' || !document.body || currentActiveLang !== 'en') return
  isInternalMutation = true
  try {
    translateSubtreeToEn(document.body)
    syncDocumentTitle('en')
    domObserver?.takeRecords()
    headObserver?.takeRecords()
  } finally {
    isInternalMutation = false
  }
}

function runIncrementalEnglishPass(): void {
  if (typeof document === 'undefined' || !document.body || currentActiveLang !== 'en') {
    pendingMutationRoots.clear()
    return
  }
  const roots = Array.from(pendingMutationRoots)
  pendingMutationRoots.clear()
  if (roots.length === 0) return

  isInternalMutation = true
  try {
    for (const root of roots) {
      if (root.isConnected) {
        translateSubtreeToEn(root)
      }
    }
    syncDocumentTitle('en')
    domObserver?.takeRecords()
    headObserver?.takeRecords()
  } finally {
    isInternalMutation = false
  }
}

function runTurkishRestorePass(): void {
  if (typeof document === 'undefined' || !document.body) return
  pendingMutationRoots.clear()
  isInternalMutation = true
  try {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let current = walker.nextNode()
    while (current) {
      restoreTextNodeToTr(current as Text)
      current = walker.nextNode()
    }

    const elements = document.body.querySelectorAll('[placeholder], [title], [aria-label]')
    elements.forEach((el) => restoreElementAttrsToTr(el))
    syncDocumentTitle('tr')
    domObserver?.takeRecords()
    headObserver?.takeRecords()
  } finally {
    isInternalMutation = false
  }
}

function ensureObserverConnected(): void {
  if (typeof document === 'undefined' || !document.body) return
  if (!domObserver) {
    domObserver = new MutationObserver((mutations) => {
      if (isInternalMutation || currentActiveLang !== 'en') return

      for (const m of mutations) {
        if (m.type === 'characterData') {
          pendingMutationRoots.add(m.target)
        } else if (m.type === 'attributes') {
          pendingMutationRoots.add(m.target)
        } else if (m.addedNodes.length > 0) {
          m.addedNodes.forEach((n) => pendingMutationRoots.add(n))
        }
      }

      if (pendingMutationRoots.size > 0 && !scheduledPass) {
        scheduledPass = true
        queueMicrotask(() => {
          scheduledPass = false
          if (currentActiveLang === 'en') {
            runIncrementalEnglishPass()
          }
        })
      }
    })
  }

  domObserver.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label'],
  })

  if (document.head) {
    if (!headObserver) {
      headObserver = new MutationObserver(() => {
        if (isInternalMutation || currentActiveLang !== 'en') return
        isInternalMutation = true
        try {
          syncDocumentTitle('en')
          headObserver?.takeRecords()
        } finally {
          isInternalMutation = false
        }
      })
    }
    headObserver.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  }
}

export function applyDomLanguage(lang: LanguageMode): void {
  if (typeof document === 'undefined') return
  currentActiveLang = lang
  document.documentElement.lang = lang === 'en' ? 'en' : 'tr'

  if (lang === 'en') {
    ensureObserverConnected()
    runEnglishPass()
  } else {
    domObserver?.disconnect()
    headObserver?.disconnect()
    runTurkishRestorePass()
  }
}
