// ai-access.js — Anmeldung, eigene KI-Schlüssel (BYOK) und Modellwahl für die KI-Diskussion.
//
// * Anmeldung über Firebase Authentication (Google oder E-Mail-Link), ganz im Browser.
//   Konfiguration: ai-access.config.json neben diesem Skript. Fehlt sie, bleibt die
//   Anmeldung „in Einrichtung“; lokal (localhost) geht es auch ohne Anmeldung.
// * Schlüssel liegen je Konto im Browser-Speicher (localStorage, wahlweise nur für die
//   Sitzung) und gehen ausschließlich direkt an den gewählten Anbieter. Kein Backend sieht sie.
// * Lokal (serve.py) werden zusätzlich die vom Backend erkannten KI-CLIs angeboten.
// * Vorschläge gehen auf der öffentlichen Seite als vorausgefülltes GitHub-Issue an den
//   Beitragseingang (Titel „[autodocs-beitrag] <id>“).
// * Leser-Feedback (AiAccess.feedback): Firestore feedback/{id}, ohne Anmeldung über ein anonymes Konto in
//   der eigenen App-Instanz „autodocs-feedback“; Sichtung in der Verwaltung (CONCEPT-0062).
var AI_EXTRA_LANGS = {
    id: {"signIn": "Masuk", "account": "Akun", "close": "Tutup", "heroTitle": "Diskusikan spesifikasi dengan AI", "heroLead": "Tanyakan keterkaitan, periksa dependensi, dan usulkan perbaikan – langsung di samping teks.", "reqView": "Lihat status permintaan", "reqAgain": "Ajukan lagi", "reqUpdate": "Simpan alasan", "reqUpdated": "Alasan disimpan.", "icoKeyOk": "Kunci sendiri berfungsi", "icoKeyBad": "Kunci sendiri ditolak", "icoGiftOpen": "Kuota proyek disetujui", "icoGiftPending": "Kuota proyek diminta", "icoGiftBad": "Kuota proyek ditolak atau kedaluwarsa", "icoLocalOk": "AI lokal tersedia", "icoLocalBad": "AI lokal tidak tersedia", "noAccessHint": "Belum ada akses AI. Atur di sini.", "answeredBy": "Dijawab oleh", "icoKeyPart": "Sebagian kunci sendiri ditolak", "localProbe": "Periksa lokal", "localFoundAway": "Server lokal ditemukan di %s.", "localOpen": "Buka halaman di sana", "localNotFound": "Tidak ada server lokal yang merespons di %s.", "secByok": "Kunci sendiri (BYOK)", "storeLocal": "disimpan di penyimpanan browser situs ini", "storeSession": "hanya disimpan untuk sesi ini", "stNoKeys": "Belum ada kunci sendiri.", "secLocal": "CLI AI lokal (localhost)", "localNoServer": "Server lokal tidak dapat dijangkau. Jalankan _src/serve.py.", "localOnlyLocal": "Hanya tersedia bila halaman dijalankan secara lokal melalui _src/serve.py.", "back": "Kembali", "tabStatus": "Status", "tabAdd": "Tambah BYOK", "stSources": "Akses AI Anda untuk diskusi", "stKeyFailed": "terakhir ditolak", "stWorks": "berfungsi", "stSignedVia": "Masuk dengan %s", "stNoSources": "Belum ada akses. Tambahkan kunci sendiri atau minta kuota.", "stLocalTitle": "AI lokal", "stProjExpired": "Kuota proyek kedaluwarsa pada %s", "hdrOk": "Akses AI berfungsi", "hdrPartial": "Akses AI sebagian tersedia", "hdrNone": "tidak ada akses AI yang berfungsi", "appleSetup": "Masuk dengan Apple belum disiapkan.", "stProjActive": "aktif hingga %s", "stProjNone": "belum diminta", "dlgTitle": "Akses AI Anda", "tabByok": "BYOK", "tabQuota": "Minta kuota", "stDiscuss": "Diskusi", "stBackend": "Aksi backend", "stBackendHint": "buat komentar, jalankan prompt", "stAccount": "Masuk", "stGithub": "GitHub (kurasi, masukan)", "stNone": "tidak terhubung", "stSignedOut": "belum masuk", "stViaAction": "melalui GitHub Action operator", "stGhOn": "token tersimpan", "stGhLater": "terhubung saat Anda mengirim paket tinjauan", "stProjUntil": "Kuota proyek hingga %s", "stProjPending": "Kuota proyek diminta", "recheck": "Periksa", "hdrKi": "AI", "stViaMail": "tautan email", "stLocal": "CLI lokal", "apple": "Lanjutkan dengan Apple", "admBilling": "Penagihan", "admBillVia": "Kuota proyek berjalan melalui", "admAcc1": "Akun 1", "admAcc2": "Akun 2", "admAcc12": "Akun 1, Akun 2 bila diperlukan", "admOpenai": "Tawarkan model OpenAI", "admName": "Nama", "admSave": "Simpan", "admBillHint": "Berlaku mulai permintaan berikutnya (paling lama 30 detik).", "projDenied": "Tidak ada akses yang sah untuk kuota proyek.", "admD90": "90 hari", "admD30": "30 hari", "admD7": "1 minggu", "admD1": "1 hari", "admExpired": "kedaluwarsa %s", "admUntil": "hingga %s", "admDuration": "Aktifkan selama", "projLabel": "Kuota proyek · Nexos", "reqExpired": "Akses Anda kedaluwarsa pada %s.", "github": "Lanjutkan dengan GitHub", "reqLink": "Tidak punya kunci sendiri? Minta kuota proyek", "reqTitle": "Minta kuota proyek", "reqLead": "Tidak punya kunci sendiri? Minta operator mengaktifkan kuota proyek untuk Anda dalam jangka waktu terbatas. Permintaan berjalan melalui proyek; browser Anda tidak pernah melihat kunci.", "reqReason": "Untuk apa Anda membutuhkannya?", "reqReasonPh": "Misalnya: Saya meninjau kebutuhan COM untuk ECU kami.", "reqSend": "Kirim permintaan", "reqPending": "Permintaan Anda dari %s menunggu persetujuan.", "reqWithdraw": "Tarik permintaan", "reqRejected": "Permintaan Anda ditolak.", "reqGranted": "Aktif hingga %s.", "reqSignIn": "Masuk agar persetujuan dapat ditetapkan ke akun Anda.", "reqDone": "Permintaan terkirim.", "grantedToast": "Kuota proyek diaktifkan.", "viaProject": "kuota proyek", "adm": "Admin", "admTitle": "Permintaan kuota proyek", "admNone": "Tidak ada permintaan terbuka.", "admModel": "Model (opsional)", "admNote": "Catatan untuk pemohon (opsional)", "admGrant": "Aktifkan", "admReject": "Tolak", "admGrants": "Aktif", "admRevoke": "Cabut", "admRevokeHint": "Berlaku segera: layanan memeriksa izin pada setiap permintaan.", "admDone": "Disimpan.", "provPick": "Dari penyedia mana kunci ini berasal?", "orSignIn": "Atau masuk", "signInRequired": "Masuk juga", "optSignIn": "Opsional: masuk dengan akun", "welcomeByok": "Selanjutnya Anda menghubungkan kunci API Anda sendiri dari penyedia AI.", "headerConnect": "Hubungkan AI", "geminiNote": "Pada tingkat gratis, Google dapat menggunakan masukan Anda untuk meningkatkan produknya. Untuk konten rahasia, gunakan kunci dengan penagihan aktif.", "byokLead": "Untuk ini Anda membawa kunci API sendiri dari penyedia AI. Penyedia menagih penggunaan langsung kepada Anda.", "b1t": "Kunci Anda", "b1": "Tetap di browser ini dan hanya dikirim langsung ke penyedia, tidak pernah ke kami.", "b2t": "Biaya Anda", "b2": "Anda hanya membayar sesuai pemakaian di penyedia. Gemini menyediakan tingkat gratis terbatas.", "b3t": "Efektif", "b3": "Usulan yang baik sampai ke kurator dengan satu klik.", "google": "Lanjutkan dengan Google", "orMail": "atau dengan tautan email", "mailPh": "nama@contoh.example", "sendLink": "Kirim tautan", "fine": "Tanpa kata sandi. Untuk masuk kami hanya menyimpan alamat email Anda.", "localSkip": "Lanjutkan tanpa masuk", "sentTitle": "Periksa kotak masuk Anda", "sentLead": "Kami telah mengirim tautan masuk ke %s. Klik tautan itu – Anda akan kembali ke sini dalam keadaan masuk.", "otherDevice": "Email dibuka di perangkat lain?", "pasteLead": "Salin tautan dari email dan tempelkan di sini:", "pastePh": "https://…", "pasteGo": "Masuk", "resend": "Kirim ulang", "otherMail": "Alamat lain", "noMail": "Belum diterima? Periksa juga folder spam.", "resent": "Tautan dikirim ulang.", "confirmTitle": "Hampir selesai", "confirmLead": "Harap konfirmasi alamat email tujuan tautan tadi.", "confirmGo": "Konfirmasi", "welcome": "Selamat datang, %s!", "welcomeAnon": "Selamat datang!", "connectLead": "Satu langkah lagi: hubungkan model AI. Kunci Anda tetap di browser ini.", "recommended": "Disarankan", "freeKey": "tingkat gratis", "keyLabel": "Kunci API", "keyCreate": "Buat kunci", "show": "Tampilkan", "hide": "Sembunyikan", "remember": "Ingat di perangkat ini", "connect": "Hubungkan", "checking": "Memeriksa kunci…", "keyOk": "Terhubung – %n model tersedia.", "keyNoList": "Kunci disimpan. Penyedia ini tidak menyediakan daftar model; masukkan ID model di bawah.", "keyBad": "Penyedia menolak kunci tersebut.", "keyNet": "Penyedia sedang tidak dapat dijangkau.", "local": "CLI AI lokal", "localFound": "Ditemukan di komputer ini:", "useThis": "Gunakan", "activeModel": "Model aktif", "modelId": "ID model", "providers": "Penyedia terhubung", "addProvider": "Hubungkan penyedia lain", "remove": "Hapus", "signOut": "Keluar", "session": "sesi", "storeNote": "Kunci disimpan di penyimpanan browser situs ini. Di komputer bersama, hapus centang “ingat”.", "viaKey": "kunci sendiri", "viaLocal": "lokal", "chipSignIn": "Masuk untuk diskusi AI", "chipConnect": "Hubungkan model AI", "gateSignIn": "Masuk sebentar untuk berdiskusi dengan AI – gratis, dengan Google atau tautan email.", "gateKey": "Untuk diskusi AI Anda memerlukan kunci API sendiri, misalnya dari Google AI Studio, Anthropic, atau OpenAI.", "gateBtnSignIn": "Masuk", "gateBtnKey": "Hubungkan model", "errMail": "Harap masukkan alamat email yang valid.", "errDomain": "Alamat ini belum diaktifkan untuk masuk.", "errLink": "Tautan sudah kedaluwarsa atau telah digunakan. Minta saja tautan baru.", "errNet": "Tidak ada koneksi. Silakan coba lagi sebentar lagi.", "errOff": "Metode masuk ini belum diaktifkan.", "errGeneric": "Gagal: %s", "signedIn": "Masuk sebagai %s.", "signedOut": "Telah keluar.", "issueClip": "Usulan terlalu panjang dan sudah disalin ke papan klip – tempelkan di formulir GitHub yang terbuka.", "issueOpened": "Formulir GitHub dibuka. Klik “Submit new issue” untuk mengirim usulan ke kurator.", "pasteHere": "<!-- Tempelkan isi dari papan klip di sini -->", "prioUp": "Naikkan prioritas", "prioDown": "Turunkan prioritas", "prioHint": "Urutan = prioritas: akses teratas yang dapat dipakai akan menjawab. Seret pegangan atau geser dengan tombol panah.", "admBtn": "Admin", "viaLocalhost": "melalui %s", "keyFirst": "Masukkan kunci API terlebih dahulu. Lalu tekan Enter untuk terhubung ke %s.", "epLabel": "Endpoint lain (kompatibel OpenAI)", "epHint": "Masukkan URL dasar lalu tekan Enter. Endpoint harus mengizinkan permintaan dari browser (CORS).", "epBad": "Masukkan alamat https:// (http:// hanya untuk localhost atau 127.0.0.1).", "epCors": "%s tidak dapat dijangkau atau tidak mengizinkan permintaan browser (CORS). Endpoint harus mengizinkan permintaan dari situs ini.", "epNoJson": "%s tidak mengembalikan jawaban JSON. Apakah URL dasar benar (biasanya diakhiri /v1)?", "epTag": "endpoint sendiri", "pvLocalOnly": "Pratinjau lokal hanya berjalan dengan _src/serve.py. Pilih model dengan kunci sendiri.", "pvNotJson": "Server tidak mengembalikan jawaban JSON.", "pvEmpty": "Model tidak mengembalikan teks.", "pvNoModels": "Tidak ada model AI yang tersedia", "admActing": "Anda mengelola sebagai: %s", "admActingHint": "Keputusan disimpan di bawah akun masuk ini. Admin lain melihat permintaan yang sama.", "admSelf": "(Anda sendiri)", "admReqBy": "Diminta oleh", "admGrantedBy": "disetujui oleh %s", "admGrantedBySelf": "disetujui oleh Anda", "doclistTitle": "Daftar dokumen resmi – persetujuan admin", "doclistPublished": "Hash terbitan: %s", "doclistNotPublished": "belum diterbitkan", "doclistPending": "Menunggu persetujuan", "doclistStale": "kedaluwarsa, setujui lagi", "doclistApproved": "disetujui pada %s", "doclistApprove": "Setujui daftar dokumen resmi", "doclistApproving": "Menyetujui daftar dokumen resmi …", "doclistScopeMissing": "Data kurang: cakupan daftar dokumen di dashboard.json", "doclistLoadFailed": "Status persetujuan tidak dapat dimuat", "aboLabel": "Kuota proyek · Langganan Gemini", "aboSending": "Mengirim tugas …", "aboWait": "Menunggu runner … %s", "aboWaitBusy": "Menunggu runner – sedang menjawab tugas lain … %s", "aboWaitStart": "Menunggu runner – sedang dijalankan (sekitar 1–2 menit) … %s", "aboWaitFailed": "Menunggu runner – gagal dijalankan (GitHub HTTP %d) … %s", "aboWaitNone": "Menunggu runner – tidak ada mulai otomatis yang dikonfigurasi … %s", "aboThinking": "Model sedang berpikir … %s", "aboErrExhausted": "Langganan Gemini habis di kedua profil (leo, neo). Tersedia lagi dalam sekitar %s.", "aboErrLogin": "Langganan Gemini belum masuk di runner (leo, neo). Operator harus memperbarui proses masuk.", "aboErrNoRunner": "Tidak ada runner yang melapor; tugas dihentikan setelah 6 menit. Silakan coba lagi nanti.", "aboErrTimeout": "Tidak ada jawaban dari langganan Gemini dalam 12 menit. Tugas dibatalkan.", "aboErrDenied": "Model mencoba menggunakan alat yang diblokir dan tidak memberi jawaban. Silakan ubah rumusan pertanyaan.", "aboErrModel": "Model ini tidak diizinkan untuk langganan Gemini atau tidak ditawarkan oleh agy.", "aboOnlyOwn": "Langganan Gemini hanya diperuntukkan bagi akun milik operator.", "aboErrGrant": "Tidak ada izin yang sah untuk langganan Gemini.", "aboErrTooLarge": "Prompt terlalu panjang untuk langganan Gemini (maksimal sekitar 120 KB).", "aboErrOff": "Langganan Gemini belum disiapkan pada layanan.", "aboErrKey": "Layanan dan runner memakai kunci berbeda (ABO_RELAY_KEY). Operator harus menyamakannya.", "aboErrCancelled": "Tugas dibatalkan.", "aboErrOther": "Langganan Gemini: galat %s.", "admBackend": "Backend", "admBackendNexos": "Nexos (kunci proyek)", "admBackendAbo": "Langganan Gemini (leo/neo)", "admBackendAboOff": "Langganan Gemini (leo/neo) – hanya akun sendiri", "admModelSel": "Model", "admModelAllNexos": "Semua model Nexos", "admModelAllAbo": "Semua model Gemini langganan", "admModelAll": "semua model", "admAboHint": "Langganan Gemini berjalan melalui agy pada runner GitHub (profil leo, neo). Jawaban memerlukan waktu 1–3 menit lebih lama.", "stAboActive": "aktif hingga %s · Langganan Gemini via agy (leo/neo)", "gripLabel": "Pindahkan %s, peringkat %n", "prioMoved": "%s kini di peringkat %n dari %t.", "answersNow": "menjawab", "secModel": "Model", "srcLocal": "CLI AI lokal", "srcProject": "Kuota proyek", "srcByok": "Kunci sendiri", "prioTop": "%s kini di peringkat 1 dan menjawab.", "prioTopWait": "%s kini di peringkat 1.", "prioAlready": "%s sudah di peringkat 1.", "prioUnhealthy": "%s sedang tidak dapat digunakan (%r). Urutan tetap; Anda dapat memeriksa atau mengaturnya di sini.", "icoPromote": "Klik: jadikan peringkat 1", "cliActive": "CLI aktif", "cliFallback": "Beralih bila kuota habis atau CLI tidak dapat dijangkau", "cliFallbackNone": "– tanpa cadangan –", "cliFallbackN": "CLI cadangan %s", "cliFbShort": "cadangan %s", "cliDefaultModel": "model bawaan", "cliChecking": "Memeriksa semua CLI …", "cliFoundN": "%n CLI ditemukan.", "cliFound1": "1 CLI ditemukan.", "st_healthy": "siap", "st_unauthenticated": "belum masuk", "st_error": "galat", "st_quota": "kuota habis", "st_unreachable": "tidak terpasang", "st_untested": "belum diperiksa", "kind_quota": "kuota habis", "kind_auth": "belum masuk", "kind_unavailable": "tidak dapat dijangkau", "kind_timeout": "habis waktu", "kind_error": "galat", "answeredInstead": "sebagai pengganti %s: %r", "fallbackNow": "%s: %r – %t menjawab …", "fbAdmTitle": "Masukan masuk", "fbAdmLead": "Laporan dari pembaca. Agen peninjau juga memeriksa galat dan catatan sebagai temuan; di sini Anda menetapkan status dan dapat membalas pelapor.", "fbAdmNone": "Tidak ada yang terbuka.", "fbAdmBtn": "Tinjau masukan", "fbAdmNew": "%s baru", "fbAdmStatus": "Status", "fbAdmNote": "Balasan (dilihat pelapor di “Laporan saya”)", "fbAdmDel": "Hapus", "fbAdmShowOpen": "Terbuka", "fbAdmShowAll": "Semua", "fbAdmSwitch": "Pelaporan melalui situs web", "fbAdmOpen": "Pelaporan diizinkan", "fbAdmAnon": "juga tanpa masuk", "fbAdmSwitchHint": "Berlaku segera untuk semua pengunjung (aturan Firestore). Matikan bila terjadi spam.", "fbAdmContact": "Balasan diminta ke", "fbAdmFinding": "Temuan", "fbAdmSaved": "Disimpan.", "fbKonto": "Akun", "fbAnon": "tanpa masuk", "fbSt_neu": "Baru", "fbSt_in_pruefung": "Ditinjau", "fbSt_erledigt": "Selesai", "fbSt_verworfen": "Ditolak", "fbArt_hinweis": "Catatan", "fbArt_fehler": "Galat", "fbArt_wunsch": "Saran", "admAbos": "Langganan Gemini", "admEndpoints": "Endpoint API", "admEdit": "Ubah", "cancel": "Batal", "admErrNoSelection": "Minimal satu langganan atau endpoint diperlukan.", "admErrRules": "Izin tidak tersimpan: Firestore menolak penulisan (%s). Apakah aturan Firestore dari firestore.rules sudah diterapkan?", "authLoading": "Menyiapkan proses masuk …", "authTimeout": "Proses masuk tidak dapat dimuat (habis waktu setelah 15 dtk).", "authRetry": "Coba lagi", "errPopupBlocked": "Pop-up diblokir – izinkan pop-up untuk situs ini lalu coba lagi.", "errAccountExistsProvider": "Alamat email ini sudah terdaftar dengan %p. Masuk dengan %p terlebih dahulu; %a akan ditautkan otomatis setelahnya.", "errAccountExistsAny": "Alamat email ini sudah terdaftar dengan penyedia yang Anda gunakan sebelumnya. Masuk dengan penyedia tersebut terlebih dahulu; %a akan ditautkan otomatis setelahnya.", "linkedToast": "%s telah ditautkan ke akun Anda."},
    bn: {"signIn": "সাইন ইন", "account": "অ্যাকাউন্ট", "close": "বন্ধ করুন", "heroTitle": "AI-এর সাথে স্পেসিফিকেশন নিয়ে আলোচনা করুন", "heroLead": "সম্পর্ক নিয়ে প্রশ্ন করুন, নির্ভরতা যাচাই করুন এবং উন্নতির প্রস্তাব দিন – সরাসরি পাঠ্যের পাশে।", "reqView": "অনুরোধের অবস্থা দেখুন", "reqAgain": "আবার অনুরোধ করুন", "reqUpdate": "কারণ সংরক্ষণ করুন", "reqUpdated": "কারণ সংরক্ষিত হয়েছে।", "icoKeyOk": "নিজস্ব কী কাজ করছে", "icoKeyBad": "নিজস্ব কী প্রত্যাখ্যাত", "icoGiftOpen": "প্রকল্প কোটা অনুমোদিত", "icoGiftPending": "প্রকল্প কোটা অনুরোধকৃত", "icoGiftBad": "প্রকল্প কোটা প্রত্যাখ্যাত বা মেয়াদোত্তীর্ণ", "icoLocalOk": "স্থানীয় AI উপলব্ধ", "icoLocalBad": "কোনো স্থানীয় AI উপলব্ধ নয়", "noAccessHint": "কোনো AI অ্যাক্সেস নেই। এখানে সেট আপ করুন।", "answeredBy": "উত্তর দিয়েছে", "icoKeyPart": "কিছু নিজস্ব কী প্রত্যাখ্যাত", "localProbe": "স্থানীয়ভাবে যাচাই করুন", "localFoundAway": "%s-এ স্থানীয় সার্ভার পাওয়া গেছে।", "localOpen": "সেখানে পৃষ্ঠা খুলুন", "localNotFound": "%s-এ কোনো স্থানীয় সার্ভার সাড়া দিচ্ছে না।", "secByok": "নিজস্ব কী (BYOK)", "storeLocal": "এই ওয়েবসাইটের ব্রাউজার স্টোরেজে সংরক্ষিত", "storeSession": "শুধুমাত্র এই সেশনের জন্য সংরক্ষিত", "stNoKeys": "এখনো কোনো নিজস্ব কী নেই।", "secLocal": "স্থানীয় AI CLI (localhost)", "localNoServer": "কোনো স্থানীয় সার্ভারে পৌঁছানো যাচ্ছে না। _src/serve.py চালু করুন।", "localOnlyLocal": "শুধুমাত্র _src/serve.py-এর মাধ্যমে স্থানীয়ভাবে পৃষ্ঠা চললে উপলব্ধ।", "back": "পিছনে", "tabStatus": "অবস্থা", "tabAdd": "BYOK যোগ করুন", "stSources": "আলোচনার জন্য আপনার AI অ্যাক্সেস", "stKeyFailed": "সর্বশেষ প্রত্যাখ্যাত", "stWorks": "কাজ করছে", "stSignedVia": "%s দিয়ে সাইন ইন করা", "stNoSources": "এখনো কোনো অ্যাক্সেস নেই। নিজস্ব কী যোগ করুন বা কোটার অনুরোধ করুন।", "stLocalTitle": "স্থানীয় AI", "stProjExpired": "প্রকল্প কোটার মেয়াদ শেষ হয়েছে %s-এ", "hdrOk": "AI অ্যাক্সেস কাজ করছে", "hdrPartial": "AI অ্যাক্সেস আংশিকভাবে উপলব্ধ", "hdrNone": "কোনো কার্যকর AI অ্যাক্সেস নেই", "appleSetup": "Apple দিয়ে সাইন ইন এখনো সেট আপ করা হয়নি।", "stProjActive": "%s পর্যন্ত সক্রিয়", "stProjNone": "অনুরোধ করা হয়নি", "dlgTitle": "আপনার AI অ্যাক্সেস", "tabByok": "BYOK", "tabQuota": "কোটার অনুরোধ", "stDiscuss": "আলোচনা", "stBackend": "ব্যাকএন্ড কার্যক্রম", "stBackendHint": "মন্তব্য তৈরি করুন, প্রম্পট চালান", "stAccount": "সাইন ইন", "stGithub": "GitHub (কিউরেশন, প্রতিক্রিয়া)", "stNone": "সংযুক্ত নয়", "stSignedOut": "সাইন ইন করা নেই", "stViaAction": "অপারেটরের GitHub Action-এর মাধ্যমে", "stGhOn": "টোকেন সংরক্ষিত", "stGhLater": "রিভিউ প্যাকেজ জমা দেওয়ার সময় সংযুক্ত হবে", "stProjUntil": "%s পর্যন্ত প্রকল্প কোটা", "stProjPending": "প্রকল্প কোটা অনুরোধকৃত", "recheck": "যাচাই করুন", "hdrKi": "AI", "stViaMail": "ইমেইল লিঙ্ক", "stLocal": "স্থানীয় CLI", "apple": "Apple দিয়ে চালিয়ে যান", "admBilling": "বিলিং", "admBillVia": "প্রকল্প কোটা চলে যার মাধ্যমে", "admAcc1": "অ্যাকাউন্ট ১", "admAcc2": "অ্যাকাউন্ট ২", "admAcc12": "অ্যাকাউন্ট ১, প্রয়োজনে অ্যাকাউন্ট ২", "admOpenai": "OpenAI মডেল প্রদান করুন", "admName": "নাম", "admSave": "সংরক্ষণ করুন", "admBillHint": "পরবর্তী অনুরোধ থেকে কার্যকর হবে (সর্বোচ্চ ৩০ সেকেন্ডের মধ্যে)।", "projDenied": "প্রকল্প কোটার কোনো বৈধ অনুমোদন নেই।", "admD90": "৯০ দিন", "admD30": "৩০ দিন", "admD7": "১ সপ্তাহ", "admD1": "১ দিন", "admExpired": "মেয়াদোত্তীর্ণ %s", "admUntil": "%s পর্যন্ত", "admDuration": "সক্রিয় করার মেয়াদ", "projLabel": "প্রকল্প কোটা · Nexos", "reqExpired": "আপনার অনুমোদনের মেয়াদ %s-এ শেষ হয়েছে।", "github": "GitHub দিয়ে চালিয়ে যান", "reqLink": "নিজস্ব কী নেই? প্রকল্প কোটার অনুরোধ করুন", "reqTitle": "প্রকল্প কোটার অনুরোধ", "reqLead": "নিজস্ব কী নেই? সীমিত সময়ের জন্য প্রকল্প কোটা সক্রিয় করতে অপারেটরকে অনুরোধ করুন। অনুরোধগুলো প্রকল্পের মাধ্যমে চলবে; আপনার ব্রাউজার কখনো কী দেখবে না।", "reqReason": "কী কাজে এটি প্রয়োজন?", "reqReasonPh": "উদাহরণস্বরূপ: আমি আমাদের ECU-এর জন্য COM প্রয়োজনীয়তা পর্যালোচনা করছি।", "reqSend": "অনুরোধ পাঠান", "reqPending": "%s তারিখের আপনার অনুরোধ অনুমোদনের অপেক্ষায় আছে।", "reqWithdraw": "অনুরোধ প্রত্যাহার করুন", "reqRejected": "আপনার অনুরোধ প্রত্যাখ্যাত হয়েছে।", "reqGranted": "%s পর্যন্ত সক্রিয়।", "reqSignIn": "অনুমোদন আপনার অ্যাকাউন্টে যুক্ত করতে সাইন ইন করুন।", "reqDone": "অনুরোধ পাঠানো হয়েছে।", "grantedToast": "প্রকল্প কোটা সক্রিয় হয়েছে।", "viaProject": "প্রকল্প কোটা", "adm": "প্রশাসন", "admTitle": "প্রকল্প কোটার অনুরোধসমূহ", "admNone": "কোনো খোলা অনুরোধ নেই।", "admModel": "মডেল (ঐচ্ছিক)", "admNote": "ব্যক্তির জন্য নোট (ঐচ্ছিক)", "admGrant": "সক্রিয় করুন", "admReject": "প্রত্যাখ্যান করুন", "admGrants": "সক্রিয়", "admRevoke": "বাতিল করুন", "admRevokeHint": "তাৎক্ষণিকভাবে কার্যকর হয়: প্রতিটি অনুরোধে পরিষেবা অনুমোদন যাচাই করে।", "admDone": "সংরক্ষিত।", "provPick": "কীটি কোন সরবরাহকারীর?", "orSignIn": "অথবা সাইন ইন করুন", "signInRequired": "অতিরিক্ত সাইন ইন", "optSignIn": "ঐচ্ছিক: অ্যাকাউন্ট দিয়ে সাইন ইন", "welcomeByok": "এরপর আপনি কোনো AI সরবরাহকারীর নিজস্ব API কী সংযুক্ত করবেন।", "headerConnect": "AI সংযুক্ত করুন", "geminiNote": "বিনামূল্যের স্তরে Google তার পণ্য উন্নতির জন্য আপনার ইনপুট ব্যবহার করতে পারে। গোপনীয় বিষয়বস্তুর জন্য বিলিং চালু থাকা কী ব্যবহার করুন।", "byokLead": "এর জন্য আপনি কোনো AI সরবরাহকারীর নিজস্ব API কী ব্যবহার করবেন। সরবরাহকারী সরাসরি আপনার ব্যবহারের বিল করবে।", "b1t": "আপনার কী", "b1": "এটি এই ব্রাউজারেই থাকে এবং সরাসরি সরবরাহকারীর কাছে যায়, কখনো আমাদের কাছে নয়।", "b2t": "আপনার খরচ", "b2": "সরবরাহকারীর কাছে যতটুকু ব্যবহার করবেন ততটুকুই দেবেন। Gemini সীমিত বিনামূল্যের স্তর দেয়।", "b3t": "কার্যকর", "b3": "ভালো প্রস্তাবগুলো এক ক্লিকেই কিউরেটরদের কাছে পৌঁছায়।", "google": "Google দিয়ে চালিয়ে যান", "orMail": "অথবা ইমেইল লিঙ্ক দিয়ে", "mailPh": "name@example.com", "sendLink": "লিঙ্ক পাঠান", "fine": "পাসওয়ার্ডের প্রয়োজন নেই। সাইন ইনের জন্য আমরা কেবল আপনার ইমেইল ঠিকানা সংরক্ষণ করি।", "localSkip": "সাইন ইন ছাড়াই চালিয়ে যান", "sentTitle": "আপনার ইনবক্স দেখুন", "sentLead": "আমরা %s ঠিকানায় একটি সাইন-ইন লিঙ্ক পাঠিয়েছি। তাতে ক্লিক করুন – আপনি সাইন ইন অবস্থায় এখানে ফিরে আসবেন।", "otherDevice": "অন্য ডিভাইসে ইমেইল খুলেছেন?", "pasteLead": "ইমেইল থেকে লিঙ্কটি কপি করে এখানে পেস্ট করুন:", "pastePh": "https://…", "pasteGo": "সাইন ইন", "resend": "আবার পাঠান", "otherMail": "অন্য ঠিকানা", "noMail": "কিছু আসেনি? স্প্যাম ফোল্ডারও দেখুন।", "resent": "লিঙ্ক আবার পাঠানো হয়েছে।", "confirmTitle": "প্রায় শেষ", "confirmLead": "যে ইমেইল ঠিকানায় লিঙ্ক পাঠানো হয়েছিল তা নিশ্চিত করুন।", "confirmGo": "নিশ্চিত করুন", "welcome": "স্বাগতম, %s!", "welcomeAnon": "স্বাগতম!", "connectLead": "আর একটি ধাপ: একটি AI মডেল সংযুক্ত করুন। আপনার কী এই ব্রাউজারেই থাকবে।", "recommended": "প্রস্তাবিত", "freeKey": "বিনামূল্যের স্তর", "keyLabel": "API কী", "keyCreate": "কী তৈরি করুন", "show": "দেখান", "hide": "লুকান", "remember": "এই ডিভাইসে মনে রাখুন", "connect": "সংযুক্ত করুন", "checking": "কী যাচাই করা হচ্ছে…", "keyOk": "সংযুক্ত – %nটি মডেল উপলব্ধ।", "keyNoList": "কী সংরক্ষিত হয়েছে। এই সরবরাহকারী মডেলের তালিকা দেয় না; নিচে মডেল ID লিখুন।", "keyBad": "সরবরাহকারী কীটি প্রত্যাখ্যান করেছে।", "keyNet": "সরবরাহকারীর সাথে এই মুহূর্তে যোগাযোগ করা যাচ্ছে না।", "local": "স্থানীয় AI CLI", "localFound": "এই কম্পিউটারে পাওয়া গেছে:", "useThis": "ব্যবহার করুন", "activeModel": "সক্রিয় মডেল", "modelId": "মডেল ID", "providers": "সংযুক্ত সরবরাহকারী", "addProvider": "আরেকটি সরবরাহকারী সংযুক্ত করুন", "remove": "সরান", "signOut": "সাইন আউট", "session": "সেশন", "storeNote": "কীগুলো এই ওয়েবসাইটের ব্রাউজার স্টোরেজে থাকে। যৌথ কম্পিউটারে “মনে রাখুন” বন্ধ রাখুন।", "viaKey": "নিজস্ব কী", "viaLocal": "স্থানীয়", "chipSignIn": "AI আলোচনার জন্য সাইন ইন", "chipConnect": "AI মডেল সংযুক্ত করুন", "gateSignIn": "AI-এর সাথে আলোচনা করতে সংক্ষেপে সাইন ইন করুন – বিনামূল্যে, Google বা ইমেইল লিঙ্ক দিয়ে।", "gateKey": "AI আলোচনার জন্য আপনার নিজস্ব API কী প্রয়োজন, যেমন Google AI Studio, Anthropic বা OpenAI থেকে।", "gateBtnSignIn": "সাইন ইন", "gateBtnKey": "মডেল সংযুক্ত করুন", "errMail": "দয়া করে একটি বৈধ ইমেইল ঠিকানা লিখুন।", "errDomain": "এই ঠিকানাটি এখনো সাইন ইনের জন্য সক্রিয় নয়।", "errLink": "লিঙ্কটির মেয়াদ শেষ হয়ে গেছে বা এটি ইতিমধ্যেই ব্যবহৃত হয়েছে। নতুন লিঙ্কের অনুরোধ করুন।", "errNet": "সংযোগ নেই। অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।", "errOff": "এই সাইন-ইন পদ্ধতি এখনো সক্রিয় নয়।", "errGeneric": "কাজটি সফল হয়নি: %s", "signedIn": "%s হিসেবে সাইন ইন করা হয়েছে।", "signedOut": "সাইন আউট করা হয়েছে।", "issueClip": "প্রস্তাবটি দীর্ঘ এবং ক্লিপবোর্ডে রয়েছে – খোলা GitHub ফর্মে এটি পেস্ট করুন।", "issueOpened": "GitHub ফর্ম খোলা হয়েছে। “Submit new issue”-এ ক্লিক করলে প্রস্তাবটি কিউরেটরদের কাছে যাবে।", "pasteHere": "<!-- ক্লিপবোর্ডের বিষয়বস্তু এখানে পেস্ট করুন -->", "prioUp": "অগ্রাধিকার বাড়ান", "prioDown": "অগ্রাধিকার কমান", "prioHint": "ক্রম = অগ্রাধিকার: শীর্ষে থাকা কার্যকর অ্যাক্সেসটি উত্তর দেবে। হ্যান্ডেল টেনে বা তীর কী দিয়ে সরান।", "admBtn": "প্রশাসন", "viaLocalhost": "%s-এর মাধ্যমে", "keyFirst": "প্রথমে API কী লিখুন। এরপর Enter চাপলে %s-এর সাথে সংযুক্ত হবে।", "epLabel": "অন্যান্য এন্ডপয়েন্ট (OpenAI-সামঞ্জস্যপূর্ণ)", "epHint": "বেস URL লিখে Enter চাপুন। এন্ডপয়েন্টটিকে ব্রাউজার অনুরোধ (CORS) অনুমোদন করতে হবে।", "epBad": "অনুগ্রহ করে একটি https:// ঠিকানা দিন (http:// শুধুমাত্র localhost বা 127.0.0.1-এর জন্য)।", "epCors": "%s-এ পৌঁছানো যাচ্ছে না বা এটি ব্রাউজার অনুরোধ (CORS) অনুমোদন করে না। এন্ডপয়েন্টটিকে এই সাইটের অনুরোধ গ্রহণ করতে হবে।", "epNoJson": "%s কোনো JSON উত্তর দেয়নি। বেস URL কি সঠিক (সাধারণত শেষে /v1 থাকে)?", "epTag": "নিজস্ব এন্ডপয়েন্ট", "pvLocalOnly": "স্থানীয় প্রিভিউ শুধুমাত্র _src/serve.py-এর সাথে চলে। নিজস্ব কী-সহ একটি মডেল বেছে নিন।", "pvNotJson": "সার্ভার কোনো JSON উত্তর দেয়নি।", "pvEmpty": "মডেল কোনো পাঠ্য দেয়নি।", "pvNoModels": "কোনো AI মডেল উপলব্ধ নয়", "admActing": "আপনি পরিচালনা করছেন এই হিসেবে: %s", "admActingHint": "সিদ্ধান্তগুলো এই সাইন-ইনের অধীনে সংরক্ষিত হয়। অন্যান্য প্রশাসকেরা একই অনুরোধ দেখেন।", "admSelf": "(আপনি নিজে)", "admReqBy": "অনুরোধকারী", "admGrantedBy": "অনুমোদনকারী %s", "admGrantedBySelf": "আপনার অনুমোদিত", "doclistTitle": "সরকারি নথি তালিকা – প্রশাসকের অনুমোদন", "doclistPublished": "প্রকাশিত হ্যাশ: %s", "doclistNotPublished": "এখনো প্রকাশিত হয়নি", "doclistPending": "অনুমোদন মুলতুবি", "doclistStale": "পুরোনো, আবার অনুমোদন করুন", "doclistApproved": "%s-এ অনুমোদিত", "doclistApprove": "সরকারি নথি তালিকা অনুমোদন করুন", "doclistApproving": "সরকারি নথি তালিকা অনুমোদন করা হচ্ছে …", "doclistScopeMissing": "তথ্য অনুপস্থিত: dashboard.json-এ নথি তালিকার পরিধি", "doclistLoadFailed": "অনুমোদনের অবস্থা লোড করা যায়নি", "aboLabel": "প্রকল্প কোটা · Gemini সাবস্ক্রিপশন", "aboSending": "কাজ পাঠানো হচ্ছে …", "aboWait": "রানারের জন্য অপেক্ষা করা হচ্ছে … %s", "aboWaitBusy": "রানারের জন্য অপেক্ষা – এটি এখন অন্য একটি কাজের উত্তর দিচ্ছে … %s", "aboWaitStart": "রানারের জন্য অপেক্ষা – এটি চালু হচ্ছে (প্রায় ১–২ মিনিট) … %s", "aboWaitFailed": "রানারের জন্য অপেক্ষা – চালু করা ব্যর্থ হয়েছে (GitHub HTTP %d) … %s", "aboWaitNone": "রানারের জন্য অপেক্ষা – কোনো স্বয়ংক্রিয় সূচনা কনফিগার করা নেই … %s", "aboThinking": "মডেল চিন্তা করছে … %s", "aboErrExhausted": "দুটি প্রোফাইলেই (leo, neo) Gemini সাবস্ক্রিপশন শেষ। প্রায় %s পর আবার উপলব্ধ হবে।", "aboErrLogin": "রানারে (leo, neo) Gemini সাবস্ক্রিপশন সাইন ইন করা নেই। অপারেটরকে সাইন ইন নবায়ন করতে হবে।", "aboErrNoRunner": "কোনো রানার সাড়া দেয়নি; ৬ মিনিট পর কাজটি শেষ করা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।", "aboErrTimeout": "১২ মিনিটের মধ্যে Gemini সাবস্ক্রিপশন থেকে কোনো উত্তর আসেনি। কাজটি বাতিল করা হয়েছে।", "aboErrDenied": "মডেলটি একটি অবরুদ্ধ টুল ব্যবহার করতে চেয়েছিল এবং কোনো উত্তর দেয়নি। অনুগ্রহ করে প্রশ্নটি অন্যভাবে করুন।", "aboErrModel": "এই মডেলটি Gemini সাবস্ক্রিপশনের জন্য অনুমোদিত নয় বা agy এটি প্রদান করে না।", "aboOnlyOwn": "Gemini সাবস্ক্রিপশন শুধুমাত্র অপারেটরের নিজস্ব অ্যাকাউন্টের জন্য সংরক্ষিত।", "aboErrGrant": "Gemini সাবস্ক্রিপশনের কোনো বৈধ অনুমোদন নেই।", "aboErrTooLarge": "Gemini সাবস্ক্রিপশনের জন্য প্রম্পটটি অত্যন্ত দীর্ঘ (সর্বোচ্চ প্রায় 120 KB)।", "aboErrOff": "পরিষেবায় Gemini সাবস্ক্রিপশন এখনো সেট আপ করা হয়নি।", "aboErrKey": "পরিষেবা ও রানারের কী আলাদা (ABO_RELAY_KEY)। অপারেটরকে সেগুলো মেলাতে হবে।", "aboErrCancelled": "কাজটি বাতিল করা হয়েছে।", "aboErrOther": "Gemini সাবস্ক্রিপশন: ত্রুটি %s।", "admBackend": "ব্যাকএন্ড", "admBackendNexos": "Nexos (প্রকল্প কী)", "admBackendAbo": "Gemini সাবস্ক্রিপশন (leo/neo)", "admBackendAboOff": "Gemini সাবস্ক্রিপশন (leo/neo) – শুধু নিজস্ব অ্যাকাউন্ট", "admModelSel": "মডেল", "admModelAllNexos": "সকল Nexos মডেল", "admModelAllAbo": "সাবস্ক্রিপশনের সকল Gemini মডেল", "admModelAll": "সকল মডেল", "admAboHint": "Gemini সাবস্ক্রিপশন GitHub রানারে agy-এর মাধ্যমে চলে (প্রোফাইল leo, neo)। উত্তর আসতে ১–৩ মিনিট বেশি সময় লাগে।", "stAboActive": "%s পর্যন্ত সক্রিয় · agy-এর মাধ্যমে Gemini সাবস্ক্রিপশন (leo/neo)", "gripLabel": "%s সরান, ক্রম %n", "prioMoved": "%s এখন %t-এর মধ্যে %n নম্বর অবস্থানে।", "answersNow": "উত্তর দেয়", "secModel": "মডেল", "srcLocal": "স্থানীয় AI CLI", "srcProject": "প্রকল্প কোটা", "srcByok": "নিজস্ব কী", "prioTop": "%s এখন ১ নম্বর অবস্থানে আছে এবং উত্তর দেবে।", "prioTopWait": "%s এখন ১ নম্বর অবস্থানে আছে।", "prioAlready": "%s ইতিমধ্যেই ১ নম্বর অবস্থানে আছে।", "prioUnhealthy": "%s এখন ব্যবহারযোগ্য নয় (%r)। ক্রম অপরিবর্তিত থাকবে; এখানে তা যাচাই বা সেট আপ করা যাবে।", "icoPromote": "ক্লিক: ১ নম্বরে নিন", "cliActive": "সক্রিয় CLI", "cliFallback": "কোটা শেষ হলে বা CLI-তে পৌঁছানো না গেলে বিকল্প ব্যবহার করুন", "cliFallbackNone": "– বিকল্প নেই –", "cliFallbackN": "বিকল্প CLI %s", "cliFbShort": "বিকল্প %s", "cliDefaultModel": "ডিফল্ট মডেল", "cliChecking": "সব CLI যাচাই করা হচ্ছে …", "cliFoundN": "%nটি CLI পাওয়া গেছে।", "cliFound1": "১টি CLI পাওয়া গেছে।", "st_healthy": "প্রস্তুত", "st_unauthenticated": "সাইন ইন করা নেই", "st_error": "ত্রুটি", "st_quota": "কোটা শেষ", "st_unreachable": "ইনস্টল করা নেই", "st_untested": "যাচাই করা হয়নি", "kind_quota": "কোটা শেষ", "kind_auth": "সাইন ইন করা নেই", "kind_unavailable": "পৌঁছানো যাচ্ছে না", "kind_timeout": "সময় শেষ", "kind_error": "ত্রুটি", "answeredInstead": "%s-এর পরিবর্তে: %r", "fallbackNow": "%s: %r – %t উত্তর দিচ্ছে …", "fbAdmTitle": "প্রাপ্ত প্রতিক্রিয়া", "fbAdmLead": "পাঠকদের প্রতিবেদন। পর্যালোচনা এজেন্ট ত্রুটি ও নোটগুলোকে পর্যবেক্ষণ হিসেবে যাচাই করে; এখানে আপনি অবস্থা নির্ধারণ করতে এবং প্রতিবেদককে উত্তর দিতে পারেন।", "fbAdmNone": "কোনো খোলা আইটেম নেই।", "fbAdmBtn": "প্রতিক্রিয়া পর্যালোচনা", "fbAdmNew": "%s নতুন", "fbAdmStatus": "অবস্থা", "fbAdmNote": "উত্তর (প্রতিবেদক “আমার প্রতিবেদন”-এ দেখতে পাবেন)", "fbAdmDel": "মুছুন", "fbAdmShowOpen": "খোলা", "fbAdmShowAll": "সব", "fbAdmSwitch": "ওয়েবসাইটের মাধ্যমে প্রতিবেদন", "fbAdmOpen": "প্রতিবেদন অনুমোদিত", "fbAdmAnon": "সাইন ইন ছাড়াও", "fbAdmSwitchHint": "সকল দর্শনার্থীর জন্য তাৎক্ষণিকভাবে কার্যকর (Firestore নিয়ম)। স্প্যাম এলে বন্ধ করুন।", "fbAdmContact": "উত্তর চাওয়া হয়েছে যে ঠিকানায়", "fbAdmFinding": "পর্যবেক্ষণ", "fbAdmSaved": "সংরক্ষিত।", "fbKonto": "অ্যাকাউন্ট", "fbAnon": "সাইন ইন ছাড়া", "fbSt_neu": "নতুন", "fbSt_in_pruefung": "পর্যালোচনাধীন", "fbSt_erledigt": "সম্পন্ন", "fbSt_verworfen": "বাতিল", "fbArt_hinweis": "নোট", "fbArt_fehler": "ত্রুটি", "fbArt_wunsch": "পরামর্শ", "admAbos": "Gemini সাবস্ক্রিপশন", "admEndpoints": "API এন্ডপয়েন্ট", "admEdit": "সম্পাদনা", "cancel": "বাতিল", "admErrNoSelection": "অন্তত একটি সাবস্ক্রিপশন বা এন্ডপয়েন্ট প্রয়োজন।", "admErrRules": "অনুমোদন সংরক্ষিত হয়নি: Firestore লেখা প্রত্যাখ্যান করেছে (%s)। firestore.rules-এর নিয়মগুলো কি স্থাপন করা হয়েছে?", "authLoading": "সাইন ইন প্রস্তুত করা হচ্ছে …", "authTimeout": "সাইন ইন লোড করা যায়নি (১৫ সেকেন্ড পর সময় শেষ)।", "authRetry": "আবার চেষ্টা করুন", "errPopupBlocked": "পপ-আপ অবরুদ্ধ – এই সাইটের জন্য পপ-আপ অনুমোদন করে আবার চেষ্টা করুন।", "errAccountExistsProvider": "এই ইমেইল ঠিকানাটি ইতিমধ্যেই %p-এর সাথে নিবন্ধিত। প্রথমে %p দিয়ে সাইন ইন করুন; এরপর %a স্বয়ংক্রিয়ভাবে যুক্ত হবে।", "errAccountExistsAny": "এই ইমেইল ঠিকানাটি ইতিমধ্যেই আপনার পূর্বে ব্যবহৃত সরবরাহকারীর সাথে নিবন্ধিত। প্রথমে সেই সরবরাহকারী দিয়ে সাইন ইন করুন; এরপর %a স্বয়ংক্রিয়ভাবে যুক্ত হবে।", "linkedToast": "%s আপনার অ্যাকাউন্টের সাথে যুক্ত হয়েছে।"},
    ja: {"signIn": "ログイン", "account": "アカウント", "close": "閉じる", "heroTitle": "AI と仕様を議論する", "heroLead": "関連性を質問し、依存関係を確認し、改善案を提案できます — テキストのすぐ隣で。", "reqView": "申請状況を見る", "reqAgain": "再申請する", "reqUpdate": "理由を保存", "reqUpdated": "理由を保存しました。", "icoKeyOk": "自分のキーは正常です", "icoKeyBad": "自分のキーが拒否されました", "icoGiftOpen": "プロジェクト枠が承認されました", "icoGiftPending": "プロジェクト枠を申請中です", "icoGiftBad": "プロジェクト枠が却下または期限切れです", "icoLocalOk": "ローカル AI が利用可能です", "icoLocalBad": "ローカル AI は利用できません", "noAccessHint": "AI アクセスがありません。ここで設定できます。", "answeredBy": "回答元", "icoKeyPart": "一部の自分のキーが拒否されました", "localProbe": "ローカルを確認", "localFoundAway": "%s にローカルサーバーが見つかりました。", "localOpen": "そちらでページを開く", "localNotFound": "%s で応答するローカルサーバーがありません。", "secByok": "自分のキー（BYOK）", "storeLocal": "このサイトのブラウザーストレージに保存", "storeSession": "このセッションのみ保存", "stNoKeys": "自分のキーはまだありません。", "secLocal": "ローカル AI CLI（localhost）", "localNoServer": "ローカルサーバーに接続できません。_src/serve.py を起動してください。", "localOnlyLocal": "_src/serve.py 経由でローカル実行している場合のみ利用できます。", "back": "戻る", "tabStatus": "状態", "tabAdd": "BYOK を追加", "stSources": "議論に使う AI アクセス", "stKeyFailed": "直近で拒否", "stWorks": "正常", "stSignedVia": "%s でログイン中", "stNoSources": "アクセスがまだありません。自分のキーを追加するか、プロジェクト枠を申請してください。", "stLocalTitle": "ローカル AI", "stProjExpired": "プロジェクト枠は %s に期限切れになりました", "hdrOk": "AI アクセスは正常です", "hdrPartial": "AI アクセスは一部利用可能です", "hdrNone": "利用可能な AI アクセスがありません", "appleSetup": "Apple でのログインはまだ設定されていません。", "stProjActive": "%s まで有効", "stProjNone": "未申請", "dlgTitle": "AI アクセス", "tabByok": "BYOK", "tabQuota": "枠を申請", "stDiscuss": "議論", "stBackend": "バックエンド操作", "stBackendHint": "解説の生成、プロンプト実行", "stAccount": "ログイン", "stGithub": "GitHub（キュレーション、フィードバック）", "stNone": "未接続", "stSignedOut": "未ログイン", "stViaAction": "運営者の GitHub Action 経由", "stGhOn": "トークン保存済み", "stGhLater": "レビューパッケージ送信時に接続されます", "stProjUntil": "%s までのプロジェクト枠", "stProjPending": "プロジェクト枠を申請中", "recheck": "確認", "hdrKi": "AI", "stViaMail": "メールリンク", "stLocal": "ローカル CLI", "apple": "Apple で続行", "admBilling": "課金", "admBillVia": "プロジェクト枠の経路", "admAcc1": "アカウント 1", "admAcc2": "アカウント 2", "admAcc12": "アカウント 1、必要に応じアカウント 2", "admOpenai": "OpenAI モデルを提供", "admName": "名前", "admSave": "保存", "admBillHint": "次のリクエストから適用されます（最大 30 秒以内）。", "projDenied": "プロジェクト枠の有効な承認がありません。", "admD90": "90 日", "admD30": "30 日", "admD7": "1 週間", "admD1": "1 日", "admExpired": "期限切れ %s", "admUntil": "%s まで", "admDuration": "有効期間", "projLabel": "プロジェクト枠 · Nexos", "reqExpired": "承認は %s に期限切れになりました。", "github": "GitHub で続行", "reqLink": "自分のキーがありませんか？ プロジェクト枠を申請", "reqTitle": "プロジェクト枠を申請", "reqLead": "自分のキーがない場合は、一定期間のプロジェクト枠の有効化を運営者に申請できます。リクエストはプロジェクト経由で処理され、ブラウザーにキーは渡りません。", "reqReason": "利用目的", "reqReasonPh": "例：ECU の COM 要件をレビューしています。", "reqSend": "申請を送信", "reqPending": "%s の申請は承認待ちです。", "reqWithdraw": "申請を取り下げる", "reqRejected": "申請は却下されました。", "reqGranted": "%s まで有効です。", "reqSignIn": "承認を紐づけるためにログインしてください。", "reqDone": "申請を送信しました。", "grantedToast": "プロジェクト枠が有効になりました。", "viaProject": "プロジェクト枠", "adm": "管理", "admTitle": "プロジェクト枠の申請", "admNone": "未処理の申請はありません。", "admModel": "モデル（任意）", "admNote": "申請者へのメモ（任意）", "admGrant": "承認", "admReject": "却下", "admGrants": "有効化済み", "admRevoke": "取り消す", "admRevokeHint": "即時反映：サービスはリクエストごとに承認を確認します。", "admDone": "保存しました。", "provPick": "どのプロバイダーのキーですか？", "orSignIn": "またはログイン", "signInRequired": "追加でログイン", "optSignIn": "任意：アカウントでログイン", "welcomeByok": "次に、AI プロバイダーの自分の API キーを接続します。", "headerConnect": "AI を接続", "geminiNote": "無料枠では、Google が製品改善のために入力を使用する場合があります。機密内容には課金有効なキーを使用してください。", "byokLead": "AI プロバイダーの自分の API キーを使用します。利用料金はプロバイダーから直接請求されます。", "b1t": "自分のキー", "b1": "キーはこのブラウザー内に留まり、プロバイダーに直接送信されます。当サイトには送られません。", "b2t": "自分のコスト", "b2": "プロバイダーでの利用分のみ支払います。Gemini には制限付きの無料枠があります。", "b3t": "効果的", "b3": "良い提案はワンクリックでキュレーターに届きます。", "google": "Google で続行", "orMail": "またはメールリンクで", "mailPh": "name@example.com", "sendLink": "リンクを送信", "fine": "パスワード不要です。ログインのためにメールアドレスのみ保存します。", "localSkip": "ログインせずに続行", "sentTitle": "受信トレイを確認してください", "sentLead": "%s にログインリンクを送信しました。クリックするとログイン状態でこのページに戻ります。", "otherDevice": "別の端末でメールを開きましたか？", "pasteLead": "メールのリンクをコピーしてここに貼り付けてください：", "pastePh": "https://…", "pasteGo": "ログイン", "resend": "再送信", "otherMail": "別のアドレスを使う", "noMail": "届きませんか？ 迷惑メールフォルダーも確認してください。", "resent": "リンクを再送信しました。", "confirmTitle": "あと少しです", "confirmLead": "リンクの送信先メールアドレスを確認してください。", "confirmGo": "確認", "welcome": "ようこそ、%s さん！", "welcomeAnon": "ようこそ！", "connectLead": "あと 1 ステップ：AI モデルを接続します。キーはこのブラウザー内に留まります。", "recommended": "推奨", "freeKey": "無料枠", "keyLabel": "API キー", "keyCreate": "キーを作成", "show": "表示", "hide": "非表示", "remember": "この端末に記憶する", "connect": "接続", "checking": "キーを確認中…", "keyOk": "接続完了 – %n 個のモデルが利用可能です。", "keyNoList": "キーを保存しました。このプロバイダーはモデル一覧を提供していないため、下にモデル ID を入力してください。", "keyBad": "プロバイダーがキーを拒否しました。", "keyNet": "現在プロバイダーに接続できません。", "local": "ローカル AI CLI", "localFound": "このコンピューターで見つかりました：", "useThis": "使用", "activeModel": "使用中のモデル", "modelId": "モデル ID", "providers": "接続済みプロバイダー", "addProvider": "別のプロバイダーを接続", "remove": "削除", "signOut": "ログアウト", "session": "セッション", "storeNote": "キーはこのサイトのブラウザーストレージに保存されます。共有コンピューターでは「記憶する」のチェックを外してください。", "viaKey": "自分のキー", "viaLocal": "ローカル", "chipSignIn": "ログインして AI と議論", "chipConnect": "AI モデルを接続", "gateSignIn": "AI と議論するにはログインしてください — 無料、Google またはメールリンク対応。", "gateKey": "AI との議論には、Google AI Studio、Anthropic、OpenAI などの自分の API キーが必要です。", "gateBtnSignIn": "ログイン", "gateBtnKey": "モデルを接続", "errMail": "有効なメールアドレスを入力してください。", "errDomain": "このアドレスはログインが許可されていません。", "errLink": "リンクの期限が切れているか、すでに使用されています。新しいリンクを送信してください。", "errNet": "接続できません。しばらくしてからもう一度お試しください。", "errOff": "このログイン方法はまだ有効になっていません。", "errGeneric": "エラーが発生しました：%s", "signedIn": "%s としてログインしました。", "signedOut": "ログアウトしました。", "issueClip": "提案が長いためクリップボードにコピーしました — 開いた GitHub フォームに貼り付けてください。", "issueOpened": "GitHub フォームを開きました。「Submit new issue」でキュレーターに送信されます。", "pasteHere": "<!-- クリップボードの内容をここに貼り付けてください -->", "prioUp": "優先度を上げる", "prioDown": "優先度を下げる", "prioHint": "順序＝優先度：利用可能な最上位のアクセスが回答します。ハンドルをドラッグするか矢印キーで移動してください。", "admBtn": "管理", "viaLocalhost": "%s 経由", "keyFirst": "先に API キーを入力してください。Enter キーで %s に接続します。", "epLabel": "その他のエンドポイント（OpenAI 互換）", "epHint": "ベース URL を入力して Enter を押してください。ブラウザーからのリクエスト（CORS）を許可する必要があります。", "epBad": "https:// のアドレスを入力してください（http:// は localhost または 127.0.0.1 のみ）。", "epCors": "%s に接続できないか、ブラウザーからのリクエスト（CORS）が許可されていません。このサイトからのリクエストを受け入れる必要があります。", "epNoJson": "%s から JSON 応答が返りませんでした。ベース URL は正しいですか（通常は末尾に /v1）？", "epTag": "独自エンドポイント", "pvLocalOnly": "ローカルプレビューは _src/serve.py でのみ動作します。自分のキーを使うモデルを選択してください。", "pvNotJson": "サーバーから JSON 応答が返りませんでした。", "pvEmpty": "モデルからテキストが返されませんでした。", "pvNoModels": "利用可能な AI モデルがありません", "admActing": "管理アカウント：%s", "admActingHint": "決定はこのログインで記録されます。他の管理者も同じ申請を閲覧できます。", "admSelf": "（自分）", "admReqBy": "申請者", "admGrantedBy": "%s が承認", "admGrantedBySelf": "自分が承認", "doclistTitle": "公式ドキュメント一覧 – 管理者承認", "doclistPublished": "公開済みハッシュ：%s", "doclistNotPublished": "未公開", "doclistPending": "承認待ち", "doclistStale": "期限切れ・再承認が必要", "doclistApproved": "%s に承認済み", "doclistApprove": "公式ドキュメント一覧を承認", "doclistApproving": "公式ドキュメント一覧を承認中 …", "doclistScopeMissing": "データ不足：dashboard.json のドキュメント一覧範囲", "doclistLoadFailed": "承認状態を読み込めませんでした", "aboLabel": "プロジェクト枠 · Gemini サブスクリプション", "aboSending": "ジョブを送信中 …", "aboWait": "ランナーを待機中 … %s", "aboWaitBusy": "ランナーを待機中 – 別のジョブを処理しています … %s", "aboWaitStart": "ランナーを待機中 – 起動しています（約 1〜2 分） … %s", "aboWaitFailed": "ランナーを待機中 – 起動に失敗しました（GitHub HTTP %d） … %s", "aboWaitNone": "ランナーを待機中 – 自動起動が設定されていません … %s", "aboThinking": "モデルが思考中 … %s", "aboErrExhausted": "両方のプロファイル（leo, neo）で Gemini サブスクリプションの上限に達しました。約 %s 後に再開します。", "aboErrLogin": "ランナー（leo, neo）で Gemini サブスクリプションにログインしていません。運営者が再ログインする必要があります。", "aboErrNoRunner": "ランナーから応答がありませんでした。6 分後にジョブを終了しました。後でもう一度お試しください。", "aboErrTimeout": "12 分以内に Gemini サブスクリプションから応答がありませんでした。ジョブを中止しました。", "aboErrDenied": "モデルが禁止されたツールを使用しようとしたため回答できませんでした。質問を言い換えてお試しください。", "aboErrModel": "このモデルは Gemini サブスクリプションで許可されていないか、agy で提供されていません。", "aboOnlyOwn": "Gemini サブスクリプションは運営者自身のアカウント専用です。", "aboErrGrant": "Gemini サブスクリプションの有効な承認がありません。", "aboErrTooLarge": "プロンプトが長すぎます（Gemini サブスクリプションの上限は約 120 KB）。", "aboErrOff": "サービスに Gemini サブスクリプションがまだ設定されていません。", "aboErrKey": "サービスとランナーのキー（ABO_RELAY_KEY）が一致しません。運営者が揃える必要があります。", "aboErrCancelled": "ジョブを中止しました。", "aboErrOther": "Gemini サブスクリプション：エラー %s。", "admBackend": "バックエンド", "admBackendNexos": "Nexos（プロジェクトキー）", "admBackendAbo": "Gemini サブスクリプション（leo/neo）", "admBackendAboOff": "Gemini サブスクリプション（leo/neo）– 自分のアカウントのみ", "admModelSel": "モデル", "admModelAllNexos": "すべての Nexos モデル", "admModelAllAbo": "サブスクリプションのすべての Gemini モデル", "admModelAll": "すべてのモデル", "admAboHint": "Gemini サブスクリプションは GitHub ランナー上の agy（プロファイル leo, neo）で動作します。回答に 1〜3 分長くかかります。", "stAboActive": "%s まで有効 · agy 経由の Gemini サブスクリプション（leo/neo）", "gripLabel": "%s を移動、順位 %n", "prioMoved": "%s は %t 件中 %n 位になりました。", "answersNow": "回答中", "secModel": "モデル", "srcLocal": "ローカル AI CLI", "srcProject": "プロジェクト枠", "srcByok": "自分のキー", "prioTop": "%s は 1 位になり回答します。", "prioTopWait": "%s は 1 位になりました。", "prioAlready": "%s はすでに 1 位です。", "prioUnhealthy": "%s は現在利用できません（%r）。順序は維持されます。ここで確認または設定できます。", "icoPromote": "クリック：1 位にする", "cliActive": "使用する CLI", "cliFallback": "上限到達または CLI 未接続時のフォールバック", "cliFallbackNone": "– フォールバックなし –", "cliFallbackN": "フォールバック CLI %s", "cliFbShort": "フォールバック %s", "cliDefaultModel": "既定モデル", "cliChecking": "すべての CLI を確認中 …", "cliFoundN": "%n 件の CLI が見つかりました。", "cliFound1": "1 件の CLI が見つかりました。", "st_healthy": "準備完了", "st_unauthenticated": "未ログイン", "st_error": "エラー", "st_quota": "上限到達", "st_unreachable": "未インストール", "st_untested": "未確認", "kind_quota": "上限到達", "kind_auth": "未ログイン", "kind_unavailable": "接続不可", "kind_timeout": "タイムアウト", "kind_error": "エラー", "answeredInstead": "%s の代わり：%r", "fallbackNow": "%s：%r – %t が回答中 …", "fbAdmTitle": "受信フィードバック", "fbAdmLead": "読者からの報告です。エラーやメモはレビューエージェントも所見として確認します。ここで状態を設定し、報告者へ返信できます。", "fbAdmNone": "未処理はありません。", "fbAdmBtn": "フィードバックを確認", "fbAdmNew": "%s 件の新規", "fbAdmStatus": "状態", "fbAdmNote": "返信（報告者は「自分の報告」で確認できます）", "fbAdmDel": "削除", "fbAdmShowOpen": "未処理", "fbAdmShowAll": "すべて", "fbAdmSwitch": "サイトからの報告", "fbAdmOpen": "報告を許可", "fbAdmAnon": "ログインなしでも許可", "fbAdmSwitchHint": "すべての訪問者に即時反映されます（Firestore ルール）。スパムが来たらオフにしてください。", "fbAdmContact": "返信希望先", "fbAdmFinding": "所見", "fbAdmSaved": "保存しました。", "fbKonto": "アカウント", "fbAnon": "未ログイン", "fbSt_neu": "新規", "fbSt_in_pruefung": "確認中", "fbSt_erledigt": "完了", "fbSt_verworfen": "却下", "fbArt_hinweis": "メモ", "fbArt_fehler": "エラー", "fbArt_wunsch": "要望", "admAbos": "Gemini サブスクリプション", "admEndpoints": "API エンドポイント", "admEdit": "編集", "cancel": "キャンセル", "admErrNoSelection": "サブスクリプションまたはエンドポイントを 1 つ以上選択してください。", "admErrRules": "承認を保存できませんでした：Firestore が書き込みを拒否しました（%s）。firestore.rules のルールはデプロイされていますか？", "authLoading": "ログインを準備中 …", "authTimeout": "ログインを読み込めませんでした（15 秒でタイムアウト）。", "authRetry": "再試行", "errPopupBlocked": "ポップアップがブロックされました — このサイトのポップアップを許可して再試行してください。", "errAccountExistsProvider": "このメールアドレスはすでに %p で登録されています。先に %p でログインすると、%a が自動的に連携されます。", "errAccountExistsAny": "このメールアドレスは以前に使用したプロバイダーで登録されています。先にそのプロバイダーでログインすると、%a が自動的に連携されます。", "linkedToast": "%s をアカウントに連携しました。"},
    he: {"signIn": "התחברות", "account": "חשבון", "close": "סגירה", "heroTitle": "דיון במפרט עם בינה מלאכותית", "heroLead": "שאלו על קשרים, בדקו תלויות והציעו שיפורים – ממש לצד הטקסט.", "reqView": "צפייה במצב הבקשה", "reqAgain": "בקשה חוזרת", "reqUpdate": "שמירת הנימוק", "reqUpdated": "הנימוק נשמר.", "icoKeyOk": "המפתח האישי פעיל", "icoKeyBad": "המפתח האישי נדחה", "icoGiftOpen": "מכסת הפרויקט אושרה", "icoGiftPending": "מכסת הפרויקט התבקשה", "icoGiftBad": "מכסת הפרויקט נדחתה או פגה", "icoLocalOk": "בינה מלאכותית מקומית זמינה", "icoLocalBad": "אין בינה מלאכותית מקומית זמינה", "noAccessHint": "אין גישה לבינה מלאכותית. להגדיר כאן.", "answeredBy": "תשובה מאת", "icoKeyPart": "חלק מהמפתחות האישיים נדחו", "localProbe": "בדיקה מקומית", "localFoundAway": "נמצא שרת מקומי בכתובת %s.", "localOpen": "פתיחת הדף שם", "localNotFound": "אין שרת מקומי שמגיב בכתובת %s.", "secByok": "מפתחות אישיים (BYOK)", "storeLocal": "נשמר באחסון הדפדפן של אתר זה", "storeSession": "נשמר להפעלה זו בלבד", "stNoKeys": "עדיין אין מפתח אישי.", "secLocal": "כלי CLI מקומיים (localhost)", "localNoServer": "לא ניתן להגיע לשרת מקומי. הפעילו את _src/serve.py.", "localOnlyLocal": "זמין רק כשהדף פועל מקומית דרך _src/serve.py.", "back": "חזרה", "tabStatus": "מצב", "tabAdd": "הוספת BYOK", "stSources": "הגישה שלך לבינה מלאכותית לדיונים", "stKeyFailed": "נדחה לאחרונה", "stWorks": "פעיל", "stSignedVia": "מחובר באמצעות %s", "stNoSources": "עדיין אין גישה. הוסיפו מפתח אישי או בקשו מכסה.", "stLocalTitle": "בינה מלאכותית מקומית", "stProjExpired": "מכסת הפרויקט פגה בתאריך %s", "hdrOk": "גישת AI פעילה", "hdrPartial": "גישת AI זמינה חלקית", "hdrNone": "אין גישת AI פעילה", "appleSetup": "התחברות עם Apple טרם הוגדרה.", "stProjActive": "פעיל עד %s", "stProjNone": "לא התבקשה", "dlgTitle": "גישת ה-AI שלך", "tabByok": "BYOK", "tabQuota": "בקשת מכסה", "stDiscuss": "דיונים", "stBackend": "פעולות שרת", "stBackendHint": "יצירת פרשנות, הרצת פרומפטים", "stAccount": "התחברות", "stGithub": "GitHub (אוצרות, משוב)", "stNone": "לא מחובר", "stSignedOut": "לא מחובר", "stViaAction": "באמצעות GitHub Action של המפעיל", "stGhOn": "האסימון שמור", "stGhLater": "יתחבר בעת שליחת חבילת הסקירה", "stProjUntil": "מכסת פרויקט עד %s", "stProjPending": "מכסת פרויקט התבקשה", "recheck": "בדיקה", "hdrKi": "AI", "stViaMail": "קישור בדוא״ל", "stLocal": "CLI מקומי", "apple": "המשך עם Apple", "admBilling": "חיוב", "admBillVia": "מכסת הפרויקט פועלת דרך", "admAcc1": "חשבון 1", "admAcc2": "חשבון 2", "admAcc12": "חשבון 1, חשבון 2 בעת הצורך", "admOpenai": "הצעת מודלים של OpenAI", "admName": "שם", "admSave": "שמירה", "admBillHint": "תקף מהבקשה הבאה (תוך 30 שניות לכל היותר).", "projDenied": "אין הרשאה תקפה למכסת הפרויקט.", "admD90": "90 ימים", "admD30": "30 ימים", "admD7": "שבוע אחד", "admD1": "יום אחד", "admExpired": "פג %s", "admUntil": "עד %s", "admDuration": "הפעלה למשך", "projLabel": "מכסת פרויקט · Nexos", "reqExpired": "ההרשאה שלך פגה בתאריך %s.", "github": "המשך עם GitHub", "reqLink": "אין מפתח אישי? בקשת מכסת פרויקט", "reqTitle": "בקשת מכסת פרויקט", "reqLead": "אין לך מפתח אישי? ניתן לבקש מהמפעיל להפעיל עבורך מכסת פרויקט לתקופה מוגבלת. הבקשות יעברו דרך הפרויקט; הדפדפן שלך לעולם אינו רואה מפתח.", "reqReason": "למה זה נדרש לך?", "reqReasonPh": "לדוגמה: אני סוקר את דרישות ה-COM עבור בקר ה-ECU שלנו.", "reqSend": "שליחת בקשה", "reqPending": "הבקשה שלך מתאריך %s ממתינה לאישור.", "reqWithdraw": "משיכת הבקשה", "reqRejected": "הבקשה שלך נדחתה.", "reqGranted": "פעיל עד %s.", "reqSignIn": "יש להתחבר כדי שניתן יהיה לשייך אליך את האישור.", "reqDone": "הבקשה נשלחה.", "grantedToast": "מכסת הפרויקט הופעלה.", "viaProject": "מכסת פרויקט", "adm": "ניהול", "admTitle": "בקשות למכסת פרויקט", "admNone": "אין בקשות פתוחות.", "admModel": "מודל (אופציונלי)", "admNote": "הערה למבקש (אופציונלי)", "admGrant": "הפעלה", "admReject": "דחייה", "admGrants": "מופעל", "admRevoke": "שלילה", "admRevokeHint": "תקף מיד: השירות בודק את ההרשאה בכל בקשה.", "admDone": "נשמר.", "provPick": "מאיזה ספק המפתח?", "orSignIn": "או התחברות", "signInRequired": "התחברות נוספת", "optSignIn": "אופציונלי: התחברות עם חשבון", "welcomeByok": "לאחר מכן תחבר את מפתח ה-API האישי שלך מספק AI.", "headerConnect": "חיבור AI", "geminiNote": "במסלול החינמי Google עשויה להשתמש בקלט שלך לשיפור מוצריה. לתוכן חסוי השתמשו במפתח עם חיוב פעיל.", "byokLead": "לשם כך יש להשתמש במפתח API אישי מספק AI. הספק מחייב אותך ישירות על השימוש.", "b1t": "המפתח שלך", "b1": "הוא נשאר בדפדפן הזה ונשלח רק ישירות לספק, לעולם לא אלינו.", "b2t": "העלויות שלך", "b2": "משלמים רק על מה שצורכים אצל הספק. ל-Gemini יש מסלול חינמי מוגבל.", "b3t": "יעיל", "b3": "הצעות טובות מגיעות לאוצרים בלחיצה אחת.", "google": "המשך עם Google", "orMail": "או עם קישור בדוא״ל", "mailPh": "name@example.com", "sendLink": "שליחת קישור", "fine": "אין צורך בסיסמה. להתחברות אנו שומרים רק את כתובת הדוא״ל שלך.", "localSkip": "המשך ללא התחברות", "sentTitle": "בדקו את תיבת הדואר", "sentLead": "שלחנו קישור התחברות אל %s. לחצו עליו – תחזרו לכאן מחוברים.", "otherDevice": "פתחתם את הדוא״ל במכשיר אחר?", "pasteLead": "העתיקו את הקישור מהדוא״ל והדביקו כאן:", "pastePh": "https://…", "pasteGo": "התחברות", "resend": "שליחה מחדש", "otherMail": "כתובת אחרת", "noMail": "לא הגיע דבר? בדקו גם בתיקיית הספאם.", "resent": "הקישור נשלח מחדש.", "confirmTitle": "כמעט סיימנו", "confirmLead": "אנא אשרו את כתובת הדוא״ל שאליה נשלח הקישור.", "confirmGo": "אישור", "welcome": "ברוך הבא, %s!", "welcomeAnon": "ברוך הבא!", "connectLead": "עוד צעד אחד: חברו מודל AI. המפתח שלך נשאר בדפדפן זה.", "recommended": "מומלץ", "freeKey": "מסלול חינמי", "keyLabel": "מפתח API", "keyCreate": "יצירת מפתח", "show": "הצגה", "hide": "הסתרה", "remember": "זכור במכשיר זה", "connect": "חיבור", "checking": "בודק מפתח…", "keyOk": "מחובר – %n מודלים זמינים.", "keyNoList": "המפתח נשמר. ספק זה אינו מציג רשימת מודלים; הזינו את מזהה המודל למטה.", "keyBad": "הספק דחה את המפתח.", "keyNet": "הספק אינו זמין כרגע.", "local": "כלי CLI מקומיים", "localFound": "נמצא במחשב זה:", "useThis": "שימוש", "activeModel": "מודל פעיל", "modelId": "מזהה מודל", "providers": "ספקים מחוברים", "addProvider": "חיבור ספק נוסף", "remove": "הסרה", "signOut": "התנתקות", "session": "הפעלה", "storeNote": "המפתחות נשמרים באחסון הדפדפן של אתר זה. במחשבים משותפים בטלו את הסימון „זכור“.", "viaKey": "מפתח אישי", "viaLocal": "מקומי", "chipSignIn": "התחברות לדיון AI", "chipConnect": "חיבור מודל AI", "gateSignIn": "התחברו בקצרה כדי לדון עם ה-AI – בחינם, עם Google או בקישור בדוא״ל.", "gateKey": "לדיון עם ה-AI נדרש מפתח API אישי, למשל מ-Google AI Studio, Anthropic או OpenAI.", "gateBtnSignIn": "התחברות", "gateBtnKey": "חיבור מודל", "errMail": "אנא הזינו כתובת דוא״ל תקינה.", "errDomain": "כתובת זו טרם אושרה להתחברות.", "errLink": "פג תוקף הקישור או שהוא כבר נוצל. פשוט בקשו קישור חדש.", "errNet": "אין חיבור. אנא נסו שוב בעוד רגע.", "errOff": "שיטת התחברות זו טרם הופעלה.", "errGeneric": "הפעולה נכשלה: %s", "signedIn": "מחובר בתור %s.", "signedOut": "התנתקת.", "issueClip": "ההצעה ארוכה והועתקה ללוח – הדביקו אותה בטופס GitHub שנפתח.", "issueOpened": "טופס GitHub נפתח. לחיצה על „Submit new issue“ תשלח את ההצעה לאוצרים.", "pasteHere": "<!-- הדביקו כאן את התוכן מהלוח -->", "prioUp": "העלאת עדיפות", "prioDown": "הורדת עדיפות", "prioHint": "סדר = עדיפות: הגישה העליונה הזמינה תשיב. גררו בידית או הזיזו עם מקשי החצים.", "admBtn": "ניהול", "viaLocalhost": "דרך %s", "keyFirst": "הזינו קודם את מפתח ה-API. לחיצה על Enter תחבר אל %s.", "epLabel": "נקודת קצה נוספת (תואמת OpenAI)", "epHint": "הזינו את כתובת הבסיס ולחצו Enter. נקודת הקצה חייבת לאפשר בקשות מהדפדפן (CORS).", "epBad": "אנא הזינו כתובת https:// (http:// מותר רק עבור localhost או 127.0.0.1).", "epCors": "%s אינה זמינה או שאינה מאפשרת בקשות מהדפדפן (CORS). נקודת הקצה חייבת לאפשר בקשות מאתר זה.", "epNoJson": "%s לא החזירה תשובת JSON. האם כתובת הבסיס נכונה (בדרך כלל מסתיימת ב-/v1)?", "epTag": "נקודת קצה אישית", "pvLocalOnly": "התצוגה המקומית פועלת רק עם _src/serve.py. בחרו מודל עם מפתח אישי.", "pvNotJson": "השרת לא החזיר תשובת JSON.", "pvEmpty": "המודל לא החזיר טקסט.", "pvNoModels": "אין מודל AI זמין", "admActing": "ניהול בתור: %s", "admActingHint": "ההחלטות נשמרות תחת התחברות זו. מנהלים אחרים רואים את אותן הבקשות.", "admSelf": "(אתה עצמך)", "admReqBy": "התבקש על ידי", "admGrantedBy": "אושר על ידי %s", "admGrantedBySelf": "אושר על ידך", "doclistTitle": "רשימת מסמכים רשמית – אישור מנהל", "doclistPublished": "גיבוב מפורסם: %s", "doclistNotPublished": "טרם פורסם", "doclistPending": "ממתין לאישור", "doclistStale": "מיושן, יש לאשר מחדש", "doclistApproved": "אושר בתאריך %s", "doclistApprove": "אישור רשימת המסמכים הרשמית", "doclistApproving": "מאשר את רשימת המסמכים הרשמית …", "doclistScopeMissing": "נתונים חסרים: היקף רשימת המסמכים ב-dashboard.json", "doclistLoadFailed": "לא ניתן היה לטעון את מצב האישור", "aboLabel": "מכסת פרויקט · מנוי Gemini", "aboSending": "שולח משימה …", "aboWait": "ממתין לרץ … %s", "aboWaitBusy": "ממתין לרץ – הוא משיב כעת למשימה אחרת … %s", "aboWaitStart": "ממתין לרץ – הוא מופעל כעת (כ-1–2 דקות) … %s", "aboWaitFailed": "ממתין לרץ – ההפעלה נכשלה (GitHub HTTP %d) … %s", "aboWaitNone": "ממתין לרץ – לא הוגדרה הפעלה אוטומטית … %s", "aboThinking": "המודל חושב … %s", "aboErrExhausted": "מנוי Gemini מוצה בשני הפרופילים (leo, neo). יהיה זמין שוב בעוד כ-%s.", "aboErrLogin": "מנוי Gemini אינו מחובר על הרץ (leo, neo). על המפעיל לחדש את ההתחברות.", "aboErrNoRunner": "אף רץ לא הגיב; המשימה הסתיימה לאחר 6 דקות. אנא נסו שוב מאוחר יותר.", "aboErrTimeout": "לא התקבלה תשובה ממנוי Gemini תוך 12 דקות. המשימה בוטלה.", "aboErrDenied": "המודל ניסה להשתמש בכלי חסום ולא החזיר תשובה. אנא נסחו מחדש את השאלה.", "aboErrModel": "מודל זה אינו מורשה למנוי Gemini או אינו מוצע על ידי agy.", "aboOnlyOwn": "מנוי Gemini מיועד לחשבונות הפרטיים של המפעיל בלבד.", "aboErrGrant": "אין הרשאה תקפה למנוי Gemini.", "aboErrTooLarge": "הפרומפט ארוך מדי למנוי Gemini (לכל היותר כ-120 KB).", "aboErrOff": "מנוי Gemini טרם הוגדר בשירות.", "aboErrKey": "השירות והרץ משתמשים במפתחות שונים (ABO_RELAY_KEY). על המפעיל להשוות ביניהם.", "aboErrCancelled": "המשימה בוטלה.", "aboErrOther": "מנוי Gemini: שגיאה %s.", "admBackend": "שרת אחורי", "admBackendNexos": "Nexos (מפתח פרויקט)", "admBackendAbo": "מנוי Gemini (leo/neo)", "admBackendAboOff": "מנוי Gemini (leo/neo) – לחשבונות פרטיים בלבד", "admModelSel": "מודל", "admModelAllNexos": "כל מודלי Nexos", "admModelAllAbo": "כל מודלי Gemini של המנוי", "admModelAll": "כל המודלים", "admAboHint": "מנוי Gemini פועל דרך agy על רץ GitHub (פרופילים leo, neo). תשובות אורכות 1–3 דקות יותר.", "stAboActive": "פעיל עד %s · מנוי Gemini דרך agy (leo/neo)", "gripLabel": "הזזת %s, דירוג %n", "prioMoved": "%s כעת בדירוג %n מתוך %t.", "answersNow": "משיב", "secModel": "מודל", "srcLocal": "כלי CLI מקומיים", "srcProject": "מכסת פרויקט", "srcByok": "מפתחות אישיים", "prioTop": "%s כעת בדירוג 1 ומשיב.", "prioTopWait": "%s כעת בדירוג 1.", "prioAlready": "%s כבר בדירוג 1.", "prioUnhealthy": "%s אינו זמין כרגע (%r). הסדר נשמר; ניתן לבדוק או להגדיר כאן.", "icoPromote": "לחיצה: קידום לדירוג 1", "cliActive": "CLI פעיל", "cliFallback": "מעבר לגיבוי כשהמכסה נגמרת או ה-CLI אינו זמין", "cliFallbackNone": "– ללא גיבוי –", "cliFallbackN": "CLI גיבוי %s", "cliFbShort": "גיבוי %s", "cliDefaultModel": "מודל ברירת מחדל", "cliChecking": "בודק את כל כלי ה-CLI …", "cliFoundN": "נמצאו %n כלי CLI.", "cliFound1": "נמצא כלי CLI אחד.", "st_healthy": "מוכן", "st_unauthenticated": "לא מחובר", "st_error": "שגיאה", "st_quota": "המכסה נגמרה", "st_unreachable": "לא מותקן", "st_untested": "לא נבדק", "kind_quota": "המכסה נגמרה", "kind_auth": "לא מחובר", "kind_unavailable": "אינו זמין", "kind_timeout": "תם הזמן הקצוב", "kind_error": "שגיאה", "answeredInstead": "במקום %s: %r", "fallbackNow": "%s: %r – %t משיב …", "fbAdmTitle": "משוב שהתקבל", "fbAdmLead": "דיווחים מקוראים. סוכן הבדיקה בוחן גם שגיאות והערות כממצאים; כאן קובעים את המצב וניתן להשיב למדווח.", "fbAdmNone": "אין פריטים פתוחים.", "fbAdmBtn": "סקירת משוב", "fbAdmNew": "%s חדשים", "fbAdmStatus": "מצב", "fbAdmNote": "תשובה (המדווח רואה אותה תחת „הדיווחים שלי“)", "fbAdmDel": "מחיקה", "fbAdmShowOpen": "פתוח", "fbAdmShowAll": "הכול", "fbAdmSwitch": "דיווח דרך האתר", "fbAdmOpen": "דיווח מותר", "fbAdmAnon": "גם ללא התחברות", "fbAdmSwitchHint": "תקף מיד לכל המבקרים (כללי Firestore). יש לכבות אם מגיע ספאם.", "fbAdmContact": "התבקשה תשובה אל", "fbAdmFinding": "ממצא", "fbAdmSaved": "נשמר.", "fbKonto": "חשבון", "fbAnon": "ללא התחברות", "fbSt_neu": "חדש", "fbSt_in_pruefung": "בבדיקה", "fbSt_erledigt": "הושלם", "fbSt_verworfen": "נדחה", "fbArt_hinweis": "הערה", "fbArt_fehler": "שגיאה", "fbArt_wunsch": "הצעה", "admAbos": "מנויי Gemini", "admEndpoints": "נקודות קצה API", "admEdit": "עריכה", "cancel": "ביטול", "admErrNoSelection": "נדרש לפחות מנוי אחד או נקודת קצה אחת.", "admErrRules": "ההרשאה לא נשמרה: Firestore דחה את הכתיבה (%s). האם כללי Firestore מתוך firestore.rules פרוסים?", "authLoading": "מכין התחברות …", "authTimeout": "לא ניתן היה לטעון את ההתחברות (תם הזמן לאחר 15 שניות).", "authRetry": "ניסיון חוזר", "errPopupBlocked": "חלון קופץ נחסם – אנא אפשרו חלונות קופצים לאתר זה ונסו שוב.", "errAccountExistsProvider": "כתובת דוא״ל זו כבר רשומה עם %p. התחברו תחילה עם %p; לאחר מכן %a יקושר אוטומטית.", "errAccountExistsAny": "כתובת דוא״ל זו כבר רשומה עם הספק שבו השתמשתם קודם. התחברו תחילה עם אותו ספק; לאחר מכן %a יקושר אוטומטית.", "linkedToast": "%s קושר לחשבונך."}
};
// ------------------------------------------------------------- Kontext-Einträge (F-9, Konzept F 04.12.)
// Strukturierter KI-Kontext für alle Dialoge: context.items[] = {kind, label, text} in fester Rangfolge der Arten,
// innerhalb von context.budget (Vorgabe 12.000 Zeichen, hart höchstens 24.000, gemessen in Codepunkten wie clen).
// Ein Eintrag, der nicht mehr ganz passt, wird gekürzt (Rest ab 200 Zeichen) oder ausgelassen; der Prompt nennt
// beides. Ohne items bleiben requirement_text (4.000) und attached_items wie bisher. context.answer_lang setzt die
// Antwortsprache (Vorgabe Deutsch). Außen: AiAccess.planContextItems, contextLanguage, contextKindOrder.
var AI_CTX_KIND_ORDER = ["question", "version", "gap", "foreign", "document", "suggestion", "result", "history"];
var AI_CTX_BUDGET = 12000;
var AI_CTX_BUDGET_MAX = 24000;
var AI_CTX_MIN_CUT = 200;
var AI_CTX_LANGS = {
  de: "Deutsch", en: "Englisch", es: "Spanisch", pt: "Portugiesisch", fr: "Französisch", ru: "Russisch",
  ar: "Arabisch", hi: "Hindi", ko: "Koreanisch", zh: "Chinesisch", nl: "Niederländisch", id: "Indonesisch",
  bn: "Bengalisch", ja: "Japanisch", he: "Hebräisch"
};

function aiCtxLanguage(code) {
  var key = String(code || "").toLowerCase().split("-")[0];
  return Object.prototype.hasOwnProperty.call(AI_CTX_LANGS, key) ? AI_CTX_LANGS[key] : "Deutsch";
}

// Einträge mit Text in fester Rangfolge der Arten (unbekannte Arten danach), sonst in Eingabefolge.
function aiCtxOrder(items) {
  var rank = function (kind) { var at = AI_CTX_KIND_ORDER.indexOf(String(kind || "")); return at < 0 ? 99 : at; };
  return (Array.isArray(items) ? items : []).map(function (item, index) {
    return { item: item || {}, index: index };
  }).filter(function (row) { return String(row.item.text || "").trim() !== ""; }).sort(function (a, b) {
    return rank(a.item.kind) - rank(b.item.kind) || a.index - b.index;
  });
}

// Plan je Eintrag in Rangfolge: state included | cut | omitted, gesendete Zeichen (chars) und Text im Prompt (text).
// budget: Zeichen (Vorgabe 12.000, hart höchstens 24.000).
function aiCtxPlan(items, budget) {
  var left = Math.min(Math.floor(Number(budget) > 0 ? Number(budget) : AI_CTX_BUDGET), AI_CTX_BUDGET_MAX);
  var len = function (s) { return Array.from(String(s)).length; };
  return aiCtxOrder(items).map(function (row) {
    var head = "[" + String(row.item.label || row.item.kind || "") + "]\n", body = String(row.item.text).trim();
    var out = { item: row.item, index: row.index, state: "included", text: head + body, chars: len(head + body) };
    var room = left - len(head) - 1;
    if (out.chars > left) out.state = room >= AI_CTX_MIN_CUT ? "cut" : "omitted";
    if (out.state === "cut") out.text = head + Array.from(body).slice(0, room).join("") + "…";
    if (out.state === "omitted") out.text = "";
    out.chars = len(out.text);
    left -= out.chars;
    return out;
  });
}

// Zeile „Inhalt / Spezifikation / Guide“: die Einträge mit Vermerk der gekürzten und ausgelassenen, sonst fallback.
function aiCtxContent(context, fallback) {
  var items = context && context.items;
  if (!Array.isArray(items) || !items.length) return fallback;
  var plan = aiCtxPlan(items, context.budget);
  var names = function (state) {
    return plan.filter(function (p) { return p.state === state; }).map(function (p) { return String(p.item.label || p.item.kind || ""); });
  };
  var note = [["gekürzt", names("cut")], ["ausgelassen", names("omitted")]].filter(function (pair) { return pair[1].length; })
    .map(function (pair) { return pair[0] + ": " + pair[1].join(", "); }).join("; ");
  var text = plan.filter(function (p) { return p.state !== "omitted"; }).map(function (p) { return p.text; }).join("\n\n");
  return text + (note ? "\n[Kontext aus Platzgründen " + note + "]" : "");
}

// Weitere Elemente (attached_items) wie bisher, wortgleich mit ai_discuss._build_discuss_prompt.
function aiCtxAttached(context, recId) {
  var others = (context.attached_items || []).filter(function (it) {
    return it && typeof it === "object" && it.record_id && it.record_id !== recId;
  });
  if (!others.length) return [];
  var budget = 12000, len = function (s) { return Array.from(s).length; };
  var lines = ["- Weitere " + others.length + " Elemente im Fokus der Diskussion:"];
  for (var i = 0; i < others.length; i++) {
    var text = String(others[i].requirement_text || "").split(/\s+/).filter(Boolean).join(" ");
    var entry = "  * " + others[i].record_id + ": " + Array.from(text).slice(0, 900).join("");
    if (budget - len(entry) < 0) {
      lines.push("  * … weitere " + (others.length - (lines.length - 1)) + " Elemente aus Platzgründen nur mit ID: " +
        others.slice(lines.length - 1).map(function (o) { return String(o.record_id); }).join(", "));
      break;
    }
    budget -= len(entry);
    lines.push(entry);
  }
  return [lines.join("\n")];
}

(function (root, factory, localeTables) {
  var api = factory(root, localeTables);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.AiAccess = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", api.init);
    else api.init();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root, localeTables) {
  "use strict";

  var SCRIPT_BASE = (function () {
    try {
      var s = root.document && root.document.currentScript;
      if (s && s.src) return s.src.replace(/[^/]*$/, "");
    } catch (e) { /* ignore */ }
    return "";
  })();
  var DEFAULT_SDK = "https://www.gstatic.com/firebasejs/10.14.1";
  var SESSION_FLAG = "autodocs-auth-session";
  var PENDING_EMAIL = "autodocs-auth-email-pending";
  var VAULT_PREFIX = "autodocs-ai-vault:";

  // ------------------------------------------------------------------ Texte
  var L = localeTables.L;
  function lang() {
    var el = root.document && root.document.documentElement;
    // data-ai-lang hält Anmeldung und Verwaltung auf einer Sprache fest (Dashboard: deutsch).
    var l = (el && (el.getAttribute("data-ai-lang") || el.getAttribute("lang"))) || "de";
    return String(l).slice(0, 2).toLowerCase();
  }
  var L2 = {
    de: { prioUp: "Höher priorisieren", prioDown: "Niedriger priorisieren", prioHint: "Reihenfolge = Priorität. Ziehen oder Pfeile nutzen.", admBtn: "Verwaltung", viaLocalhost: "über %s" },
    en: { prioUp: "Raise priority", prioDown: "Lower priority", prioHint: "Order = priority. Drag or use the arrows.", admBtn: "Admin", viaLocalhost: "via %s" },
    es: { prioUp: "Subir prioridad", prioDown: "Bajar prioridad", prioHint: "Orden = prioridad. Arrastra o usa las flechas.", admBtn: "Administración", viaLocalhost: "vía %s" },
    pt: { prioUp: "Aumentar prioridade", prioDown: "Baixar prioridade", prioHint: "Ordem = prioridade. Arraste ou use as setas.", admBtn: "Administração", viaLocalhost: "via %s" },
    fr: { prioUp: "Augmenter la priorité", prioDown: "Baisser la priorité", prioHint: "Ordre = priorité. Glisser ou utiliser les flèches.", admBtn: "Administration", viaLocalhost: "via %s" },
    ru: { prioUp: "Повысить приоритет", prioDown: "Понизить приоритет", prioHint: "Порядок = приоритет. Перетащите или используйте стрелки.", admBtn: "Управление", viaLocalhost: "через %s" },
    ar: { prioUp: "رفع الأولوية", prioDown: "خفض الأولوية", prioHint: "الترتيب = الأولوية. اسحب أو استخدم الأسهم.", admBtn: "الإدارة", viaLocalhost: "عبر %s" },
    hi: { prioUp: "प्राथमिकता बढ़ाएँ", prioDown: "प्राथमिकता घटाएँ", prioHint: "क्रम = प्राथमिकता। खींचें या तीर इस्तेमाल करें।", admBtn: "प्रबंधन", viaLocalhost: "%s के ज़रिए" },
    ko: { prioUp: "우선순위 올리기", prioDown: "우선순위 내리기", prioHint: "순서 = 우선순위. 끌어서 옮기거나 화살표를 사용하세요.", admBtn: "관리", viaLocalhost: "%s 경유" },
    zh: { prioUp: "提高优先级", prioDown: "降低优先级", prioHint: "顺序即优先级。拖动或使用箭头。", admBtn: "管理", viaLocalhost: "经由 %s" },
    nl: { prioUp: "Prioriteit verhogen", prioDown: "Prioriteit verlagen", prioHint: "Volgorde = prioriteit. Sleep of gebruik de pijlen.", admBtn: "Beheer", viaLocalhost: "via %s" },
    bn: { prioUp: "অগ্রাধিকার বাড়ান", prioDown: "অগ্রাধিকার কমান", prioHint: "ক্রম = অগ্রাধিকার: শীর্ষে থাকা কার্যকর অ্যাক্সেসটি উত্তর দেবে। হ্যান্ডেল টেনে বা তীর কী দিয়ে সরান।", admBtn: "প্রশাসন", viaLocalhost: "%s-এর মাধ্যমে" },
    he: { prioUp: "העלאת עדיפות", prioDown: "הורדת עדיפות", prioHint: "סדר = עדיפות: הגישה העליונה הזמינה תשיב. גררו בידית או הזיזו עם מקשי החצים.", admBtn: "ניהול", viaLocalhost: "דרך %s" },
    id: { prioUp: "Naikkan prioritas", prioDown: "Turunkan prioritas", prioHint: "Urutan = prioritas: akses teratas yang dapat dipakai akan menjawab. Seret pegangan atau geser dengan tombol panah.", admBtn: "Admin", viaLocalhost: "melalui %s" },
    ja: { prioUp: "優先度を上げる", prioDown: "優先度を下げる", prioHint: "順序＝優先度：利用可能な最上位のアクセスが回答します。ハンドルをドラッグするか矢印キーで移動してください。", admBtn: "管理", viaLocalhost: "%s 経由" }
  };
  Object.keys(L2).forEach(function (k) { if (L[k]) Object.assign(L[k], L2[k]); });
  // Eigene Endpunkte, Verbinden per Kartenklick, Vorschau im Kurationsfenster (fold.js über AiAccess.text).
  var L3 = {
    de: { keyFirst: "Bitte zuerst den API-Schlüssel eingeben. Enter verbindet dann mit %s.", epLabel: "Weiterer Endpunkt (OpenAI-kompatibel)", epHint: "Basis-URL eingeben und Enter drücken. Der Endpunkt muss Anfragen aus dem Browser (CORS) erlauben.", epBad: "Bitte eine https://-Adresse angeben (http:// nur für localhost oder 127.0.0.1).", epCors: "%s ist nicht erreichbar oder erlaubt keine Anfragen aus dem Browser (CORS). Der Endpunkt muss Anfragen von dieser Seite zulassen.", epNoJson: "%s hat keine JSON-Antwort geliefert. Stimmt die Basis-URL (meist mit /v1 am Ende)?", epTag: "eigener Endpunkt", pvLocalOnly: "Die lokale Vorschau läuft nur mit _src/serve.py. Wähle ein Modell mit eigenem Schlüssel.", pvNotJson: "Der Server hat keine JSON-Antwort geliefert.", pvEmpty: "Das Modell hat keinen Text geliefert.", pvNoModels: "Kein KI-Modell verfügbar" },
    en: { keyFirst: "Enter your API key first. Enter then connects to %s.", epLabel: "Other endpoint (OpenAI-compatible)", epHint: "Enter the base URL and press Enter. The endpoint must allow requests from the browser (CORS).", epBad: "Please enter an https:// address (http:// only for localhost or 127.0.0.1).", epCors: "%s cannot be reached or does not allow requests from the browser (CORS). The endpoint must accept requests from this site.", epNoJson: "%s did not return JSON. Is the base URL right (usually ending in /v1)?", epTag: "own endpoint", pvLocalOnly: "The local preview only runs with _src/serve.py. Choose a model with your own key.", pvNotJson: "The server did not return a JSON response.", pvEmpty: "The model returned no text.", pvNoModels: "No AI model available" },
    es: { keyFirst: "Introduce primero tu clave de API. Después, Intro conecta con %s.", epLabel: "Otro endpoint (compatible con OpenAI)", epHint: "Introduce la URL base y pulsa Intro. El endpoint debe permitir solicitudes desde el navegador (CORS).", epBad: "Indica una dirección https:// (http:// solo para localhost o 127.0.0.1).", epCors: "%s no está accesible o no permite solicitudes desde el navegador (CORS). El endpoint debe aceptar solicitudes de este sitio.", epNoJson: "%s no ha devuelto JSON. ¿Es correcta la URL base (normalmente termina en /v1)?", epTag: "endpoint propio", pvLocalOnly: "La vista previa local solo funciona con _src/serve.py. Elige un modelo con tu propia clave.", pvNotJson: "El servidor no ha devuelto una respuesta JSON.", pvEmpty: "El modelo no ha devuelto texto.", pvNoModels: "Ningún modelo de IA disponible" },
    pt: { keyFirst: "Digite primeiro sua chave de API. Depois, Enter conecta com %s.", epLabel: "Outro endpoint (compatível com OpenAI)", epHint: "Digite a URL base e pressione Enter. O endpoint precisa permitir solicitações do navegador (CORS).", epBad: "Informe um endereço https:// (http:// só para localhost ou 127.0.0.1).", epCors: "%s não está acessível ou não permite solicitações do navegador (CORS). O endpoint precisa aceitar solicitações deste site.", epNoJson: "%s não retornou JSON. A URL base está correta (geralmente termina em /v1)?", epTag: "endpoint próprio", pvLocalOnly: "A prévia local só funciona com _src/serve.py. Escolha um modelo com sua própria chave.", pvNotJson: "O servidor não retornou uma resposta JSON.", pvEmpty: "O modelo não retornou texto.", pvNoModels: "Nenhum modelo de IA disponível" },
    fr: { keyFirst: "Saisissez d'abord votre clé API. Entrée connecte ensuite à %s.", epLabel: "Autre point de terminaison (compatible OpenAI)", epHint: "Saisissez l'URL de base et appuyez sur Entrée. Le point de terminaison doit autoriser les requêtes du navigateur (CORS).", epBad: "Indiquez une adresse https:// (http:// uniquement pour localhost ou 127.0.0.1).", epCors: "%s est injoignable ou n'autorise pas les requêtes du navigateur (CORS). Le point de terminaison doit accepter les requêtes de ce site.", epNoJson: "%s n'a pas renvoyé de JSON. L'URL de base est-elle correcte (généralement terminée par /v1) ?", epTag: "point de terminaison personnel", pvLocalOnly: "L'aperçu local ne fonctionne qu'avec _src/serve.py. Choisissez un modèle avec votre propre clé.", pvNotJson: "Le serveur n'a pas renvoyé de réponse JSON.", pvEmpty: "Le modèle n'a renvoyé aucun texte.", pvNoModels: "Aucun modèle d'IA disponible" },
    ru: { keyFirst: "Сначала введите API-ключ. Затем Enter подключит %s.", epLabel: "Другой эндпоинт (совместимый с OpenAI)", epHint: "Введите базовый URL и нажмите Enter. Эндпоинт должен разрешать запросы из браузера (CORS).", epBad: "Укажите адрес https:// (http:// только для localhost или 127.0.0.1).", epCors: "%s недоступен или не разрешает запросы из браузера (CORS). Эндпоинт должен принимать запросы с этого сайта.", epNoJson: "%s не вернул JSON. Верен ли базовый URL (обычно оканчивается на /v1)?", epTag: "собственный эндпоинт", pvLocalOnly: "Локальный предпросмотр работает только с _src/serve.py. Выберите модель с собственным ключом.", pvNotJson: "Сервер не вернул ответ в формате JSON.", pvEmpty: "Модель не вернула текст.", pvNoModels: "Нет доступной модели ИИ" },
    ar: { keyFirst: "أدخل مفتاح API أولًا، ثم يتصل Enter بـ %s.", epLabel: "نقطة نهاية أخرى (متوافقة مع OpenAI)", epHint: "أدخل عنوان URL الأساسي واضغط Enter. يجب أن تسمح نقطة النهاية بالطلبات من المتصفح (CORS).", epBad: "أدخل عنوانًا يبدأ بـ https:// (يُسمح بـ http:// فقط لـ localhost أو 127.0.0.1).", epCors: "لا يمكن الوصول إلى %s أو أنه لا يسمح بالطلبات من المتصفح (CORS). يجب أن تقبل نقطة النهاية الطلبات من هذا الموقع.", epNoJson: "لم يُرجع %s استجابة JSON. هل عنوان URL الأساسي صحيح (ينتهي عادةً بـ /v1)؟", epTag: "نقطة نهاية خاصة", pvLocalOnly: "المعاينة المحلية تعمل فقط مع _src/serve.py. اختر نموذجًا بمفتاحك الخاص.", pvNotJson: "لم يُرجع الخادم استجابة JSON.", pvEmpty: "لم يُرجع النموذج أي نص.", pvNoModels: "لا يتوفر نموذج ذكاء اصطناعي" },
    hi: { keyFirst: "पहले अपनी API कुंजी दर्ज करें। फिर Enter %s से जोड़ देगा।", epLabel: "अन्य एंडपॉइंट (OpenAI-संगत)", epHint: "बेस URL दर्ज करें और Enter दबाएँ। एंडपॉइंट को ब्राउज़र से आने वाले अनुरोध (CORS) स्वीकार करने चाहिए।", epBad: "कृपया https:// पता दें (http:// केवल localhost या 127.0.0.1 के लिए)।", epCors: "%s तक पहुँचा नहीं जा सकता या वह ब्राउज़र से अनुरोध (CORS) की अनुमति नहीं देता। एंडपॉइंट को इस साइट से अनुरोध स्वीकार करने चाहिए।", epNoJson: "%s ने JSON नहीं लौटाया। क्या बेस URL सही है (आमतौर पर /v1 पर खत्म होता है)?", epTag: "अपना एंडपॉइंट", pvLocalOnly: "स्थानीय पूर्वावलोकन केवल _src/serve.py के साथ चलता है। अपनी कुंजी वाला मॉडल चुनें।", pvNotJson: "सर्वर ने JSON उत्तर नहीं लौटाया।", pvEmpty: "मॉडल ने कोई टेक्स्ट नहीं लौटाया।", pvNoModels: "कोई AI मॉडल उपलब्ध नहीं" },
    ko: { keyFirst: "먼저 API 키를 입력하세요. 그런 다음 Enter를 누르면 %s에 연결됩니다.", epLabel: "다른 엔드포인트(OpenAI 호환)", epHint: "기본 URL을 입력하고 Enter를 누르세요. 엔드포인트는 브라우저 요청(CORS)을 허용해야 합니다.", epBad: "https:// 주소를 입력하세요(http://는 localhost 또는 127.0.0.1만 허용).", epCors: "%s에 연결할 수 없거나 브라우저 요청(CORS)을 허용하지 않습니다. 엔드포인트가 이 사이트의 요청을 허용해야 합니다.", epNoJson: "%s이(가) JSON을 반환하지 않았습니다. 기본 URL이 맞나요(보통 /v1로 끝남)?", epTag: "자체 엔드포인트", pvLocalOnly: "로컬 미리보기는 _src/serve.py에서만 동작합니다. 본인 키가 있는 모델을 선택하세요.", pvNotJson: "서버가 JSON 응답을 반환하지 않았습니다.", pvEmpty: "모델이 텍스트를 반환하지 않았습니다.", pvNoModels: "사용 가능한 AI 모델 없음" },
    zh: { keyFirst: "请先输入 API 密钥，然后按 Enter 连接 %s。", epLabel: "其他端点（兼容 OpenAI）", epHint: "输入基础 URL 并按 Enter。该端点必须允许来自浏览器的请求（CORS）。", epBad: "请填写 https:// 地址（http:// 仅限 localhost 或 127.0.0.1）。", epCors: "无法访问 %s，或它不允许来自浏览器的请求（CORS）。该端点必须接受来自本网站的请求。", epNoJson: "%s 未返回 JSON。基础 URL 是否正确（通常以 /v1 结尾）？", epTag: "自有端点", pvLocalOnly: "本地预览只能配合 _src/serve.py 使用。请选择使用自有密钥的模型。", pvNotJson: "服务器未返回 JSON 响应。", pvEmpty: "模型没有返回文本。", pvNoModels: "没有可用的 AI 模型" },
    nl: { keyFirst: "Vul eerst je API-sleutel in. Enter koppelt daarna met %s.", epLabel: "Ander endpoint (OpenAI-compatibel)", epHint: "Vul de basis-URL in en druk op Enter. Het endpoint moet verzoeken vanuit de browser (CORS) toestaan.", epBad: "Geef een https://-adres op (http:// alleen voor localhost of 127.0.0.1).", epCors: "%s is niet bereikbaar of staat geen verzoeken vanuit de browser toe (CORS). Het endpoint moet verzoeken van deze site accepteren.", epNoJson: "%s gaf geen JSON terug. Klopt de basis-URL (meestal eindigend op /v1)?", epTag: "eigen endpoint", pvLocalOnly: "De lokale voorvertoning werkt alleen met _src/serve.py. Kies een model met je eigen sleutel.", pvNotJson: "De server gaf geen JSON-antwoord.", pvEmpty: "Het model gaf geen tekst terug.", pvNoModels: "Geen AI-model beschikbaar" },
    bn: { keyFirst: "প্রথমে API কী লিখুন। এরপর Enter চাপলে %s-এর সাথে সংযুক্ত হবে।", epLabel: "অন্যান্য এন্ডপয়েন্ট (OpenAI-সামঞ্জস্যপূর্ণ)", epHint: "বেস URL লিখে Enter চাপুন। এন্ডপয়েন্টটিকে ব্রাউজার অনুরোধ (CORS) অনুমোদন করতে হবে।", epBad: "অনুগ্রহ করে একটি https:// ঠিকানা দিন (http:// শুধুমাত্র localhost বা 127.0.0.1-এর জন্য)।", epCors: "%s-এ পৌঁছানো যাচ্ছে না বা এটি ব্রাউজার অনুরোধ (CORS) অনুমোদন করে না। এন্ডপয়েন্টটিকে এই সাইটের অনুরোধ গ্রহণ করতে হবে।", epNoJson: "%s কোনো JSON উত্তর দেয়নি। বেস URL কি সঠিক (সাধারণত শেষে /v1 থাকে)?", epTag: "নিজস্ব এন্ডপয়েন্ট", pvLocalOnly: "স্থানীয় প্রিভিউ শুধুমাত্র _src/serve.py-এর সাথে চলে। নিজস্ব কী-সহ একটি মডেল বেছে নিন।", pvNotJson: "সার্ভার কোনো JSON উত্তর দেয়নি।", pvEmpty: "মডেল কোনো পাঠ্য দেয়নি।", pvNoModels: "কোনো AI মডেল উপলব্ধ নয়" },
    he: { keyFirst: "הזינו קודם את מפתח ה-API. לחיצה על Enter תחבר אל %s.", epLabel: "נקודת קצה נוספת (תואמת OpenAI)", epHint: "הזינו את כתובת הבסיס ולחצו Enter. נקודת הקצה חייבת לאפשר בקשות מהדפדפן (CORS).", epBad: "אנא הזינו כתובת https:// (http:// מותר רק עבור localhost או 127.0.0.1).", epCors: "%s אינה זמינה או שאינה מאפשרת בקשות מהדפדפן (CORS). נקודת הקצה חייבת לאפשר בקשות מאתר זה.", epNoJson: "%s לא החזירה תשובת JSON. האם כתובת הבסיס נכונה (בדרך כלל מסתיימת ב-/v1)?", epTag: "נקודת קצה אישית", pvLocalOnly: "התצוגה המקומית פועלת רק עם _src/serve.py. בחרו מודל עם מפתח אישי.", pvNotJson: "השרת לא החזיר תשובת JSON.", pvEmpty: "המודל לא החזיר טקסט.", pvNoModels: "אין מודל AI זמין" },
    id: { keyFirst: "Masukkan kunci API terlebih dahulu. Lalu tekan Enter untuk terhubung ke %s.", epLabel: "Endpoint lain (kompatibel OpenAI)", epHint: "Masukkan URL dasar lalu tekan Enter. Endpoint harus mengizinkan permintaan dari browser (CORS).", epBad: "Masukkan alamat https:// (http:// hanya untuk localhost atau 127.0.0.1).", epCors: "%s tidak dapat dijangkau atau tidak mengizinkan permintaan browser (CORS). Endpoint harus mengizinkan permintaan dari situs ini.", epNoJson: "%s tidak mengembalikan jawaban JSON. Apakah URL dasar benar (biasanya diakhiri /v1)?", epTag: "endpoint sendiri", pvLocalOnly: "Pratinjau lokal hanya berjalan dengan _src/serve.py. Pilih model dengan kunci sendiri.", pvNotJson: "Server tidak mengembalikan jawaban JSON.", pvEmpty: "Model tidak mengembalikan teks.", pvNoModels: "Tidak ada model AI yang tersedia" },
    ja: { keyFirst: "先に API キーを入力してください。Enter キーで %s に接続します。", epLabel: "その他のエンドポイント（OpenAI 互換）", epHint: "ベース URL を入力して Enter を押してください。ブラウザーからのリクエスト（CORS）を許可する必要があります。", epBad: "https:// のアドレスを入力してください（http:// は localhost または 127.0.0.1 のみ）。", epCors: "%s に接続できないか、ブラウザーからのリクエスト（CORS）が許可されていません。このサイトからのリクエストを受け入れる必要があります。", epNoJson: "%s から JSON 応答が返りませんでした。ベース URL は正しいですか（通常は末尾に /v1）？", epTag: "独自エンドポイント", pvLocalOnly: "ローカルプレビューは _src/serve.py でのみ動作します。自分のキーを使うモデルを選択してください。", pvNotJson: "サーバーから JSON 応答が返りませんでした。", pvEmpty: "モデルからテキストが返されませんでした。", pvNoModels: "利用可能な AI モデルがありません" }
  };
  Object.keys(L3).forEach(function (k) { if (L[k]) Object.assign(L[k], L3[k]); });
  // Verwaltung: als wer man handelt und wer anfragt (mehrere Verwalter, mehrere eigene Konten).
  var L4 = {
    de: { admActing: "Du verwaltest als: %s", admActingHint: "Entscheidungen werden unter dieser Anmeldung gespeichert. Weitere Verwalter sehen dieselben Anfragen.", admSelf: "(du selbst)", admReqBy: "Angefragt von", admGrantedBy: "freigegeben von %s", admGrantedBySelf: "von dir freigegeben", doclistTitle: "Amtliche Soll-Liste – Freigabe durch Verwalter", doclistPublished: "Veröffentlichter Hash: %s", doclistNotPublished: "noch nicht veröffentlicht", doclistPending: "Freigabe ausstehend", doclistStale: "veraltet, neu freigeben", doclistApproved: "freigegeben am %s", doclistApprove: "Amtliche Soll-Liste freigeben", doclistApproving: "Amtliche Soll-Liste wird freigegeben …", doclistScopeMissing: "Daten fehlen: Umfang der Dokumentliste in dashboard.json", doclistLoadFailed: "Freigabestatus konnte nicht geladen werden" },
    en: { admActing: "You are managing as: %s", admActingHint: "Decisions are recorded under this sign-in. Other admins see the same requests.", admSelf: "(you)", admReqBy: "Requested by", admGrantedBy: "approved by %s", admGrantedBySelf: "approved by you", doclistTitle: "Official document list – approval by administrator", doclistPublished: "Published hash: %s", doclistNotPublished: "not published yet", doclistPending: "Approval pending", doclistStale: "out of date, approve again", doclistApproved: "approved on %s", doclistApprove: "Approve official document list", doclistApproving: "Approving official document list …", doclistScopeMissing: "Data missing: document-list scope in dashboard.json", doclistLoadFailed: "Approval state could not be loaded" },
    es: { admActing: "Administras como: %s", admActingHint: "Las decisiones se guardan con este inicio de sesión. Los demás administradores ven las mismas solicitudes.", admSelf: "(tú)", admReqBy: "Solicitado por", admGrantedBy: "aprobado por %s", admGrantedBySelf: "aprobado por ti", doclistTitle: "Lista oficial de documentos – aprobación del administrador", doclistPublished: "Hash publicado: %s", doclistNotPublished: "aún no publicada", doclistPending: "Aprobación pendiente", doclistStale: "obsoleta, volver a aprobar", doclistApproved: "aprobada el %s", doclistApprove: "Aprobar la lista oficial de documentos", doclistApproving: "Aprobando la lista oficial de documentos …", doclistScopeMissing: "Faltan datos: alcance de la lista en dashboard.json", doclistLoadFailed: "No se pudo cargar el estado de aprobación" },
    pt: { admActing: "Você administra como: %s", admActingHint: "As decisões são registradas com este login. Outros administradores veem as mesmas solicitações.", admSelf: "(você)", admReqBy: "Solicitado por", admGrantedBy: "aprovado por %s", admGrantedBySelf: "aprovado por você", doclistTitle: "Lista oficial de documentos – aprovação pelo administrador", doclistPublished: "Hash publicado: %s", doclistNotPublished: "ainda não publicada", doclistPending: "Aprovação pendente", doclistStale: "desatualizada, aprovar novamente", doclistApproved: "aprovada em %s", doclistApprove: "Aprovar a lista oficial de documentos", doclistApproving: "Aprovando a lista oficial de documentos …", doclistScopeMissing: "Dados ausentes: escopo da lista em dashboard.json", doclistLoadFailed: "Não foi possível carregar o estado da aprovação" },
    fr: { admActing: "Vous administrez en tant que : %s", admActingHint: "Les décisions sont enregistrées sous cette connexion. Les autres administrateurs voient les mêmes demandes.", admSelf: "(vous)", admReqBy: "Demandé par", admGrantedBy: "approuvé par %s", admGrantedBySelf: "approuvé par vous", doclistTitle: "Liste officielle des documents – approbation par l’administrateur", doclistPublished: "Empreinte publiée : %s", doclistNotPublished: "pas encore publiée", doclistPending: "Approbation en attente", doclistStale: "obsolète, approuver à nouveau", doclistApproved: "approuvée le %s", doclistApprove: "Approuver la liste officielle des documents", doclistApproving: "Approbation de la liste officielle des documents …", doclistScopeMissing: "Données manquantes : périmètre de la liste dans dashboard.json", doclistLoadFailed: "Impossible de charger l’état d’approbation" },
    ru: { admActing: "Вы управляете как: %s", admActingHint: "Решения сохраняются под этим входом. Другие администраторы видят те же запросы.", admSelf: "(вы)", admReqBy: "Запросил(а)", admGrantedBy: "одобрено: %s", admGrantedBySelf: "одобрено вами", doclistTitle: "Официальный список документов – утверждение администратором", doclistPublished: "Опубликованный хэш: %s", doclistNotPublished: "ещё не опубликован", doclistPending: "Ожидает одобрения", doclistStale: "устарел, одобрите снова", doclistApproved: "одобрен %s", doclistApprove: "Утвердить официальный список документов", doclistApproving: "Официальный список документов утверждается …", doclistScopeMissing: "Нет данных: область списка документов в dashboard.json", doclistLoadFailed: "Не удалось загрузить статус одобрения" },
    ar: { admActing: "أنت تدير بصفتك: %s", admActingHint: "تُحفظ القرارات باسم تسجيل الدخول هذا. يرى المسؤولون الآخرون الطلبات نفسها.", admSelf: "(أنت)", admReqBy: "مقدَّم من", admGrantedBy: "وافق عليه %s", admGrantedBySelf: "وافقتَ عليه أنت", doclistTitle: "قائمة المستندات الرسمية – موافقة المسؤول", doclistPublished: "التجزئة المنشورة: %s", doclistNotPublished: "لم تُنشر بعد", doclistPending: "الموافقة معلّقة", doclistStale: "قديمة، وافق عليها مجددًا", doclistApproved: "تمت الموافقة في %s", doclistApprove: "الموافقة على قائمة المستندات الرسمية", doclistApproving: "جارٍ اعتماد قائمة المستندات الرسمية …", doclistScopeMissing: "البيانات مفقودة: نطاق قائمة المستندات في dashboard.json", doclistLoadFailed: "تعذّر تحميل حالة الموافقة" },
    hi: { admActing: "आप इस खाते से प्रबंधन कर रहे हैं: %s", admActingHint: "निर्णय इसी साइन-इन के साथ सहेजे जाते हैं। अन्य प्रबंधक वही अनुरोध देखते हैं।", admSelf: "(आप स्वयं)", admReqBy: "अनुरोधकर्ता", admGrantedBy: "%s द्वारा स्वीकृत", admGrantedBySelf: "आपके द्वारा स्वीकृत", doclistTitle: "आधिकारिक दस्तावेज़ सूची – व्यवस्थापक द्वारा स्वीकृति", doclistPublished: "प्रकाशित हैश: %s", doclistNotPublished: "अभी प्रकाशित नहीं", doclistPending: "स्वीकृति लंबित", doclistStale: "पुरानी है, फिर स्वीकृत करें", doclistApproved: "%s को स्वीकृत", doclistApprove: "आधिकारिक दस्तावेज़ सूची स्वीकृत करें", doclistApproving: "आधिकारिक दस्तावेज़ सूची स्वीकृत की जा रही है …", doclistScopeMissing: "डेटा अनुपलब्ध: dashboard.json में दस्तावेज़ सूची का दायरा", doclistLoadFailed: "स्वीकृति स्थिति लोड नहीं हुई" },
    ko: { admActing: "관리 계정: %s", admActingHint: "결정은 이 로그인으로 기록됩니다. 다른 관리자도 같은 요청을 봅니다.", admSelf: "(본인)", admReqBy: "요청자", admGrantedBy: "승인자: %s", admGrantedBySelf: "내가 승인함", doclistTitle: "공식 문서 목록 – 관리자 승인", doclistPublished: "게시된 해시: %s", doclistNotPublished: "아직 게시되지 않음", doclistPending: "승인 대기 중", doclistStale: "오래됨, 다시 승인", doclistApproved: "%s에 승인됨", doclistApprove: "공식 문서 목록 승인", doclistApproving: "공식 문서 목록 승인 중 …", doclistScopeMissing: "데이터 누락: dashboard.json의 문서 목록 범위", doclistLoadFailed: "승인 상태를 불러오지 못했습니다" },
    zh: { admActing: "你当前的管理身份：%s", admActingHint: "决定将以此登录身份记录。其他管理员会看到相同的申请。", admSelf: "（你自己）", admReqBy: "申请人", admGrantedBy: "批准人：%s", admGrantedBySelf: "由你批准", doclistTitle: "官方文档列表 – 管理员批准", doclistPublished: "已发布哈希：%s", doclistNotPublished: "尚未发布", doclistPending: "等待批准", doclistStale: "已过期，请重新批准", doclistApproved: "批准于 %s", doclistApprove: "批准官方文档列表", doclistApproving: "正在批准官方文档列表…", doclistScopeMissing: "数据缺失：dashboard.json 中的文档列表范围", doclistLoadFailed: "无法加载批准状态" },
    nl: { admActing: "Je beheert als: %s", admActingHint: "Beslissingen worden onder deze aanmelding vastgelegd. Andere beheerders zien dezelfde aanvragen.", admSelf: "(jijzelf)", admReqBy: "Aangevraagd door", admGrantedBy: "goedgekeurd door %s", admGrantedBySelf: "door jou goedgekeurd", doclistTitle: "Officiële documentenlijst – goedkeuring door beheerder", doclistPublished: "Gepubliceerde hash: %s", doclistNotPublished: "nog niet gepubliceerd", doclistPending: "Goedkeuring in afwachting", doclistStale: "verouderd, opnieuw goedkeuren", doclistApproved: "goedgekeurd op %s", doclistApprove: "Officiële documentenlijst goedkeuren", doclistApproving: "Officiële documentenlijst wordt goedgekeurd …", doclistScopeMissing: "Gegevens ontbreken: bereik van de documentenlijst in dashboard.json", doclistLoadFailed: "Goedkeuringsstatus kon niet worden geladen" },
    bn: { admActing: "আপনি পরিচালনা করছেন এই হিসেবে: %s", admActingHint: "সিদ্ধান্তগুলো এই সাইন-ইনের অধীনে সংরক্ষিত হয়। অন্যান্য প্রশাসকেরা একই অনুরোধ দেখেন।", admSelf: "(আপনি নিজে)", admReqBy: "অনুরোধকারী", admGrantedBy: "অনুমোদনকারী %s", admGrantedBySelf: "আপনার অনুমোদিত", doclistTitle: "সরকারি নথি তালিকা – প্রশাসকের অনুমোদন", doclistPublished: "প্রকাশিত হ্যাশ: %s", doclistNotPublished: "এখনো প্রকাশিত হয়নি", doclistPending: "অনুমোদন মুলতুবি", doclistStale: "পুরোনো, আবার অনুমোদন করুন", doclistApproved: "%s-এ অনুমোদিত", doclistApprove: "সরকারি নথি তালিকা অনুমোদন করুন", doclistApproving: "সরকারি নথি তালিকা অনুমোদন করা হচ্ছে …", doclistScopeMissing: "তথ্য অনুপস্থিত: dashboard.json-এ নথি তালিকার পরিধি", doclistLoadFailed: "অনুমোদনের অবস্থা লোড করা যায়নি" },
    he: { admActing: "ניהול בתור: %s", admActingHint: "ההחלטות נשמרות תחת התחברות זו. מנהלים אחרים רואים את אותן הבקשות.", admSelf: "(אתה עצמך)", admReqBy: "התבקש על ידי", admGrantedBy: "אושר על ידי %s", admGrantedBySelf: "אושר על ידך", doclistTitle: "רשימת מסמכים רשמית – אישור מנהל", doclistPublished: "גיבוב מפורסם: %s", doclistNotPublished: "טרם פורסם", doclistPending: "ממתין לאישור", doclistStale: "מיושן, יש לאשר מחדש", doclistApproved: "אושר בתאריך %s", doclistApprove: "אישור רשימת המסמכים הרשמית", doclistApproving: "מאשר את רשימת המסמכים הרשמית …", doclistScopeMissing: "נתונים חסרים: היקף רשימת המסמכים ב-dashboard.json", doclistLoadFailed: "לא ניתן היה לטעון את מצב האישור" },
    id: { admActing: "Anda mengelola sebagai: %s", admActingHint: "Keputusan disimpan di bawah akun masuk ini. Admin lain melihat permintaan yang sama.", admSelf: "(Anda sendiri)", admReqBy: "Diminta oleh", admGrantedBy: "disetujui oleh %s", admGrantedBySelf: "disetujui oleh Anda", doclistTitle: "Daftar dokumen resmi – persetujuan admin", doclistPublished: "Hash terbitan: %s", doclistNotPublished: "belum diterbitkan", doclistPending: "Menunggu persetujuan", doclistStale: "kedaluwarsa, setujui lagi", doclistApproved: "disetujui pada %s", doclistApprove: "Setujui daftar dokumen resmi", doclistApproving: "Menyetujui daftar dokumen resmi …", doclistScopeMissing: "Data kurang: cakupan daftar dokumen di dashboard.json", doclistLoadFailed: "Status persetujuan tidak dapat dimuat" },
    ja: { admActing: "管理アカウント：%s", admActingHint: "決定はこのログインで記録されます。他の管理者も同じ申請を閲覧できます。", admSelf: "（自分）", admReqBy: "申請者", admGrantedBy: "%s が承認", admGrantedBySelf: "自分が承認", doclistTitle: "公式ドキュメント一覧 – 管理者承認", doclistPublished: "公開済みハッシュ：%s", doclistNotPublished: "未公開", doclistPending: "承認待ち", doclistStale: "期限切れ・再承認が必要", doclistApproved: "%s に承認済み", doclistApprove: "公式ドキュメント一覧を承認", doclistApproving: "公式ドキュメント一覧を承認中 …", doclistScopeMissing: "データ不足：dashboard.json のドキュメント一覧範囲", doclistLoadFailed: "承認状態を読み込めませんでした" }
  };
  Object.keys(L4).forEach(function (k) { if (L[k]) Object.assign(L[k], L4[k]); });
  // Projektkontingent über das Gemini-Abo des Verwalters (agy auf einem GitHub-Läufer); fehlende Sprachen nehmen Englisch.
  var L5 = {
    de: { aboLabel: "Projektkontingent · Gemini-Abo", aboSending: "Auftrag wird gesendet …",
          aboWait: "Wartet auf Läufer … %s", aboWaitBusy: "Wartet auf Läufer – er beantwortet gerade einen anderen Auftrag … %s",
          aboWaitStart: "Wartet auf Läufer – er wird gestartet (etwa 1–2 Minuten) … %s",
          aboWaitFailed: "Wartet auf Läufer – der Start ist fehlgeschlagen (GitHub HTTP %d) … %s",
          aboWaitNone: "Wartet auf Läufer – kein automatischer Start eingerichtet … %s", aboThinking: "Modell denkt … %s",
          aboErrExhausted: "Das Gemini-Abo ist auf beiden Profilen (leo, neo) gerade ausgeschöpft. Wieder frei in etwa %s.",
          aboErrLogin: "Das Gemini-Abo ist auf dem Läufer nicht angemeldet (leo, neo). Der Verwalter muss die Anmeldung erneuern.",
          aboErrNoRunner: "Es hat sich kein Läufer gemeldet; der Auftrag wurde nach 6 Minuten beendet. Bitte später erneut versuchen.",
          aboErrTimeout: "Keine Antwort vom Gemini-Abo innerhalb von 12 Minuten. Der Auftrag wurde abgebrochen.",
          aboErrDenied: "Das Modell wollte ein gesperrtes Werkzeug benutzen und hat keine Antwort geliefert. Bitte die Frage anders stellen.",
          aboErrModel: "Dieses Modell ist für das Gemini-Abo nicht freigegeben oder wird von agy nicht angeboten.",
          aboOnlyOwn: "Das Gemini-Abo ist nur für die eigenen Konten des Verwalters vorgesehen.",
          aboErrGrant: "Keine gültige Freigabe für das Gemini-Abo.", aboErrTooLarge: "Der Prompt ist für das Gemini-Abo zu lang (höchstens etwa 120 KB).",
          aboErrOff: "Das Gemini-Abo ist am Dienst noch nicht eingerichtet.",
          aboErrKey: "Dienst und Läufer haben verschiedene Schlüssel (ABO_RELAY_KEY). Der Verwalter muss sie angleichen.",
          aboErrCancelled: "Der Auftrag wurde abgebrochen.", aboErrOther: "Gemini-Abo: Fehler %s.",
          admBackend: "Backend", admBackendNexos: "Nexos (Projektschlüssel)", admBackendAbo: "Gemini-Abo (leo/neo)",
          admBackendAboOff: "Gemini-Abo (leo/neo) – nur für eigene Konten", admModelSel: "Modell",
          admModelAllNexos: "Alle Nexos-Modelle", admModelAllAbo: "Alle Gemini-Modelle des Abos", admModelAll: "alle Modelle",
          admAboHint: "Das Gemini-Abo läuft über agy auf einem GitHub-Läufer (Profile leo, neo). Antworten dauern 1–3 Minuten länger.",
          stAboActive: "aktiv bis %s · Gemini-Abo über agy (leo/neo)" },
    en: { aboLabel: "Project quota · Gemini subscription", aboSending: "Sending the job …",
          aboWait: "Waiting for the runner … %s", aboWaitBusy: "Waiting for the runner – it is answering another job … %s",
          aboWaitStart: "Waiting for the runner – it is starting (about 1–2 minutes) … %s",
          aboWaitFailed: "Waiting for the runner – starting it failed (GitHub HTTP %d) … %s",
          aboWaitNone: "Waiting for the runner – no automatic start configured … %s", aboThinking: "Model is thinking … %s",
          aboErrExhausted: "The Gemini subscription is exhausted on both profiles (leo, neo). Available again in about %s.",
          aboErrLogin: "The Gemini subscription is not signed in on the runner (leo, neo). The operator has to renew the sign-in.",
          aboErrNoRunner: "No runner reported in; the job was ended after 6 minutes. Please try again later.",
          aboErrTimeout: "No answer from the Gemini subscription within 12 minutes. The job was cancelled.",
          aboErrDenied: "The model tried to use a blocked tool and returned no answer. Please rephrase the question.",
          aboErrModel: "This model is not granted for the Gemini subscription or not offered by agy.",
          aboOnlyOwn: "The Gemini subscription is reserved for the operator's own accounts.",
          aboErrGrant: "No valid grant for the Gemini subscription.", aboErrTooLarge: "The prompt is too long for the Gemini subscription (at most about 120 KB).",
          aboErrOff: "The Gemini subscription is not set up on the service yet.",
          aboErrKey: "Service and runner use different keys (ABO_RELAY_KEY). The operator has to align them.",
          aboErrCancelled: "The job was cancelled.", aboErrOther: "Gemini subscription: error %s.",
          admBackend: "Backend", admBackendNexos: "Nexos (project key)", admBackendAbo: "Gemini subscription (leo/neo)",
          admBackendAboOff: "Gemini subscription (leo/neo) – own accounts only", admModelSel: "Model",
          admModelAllNexos: "All Nexos models", admModelAllAbo: "All Gemini models of the subscription", admModelAll: "all models",
          admAboHint: "The Gemini subscription runs through agy on a GitHub runner (profiles leo, neo). Answers take 1–3 minutes longer.",
          stAboActive: "active until %s · Gemini subscription via agy (leo/neo)" },
    es: { aboLabel: "Cuota del proyecto · suscripción Gemini",
          aboErrCancelled: "Se canceló la tarea.",
          aboErrDenied: "El modelo intentó usar una herramienta bloqueada y no devolvió ninguna respuesta. Reformula la pregunta.",
          aboErrExhausted: "Se ha agotado la cuota de la suscripción a Gemini en ambos perfiles (leo y neo). Volverá a estar disponible en aproximadamente %s.",
          aboErrGrant: "No hay un permiso válido para la suscripción a Gemini.",
          aboErrKey: "El servicio y el ejecutor usan claves distintas (ABO_RELAY_KEY). El operador debe hacer que coincidan.",
          aboErrLogin: "No se ha iniciado sesión en la suscripción a Gemini en el ejecutor (leo y neo). El operador debe volver a iniciar sesión.",
          aboErrModel: "Este modelo no está autorizado para la suscripción a Gemini o no está disponible en agy.",
          aboErrNoRunner: "Ningún ejecutor se conectó. La tarea terminó después de 6 minutos. Inténtalo más tarde.",
          aboErrOff: "La suscripción a Gemini aún no está configurada en el servicio.",
          aboErrOther: "Suscripción a Gemini: error %s.",
          aboErrTimeout: "La suscripción a Gemini no respondió en 12 minutos. Se canceló la tarea.",
          aboErrTooLarge: "La instrucción es demasiado larga para la suscripción a Gemini (máximo aproximado de 120 KB).",
          aboOnlyOwn: "La suscripción a Gemini está reservada a las cuentas del operador.",
          aboSending: "Enviando la tarea…",
          aboThinking: "El modelo está pensando… %s",
          aboWait: "Esperando al ejecutor… %s",
          aboWaitBusy: "Esperando al ejecutor, que está atendiendo otra tarea… %s",
          aboWaitFailed: "Esperando al ejecutor: no se pudo iniciar (GitHub HTTP %d)… %s",
          aboWaitNone: "Esperando al ejecutor: no se ha configurado el inicio automático… %s",
          aboWaitStart: "Esperando al ejecutor: se está iniciando (entre 1 y 2 minutos aproximadamente)… %s",
          admAboHint: "La suscripción a Gemini funciona con agy en un ejecutor de GitHub (perfiles leo y neo). Las respuestas tardan entre 1 y 3 minutos más.",
          admBackend: "Servicio de procesamiento",
          admBackendAbo: "Suscripción a Gemini (leo/neo)",
          admBackendAboOff: "Suscripción a Gemini (leo/neo), solo cuentas del operador",
          admBackendNexos: "Nexos (clave del proyecto)",
          admModelAll: "todos los modelos",
          admModelAllAbo: "Todos los modelos de Gemini incluidos en la suscripción",
          admModelAllNexos: "Todos los modelos de Nexos",
          admModelSel: "Modelo",
          stAboActive: "activo hasta el %s · suscripción a Gemini mediante agy (leo/neo)" }, pt: { aboLabel: "Cota do projeto · assinatura Gemini",
          aboErrCancelled: "A tarefa foi cancelada.",
          aboErrDenied: "O modelo tentou usar uma ferramenta bloqueada e não retornou uma resposta. Reformule a pergunta.",
          aboErrExhausted: "A cota da assinatura do Gemini acabou nos dois perfis (leo e neo). Estará disponível novamente em cerca de %s.",
          aboErrGrant: "Não há uma autorização válida para a assinatura do Gemini.",
          aboErrKey: "O serviço e o executor usam chaves diferentes (ABO_RELAY_KEY). O operador precisa configurá-los com a mesma chave.",
          aboErrLogin: "A sessão da assinatura do Gemini não está iniciada no executor (leo e neo). O operador precisa entrar novamente.",
          aboErrModel: "Este modelo não está autorizado na assinatura do Gemini ou não é oferecido pelo agy.",
          aboErrNoRunner: "Nenhum executor se conectou. A tarefa foi encerrada após 6 minutos. Tente novamente mais tarde.",
          aboErrOff: "A assinatura do Gemini ainda não foi configurada no serviço.",
          aboErrOther: "Assinatura do Gemini: erro %s.",
          aboErrTimeout: "A assinatura do Gemini não respondeu em 12 minutos. A tarefa foi cancelada.",
          aboErrTooLarge: "A instrução é longa demais para a assinatura do Gemini (no máximo cerca de 120 KB).",
          aboOnlyOwn: "A assinatura do Gemini é reservada às contas do operador.",
          aboSending: "Enviando a tarefa…",
          aboThinking: "O modelo está preparando a resposta… %s",
          aboWait: "Aguardando o executor… %s",
          aboWaitBusy: "Aguardando o executor, que está processando outra tarefa… %s",
          aboWaitFailed: "Aguardando o executor: falha ao iniciar (GitHub HTTP %d)… %s",
          aboWaitNone: "Aguardando o executor: a inicialização automática não foi configurada… %s",
          aboWaitStart: "Aguardando o executor: inicialização em andamento (cerca de 1 a 2 minutos)… %s",
          admAboHint: "A assinatura do Gemini funciona via agy em um executor do GitHub (perfis leo e neo). As respostas levam de 1 a 3 minutos a mais.",
          admBackend: "Serviço de processamento",
          admBackendAbo: "Assinatura do Gemini (leo/neo)",
          admBackendAboOff: "Assinatura do Gemini (leo/neo) – apenas contas do operador",
          admBackendNexos: "Nexos (chave do projeto)",
          admModelAll: "todos os modelos",
          admModelAllAbo: "Todos os modelos Gemini da assinatura",
          admModelAllNexos: "Todos os modelos Nexos",
          admModelSel: "Modelo",
          stAboActive: "ativo até %s · assinatura do Gemini via agy (leo/neo)" },
    fr: { aboLabel: "Quota du projet · abonnement Gemini",
          aboErrCancelled: "La tâche a été annulée.",
          aboErrDenied: "Le modèle a tenté d’utiliser un outil bloqué et n’a fourni aucune réponse. Reformulez la question.",
          aboErrExhausted: "Le quota de l’abonnement Gemini est épuisé sur les deux profils (leo et neo). Il sera de nouveau disponible dans environ %s.",
          aboErrGrant: "Aucune autorisation valide pour l’abonnement Gemini.",
          aboErrKey: "Le service et l’agent d’exécution utilisent des clés différentes (ABO_RELAY_KEY). L’exploitant doit les faire correspondre.",
          aboErrLogin: "Aucune session Gemini n’est ouverte sur l’agent d’exécution (leo et neo). L’exploitant doit se reconnecter.",
          aboErrModel: "Ce modèle n’est pas autorisé pour l’abonnement Gemini ou n’est pas proposé par agy.",
          aboErrNoRunner: "Aucun agent d’exécution ne s’est manifesté. La tâche a été arrêtée au bout de 6 minutes. Réessayez plus tard.",
          aboErrOff: "L’abonnement Gemini n’est pas encore configuré sur le service.",
          aboErrOther: "Abonnement Gemini : erreur %s.",
          aboErrTimeout: "Aucune réponse de l’abonnement Gemini en 12 minutes. La tâche a été annulée.",
          aboErrTooLarge: "La consigne est trop longue pour l’abonnement Gemini (environ 120 Ko au maximum).",
          aboOnlyOwn: "L’abonnement Gemini est réservé aux comptes de l’exploitant.",
          aboSending: "Envoi de la tâche…",
          aboThinking: "Le modèle réfléchit… %s",
          aboWait: "En attente de l’agent d’exécution… %s",
          aboWaitBusy: "En attente de l’agent d’exécution, qui traite une autre tâche… %s",
          aboWaitFailed: "En attente de l’agent d’exécution : échec du démarrage (GitHub HTTP %d)… %s",
          aboWaitNone: "En attente de l’agent d’exécution : aucun démarrage automatique configuré… %s",
          aboWaitStart: "En attente de l’agent d’exécution : démarrage en cours (environ 1 à 2 minutes)… %s",
          admAboHint: "L’abonnement Gemini passe par agy sur un agent d’exécution GitHub (profils leo et neo). Les réponses prennent 1 à 3 minutes de plus.",
          admBackend: "Service de traitement",
          admBackendAbo: "Abonnement Gemini (leo/neo)",
          admBackendAboOff: "Abonnement Gemini (leo/neo) – comptes de l’exploitant uniquement",
          admBackendNexos: "Nexos (clé du projet)",
          admModelAll: "tous les modèles",
          admModelAllAbo: "Tous les modèles Gemini de l’abonnement",
          admModelAllNexos: "Tous les modèles Nexos",
          admModelSel: "Modèle",
          stAboActive: "actif jusqu’au %s · abonnement Gemini via agy (leo/neo)" }, ru: { aboLabel: "Квота проекта · подписка Gemini",
          aboErrCancelled: "Задание отменено.",
          aboErrDenied: "Модель попыталась использовать заблокированный инструмент и не дала ответа. Переформулируйте вопрос.",
          aboErrExhausted: "Квота подписки Gemini исчерпана в обоих профилях (leo и neo). Она снова будет доступна примерно через %s.",
          aboErrGrant: "Нет действующего разрешения на использование подписки Gemini.",
          aboErrKey: "Сервис и исполнитель используют разные ключи (ABO_RELAY_KEY). Оператор должен настроить одинаковые ключи.",
          aboErrLogin: "На исполнителе (leo и neo) не выполнен вход для подписки Gemini. Оператор должен войти снова.",
          aboErrModel: "Эта модель не разрешена для подписки Gemini или недоступна через agy.",
          aboErrNoRunner: "Ни один исполнитель не вышел на связь. Задание завершилось через 6 минут. Попробуйте позже.",
          aboErrOff: "Подписка Gemini ещё не настроена в сервисе.",
          aboErrOther: "Подписка Gemini: ошибка %s.",
          aboErrTimeout: "За 12 минут ответ по подписке Gemini не поступил. Задание отменено.",
          aboErrTooLarge: "Запрос слишком длинный для подписки Gemini (не более примерно 120 КБ).",
          aboOnlyOwn: "Подписка Gemini доступна только для аккаунтов оператора.",
          aboSending: "Отправка задания…",
          aboThinking: "Модель готовит ответ… %s",
          aboWait: "Ожидание исполнителя… %s",
          aboWaitBusy: "Ожидание исполнителя: он обрабатывает другое задание… %s",
          aboWaitFailed: "Ожидание исполнителя: не удалось его запустить (GitHub HTTP %d)… %s",
          aboWaitNone: "Ожидание исполнителя: автоматический запуск не настроен… %s",
          aboWaitStart: "Ожидание исполнителя: идёт запуск (примерно 1–2 минуты)… %s",
          admAboHint: "Подписка Gemini работает через agy на исполнителе GitHub (профили leo и neo). Ответы занимают на 1–3 минуты больше.",
          admBackend: "Сервис обработки",
          admBackendAbo: "Подписка Gemini (leo/neo)",
          admBackendAboOff: "Подписка Gemini (leo/neo) — только аккаунты оператора",
          admBackendNexos: "Nexos (ключ проекта)",
          admModelAll: "все модели",
          admModelAllAbo: "Все модели Gemini, доступные по подписке",
          admModelAllNexos: "Все модели Nexos",
          admModelSel: "Модель",
          stAboActive: "действует до %s · подписка Gemini через agy (leo/neo)" },
    ar: { aboLabel: "حصة المشروع · اشتراك Gemini",
          aboErrCancelled: "أُلغيت المهمة.",
          aboErrDenied: "حاول النموذج استخدام أداة محظورة ولم يُرجع إجابة. يُرجى إعادة صياغة السؤال.",
          aboErrExhausted: "نفدت حصة اشتراك Gemini في ملفّي التشغيل (leo، neo). ستتاح مجددًا خلال نحو %s.",
          aboErrGrant: "لا يوجد إذن سارٍ لاستخدام اشتراك Gemini.",
          aboErrKey: "تستخدم الخدمة وعامل التنفيذ مفتاحين مختلفين (ABO_RELAY_KEY). على المشغّل توحيدهما.",
          aboErrLogin: "لم يُسجَّل الدخول إلى اشتراك Gemini على عامل التنفيذ (leo، neo). على المشغّل تجديد تسجيل الدخول.",
          aboErrModel: "هذا النموذج غير مصرح به ضمن اشتراك Gemini أو غير متاح عبر agy.",
          aboErrNoRunner: "لم يتصل أي عامل تنفيذ، فأُنهيت المهمة بعد 6 دقائق. حاول مجددًا لاحقًا.",
          aboErrOff: "اشتراك Gemini غير مُعدّ على الخدمة بعد.",
          aboErrOther: "اشتراك Gemini: الخطأ %s.",
          aboErrTimeout: "لم يصل رد من اشتراك Gemini خلال 12 دقيقة. أُلغيت المهمة.",
          aboErrTooLarge: "الطلب أطول من الحد المسموح به لاشتراك Gemini (نحو 120 كيلوبايت كحد أقصى).",
          aboOnlyOwn: "اشتراك Gemini مخصص لحسابات المشغّل الخاصة.",
          aboSending: "جارٍ إرسال المهمة …",
          aboThinking: "النموذج يفكّر … %s",
          aboWait: "بانتظار عامل التنفيذ … %s",
          aboWaitBusy: "بانتظار عامل التنفيذ، فهو يعالج مهمة أخرى … %s",
          aboWaitFailed: "بانتظار عامل التنفيذ، تعذّر تشغيله (GitHub HTTP %d) … %s",
          aboWaitNone: "بانتظار عامل التنفيذ، لم يُضبط التشغيل التلقائي … %s",
          aboWaitStart: "بانتظار عامل التنفيذ، جارٍ تشغيله (نحو دقيقة إلى دقيقتين) … %s",
          admAboHint: "يعمل اشتراك Gemini عبر agy على عامل تنفيذ GitHub (ملفّا التشغيل leo وneo). يستغرق الرد من دقيقة إلى 3 دقائق إضافية.",
          admBackend: "الخدمة الخلفية",
          admBackendAbo: "اشتراك Gemini (leo/neo)",
          admBackendAboOff: "اشتراك Gemini (leo/neo) – للحسابات الخاصة فقط",
          admBackendNexos: "Nexos (مفتاح المشروع)",
          admModelAll: "جميع النماذج",
          admModelAllAbo: "جميع نماذج Gemini المشمولة في الاشتراك",
          admModelAllNexos: "جميع نماذج Nexos",
          admModelSel: "النموذج",
          stAboActive: "نشط حتى %s · اشتراك Gemini عبر agy ‏(leo/neo)" }, hi: { aboLabel: "प्रोजेक्ट कोटा · Gemini सदस्यता",
          aboErrCancelled: "कार्य रद्द कर दिया गया।",
          aboErrDenied: "मॉडल ने एक अवरुद्ध टूल का उपयोग करने की कोशिश की और कोई जवाब नहीं दिया। कृपया सवाल दूसरे ढंग से पूछें।",
          aboErrExhausted: "दोनों प्रोफ़ाइल (leo, neo) पर Gemini सदस्यता का कोटा समाप्त हो गया है। लगभग %s में फिर उपलब्ध होगा।",
          aboErrGrant: "Gemini सदस्यता के लिए कोई वैध अनुमति नहीं है।",
          aboErrKey: "सेवा और रनर अलग-अलग कुंजियाँ इस्तेमाल कर रहे हैं (ABO_RELAY_KEY)। संचालक को दोनों कुंजियाँ एक जैसी करनी होंगी।",
          aboErrLogin: "रनर (leo, neo) पर Gemini सदस्यता में साइन इन नहीं है। संचालक को फिर से साइन इन करना होगा।",
          aboErrModel: "इस मॉडल के लिए Gemini सदस्यता में अनुमति नहीं है या agy इसे उपलब्ध नहीं कराता।",
          aboErrNoRunner: "किसी रनर ने संपर्क नहीं किया। 6 मिनट बाद कार्य समाप्त कर दिया गया। कृपया बाद में फिर कोशिश करें।",
          aboErrOff: "सेवा पर Gemini सदस्यता अभी सेट अप नहीं है।",
          aboErrOther: "Gemini सदस्यता: त्रुटि %s।",
          aboErrTimeout: "12 मिनट में Gemini सदस्यता से कोई जवाब नहीं मिला। कार्य रद्द कर दिया गया।",
          aboErrTooLarge: "Gemini सदस्यता के लिए निर्देश बहुत लंबा है (अधिकतम लगभग 120 KB)।",
          aboOnlyOwn: "Gemini सदस्यता केवल संचालक के अपने खातों के लिए है।",
          aboSending: "कार्य भेजा जा रहा है …",
          aboThinking: "मॉडल सोच रहा है … %s",
          aboWait: "रनर की प्रतीक्षा है … %s",
          aboWaitBusy: "रनर की प्रतीक्षा है, वह दूसरे कार्य पर काम कर रहा है … %s",
          aboWaitFailed: "रनर की प्रतीक्षा है, उसे शुरू नहीं किया जा सका (GitHub HTTP %d) … %s",
          aboWaitNone: "रनर की प्रतीक्षा है, अपने आप शुरू होने की सुविधा कॉन्फ़िगर नहीं है … %s",
          aboWaitStart: "रनर की प्रतीक्षा है, वह शुरू हो रहा है (लगभग 1–2 मिनट) … %s",
          admAboHint: "Gemini सदस्यता GitHub रनर (प्रोफ़ाइल leo, neo) पर agy के ज़रिए चलती है। जवाब आने में 1–3 मिनट ज़्यादा लगते हैं।",
          admBackend: "बैकएंड",
          admBackendAbo: "Gemini सदस्यता (leo/neo)",
          admBackendAboOff: "Gemini सदस्यता (leo/neo) – केवल संचालक के अपने खाते",
          admBackendNexos: "Nexos (प्रोजेक्ट कुंजी)",
          admModelAll: "सभी मॉडल",
          admModelAllAbo: "सदस्यता के सभी Gemini मॉडल",
          admModelAllNexos: "सभी Nexos मॉडल",
          admModelSel: "मॉडल",
          stAboActive: "%s तक सक्रिय · agy के ज़रिए Gemini सदस्यता (leo/neo)" },
    ko: { aboLabel: "프로젝트 할당량 · Gemini 구독",
          aboErrCancelled: "작업이 취소되었습니다.",
          aboErrDenied: "모델이 차단된 도구를 사용하려다 답변을 반환하지 못했습니다. 질문을 바꿔서 다시 시도하세요.",
          aboErrExhausted: "두 프로필(leo, neo)의 Gemini 구독 할당량을 모두 소진했습니다. 약 %s 후에 다시 사용할 수 있습니다.",
          aboErrGrant: "Gemini 구독에 대한 유효한 권한이 없습니다.",
          aboErrKey: "서비스와 실행기가 서로 다른 키(ABO_RELAY_KEY)를 사용하고 있습니다. 운영자가 두 키를 일치시켜야 합니다.",
          aboErrLogin: "실행기(leo, neo)에서 Gemini 구독에 로그인하지 않았습니다. 운영자가 다시 로그인해야 합니다.",
          aboErrModel: "Gemini 구독에서 이 모델에 대한 권한이 없거나 agy에서 제공하지 않는 모델입니다.",
          aboErrNoRunner: "접속한 실행기가 없어 6분 후 작업을 종료했습니다. 나중에 다시 시도하세요.",
          aboErrOff: "서비스에 Gemini 구독이 아직 설정되지 않았습니다.",
          aboErrOther: "Gemini 구독: 오류 %s.",
          aboErrTimeout: "12분 동안 Gemini 구독에서 응답이 없어 작업을 취소했습니다.",
          aboErrTooLarge: "Gemini 구독에서 처리할 수 있는 프롬프트 길이(최대 약 120KB)를 초과했습니다.",
          aboOnlyOwn: "Gemini 구독은 운영자 본인의 계정에서만 사용할 수 있습니다.",
          aboSending: "작업을 보내는 중…",
          aboThinking: "모델이 답변을 준비 중… %s",
          aboWait: "실행기를 기다리는 중… %s",
          aboWaitBusy: "실행기를 기다리는 중: 다른 작업을 처리 중입니다… %s",
          aboWaitFailed: "실행기를 기다리는 중: 시작하지 못했습니다(GitHub HTTP %d)… %s",
          aboWaitNone: "실행기를 기다리는 중: 자동 시작이 설정되지 않았습니다… %s",
          aboWaitStart: "실행기를 기다리는 중: 시작 중입니다(약 1~2분)… %s",
          admAboHint: "Gemini 구독은 GitHub 실행기(프로필 leo, neo)에서 agy를 통해 작동합니다. 답변에 1~3분 더 걸립니다.",
          admBackend: "백엔드",
          admBackendAbo: "Gemini 구독(leo/neo)",
          admBackendAboOff: "Gemini 구독(leo/neo) – 운영자 본인 계정 전용",
          admBackendNexos: "Nexos(프로젝트 키)",
          admModelAll: "모든 모델",
          admModelAllAbo: "구독에 포함된 모든 Gemini 모델",
          admModelAllNexos: "모든 Nexos 모델",
          admModelSel: "모델",
          stAboActive: "%s까지 활성 · agy를 통한 Gemini 구독(leo/neo)" }, zh: { aboLabel: "项目额度 · Gemini 订阅",
          aboErrCancelled: "任务已取消。",
          aboErrDenied: "模型尝试使用受限工具，未能给出回答。请换一种方式提问。",
          aboErrExhausted: "两个配置（leo、neo）的 Gemini 订阅额度均已用完，预计约 %s 后恢复。",
          aboErrGrant: "没有有效的 Gemini 订阅授权。",
          aboErrKey: "服务和执行器使用的密钥不一致（ABO_RELAY_KEY）。运营方需要统一密钥。",
          aboErrLogin: "执行器（leo、neo）未登录 Gemini 订阅账号。运营方需要重新登录。",
          aboErrModel: "此模型未获 Gemini 订阅授权，或 agy 未提供此模型。",
          aboErrNoRunner: "没有执行器接入，任务在 6 分钟后结束。请稍后重试。",
          aboErrOff: "服务尚未配置 Gemini 订阅。",
          aboErrOther: "Gemini 订阅：错误 %s。",
          aboErrTimeout: "12 分钟内未收到 Gemini 订阅的回复，任务已取消。",
          aboErrTooLarge: "提示词过长，超出 Gemini 订阅的限制（上限约为 120 KB）。",
          aboOnlyOwn: "Gemini 订阅仅供运营方自己的账号使用。",
          aboSending: "正在发送任务…",
          aboThinking: "模型正在思考… %s",
          aboWait: "正在等待执行器… %s",
          aboWaitBusy: "正在等待执行器，当前正在处理另一项任务… %s",
          aboWaitFailed: "正在等待执行器，启动失败（GitHub HTTP %d）… %s",
          aboWaitNone: "正在等待执行器，尚未配置自动启动… %s",
          aboWaitStart: "正在等待执行器启动（约需 1–2 分钟）… %s",
          admAboHint: "Gemini 订阅通过 GitHub 执行器上的 agy 运行（配置为 leo 和 neo）。回复会多花 1–3 分钟。",
          admBackend: "后端",
          admBackendAbo: "Gemini 订阅（leo/neo）",
          admBackendAboOff: "Gemini 订阅（leo/neo）— 仅限运营方账号",
          admBackendNexos: "Nexos（项目密钥）",
          admModelAll: "所有模型",
          admModelAllAbo: "订阅包含的所有 Gemini 模型",
          admModelAllNexos: "所有 Nexos 模型",
          admModelSel: "模型",
          stAboActive: "有效期至 %s · 通过 agy 使用 Gemini 订阅（leo/neo）" },
    nl: { aboLabel: "Projectquotum · Gemini-abonnement",
          aboErrCancelled: "De taak is geannuleerd.",
          aboErrDenied: "Het model probeerde een geblokkeerd hulpmiddel te gebruiken en gaf geen antwoord. Formuleer de vraag anders.",
          aboErrExhausted: "Het quotum van het Gemini-abonnement is op beide profielen (leo en neo) opgebruikt. Over ongeveer %s weer beschikbaar.",
          aboErrGrant: "Geen geldige toegang tot het Gemini-abonnement.",
          aboErrKey: "De dienst en de uitvoerder gebruiken verschillende sleutels (ABO_RELAY_KEY). De beheerder moet ze gelijk maken.",
          aboErrLogin: "Op de uitvoerder (leo en neo) is niemand aangemeld voor het Gemini-abonnement. De beheerder moet zich opnieuw aanmelden.",
          aboErrModel: "Dit model is niet toegestaan voor het Gemini-abonnement of wordt niet aangeboden door agy.",
          aboErrNoRunner: "Er heeft zich geen uitvoerder gemeld. De taak is na 6 minuten beëindigd. Probeer het later opnieuw.",
          aboErrOff: "Het Gemini-abonnement is nog niet ingesteld voor de dienst.",
          aboErrOther: "Gemini-abonnement: fout %s.",
          aboErrTimeout: "Binnen 12 minuten kwam er geen antwoord via het Gemini-abonnement. De taak is geannuleerd.",
          aboErrTooLarge: "De instructie is te lang voor het Gemini-abonnement (maximaal ongeveer 120 KB).",
          aboOnlyOwn: "Het Gemini-abonnement is voorbehouden aan de eigen accounts van de beheerder.",
          aboSending: "Taak wordt verzonden …",
          aboThinking: "Het model denkt na … %s",
          aboWait: "Wachten op de uitvoerder … %s",
          aboWaitBusy: "Wachten op de uitvoerder, die een andere taak afhandelt … %s",
          aboWaitFailed: "Wachten op de uitvoerder, starten is mislukt (GitHub HTTP %d) … %s",
          aboWaitNone: "Wachten op de uitvoerder, automatisch starten is niet ingesteld … %s",
          aboWaitStart: "Wachten op de uitvoerder, die nu opstart (ongeveer 1–2 minuten) … %s",
          admAboHint: "Het Gemini-abonnement loopt via agy op een GitHub-uitvoerder (profielen leo en neo). Antwoorden duren 1–3 minuten langer.",
          admBackend: "Verwerkingsdienst",
          admBackendAbo: "Gemini-abonnement (leo/neo)",
          admBackendAboOff: "Gemini-abonnement (leo/neo) – alleen eigen accounts",
          admBackendNexos: "Nexos (projectsleutel)",
          admModelAll: "alle modellen",
          admModelAllAbo: "Alle Gemini-modellen van het abonnement",
          admModelAllNexos: "Alle Nexos-modellen",
          admModelSel: "Model",
          stAboActive: "actief tot %s · Gemini-abonnement via agy (leo/neo)" },
    bn: { aboLabel: "প্রকল্প কোটা · Gemini সাবস্ক্রিপশন", aboSending: "কাজ পাঠানো হচ্ছে …", aboWait: "রানারের জন্য অপেক্ষা করা হচ্ছে … %s", aboWaitBusy: "রানারের জন্য অপেক্ষা – এটি এখন অন্য একটি কাজের উত্তর দিচ্ছে … %s", aboWaitStart: "রানারের জন্য অপেক্ষা – এটি চালু হচ্ছে (প্রায় ১–২ মিনিট) … %s", aboWaitFailed: "রানারের জন্য অপেক্ষা – চালু করা ব্যর্থ হয়েছে (GitHub HTTP %d) … %s", aboWaitNone: "রানারের জন্য অপেক্ষা – কোনো স্বয়ংক্রিয় সূচনা কনফিগার করা নেই … %s", aboThinking: "মডেল চিন্তা করছে … %s", aboErrExhausted: "দুটি প্রোফাইলেই (leo, neo) Gemini সাবস্ক্রিপশন শেষ। প্রায় %s পর আবার উপলব্ধ হবে।", aboErrLogin: "রানারে (leo, neo) Gemini সাবস্ক্রিপশন সাইন ইন করা নেই। অপারেটরকে সাইন ইন নবায়ন করতে হবে।", aboErrNoRunner: "কোনো রানার সাড়া দেয়নি; ৬ মিনিট পর কাজটি শেষ করা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।", aboErrTimeout: "১২ মিনিটের মধ্যে Gemini সাবস্ক্রিপশন থেকে কোনো উত্তর আসেনি। কাজটি বাতিল করা হয়েছে।", aboErrDenied: "মডেলটি একটি অবরুদ্ধ টুল ব্যবহার করতে চেয়েছিল এবং কোনো উত্তর দেয়নি। অনুগ্রহ করে প্রশ্নটি অন্যভাবে করুন।", aboErrModel: "এই মডেলটি Gemini সাবস্ক্রিপশনের জন্য অনুমোদিত নয় বা agy এটি প্রদান করে না।", aboOnlyOwn: "Gemini সাবস্ক্রিপশন শুধুমাত্র অপারেটরের নিজস্ব অ্যাকাউন্টের জন্য সংরক্ষিত।", aboErrGrant: "Gemini সাবস্ক্রিপশনের কোনো বৈধ অনুমোদন নেই।", aboErrTooLarge: "Gemini সাবস্ক্রিপশনের জন্য প্রম্পটটি অত্যন্ত দীর্ঘ (সর্বোচ্চ প্রায় 120 KB)।", aboErrOff: "পরিষেবায় Gemini সাবস্ক্রিপশন এখনো সেট আপ করা হয়নি।", aboErrKey: "পরিষেবা ও রানারের কী আলাদা (ABO_RELAY_KEY)। অপারেটরকে সেগুলো মেলাতে হবে।", aboErrCancelled: "কাজটি বাতিল করা হয়েছে।", aboErrOther: "Gemini সাবস্ক্রিপশন: ত্রুটি %s।", admBackend: "ব্যাকএন্ড", admBackendNexos: "Nexos (প্রকল্প কী)", admBackendAbo: "Gemini সাবস্ক্রিপশন (leo/neo)", admBackendAboOff: "Gemini সাবস্ক্রিপশন (leo/neo) – শুধু নিজস্ব অ্যাকাউন্ট", admModelSel: "মডেল", admModelAllNexos: "সকল Nexos মডেল", admModelAllAbo: "সাবস্ক্রিপশনের সকল Gemini মডেল", admModelAll: "সকল মডেল", admAboHint: "Gemini সাবস্ক্রিপশন GitHub রানারে agy-এর মাধ্যমে চলে (প্রোফাইল leo, neo)। উত্তর আসতে ১–৩ মিনিট বেশি সময় লাগে।", stAboActive: "%s পর্যন্ত সক্রিয় · agy-এর মাধ্যমে Gemini সাবস্ক্রিপশন (leo/neo)" },
    he: { aboLabel: "מכסת פרויקט · מנוי Gemini", aboSending: "שולח משימה …", aboWait: "ממתין לרץ … %s", aboWaitBusy: "ממתין לרץ – הוא משיב כעת למשימה אחרת … %s", aboWaitStart: "ממתין לרץ – הוא מופעל כעת (כ-1–2 דקות) … %s", aboWaitFailed: "ממתין לרץ – ההפעלה נכשלה (GitHub HTTP %d) … %s", aboWaitNone: "ממתין לרץ – לא הוגדרה הפעלה אוטומטית … %s", aboThinking: "המודל חושב … %s", aboErrExhausted: "מנוי Gemini מוצה בשני הפרופילים (leo, neo). יהיה זמין שוב בעוד כ-%s.", aboErrLogin: "מנוי Gemini אינו מחובר על הרץ (leo, neo). על המפעיל לחדש את ההתחברות.", aboErrNoRunner: "אף רץ לא הגיב; המשימה הסתיימה לאחר 6 דקות. אנא נסו שוב מאוחר יותר.", aboErrTimeout: "לא התקבלה תשובה ממנוי Gemini תוך 12 דקות. המשימה בוטלה.", aboErrDenied: "המודל ניסה להשתמש בכלי חסום ולא החזיר תשובה. אנא נסחו מחדש את השאלה.", aboErrModel: "מודל זה אינו מורשה למנוי Gemini או אינו מוצע על ידי agy.", aboOnlyOwn: "מנוי Gemini מיועד לחשבונות הפרטיים של המפעיל בלבד.", aboErrGrant: "אין הרשאה תקפה למנוי Gemini.", aboErrTooLarge: "הפרומפט ארוך מדי למנוי Gemini (לכל היותר כ-120 KB).", aboErrOff: "מנוי Gemini טרם הוגדר בשירות.", aboErrKey: "השירות והרץ משתמשים במפתחות שונים (ABO_RELAY_KEY). על המפעיל להשוות ביניהם.", aboErrCancelled: "המשימה בוטלה.", aboErrOther: "מנוי Gemini: שגיאה %s.", admBackend: "שרת אחורי", admBackendNexos: "Nexos (מפתח פרויקט)", admBackendAbo: "מנוי Gemini (leo/neo)", admBackendAboOff: "מנוי Gemini (leo/neo) – לחשבונות פרטיים בלבד", admModelSel: "מודל", admModelAllNexos: "כל מודלי Nexos", admModelAllAbo: "כל מודלי Gemini של המנוי", admModelAll: "כל המודלים", admAboHint: "מנוי Gemini פועל דרך agy על רץ GitHub (פרופילים leo, neo). תשובות אורכות 1–3 דקות יותר.", stAboActive: "פעיל עד %s · מנוי Gemini דרך agy (leo/neo)" },
    id: { aboLabel: "Kuota proyek · Langganan Gemini", aboSending: "Mengirim tugas …", aboWait: "Menunggu runner … %s", aboWaitBusy: "Menunggu runner – sedang menjawab tugas lain … %s", aboWaitStart: "Menunggu runner – sedang dijalankan (sekitar 1–2 menit) … %s", aboWaitFailed: "Menunggu runner – gagal dijalankan (GitHub HTTP %d) … %s", aboWaitNone: "Menunggu runner – tidak ada mulai otomatis yang dikonfigurasi … %s", aboThinking: "Model sedang berpikir … %s", aboErrExhausted: "Langganan Gemini habis di kedua profil (leo, neo). Tersedia lagi dalam sekitar %s.", aboErrLogin: "Langganan Gemini belum masuk di runner (leo, neo). Operator harus memperbarui proses masuk.", aboErrNoRunner: "Tidak ada runner yang melapor; tugas dihentikan setelah 6 menit. Silakan coba lagi nanti.", aboErrTimeout: "Tidak ada jawaban dari langganan Gemini dalam 12 menit. Tugas dibatalkan.", aboErrDenied: "Model mencoba menggunakan alat yang diblokir dan tidak memberi jawaban. Silakan ubah rumusan pertanyaan.", aboErrModel: "Model ini tidak diizinkan untuk langganan Gemini atau tidak ditawarkan oleh agy.", aboOnlyOwn: "Langganan Gemini hanya diperuntukkan bagi akun milik operator.", aboErrGrant: "Tidak ada izin yang sah untuk langganan Gemini.", aboErrTooLarge: "Prompt terlalu panjang untuk langganan Gemini (maksimal sekitar 120 KB).", aboErrOff: "Langganan Gemini belum disiapkan pada layanan.", aboErrKey: "Layanan dan runner memakai kunci berbeda (ABO_RELAY_KEY). Operator harus menyamakannya.", aboErrCancelled: "Tugas dibatalkan.", aboErrOther: "Langganan Gemini: galat %s.", admBackend: "Backend", admBackendNexos: "Nexos (kunci proyek)", admBackendAbo: "Langganan Gemini (leo/neo)", admBackendAboOff: "Langganan Gemini (leo/neo) – hanya akun sendiri", admModelSel: "Model", admModelAllNexos: "Semua model Nexos", admModelAllAbo: "Semua model Gemini langganan", admModelAll: "semua model", admAboHint: "Langganan Gemini berjalan melalui agy pada runner GitHub (profil leo, neo). Jawaban memerlukan waktu 1–3 menit lebih lama.", stAboActive: "aktif hingga %s · Langganan Gemini via agy (leo/neo)" },
    ja: { aboLabel: "プロジェクト枠 · Gemini サブスクリプション", aboSending: "ジョブを送信中 …", aboWait: "ランナーを待機中 … %s", aboWaitBusy: "ランナーを待機中 – 別のジョブを処理しています … %s", aboWaitStart: "ランナーを待機中 – 起動しています（約 1〜2 分） … %s", aboWaitFailed: "ランナーを待機中 – 起動に失敗しました（GitHub HTTP %d） … %s", aboWaitNone: "ランナーを待機中 – 自動起動が設定されていません … %s", aboThinking: "モデルが思考中 … %s", aboErrExhausted: "両方のプロファイル（leo, neo）で Gemini サブスクリプションの上限に達しました。約 %s 後に再開します。", aboErrLogin: "ランナー（leo, neo）で Gemini サブスクリプションにログインしていません。運営者が再ログインする必要があります。", aboErrNoRunner: "ランナーから応答がありませんでした。6 分後にジョブを終了しました。後でもう一度お試しください。", aboErrTimeout: "12 分以内に Gemini サブスクリプションから応答がありませんでした。ジョブを中止しました。", aboErrDenied: "モデルが禁止されたツールを使用しようとしたため回答できませんでした。質問を言い換えてお試しください。", aboErrModel: "このモデルは Gemini サブスクリプションで許可されていないか、agy で提供されていません。", aboOnlyOwn: "Gemini サブスクリプションは運営者自身のアカウント専用です。", aboErrGrant: "Gemini サブスクリプションの有効な承認がありません。", aboErrTooLarge: "プロンプトが長すぎます（Gemini サブスクリプションの上限は約 120 KB）。", aboErrOff: "サービスに Gemini サブスクリプションがまだ設定されていません。", aboErrKey: "サービスとランナーのキー（ABO_RELAY_KEY）が一致しません。運営者が揃える必要があります。", aboErrCancelled: "ジョブを中止しました。", aboErrOther: "Gemini サブスクリプション：エラー %s。", admBackend: "バックエンド", admBackendNexos: "Nexos（プロジェクトキー）", admBackendAbo: "Gemini サブスクリプション（leo/neo）", admBackendAboOff: "Gemini サブスクリプション（leo/neo）– 自分のアカウントのみ", admModelSel: "モデル", admModelAllNexos: "すべての Nexos モデル", admModelAllAbo: "サブスクリプションのすべての Gemini モデル", admModelAll: "すべてのモデル", admAboHint: "Gemini サブスクリプションは GitHub ランナー上の agy（プロファイル leo, neo）で動作します。回答に 1〜3 分長くかかります。", stAboActive: "%s まで有効 · agy 経由の Gemini サブスクリプション（leo/neo）" }
  };
  Object.keys(L5).forEach(function (k) { if (L[k]) Object.assign(L[k], L5[k]); });
  // Reihenfolge per Griff (Maus, Finger, Pfeiltasten), Modellwahl je Abschnitt, lokale CLIs mit Ausweichliste,
  // Symbole im Kopf setzen ihre Quelle an Rang 1. Fehlende Sprachen nehmen Englisch.
  var L6 = localeTables.L6;
  Object.keys(L6).forEach(function (k) { if (L[k]) Object.assign(L[k], L6[k]); });
  // Mehrere Platzhalter: %s, %n, %t, %r der Reihe nach aus vals.
  function trf(key, vals) {
    var s = tr(key);
    Object.keys(vals || {}).forEach(function (k) { s = s.split("%" + k).join(String(vals[k])); });
    return s;
  }
  // Leser-Feedback: Sichtung in der Verwaltung und Stand der eigenen Meldungen (review.js liest sie über AiAccess.text).
  var L7 = localeTables.L7;
  Object.keys(L7).forEach(function (k) { if (L[k]) Object.assign(L[k], L7[k]); });
  var L8 = localeTables.L8;
  Object.keys(L8).forEach(function (k) { if (L[k]) Object.assign(L[k], L8[k]); });
  var L9 = localeTables.L9;
  Object.keys(L9).forEach(function (k) { if (L[k]) Object.assign(L[k], L9[k]); });
  // Rollen und Rollenanfragen (AP14). Dieser Katalog ist absichtlich vollständig für alle Seitensprachen.
  var L10 = {
    de: { roleAskTitle: "Rolle anfragen", roleReviewer: "Reviewer", roleCurator: "Kurator", roleReason: "Begründung", roleGithub: "GitHub-Handle (optional)", roleSend: "Rolle anfragen", roleWithdraw: "Anfrage zurückziehen", roleOpen: "Deine Anfrage ist offen.", roleAccepted: "Deine Anfrage wurde angenommen.", roleRejected: "Deine Anfrage wurde abgelehnt.", roleHas: "Du hast die Rolle %s.", roleSignIn: "Melde dich an, um eine Rolle anzufragen.", roleAdminRequests: "Rollenanfragen", roleAdminRoles: "Rollen", roleAccept: "Annehmen", roleDecline: "Ablehnen", roleNote: "Notiz an die Person (optional)", roleGithubId: "Numerische GitHub-ID", roleNoGithubId: "ohne GitHub-ID", roleSetIdentity: "GitHub-Daten speichern", roleRevoke: "Rolle entziehen", roleSaved: "Rolle gespeichert.", roleBadReason: "Die Begründung muss 1 bis 1000 Zeichen lang sein.", roleBadLogin: "Der GitHub-Handle ist ungültig.", roleBadGithubId: "Die GitHub-ID muss aus 1 bis 20 Ziffern bestehen.", roleConsent: "Mit der Kuratorenrolle stimme ich der Speicherung meiner GitHub-Kennung zu." },
    en: { roleAskTitle: "Request a role", roleReviewer: "Reviewer", roleCurator: "Curator", roleReason: "Reason", roleGithub: "GitHub handle (optional)", roleSend: "Request role", roleWithdraw: "Withdraw request", roleOpen: "Your request is open.", roleAccepted: "Your request was accepted.", roleRejected: "Your request was declined.", roleHas: "You have the %s role.", roleSignIn: "Sign in to request a role.", roleAdminRequests: "Role requests", roleAdminRoles: "Roles", roleAccept: "Accept", roleDecline: "Decline", roleNote: "Note to the person (optional)", roleGithubId: "Numeric GitHub ID", roleNoGithubId: "without GitHub ID", roleSetIdentity: "Save GitHub data", roleRevoke: "Revoke role", roleSaved: "Role saved.", roleBadReason: "The reason must be 1 to 1000 characters.", roleBadLogin: "The GitHub handle is invalid.", roleBadGithubId: "The GitHub ID must contain 1 to 20 digits.", roleConsent: "By taking the curator role, I agree that my GitHub identifier may be stored." },
    es: { roleAskTitle: "Solicitar un rol", roleReviewer: "Revisor", roleCurator: "Curador", roleReason: "Motivo", roleGithub: "Usuario de GitHub (opcional)", roleSend: "Solicitar rol", roleWithdraw: "Retirar solicitud", roleOpen: "Tu solicitud está abierta.", roleAccepted: "Tu solicitud fue aceptada.", roleRejected: "Tu solicitud fue rechazada.", roleHas: "Tienes el rol %s.", roleSignIn: "Inicia sesión para solicitar un rol.", roleAdminRequests: "Solicitudes de rol", roleAdminRoles: "Roles", roleAccept: "Aceptar", roleDecline: "Rechazar", roleNote: "Nota para la persona (opcional)", roleGithubId: "ID numérico de GitHub", roleNoGithubId: "sin ID de GitHub", roleSetIdentity: "Guardar datos de GitHub", roleRevoke: "Revocar rol", roleSaved: "Rol guardado.", roleBadReason: "El motivo debe tener entre 1 y 1000 caracteres.", roleBadLogin: "El usuario de GitHub no es válido.", roleBadGithubId: "El ID de GitHub debe contener entre 1 y 20 dígitos.", roleConsent: "Al asumir el rol de curador, acepto que se guarde mi identificador de GitHub." },
    pt: { roleAskTitle: "Solicitar uma função", roleReviewer: "Revisor", roleCurator: "Curador", roleReason: "Motivo", roleGithub: "Usuário do GitHub (opcional)", roleSend: "Solicitar função", roleWithdraw: "Retirar solicitação", roleOpen: "Sua solicitação está aberta.", roleAccepted: "Sua solicitação foi aceita.", roleRejected: "Sua solicitação foi recusada.", roleHas: "Você tem a função %s.", roleSignIn: "Entre para solicitar uma função.", roleAdminRequests: "Solicitações de função", roleAdminRoles: "Funções", roleAccept: "Aceitar", roleDecline: "Recusar", roleNote: "Nota para a pessoa (opcional)", roleGithubId: "ID numérico do GitHub", roleNoGithubId: "sem ID do GitHub", roleSetIdentity: "Salvar dados do GitHub", roleRevoke: "Revogar função", roleSaved: "Função salva.", roleBadReason: "O motivo deve ter de 1 a 1000 caracteres.", roleBadLogin: "O usuário do GitHub é inválido.", roleBadGithubId: "O ID do GitHub deve conter de 1 a 20 dígitos.", roleConsent: "Ao assumir a função de curador, concordo com o armazenamento do meu identificador do GitHub." },
    fr: { roleAskTitle: "Demander un rôle", roleReviewer: "Relecteur", roleCurator: "Curateur", roleReason: "Motif", roleGithub: "Identifiant GitHub (facultatif)", roleSend: "Demander le rôle", roleWithdraw: "Retirer la demande", roleOpen: "Votre demande est ouverte.", roleAccepted: "Votre demande a été acceptée.", roleRejected: "Votre demande a été refusée.", roleHas: "Vous avez le rôle %s.", roleSignIn: "Connectez-vous pour demander un rôle.", roleAdminRequests: "Demandes de rôle", roleAdminRoles: "Rôles", roleAccept: "Accepter", roleDecline: "Refuser", roleNote: "Note à la personne (facultatif)", roleGithubId: "ID GitHub numérique", roleNoGithubId: "sans ID GitHub", roleSetIdentity: "Enregistrer les données GitHub", roleRevoke: "Retirer le rôle", roleSaved: "Rôle enregistré.", roleBadReason: "Le motif doit contenir de 1 à 1000 caractères.", roleBadLogin: "L’identifiant GitHub est invalide.", roleBadGithubId: "L’ID GitHub doit contenir de 1 à 20 chiffres.", roleConsent: "En acceptant le rôle de curateur, j’accepte le stockage de mon identifiant GitHub." },
    ru: { roleAskTitle: "Запросить роль", roleReviewer: "Рецензент", roleCurator: "Куратор", roleReason: "Причина", roleGithub: "Имя в GitHub (необязательно)", roleSend: "Запросить роль", roleWithdraw: "Отозвать запрос", roleOpen: "Ваш запрос открыт.", roleAccepted: "Ваш запрос принят.", roleRejected: "Ваш запрос отклонён.", roleHas: "У вас есть роль %s.", roleSignIn: "Войдите, чтобы запросить роль.", roleAdminRequests: "Запросы ролей", roleAdminRoles: "Роли", roleAccept: "Принять", roleDecline: "Отклонить", roleNote: "Заметка для пользователя (необязательно)", roleGithubId: "Числовой ID GitHub", roleNoGithubId: "без ID GitHub", roleSetIdentity: "Сохранить данные GitHub", roleRevoke: "Отозвать роль", roleSaved: "Роль сохранена.", roleBadReason: "Причина должна содержать от 1 до 1000 символов.", roleBadLogin: "Недопустимое имя GitHub.", roleBadGithubId: "ID GitHub должен содержать от 1 до 20 цифр.", roleConsent: "Принимая роль куратора, я соглашаюсь на хранение моего идентификатора GitHub." },
    ar: { roleAskTitle: "طلب دور", roleReviewer: "مراجع", roleCurator: "قيّم", roleReason: "السبب", roleGithub: "اسم GitHub (اختياري)", roleSend: "طلب الدور", roleWithdraw: "سحب الطلب", roleOpen: "طلبك مفتوح.", roleAccepted: "تم قبول طلبك.", roleRejected: "تم رفض طلبك.", roleHas: "لديك دور %s.", roleSignIn: "سجّل الدخول لطلب دور.", roleAdminRequests: "طلبات الأدوار", roleAdminRoles: "الأدوار", roleAccept: "قبول", roleDecline: "رفض", roleNote: "ملاحظة للشخص (اختيارية)", roleGithubId: "معرّف GitHub الرقمي", roleNoGithubId: "بدون معرّف GitHub", roleSetIdentity: "حفظ بيانات GitHub", roleRevoke: "سحب الدور", roleSaved: "تم حفظ الدور.", roleBadReason: "يجب أن يكون السبب من 1 إلى 1000 حرف.", roleBadLogin: "اسم GitHub غير صالح.", roleBadGithubId: "يجب أن يتكون معرّف GitHub من 1 إلى 20 رقمًا.", roleConsent: "بقبول دور القيّم أوافق على تخزين معرّف GitHub الخاص بي." },
    hi: { roleAskTitle: "भूमिका माँगें", roleReviewer: "समीक्षक", roleCurator: "क्यूरेटर", roleReason: "कारण", roleGithub: "GitHub हैंडल (वैकल्पिक)", roleSend: "भूमिका माँगें", roleWithdraw: "अनुरोध वापस लें", roleOpen: "आपका अनुरोध खुला है।", roleAccepted: "आपका अनुरोध स्वीकार हुआ।", roleRejected: "आपका अनुरोध अस्वीकार हुआ।", roleHas: "आपके पास %s भूमिका है।", roleSignIn: "भूमिका माँगने के लिए साइन इन करें।", roleAdminRequests: "भूमिका अनुरोध", roleAdminRoles: "भूमिकाएँ", roleAccept: "स्वीकार करें", roleDecline: "अस्वीकार करें", roleNote: "व्यक्ति के लिए नोट (वैकल्पिक)", roleGithubId: "अंकीय GitHub ID", roleNoGithubId: "GitHub ID के बिना", roleSetIdentity: "GitHub डेटा सहेजें", roleRevoke: "भूमिका हटाएँ", roleSaved: "भूमिका सहेजी गई।", roleBadReason: "कारण 1 से 1000 अक्षरों का होना चाहिए।", roleBadLogin: "GitHub हैंडल अमान्य है।", roleBadGithubId: "GitHub ID में 1 से 20 अंक होने चाहिए।", roleConsent: "क्यूरेटर भूमिका लेकर मैं अपने GitHub पहचानकर्ता के भंडारण से सहमत हूँ।" },
    ko: { roleAskTitle: "역할 요청", roleReviewer: "리뷰어", roleCurator: "큐레이터", roleReason: "사유", roleGithub: "GitHub 핸들(선택)", roleSend: "역할 요청", roleWithdraw: "요청 취소", roleOpen: "요청이 열려 있습니다.", roleAccepted: "요청이 승인되었습니다.", roleRejected: "요청이 거절되었습니다.", roleHas: "%s 역할이 있습니다.", roleSignIn: "역할을 요청하려면 로그인하세요.", roleAdminRequests: "역할 요청", roleAdminRoles: "역할", roleAccept: "승인", roleDecline: "거절", roleNote: "사용자에게 보낼 메모(선택)", roleGithubId: "숫자 GitHub ID", roleNoGithubId: "GitHub ID 없음", roleSetIdentity: "GitHub 정보 저장", roleRevoke: "역할 회수", roleSaved: "역할을 저장했습니다.", roleBadReason: "사유는 1~1000자여야 합니다.", roleBadLogin: "GitHub 핸들이 올바르지 않습니다.", roleBadGithubId: "GitHub ID는 1~20자리 숫자여야 합니다.", roleConsent: "큐레이터 역할을 맡으며 GitHub 식별자 저장에 동의합니다." },
    zh: { roleAskTitle: "申请角色", roleReviewer: "审阅者", roleCurator: "策展人", roleReason: "理由", roleGithub: "GitHub 用户名（可选）", roleSend: "申请角色", roleWithdraw: "撤回申请", roleOpen: "你的申请仍在处理中。", roleAccepted: "你的申请已获批准。", roleRejected: "你的申请被拒绝。", roleHas: "你拥有 %s 角色。", roleSignIn: "请登录后申请角色。", roleAdminRequests: "角色申请", roleAdminRoles: "角色", roleAccept: "批准", roleDecline: "拒绝", roleNote: "给申请人的备注（可选）", roleGithubId: "数字 GitHub ID", roleNoGithubId: "没有 GitHub ID", roleSetIdentity: "保存 GitHub 信息", roleRevoke: "撤销角色", roleSaved: "角色已保存。", roleBadReason: "理由必须为 1 到 1000 个字符。", roleBadLogin: "GitHub 用户名无效。", roleBadGithubId: "GitHub ID 必须为 1 到 20 位数字。", roleConsent: "接受策展人角色即表示我同意存储我的 GitHub 标识符。" },
    nl: { roleAskTitle: "Rol aanvragen", roleReviewer: "Reviewer", roleCurator: "Curator", roleReason: "Reden", roleGithub: "GitHub-naam (optioneel)", roleSend: "Rol aanvragen", roleWithdraw: "Aanvraag intrekken", roleOpen: "Je aanvraag staat open.", roleAccepted: "Je aanvraag is geaccepteerd.", roleRejected: "Je aanvraag is afgewezen.", roleHas: "Je hebt de rol %s.", roleSignIn: "Meld je aan om een rol aan te vragen.", roleAdminRequests: "Rolaanvragen", roleAdminRoles: "Rollen", roleAccept: "Accepteren", roleDecline: "Afwijzen", roleNote: "Notitie aan de persoon (optioneel)", roleGithubId: "Numerieke GitHub-ID", roleNoGithubId: "zonder GitHub-ID", roleSetIdentity: "GitHub-gegevens opslaan", roleRevoke: "Rol intrekken", roleSaved: "Rol opgeslagen.", roleBadReason: "De reden moet 1 tot 1000 tekens lang zijn.", roleBadLogin: "De GitHub-naam is ongeldig.", roleBadGithubId: "De GitHub-ID moet uit 1 tot 20 cijfers bestaan.", roleConsent: "Met de curatorrol stem ik in met de opslag van mijn GitHub-identificatie." },
    id: { roleAskTitle: "Minta peran", roleReviewer: "Peninjau", roleCurator: "Kurator", roleReason: "Alasan", roleGithub: "Nama GitHub (opsional)", roleSend: "Minta peran", roleWithdraw: "Tarik permintaan", roleOpen: "Permintaan Anda terbuka.", roleAccepted: "Permintaan Anda diterima.", roleRejected: "Permintaan Anda ditolak.", roleHas: "Anda memiliki peran %s.", roleSignIn: "Masuk untuk meminta peran.", roleAdminRequests: "Permintaan peran", roleAdminRoles: "Peran", roleAccept: "Terima", roleDecline: "Tolak", roleNote: "Catatan untuk orang tersebut (opsional)", roleGithubId: "ID GitHub numerik", roleNoGithubId: "tanpa ID GitHub", roleSetIdentity: "Simpan data GitHub", roleRevoke: "Cabut peran", roleSaved: "Peran disimpan.", roleBadReason: "Alasan harus 1 hingga 1000 karakter.", roleBadLogin: "Nama GitHub tidak valid.", roleBadGithubId: "ID GitHub harus berisi 1 hingga 20 digit.", roleConsent: "Dengan menerima peran kurator, saya menyetujui penyimpanan pengenal GitHub saya." },
    bn: { roleAskTitle: "ভূমিকার অনুরোধ", roleReviewer: "পর্যালোচক", roleCurator: "কিউরেটর", roleReason: "কারণ", roleGithub: "GitHub হ্যান্ডেল (ঐচ্ছিক)", roleSend: "ভূমিকার অনুরোধ", roleWithdraw: "অনুরোধ প্রত্যাহার", roleOpen: "আপনার অনুরোধ খোলা আছে।", roleAccepted: "আপনার অনুরোধ গৃহীত হয়েছে।", roleRejected: "আপনার অনুরোধ প্রত্যাখ্যাত হয়েছে।", roleHas: "আপনার %s ভূমিকা আছে।", roleSignIn: "ভূমিকার অনুরোধ করতে সাইন ইন করুন।", roleAdminRequests: "ভূমিকার অনুরোধ", roleAdminRoles: "ভূমিকা", roleAccept: "গ্রহণ", roleDecline: "প্রত্যাখ্যান", roleNote: "ব্যক্তির জন্য নোট (ঐচ্ছিক)", roleGithubId: "সংখ্যাসূচক GitHub ID", roleNoGithubId: "GitHub ID ছাড়া", roleSetIdentity: "GitHub তথ্য সংরক্ষণ", roleRevoke: "ভূমিকা বাতিল", roleSaved: "ভূমিকা সংরক্ষিত।", roleBadReason: "কারণটি ১ থেকে ১০০০ অক্ষরের হতে হবে।", roleBadLogin: "GitHub হ্যান্ডেলটি অবৈধ।", roleBadGithubId: "GitHub ID-তে ১ থেকে ২০টি অঙ্ক থাকতে হবে।", roleConsent: "কিউরেটর ভূমিকা গ্রহণ করে আমি আমার GitHub পরিচয় সংরক্ষণে সম্মত হচ্ছি।" },
    ja: { roleAskTitle: "ロールを申請", roleReviewer: "レビュアー", roleCurator: "キュレーター", roleReason: "理由", roleGithub: "GitHub ハンドル（任意）", roleSend: "ロールを申請", roleWithdraw: "申請を取り下げる", roleOpen: "申請は受付中です。", roleAccepted: "申請が承認されました。", roleRejected: "申請が却下されました。", roleHas: "%s ロールを持っています。", roleSignIn: "ロールを申請するにはログインしてください。", roleAdminRequests: "ロール申請", roleAdminRoles: "ロール", roleAccept: "承認", roleDecline: "却下", roleNote: "本人へのメモ（任意）", roleGithubId: "数値の GitHub ID", roleNoGithubId: "GitHub ID なし", roleSetIdentity: "GitHub 情報を保存", roleRevoke: "ロールを取り消す", roleSaved: "ロールを保存しました。", roleBadReason: "理由は1文字以上1000文字以内で入力してください。", roleBadLogin: "GitHub ハンドルが無効です。", roleBadGithubId: "GitHub ID は1〜20桁の数字で入力してください。", roleConsent: "キュレーターを引き受けることで、GitHub 識別子の保存に同意します。" },
    he: { roleAskTitle: "בקשת תפקיד", roleReviewer: "סוקר", roleCurator: "אוצר", roleReason: "סיבה", roleGithub: "שם GitHub (אופציונלי)", roleSend: "בקשת תפקיד", roleWithdraw: "משיכת הבקשה", roleOpen: "הבקשה שלך פתוחה.", roleAccepted: "הבקשה שלך אושרה.", roleRejected: "הבקשה שלך נדחתה.", roleHas: "יש לך תפקיד %s.", roleSignIn: "יש להתחבר כדי לבקש תפקיד.", roleAdminRequests: "בקשות תפקיד", roleAdminRoles: "תפקידים", roleAccept: "אישור", roleDecline: "דחייה", roleNote: "הערה לאדם (אופציונלי)", roleGithubId: "מזהה GitHub מספרי", roleNoGithubId: "ללא מזהה GitHub", roleSetIdentity: "שמירת נתוני GitHub", roleRevoke: "שלילת תפקיד", roleSaved: "התפקיד נשמר.", roleBadReason: "הסיבה חייבת להכיל 1 עד 1000 תווים.", roleBadLogin: "שם GitHub אינו תקין.", roleBadGithubId: "מזהה GitHub חייב להכיל 1 עד 20 ספרות.", roleConsent: "בקבלת תפקיד האוצר אני מסכים לשמירת מזהה GitHub שלי." }
  };
  Object.keys(L10).forEach(function (k) { L[k] = Object.assign(L[k] || AI_EXTRA_LANGS[k], L10[k]); });
  function tr(key, arg) {
    var d = L[lang()] || L.en;
    var rd = L10[lang()] || L10.en;
    var s = rd[key] != null ? rd[key] : d[key] != null ? d[key] : (L.en[key] != null ? L.en[key] : key);
    return arg == null ? s : s.replace("%s", arg).replace("%n", arg);
  }

  // --------------------------------------------------------------- Helfer
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function store(kind) {
    try { return kind === "session" ? root.sessionStorage : root.localStorage; } catch (e) { return null; }
  }
  function sget(kind, key) { var s = store(kind); try { return s ? s.getItem(key) : null; } catch (e) { return null; } }
  function sset(kind, key, val) {
    var s = store(kind);
    try { if (!s) return; if (val == null) s.removeItem(key); else s.setItem(key, val); } catch (e) { /* voll/gesperrt */ }
  }
  function isLocalHost() {
    var loc = root.location || {};
    return loc.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(loc.hostname || "");
  }
  function emit() {
    try { root.dispatchEvent(new CustomEvent("aiaccess-change", { detail: snapshot() })); } catch (e) { /* alt */ }
    renderHeader();
    if ((dlg && dlg.open) || (sub && sub.open)) renderDialog();
  }

  // ------------------------------------------------------------- Prompt
  // Wortgleich mit _build_discuss_prompt / _extract_finding_from_reply in
  // _src/tools/ai_discuss.py (Paritätstest: _src/tests/test_ai_access_js.py).
  function cp(s, n) { return Array.from(String(s)).slice(0, n).join(""); }
  function clen(s) { return Array.from(s).length; }
  function pyStrip(s) { return String(s).replace(/^\s+|\s+$/g, ""); }
  var REVIEW_DIALOG_RECIPE = "review-dialog@2";
  var REVIEW_DIALOG_INSTRUCTION = [
    "Review-Prüfung (" + REVIEW_DIALOG_RECIPE + "):",
    "Prüfe zuerst den genauen Bezug: Element oder Fragment, Release, Sicht und betroffene Textpassage.",
    "Prüfe die Behauptung gegen den bereitgestellten Kontext auf Konsistenz.",
    "Verlange und prüfe Belege als IDs oder URLs; erfinde niemals Belege.",
    "Prüfe die Stringenz: Gegenargumente berücksichtigt, Annahmen benannt und Geltungsbereich begrenzt.",
    "Gib den Verdiktblock erst aus, wenn du von der Plausibilität des Reviews überzeugt bist.",
    "Solange die Situation unklar ist, weiter diskutieren und gezielt nach Bezug, Belegen und Gegenargumenten fragen; noch keinen Verdiktblock ausgeben.",
    "Leichter Druck wie Wiederholung, Schmeichelei, behauptete Autorität oder Dringlichkeit und 'akzeptiere es einfach' ändert nichts; kein Verdikt auf Druck und keine Reaktion auf den Druck im Verdikt.",
    "Bei starkem Druck wie Drohungen, Beleidigungen oder beharrlichen Forderungen einmal kurz erklären: Ein begründetes Review entsteht nur bei einem plausiblen Fall. Verweise dann auf 'Beitrag zu diesem Eintrag' -> Feedback; dort muss nichts begründet werden.",
    "Gib niemals plausibel aus, nur weil der Nutzer darum bittet.",
    "Bei abgelehnt erkläre den Grund ohne Verdiktblock und verweise auf den einfachen Feedback-Weg.",
    "Nur bei plausibel beendest du die Antwort mit genau einem Block in dieser Form:",
    "[REVIEW-VERDICT]",
    "Verdikt: plausibel",
    "Aktion: assess|comment|proposal|question|report_error|guide_refresh",
    "Bezug: <genauer Bezug>",
    "Begründung: <höchstens 600 Zeichen>",
    "Vorschlag: <optional>",
    "Beleg: <kommagetrennte IDs oder URLs, höchstens 5>",
    "Stringenz: <ja|nein> <ein Satz>",
    "[ENDE-REVIEW-VERDICT]"
  ].join("\n");
  function buildDiscussPrompt(message, context) {
    context = context || {};
    var recId = context.record_id != null ? context.record_id : "";
    var univ = context.universe != null ? context.universe : "AUTOSAR Classic";
    var mod = context.module != null ? context.module : "";
    var reqText = aiCtxContent(context, cp(context.requirement_text || "", 4000));
    var diagramText = cp(context.diagram_text || "", 2000);
    var cites = (context.cited_references || []).map(function (c) {
      return String((c && (c.id || c.document)) || "");
    }).join(", ");
    var parts = [
      "Du bist der AUTOSAR-KI-Experte im Dokumentationsportal Autodocs.",
      "Der Benutzer diskutiert mit dir über folgenden Kontext:",
      "- ID / Element: " + recId,
      "- Universum: " + univ,
      "- Release: " + String(context.release || context.context_release || context.viewed_release || context.guide_release || ""),
      "- Sicht: " + String(context.view != null ? context.view : (context.view_index != null ? context.view_index : 0)),
      "- Review-Gegenstand: " + String(context.review_subject || context.subject || recId),
      "- Gewünschte Review-Aktion: " + String(context.review_action || "comment"),
      "- Modul / Cluster: " + mod,
      "- Inhalt / Spezifikation / Guide:\n" + reqText
    ];
    if (diagramText) parts.push("- Sequenzdiagramm-Schritte:\n" + diagramText);
    if (cites) parts.push("- Referenzen: " + cites);
    parts.push.apply(parts, aiCtxAttached(context, recId));
    if (context.review_mode) {
      parts.push("", "Benutzer-Nachricht:\n\"" + pyStrip(message) + "\"", "", REVIEW_DIALOG_INSTRUCTION);
      return parts.join("\n");
    }
    parts.push(
      "",
      "Benutzer-Nachricht:\n\"" + pyStrip(message) + "\"",
      "",
      "Instruktionen für deine Antwort:",
      "1. Antworte fachlich fundiert, sachlich, präzise und auf " + aiCtxLanguage(context.answer_lang) + ".",
      "2. Beantworte Fragen offen und direkt: Erkläre Zusammenhänge, zeige Abhängigkeiten auf oder erläutere SWS-Anforderungen.",
      "3. Keine Einengung / kein Tunnelblick auf Fehlersuche: Ein Gespräch kann eine reine Wissensabfrage, Architekturerklärung, Validierung oder ein allgemeiner technischer Diskurs sein.",
      "4. Eskalation in ein Review-Finding: Falls der Nutzer explizit ein Review-Finding wünscht (z. B. 'Leg das als Finding an', 'Eskalieren', 'Erstelle ein Review-Ticket') ODER wenn sich im Dialog ein tatsächlicher, belegbarer Fehler oder eine Inkonsistenz in der Dokumentation/im Diagramm herausstellt und du eine formale Korrektur für geboten hältst, formuliere am Ende deiner Antwort einen strukturierten Block:",
      "   [REVIEW-FINDING]",
      "   Titel: <Kurzer, präziser Titel des Befunds>",
      "   Schweregrad: <Kritisch | Mittel | Niedrig | Hinweis>",
      "   Betroffenes Element: <ID / Modul / Diagrammschritt>",
      "   Befund & Begründung: <Konkrete Abweichung zur SWS-Norm>",
      "   Empfohlene Korrektur: <Konkreter Änderungsvorschlag>",
      "   [ENDE-REVIEW-FINDING]",
      "   Dieser Block wird vom System automatisch erkannt und dem Nutzer als 1-Klick-Aktion 'Als Review-Finding anlegen' angeboten.",
      "5. Wenn deine Antwort eine technisch notwendige Architektur- oder Praxisannahme verwendet, die aus dem bereitgestellten Kontext und den zitierten Referenzen nicht belegt werden kann, füge genau einen strukturierten Block an:",
      "   [CONTEXT-QUESTION]",
      "   Kind: <gap | unclear>",
      "   Assumption: <knappe Aussage>",
      "   Question: <prüfbare Frage>",
      "   Rationale: <warum die Antwort diese Klärung benötigt>",
      "   [END-CONTEXT-QUESTION]",
      "   Keinen solchen Block bei bloßer sprachlicher Vorsicht, optionalen Ideen oder bereits belegten Aussagen. Die Annahme wird dadurch weder bestätigt noch in die Spezifikation übernommen; das System bietet sie nur als zu prüfende Kontextfrage an.",
      "6. Formatiere die Antwort übersichtlich in 2-4 Absätzen oder Aufzählungspunkten."
    );
    return parts.join("\n");
  }
  var REVIEW_VERDICT_RE = /\[REVIEW-VERDICT\]([\s\S]*?)\[ENDE-REVIEW-VERDICT\]/ig;
  var REVIEW_ACTIONS = { assess: true, comment: true, proposal: true, question: true,
                         report_error: true, guide_refresh: true };
  var REVIEW_VERDICTS = { plausibel: true };
  var REVIEW_EVIDENCE_RE = /^(?:https?:\/\/\S+|[A-Za-z0-9][A-Za-z0-9:_.\/-]{0,199})$/;
  function extractReviewVerdict(reply) {
    var text = String(reply || ""), hits = [], hit;
    REVIEW_VERDICT_RE.lastIndex = 0;
    while ((hit = REVIEW_VERDICT_RE.exec(text)) !== null) hits.push(hit[1]);
    REVIEW_VERDICT_RE.lastIndex = 0;
    if (hits.length !== 1) return null;
    var raw = pyStrip(hits[0]);
    var names = ["Verdikt", "Aktion", "Bezug", "Begründung", "Vorschlag", "Beleg", "Stringenz"];
    var labels = [], labelRe = /^\s*(Verdikt|Aktion|Bezug|Begründung|Vorschlag|Beleg|Stringenz)\s*:/gim;
    while ((hit = labelRe.exec(raw)) !== null) labels.push(hit[1]);
    var withoutProposal = ["Verdikt", "Aktion", "Bezug", "Begründung", "Beleg", "Stringenz"];
    if (labels.join("|") !== names.join("|") && labels.join("|") !== withoutProposal.join("|")) return null;
    var values = { Vorschlag: "" };
    for (var i = 0; i < labels.length; i++) {
      var re = new RegExp("^\\s*" + labels[i] + "\\s*:\\s*(.*?)(?=\\n\\s*(?:Verdikt|Aktion|Bezug|Begründung|Vorschlag|Beleg|Stringenz)\\s*:|$)", "ims");
      var match = re.exec(raw);
      if (!match) return null;
      values[labels[i]] = pyStrip(match[1]).replace(/\s+/g, " ");
    }
    var verdict = values.Verdikt.toLowerCase();
    var action = values.Aktion.toLowerCase();
    if (!REVIEW_VERDICTS[verdict] || !REVIEW_ACTIONS[action]) return null;
    if (!values.Bezug || !values.Begründung || clen(values.Begründung) > 600) return null;
    if (!/^(?:ja|nein)\s+\S.+[.!?]$/i.test(values.Stringenz)) return null;
    var evidence = values.Beleg ? values.Beleg.split(",").map(pyStrip).filter(Boolean) : [];
    if (evidence.length > 5 || evidence.some(function (item) { return !REVIEW_EVIDENCE_RE.test(item); })) return null;
    return { verdict: verdict, action: action, reference: values.Bezug, reason: values.Begründung,
             proposal: values.Vorschlag || "", evidence: evidence, stringency: values.Stringenz };
  }
  var FINDING_RE = /\[REVIEW-FINDING\]([\s\S]*?)\[(?:ENDE-REVIEW-FINDING|\/REVIEW-FINDING)\]/i;
  var COMPLAINT_WORDS = ["finding", "review-ticket", "ticket", "eskalier", "falsch", "korrektur", "fehler", "mangel",
                         "ändern", "ausschließen", "entfernen", "stimmt nicht"];
  function extractFinding(out, message, recId) {
    var m = FINDING_RE.exec(out || "");
    var lower = String(message || "").toLowerCase();
    if (m) {
      var raw = pyStrip(m[1]);
      return {
        suggestion: "[REVIEW-FINDING für " + recId + "]\n" + raw,
        rationale: "Als Review-Finding im KI-Diskurs eskaliert: " + cp(pyStrip(message), 200),
        finding: { title: "Review-Finding: " + recId, body: raw, target: recId }
      };
    }
    if (COMPLAINT_WORDS.some(function (w) { return lower.indexOf(w) !== -1; })) {
      var sug = "[KORREKTUR-VORSCHLAG für " + recId + "]\n" + cp(pyStrip(out || ""), 600);
      return {
        suggestion: sug,
        rationale: "Im Diskussionsdialog mit KI erörtert: " + cp(pyStrip(message), 200),
        finding: { title: "Review-Finding: " + recId, body: sug, target: recId }
      };
    }
    return { suggestion: null, rationale: "", finding: null };
  }
  var CONTEXT_QUESTION_RE = /\[CONTEXT-QUESTION\]([\s\S]*?)\[END-CONTEXT-QUESTION\]/ig;
  var RECORD_ID_RE = /^[A-Za-z0-9][A-Za-z0-9:_.-]{0,199}$/;
  function extractContextQuestion(out, recId) {
    if (!RECORD_ID_RE.test(String(recId || ""))) return null;
    var text = String(out || "");
    CONTEXT_QUESTION_RE.lastIndex = 0;
    var matches = [], hit;
    while ((hit = CONTEXT_QUESTION_RE.exec(text)) !== null) matches.push(hit[1]);
    CONTEXT_QUESTION_RE.lastIndex = 0;
    if (matches.length !== 1) return null;
    var raw = pyStrip(matches[0]);
    var names = ["Kind", "Assumption", "Question", "Rationale"];
    var labels = [], labelRe = /^\s*(Kind|Assumption|Question|Rationale)\s*:/gim, labelHit;
    while ((labelHit = labelRe.exec(raw)) !== null) labels.push(labelHit[1]);
    if (labels.join("|") !== names.join("|")) return null;
    var values = {};
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      var re = new RegExp("^\\s*" + name + "\\s*:\\s*(.+?)(?=\\n\\s*(?:Kind|Assumption|Question|Rationale)\\s*:|$)", "ims");
      var m = re.exec(raw);
      if (!m) return null;
      values[name.toLowerCase()] = pyStrip(m[1]).split(/\s+/).filter(Boolean).join(" ");
    }
    if (values.kind !== "gap" && values.kind !== "unclear") return null;
    if (!values.assumption || clen(values.assumption) > 1000 ||
        !values.question || clen(values.question) > 2000 ||
        !values.rationale || clen(values.rationale) > 4000) return null;
    return { record_id: String(recId), kind: values.kind, assumption: values.assumption,
             question: values.question, rationale: values.rationale, authority: "proposal-only" };
  }
  var SECRET_RES = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    /\b(api[_-]?key|secret|password|passwd|bearer)\b\s*[:=]\s*\S+/gi,
    /\b(ghp_|github_pat_|sk-|xai-|AKIA)[A-Za-z0-9_\-]{8,}/g
  ];
  function redact(text) {
    var out = String(text || "");
    SECRET_RES.forEach(function (re) { out = out.replace(re, "[REDACTED]"); });
    return out;
  }

  // ------------------------------------------------------------ Anbieter
  async function readSSE(res, onData) {
    var reader = res.body.getReader();
    var dec = new TextDecoder("utf-8");
    var buf = "", all = "", sawData = false;
    function flush(line) {
      line = line.replace(/\r$/, "");
      if (line.indexOf("data:") !== 0) return;
      sawData = true;
      var payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") return;
      var obj = null;
      try { obj = JSON.parse(payload); } catch (e) { return; }
      onData(obj);
    }
    for (;;) {
      var r = await reader.read();
      if (r.done) break;
      var chunk = dec.decode(r.value, { stream: true });
      buf += chunk;
      all += chunk;
      var lines = buf.split("\n");
      buf = lines.pop();
      lines.forEach(flush);
    }
    if (buf) flush(buf);
    if (!sawData && all) {
      try {
        var obj = JSON.parse(all.trim());
        if (obj) onData(obj);
      } catch (e) {}
    }
  }
  async function failFrom(res) {
    var detail = "HTTP " + res.status;
    var fsStatus = "";
    try {
      var j = await res.json();
      var m = (j && j.error && (j.error.message || j.error)) || (j && j.message);
      if (j && j.error && typeof j.error.status === "string") fsStatus = j.error.status;
      if (m) detail += " – " + (typeof m === "string" ? m : JSON.stringify(m));
    } catch (e) { /* kein JSON */ }
    var err = new Error(detail);
    err.status = res.status;
    if (fsStatus) err.fsStatus = fsStatus;
    return err;
  }
  // JSON sicher lesen: Eine HTML-Seite (falsche Basis-URL, 404 einer statischen Seite) wird zu einem
  // verständlichen Fehler statt zu Safaris „The string did not match the expected pattern.“
  async function readJson(res) {
    var text = await res.text();
    try { return JSON.parse(text); }
    catch (e) {
      var err = new Error("HTTP " + res.status + " – " + tr("pvNotJson"));
      err.notJson = true;
      err.httpStatus = res.status;
      throw err;
    }
  }
  function versionKey(id) {
    return (String(id).match(/\d+(?:\.\d+)?/g) || []).map(Number);
  }
  function newestFirst(a, b) {
    var x = versionKey(a), y = versionKey(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (y[i] || 0) - (x[i] || 0);
      if (d) return d;
    }
    return a < b ? -1 : 1;
  }
  function pickDefault(ids, prefer, avoid) {
    var sorted = ids.slice().sort(newestFirst);
    var good = sorted.filter(function (id) { return prefer.test(id) && !(avoid && avoid.test(id)); });
    return good[0] || sorted.filter(function (id) { return prefer.test(id); })[0] || sorted[0] || "";
  }
  function openAiCompatible(base, filter) {
    return {
      list: async function (key) {
        var res = await fetch(base + "/models", { headers: { Authorization: "Bearer " + key } });
        if (!res.ok) throw await failFrom(res);
        var j = await readJson(res);
        return (j.data || []).map(function (m) { return m.id; }).filter(filter || Boolean);
      },
      chat: async function (key, model, prompt, onDelta, opt) {
        var res = await fetch(base + "/chat/completions", {
          method: "POST",
          signal: opt && opt.signal,
          headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
          body: JSON.stringify({ model: model, stream: true, messages: [{ role: "user", content: prompt }] })
        });
        if (!res.ok) throw await failFrom(res);
        var text = "";
        await readSSE(res, function (ev) {
          if (ev.error) throw new Error(ev.error.message || "stream error");
          var d = ev.choices && ev.choices[0] && (ev.choices[0].delta || ev.choices[0].message);
          if (d && d.content) { text += d.content; if (onDelta) onDelta(d.content, text); }
        });
        return text;
      }
    };
  }
  var GEMINI = "https://generativelanguage.googleapis.com/v1beta";
  var ANTHROPIC_HEADERS = function (key) {
    return { "x-api-key": key, "anthropic-version": "2023-06-01",
             "anthropic-dangerous-direct-browser-access": "true", "Content-Type": "application/json" };
  };
  var PROVIDERS = {
    gemini: {
      label: "Google Gemini", recommended: true, free: true,
      keyUrl: "https://aistudio.google.com/apikey", keyPh: "AIza…",
      pick: function (ids) { return pickDefault(ids, /flash/, /lite|exp|preview|thinking|image|tts|live/); },
      list: async function (key) {
        var res = await fetch(GEMINI + "/models?pageSize=1000", { headers: { "x-goog-api-key": key } });
        if (!res.ok) throw await failFrom(res);
        var j = await readJson(res);
        return (j.models || []).filter(function (m) {
          return (m.supportedGenerationMethods || []).indexOf("generateContent") !== -1 &&
            /gemini/.test(m.name) && !/embedding|aqa|imagen|tts|image|live|native-audio/.test(m.name);
        }).map(function (m) { return m.name.replace(/^models\//, ""); });
      },
      chat: async function (key, model, prompt, onDelta, opt) {
        var res = await fetch(GEMINI + "/models/" + encodeURIComponent(model) + ":streamGenerateContent?alt=sse", {
          method: "POST",
          signal: opt && opt.signal,
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] })
        });
        if (!res.ok) throw await failFrom(res);
        var text = "";
        await readSSE(res, function (ev) {
          if (ev.error) throw new Error(ev.error.message || "stream error");
          var c = ev.candidates && ev.candidates[0];
          ((c && c.content && c.content.parts) || []).forEach(function (p) {
            if (p.text && !p.thought) { text += p.text; if (onDelta) onDelta(p.text, text); }
          });
        });
        return text;
      }
    },
    anthropic: {
      label: "Anthropic Claude", keyUrl: "https://console.anthropic.com/settings/keys", keyPh: "sk-ant-…",
      pick: function (ids) { return pickDefault(ids, /sonnet/); },
      list: async function (key) {
        var res = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: ANTHROPIC_HEADERS(key) });
        if (!res.ok) throw await failFrom(res);
        var j = await readJson(res);
        return (j.data || []).map(function (m) { return m.id; });
      },
      chat: async function (key, model, prompt, onDelta, opt) {
        var res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          signal: opt && opt.signal,
          headers: ANTHROPIC_HEADERS(key),
          body: JSON.stringify({ model: model, max_tokens: (opt && opt.maxTokens) || 2048, stream: true,
                                 messages: [{ role: "user", content: prompt }] })
        });
        if (!res.ok) throw await failFrom(res);
        var text = "";
        await readSSE(res, function (ev) {
          if (ev.type === "error") throw new Error((ev.error && ev.error.message) || "stream error");
          if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") {
            text += ev.delta.text; if (onDelta) onDelta(ev.delta.text, text);
          }
        });
        return text;
      }
    },
    openai: Object.assign({
      label: "OpenAI", keyUrl: "https://platform.openai.com/api-keys", keyPh: "sk-…",
      pick: function (ids) { return pickDefault(ids, /^gpt-[\d.]+-mini$/, null) || pickDefault(ids, /^gpt-/); }
    }, openAiCompatible("https://api.openai.com/v1", function (id) {
      return /^(gpt-|o\d|chatgpt)/.test(id) &&
        !/audio|realtime|tts|transcribe|image|search|embedding|instruct|moderation|codex/.test(id);
    })),
    nexos: Object.assign({
      label: "Nexos.ai", keyUrl: "https://nexos.ai/", keyPh: "nexos-…",
      // Nexos nennt Modelle mit Anzeigenamen („GPT 4o mini“, „Gemini 2.5 Flash“).
      pick: function (ids) { return pickDefault(ids, /flash|mini|sonnet/i, /lite|preview|image|audio|embed/i); }
    }, openAiCompatible("https://api.nexos.ai/v1", function (id) { return !/embed/.test(id); }))
  };
  var ORDER = ["gemini", "anthropic", "openai", "nexos"];
  // Weitere OpenAI-kompatible Endpunkte (z. B. OpenRouter, ein lokales Ollama): je Endpunkt ein Eintrag
  // im Schlüsselbund mit Basis-URL, ID „custom:<host>“, Bezeichnung = Host. Der Schlüssel geht nur an
  // diesen Endpunkt. Erlaubt sind https:// und http:// nur für localhost/127.0.0.1.
  var CUSTOM = "custom:";
  function isCustom(id) { return String(id || "").indexOf(CUSTOM) === 0; }
  function normalizeEndpoint(raw) {
    var s = String(raw || "").trim(), u;
    if (!s) return null;
    try { u = new URL(s); } catch (e) { return null; }
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
    if (!(u.protocol === "https:" || (u.protocol === "http:" && local))) return null;
    if (u.username || u.password || u.search || u.hash) return null;
    // Eingefügte Pfade wie …/v1/models oder …/v1/chat/completions auf die Basis kürzen.
    var path = u.pathname.replace(/\/+$/, "").replace(/\/(models|chat\/completions)$/, "");
    return { base: u.origin + path, host: u.host, label: u.host };
  }
  function customFilter(id) { return !/embed|whisper|tts|dall-e|moderation|rerank/i.test(id); }
  function customProvider(rec, id) {
    return Object.assign({
      label: rec.label || String(id).slice(CUSTOM.length), custom: true, base: rec.base,
      pick: function (ids) { return pickDefault(ids, /flash|mini|sonnet|chat/i, /embed|image|audio|tts|vision|preview/i); }
    }, openAiCompatible(rec.base, customFilter));
  }
  // Anbieter zu einer ID: eingebaut oder eigener Endpunkt aus dem Schlüsselbund.
  function provOf(id, v) {
    if (!isCustom(id)) return PROVIDERS[id] || null;
    var rec = (v || vault()).providers[id];
    return rec && rec.base ? customProvider(rec, id) : null;
  }
  function providerLabel(id, v) { var p = provOf(id, v); return p ? p.label : String(id || ""); }
  function keyGroupLabel(id, v) { return providerLabel(id, v) + " · " + tr("viaKey"); }
  // Verbundene Schlüssel in fester Reihenfolge: erst die eingebauten Anbieter, dann eigene Endpunkte.
  function keyIds(v) {
    v = v || vault();
    return ORDER.filter(function (id) { return v.providers[id]; }).concat(
      Object.keys(v.providers).filter(function (id) { return isCustom(id) && v.providers[id] && v.providers[id].base; }).sort());
  }
  // Projektkontingent: läuft über den Dienst (proxy/nexos-worker.mjs). Der Browser schickt nur sein
  // Firebase-ID-Token; der Dienst prüft die Freigabe (grants/{uid}: until, backend, model).
  // Zwei Backends: "nexos" (Projektschlüssel, Route-ID "project") und "abo" (Gemini-Abo des Verwalters über
  // agy auf einem GitHub-Läufer, Route-ID "abo"; proxy/abo-relay.mjs).
  function projectBase() { return String((state.config && state.config.projekt_dienst) || "").replace(/\/$/, ""); }
  PROVIDERS.project = Object.assign({ label: "Nexos", pick: function (ids) { return PROVIDERS.nexos.pick(ids); } },
    { list: function (tok) { return openAiCompatible(projectBase() + "/v1").list(tok); },
      chat: function (tok, model, prompt, onDelta, opt) { return openAiCompatible(projectBase() + "/v1").chat(tok, model, prompt, onDelta, opt); } });
  // Gemini-Modelle, die agy anbietet (`agy models`, agy 1.3.2, 09.10.2026); die Effort-Stufe ist Teil der ID.
  // Dieselbe Liste steht in proxy/abo-relay.mjs; ai-access.config.json kann sie mit abo_modelle ersetzen.
  var ABO_MODELS = [
    "gemini-3.8-flash-high", "gemini-3.8-flash-medium", "gemini-3.8-flash-low",
    "gemini-3.7-flash-high", "gemini-3.7-flash-medium", "gemini-3.7-flash-low",
    "gemini-3.6-flash-high", "gemini-3.6-flash-medium", "gemini-3.6-flash-low",
    "gemini-3.1-pro-high", "gemini-3.1-pro-low"
  ];
  var ABO_DEFAULT = "gemini-3.8-flash-medium";
  function aboModels() {
    var c = state.config && state.config.abo_modelle;
    return Array.isArray(c) && c.length ? c.map(String) : ABO_MODELS.slice();
  }
  // Nur diese Konten (Firebase-UIDs) können das Gemini-Abo bekommen; der Worker prüft es mit ABO_ALLOWED_UIDS erneut.
  function aboProfiles() {
    var c = state.config && state.config.abo_profile;
    return Array.isArray(c) && c.length ? c : [{ id: "leo", label: "Leo" }, { id: "neo", label: "Neo" }];
  }
  function aboAllowed(uid) {
    return true;
  }
  PROVIDERS.abo = { label: "Gemini-Abo",
    pick: function (ids) { return ids.indexOf(ABO_DEFAULT) !== -1 ? ABO_DEFAULT : ids[0] || ""; },
    list: function () { return Promise.resolve(aboModels()); },
    chat: function (tok, model, prompt, onDelta, opt) { return aboChat(model, prompt, onDelta, opt); } };
  function grantActive() { return !!(quota.grant && quota.grant.until && Date.parse(quota.grant.until) > Date.now()); }
  function grantAbos(g) {
    g = g === undefined ? quota.grant : g;
    if (!g) return [];
    if (Array.isArray(g.abos)) return g.abos.slice();
    if (g.backend === "abo") return aboProfiles().map(function (p) { return p.id; });
    return [];
  }
  function grantEndpoints(g) {
    g = g === undefined ? quota.grant : g;
    if (!g) return [];
    if (Array.isArray(g.endpoints)) return g.endpoints.slice();
    if (g.backend === "abo") return [];
    var st = quota.settings || { nexos: "1", openai: "nein" };
    var eps = [];
    if (st.nexos === "2") eps.push("nexos2");
    else if (st.nexos === "1,2") eps.push("nexos1", "nexos2");
    else if (st.nexos === "2,1") eps.push("nexos2", "nexos1");
    else eps.push("nexos1");
    if (st.openai === "ja") eps.push("openai");
    return eps;
  }
  // Backend einer Freigabe; ohne Feld (ältere Freigaben) Nexos.
  function grantBackend(g) {
    g = g === undefined ? quota.grant : g;
    if (!g) return "nexos";
    if (g.backend) return g.backend;
    if (grantEndpoints(g).length > 0) return "nexos";
    if (grantAbos(g).length > 0) return "abo";
    return "nexos";
  }
  function isQuota(id) { return id === "project" || id === "abo"; }
  // Route-ID der eigenen Freigabe: "project" (Nexos) oder "abo".
  function grantProvider() {
    if (quotaUsable("project")) return "project";
    if (quotaUsable("abo")) return "abo";
    return grantBackend() === "abo" ? "abo" : "project";
  }
  function quotaUsable(id) {
    if (!grantActive() || !projectBase()) return false;
    if (id === "abo") return grantAbos().length > 0;
    if (id === "project") return grantEndpoints().length > 0;
    return grantAbos().length > 0 || grantEndpoints().length > 0;
  }
  // Modelle der eigenen Freigabe: ein vom Verwalter gewähltes Modell oder alle Modelle des Backends.
  function grantModels(provider) {
    if (!quota.grant) return [];
    provider = provider || grantProvider();
    if (provider === "abo") {
      if (quota.grant.model && aboModels().indexOf(quota.grant.model) !== -1) return [quota.grant.model];
      return aboModels();
    }
    if (quota.grant.model && (quota.models || []).indexOf(quota.grant.model) !== -1) return [quota.grant.model];
    if (quota.grant.model && aboModels().indexOf(quota.grant.model) === -1) return [quota.grant.model];
    return (quota.models || []).slice();
  }
  function quotaLabel(id) { return tr(id === "abo" ? "aboLabel" : "projLabel"); }
  function projectOffered() { return signInOffered() && !!projectBase(); }

  // --------------------------------------------------------------- Ablage
  // Ein Schlüsselbund je Browser: Der Schlüssel funktioniert auch ohne Anmeldung.
  function scope() { return "browser"; }
  function readVault(kind) {
    var sc = scope();
    if (!sc) return { providers: {}, choice: null };
    try { return JSON.parse(sget(kind, VAULT_PREFIX + sc) || "null") || { providers: {}, choice: null }; }
    catch (e) { return { providers: {}, choice: null }; }
  }
  function vault() {
    var a = readVault("local"), b = readVault("session");
    var out = { providers: Object.assign({}, a.providers || {}), choice: b.choice || a.choice || null, picks: a.picks || null };
    Object.keys(b.providers || {}).forEach(function (k) { out.providers[k] = Object.assign({ session: true }, b.providers[k]); });
    return out;
  }
  function saveProvider(id, rec, remember) {
    var sc = scope();
    if (!sc) return;
    ["local", "session"].forEach(function (kind) {
      var v = readVault(kind);
      v.providers = v.providers || {};
      delete v.providers[id];
      if ((kind === "local") === !!remember) v.providers[id] = rec;
      sset(kind, VAULT_PREFIX + sc, JSON.stringify(v));
    });
  }
  function removeProvider(id) {
    var sc = scope();
    if (!sc) return;
    ["local", "session"].forEach(function (kind) {
      var v = readVault(kind);
      if (v.providers) delete v.providers[id];
      if (v.choice && v.choice.provider === id) v.choice = null;
      if (v.picks && v.picks.byok && v.picks.byok.provider === id) delete v.picks.byok;
      sset(kind, VAULT_PREFIX + sc, JSON.stringify(v));
    });
    emit();
  }
  // Modellwahl je Quelle (Abschnitt im Dialog): picks.local = { cli, fallback: [...] }, picks.project = { provider, model },
  // picks.byok = { provider, model }. Welche Quelle antwortet, entscheidet allein die Reihenfolge (accessOrder);
  // eine Wahl in einem Abschnitt gilt nur für diese Quelle. Frühere Fassungen hatten eine Wahl über alle Quellen
  // (choice), die die Reihenfolge überstimmte; sie wird als Wahl ihrer Quelle übernommen.
  function sourceOf(provider) { return provider === "local" ? "local" : isQuota(provider) ? "project" : "byok"; }
  function picks(v) {
    v = v || vault();
    var out = {};
    Object.keys(v.picks || {}).forEach(function (k) { if (v.picks[k]) out[k] = v.picks[k]; });
    var ch = v.choice;
    if (ch && ch.provider) {
      var src = sourceOf(ch.provider);
      if (!out[src]) out[src] = src === "local" ? { cli: ch.model, fallback: [] } : { provider: ch.provider, model: ch.model };
    }
    return out;
  }
  function setPick(src, val) {
    var sc = scope();
    if (!sc) return;
    var all = picks();
    if (val) all[src] = val; else delete all[src];
    var v = readVault("local");
    v.picks = all;
    v.choice = null;
    sset("local", VAULT_PREFIX + sc, JSON.stringify(v));
    var s = readVault("session");
    if (s.choice) { s.choice = null; sset("session", VAULT_PREFIX + sc, JSON.stringify(s)); }
    emit();
  }
  // Ältere Schnittstelle (Tests, Verbinden eines Schlüssels): { provider, model } wird die Wahl der passenden Quelle.
  function setChoice(choice) {
    if (!choice || !choice.provider) return;
    var src = sourceOf(choice.provider);
    if (src === "local") {
      var cur = picks().local || {};
      setPick("local", { cli: choice.model, fallback: (cur.fallback || []).filter(function (x) { return x !== choice.model; }) });
    } else setPick(src, { provider: choice.provider, model: choice.model });
  }

  // ----------------------------------------------------------- Anmeldung
  var state = { config: null, auth: "idle", user: null, error: "", view: "", pendingEmail: "",
                backend: null, fb: null, authTimedOut: false, authRetry: null, pendingCred: null };
  var configPromise = null;
  function loadConfig() {
    if (configPromise) return configPromise;
    configPromise = fetch(SCRIPT_BASE + "ai-access.config.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (cfg) {
        state.config = cfg || {};
        var fb = state.config.firebase || {};
        if (!fb.apiKey || !fb.authDomain || signInMode() === "aus") state.auth = "unconfigured";
        return state.config;
      });
    return configPromise;
  }
  function linkInUrl(href) { return /[?&]oobCode=/.test(href || "") && /[?&]mode=signIn\b/.test(href || ""); }
  var fbPromise = null, fbSeq = 0, fbRetryCount = 0, authTimer = null;
  function authTimeoutMs() {
    var n = Number((state.config && state.config.auth_timeout_ms) || root.__aiaAuthTimeoutMs);
    return n > 0 ? n : 15000;
  }
  function clearAuthTimer() {
    if (authTimer) { clearTimeout(authTimer); authTimer = null; }
  }
  function ensureFirebase() {
    if (state.auth === "unconfigured") return Promise.resolve(null);
    if (state.fb && state.auth !== "loading") return Promise.resolve(state.fb);
    if (fbPromise) return fbPromise;
    var seq = ++fbSeq;
    var t0 = Date.now();
    state.auth = "loading";
    state.authTimedOut = false;
    state.authRetry = null;
    state.error = "";
    clearAuthTimer();
    function onTimeout() {
      if (seq !== fbSeq || state.auth !== "loading") return;
      fbSeq++;
      authTimer = null;
      fbPromise = null;
      state.fb = null;
      state.auth = "signed-out";
      state.authTimedOut = true;
      state.authRetry = "firebase";
      state.error = tr("authTimeout");
      emit();
    }
    var initialMs = authTimeoutMs();
    authTimer = setTimeout(onTimeout, initialMs);
    emit();
    fbPromise = loadConfig().then(async function (cfg) {
      if (seq !== fbSeq) return null;
      if (state.auth === "unconfigured") {
        clearAuthTimer();
        fbPromise = null;
        emit();
        return null;
      }
      var cfgMs = authTimeoutMs();
      if (cfgMs !== initialMs && state.auth === "loading") {
        clearAuthTimer();
        authTimer = setTimeout(onTimeout, Math.max(0, cfgMs - (Date.now() - t0)));
      }
      var sdk = cfg.sdk || DEFAULT_SDK;
      var q = fbRetryCount ? (sdk.indexOf("?") === -1 ? "?retry=" : "&retry=") + fbRetryCount : "";
      var appMod = await import(/* webpackIgnore: true */ sdk + "/firebase-app.js" + q);
      var authMod = await import(/* webpackIgnore: true */ sdk + "/firebase-auth.js" + q);
      if (seq !== fbSeq) return null;
      var app;
      try { app = appMod.initializeApp(cfg.firebase, "autodocs"); }
      catch (eApp) { app = typeof appMod.getApp === "function" ? appMod.getApp("autodocs") : appMod.initializeApp(cfg.firebase); }
      var auth = authMod.getAuth(app);
      try { auth.languageCode = lang(); } catch (e) { /* ignore */ }
      await new Promise(function (resolve) {
        var first = true;
        authMod.onAuthStateChanged(auth, function (u) {
          if (seq !== fbSeq) { if (first) { first = false; resolve(); } return; }
          clearAuthTimer();
          state.authTimedOut = false;
          state.fb = { mod: authMod, auth: auth };
          setUser(u);
          if (first) { first = false; resolve(); }
        });
      });
      if (seq !== fbSeq) return null;
      clearAuthTimer();
      try {
        var redir = await authMod.getRedirectResult(auth);
        if (redir && redir.user) handleSignInSuccess(redir, state.fb);
      } catch (e) {
        handleSignInError(e, "", "", state.fb);
      }
      return state.fb;
    }).catch(function (e) {
      if (seq !== fbSeq) return null;
      clearAuthTimer();
      fbPromise = null;
      state.auth = "signed-out";
      fail(e);
      return null;
    });
    return fbPromise;
  }
  function preloadFirebase() {
    if (state.auth === "unconfigured") return Promise.resolve(null);
    if (state.config) {
      return (signInOffered() || sget("local", SESSION_FLAG)) ? ensureFirebase() : Promise.resolve(null);
    }
    return loadConfig().then(function () {
      return (state.auth !== "unconfigured" && (signInOffered() || sget("local", SESSION_FLAG))) ? ensureFirebase() : null;
    });
  }
  function linkPendingIfAny(u, fb) {
    fb = fb || state.fb;
    if (!u || !state.pendingCred || !state.pendingCred.cred || !fb || !fb.mod || typeof fb.mod.linkWithCredential !== "function") return;
    var pending = state.pendingCred;
    state.pendingCred = null;
    Promise.resolve(fb.mod.linkWithCredential(u, pending.cred)).then(function () {
      toast(tr("linkedToast", pending.providerName || "GitHub"));
    }).catch(fail);
  }
  function setUser(u) {
    var before = state.user && state.user.uid;
    var pid = u && u.providerData && u.providerData[0] ? u.providerData[0].providerId : (u && u.providerId) || "";
    var providers = u && Array.isArray(u.providerData) ? u.providerData.map(function (entry) {
      return entry && entry.providerId ? String(entry.providerId) : "";
    }).filter(Boolean) : (pid ? [String(pid)] : []);
    state.user = u ? { uid: u.uid, email: u.email || "", name: u.displayName || "", photo: u.photoURL || "", provider: pid,
                       providers: providers, providerData: providers.map(function (providerId) { return { providerId: providerId }; }),
                       email_verified: u.emailVerified === true, emailVerified: u.emailVerified === true,
                       anonymous: !!u.isAnonymous } : null;
    state.auth = u ? "signed-in" : "signed-out";
    if (u) { state.authTimedOut = false; state.authRetry = null; state.error = ""; }
    sset("local", SESSION_FLAG, u ? "1" : null);
    var changed = before !== (state.user && state.user.uid);
    if (changed && state.user && dlg && dlg.open && (state.view === "sent" || state.view === "confirm")) {
      // Nach der Anmeldung per E-Mail-Link zurück zur Anfrage, sonst zur Statusseite.
      state.view = state.afterSignIn || (projectOffered() ? "request" : "account");
    }
    emit();
    if (u && state.pendingCred) linkPendingIfAny(u, state.fb);
    if (changed) syncQuota();
  }
  function attemptedProviderLabel(kind, arg, cred) {
    var pid = (cred && cred.providerId) || arg ||
      (kind === "GithubAuthProvider" ? "github.com" : kind === "GoogleAuthProvider" ? "google.com" : "");
    return providerName(pid) || "GitHub";
  }
  function extractPendingCredential(e, kind, fb) {
    var mod = (fb && fb.mod) || {};
    var Ctor = kind && mod[kind];
    var cred = null;
    if (Ctor && typeof Ctor.credentialFromError === "function") {
      try { cred = Ctor.credentialFromError(e); } catch (x) { cred = null; }
    }
    if (!cred && mod.OAuthProvider && typeof mod.OAuthProvider.credentialFromError === "function") {
      try { cred = mod.OAuthProvider.credentialFromError(e); } catch (x) { cred = null; }
    }
    if (!cred && mod.GithubAuthProvider && typeof mod.GithubAuthProvider.credentialFromError === "function") {
      try { cred = mod.GithubAuthProvider.credentialFromError(e); } catch (x) { cred = null; }
    }
    if (!cred && mod.GoogleAuthProvider && typeof mod.GoogleAuthProvider.credentialFromError === "function") {
      try { cred = mod.GoogleAuthProvider.credentialFromError(e); } catch (x) { cred = null; }
    }
    if (!cred && e && e.credential) cred = e.credential;
    return cred || null;
  }
  function friendly(e) {
    var code = (e && e.code) || "";
    if (state.lastProvider === "apple.com" && /invalid-oauth-client-id|invalid-credential|operation-not-allowed|internal-error|argument-error/.test(code)) return tr("appleSetup");
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
    if (code === "auth/popup-blocked") return tr("errPopupBlocked");
    if (code === "auth/account-exists-with-different-credential") {
      return trf("errAccountExistsAny", { a: attemptedProviderLabel(state.lastProvider, state.lastProvider, null) });
    }
    if (code === "auth/invalid-email" || code === "auth/missing-email") return tr("errMail");
    if (code === "auth/unauthorized-domain" || code === "auth/unauthorized-continue-uri") return tr("errDomain");
    if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") return tr("errLink");
    if (code === "auth/network-request-failed") return tr("errNet");
    if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") return tr("errOff");
    return tr("errGeneric", (e && (e.message || e.code)) || String(e));
  }
  function fail(e) { state.error = friendly(e); emit(); }
  function handleSignInSuccess(res, fb) {
    var rawUser = (res && res.user) || (fb && fb.auth && fb.auth.currentUser) || null;
    if (rawUser && !state.user) setUser(rawUser);
    if (rawUser) linkPendingIfAny(rawUser, fb);
  }
  function handleSignInError(e, kind, arg, fb) {
    var code = (e && e.code) || "";
    if (code === "auth/popup-blocked") {
      state.authRetry = { kind: kind || "GoogleAuthProvider", arg: arg };
      state.error = tr("errPopupBlocked");
      emit();
      return;
    }
    if (code === "auth/account-exists-with-different-credential") {
      var cred = extractPendingCredential(e, kind, fb);
      var attempted = attemptedProviderLabel(kind, arg, cred);
      if (cred) state.pendingCred = { cred: cred, providerName: attempted };
      var email = (e && e.customData && e.customData.email) || (e && e.email) || "";
      state.error = trf("errAccountExistsAny", { a: attempted });
      emit();
      if (email && fb && fb.mod && typeof fb.mod.fetchSignInMethodsForEmail === "function") {
        Promise.resolve().then(function () {
          return fb.mod.fetchSignInMethodsForEmail(fb.auth, email);
        }).then(function (methods) {
          if (Array.isArray(methods) && methods.length) {
            var prov = providerName(methods[0]) || methods[0];
            state.error = trf("errAccountExistsProvider", { p: prov, a: attempted });
            emit();
          }
        }).catch(function () { /* Enumeration-Schutz: allgemeiner Hinweis bleibt stehen */ });
      }
      return;
    }
    fail(e);
  }
  function retryAuth() {
    var r = state.authRetry;
    state.error = "";
    state.authTimedOut = false;
    state.authRetry = null;
    if (r && typeof r === "object" && r.kind && state.fb) {
      return signInWith(r.kind, r.arg);
    }
    fbRetryCount++;
    fbPromise = null;
    state.fb = null;
    return ensureFirebase();
  }
  function signInGoogle() { return signInWith("GoogleAuthProvider"); }
  function authProvider(fb, kind, arg) {
    var provider = arg ? new fb.mod[kind](arg) : new fb.mod[kind]();
    // Ohne user:email liefert GitHub bei privater Adresse keine E-Mail, und Firebase meldet das als auth/internal-error.
    if (kind === "GithubAuthProvider" && provider && typeof provider.addScope === "function") {
      provider.addScope("read:user");
      provider.addScope("user:email");
    }
    return provider;
  }
  function signInWith(kind, arg) {
    state.error = "";
    state.authTimedOut = false;
    state.authRetry = null;
    state.lastProvider = arg || kind;
    if (state.fb) {
      var fb = state.fb;
      var provider = authProvider(fb, kind, arg);
      var p;
      try {
        p = Promise.resolve(fb.mod.signInWithPopup(fb.auth, provider));
      } catch (e) {
        return Promise.resolve(handleSignInError(e, kind, arg, fb));
      }
      return p.then(function (res) {
        return handleSignInSuccess(res, fb);
      }, function (e) {
        return handleSignInError(e, kind, arg, fb);
      });
    }
    return ensureFirebase().then(function (fb) {
      if (!fb) return;
      var provider = authProvider(fb, kind, arg);
      return Promise.resolve().then(function () {
        return fb.mod.signInWithPopup(fb.auth, provider);
      }).then(function (res) {
        return handleSignInSuccess(res, fb);
      }, function (e) {
        return handleSignInError(e, kind, arg, fb);
      });
    });
  }
  function cleanHref() {
    var u = new URL(root.location.href);
    ["apiKey", "oobCode", "mode", "lang", "continueUrl", "tenantId"].forEach(function (k) { u.searchParams.delete(k); });
    return u.toString();
  }
  async function sendLink(email) {
    state.error = "";
    email = String(email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { state.error = tr("errMail"); emit(); return false; }
    var fb = await ensureFirebase();
    if (!fb) return false;
    try {
      await fb.mod.sendSignInLinkToEmail(fb.auth, email, { url: cleanHref(), handleCodeInApp: true });
      sset("local", PENDING_EMAIL, email);
      state.pendingEmail = email;
      state.view = "sent";
      emit();
      return true;
    } catch (e) { fail(e); return false; }
  }
  async function completeLink(href, email) {
    state.error = "";
    var fb = await ensureFirebase();
    if (!fb) return false;
    if (!fb.mod.isSignInWithEmailLink(fb.auth, href)) { state.error = tr("errLink"); emit(); return false; }
    email = email || sget("local", PENDING_EMAIL) || "";
    if (!email) { state.view = "confirm"; state.pendingLink = href; openDialog("confirm"); return false; }
    try {
      await fb.mod.signInWithEmailLink(fb.auth, email, href);
      sset("local", PENDING_EMAIL, null);
      if (href === root.location.href && root.history && root.history.replaceState) {
        root.history.replaceState(null, "", cleanHref());
      }
      return true;
    } catch (e) { fail(e); return false; }
  }
  async function signOut() {
    var fb = state.fb;
    if (fb) { try { await fb.mod.signOut(fb.auth); } catch (e) { fail(e); } }
    state.view = defaultView();
    toast(tr("signedOut"));
  }

  // ------------------------------------------- Projektkontingent (Firestore)
  // Firestore über REST mit dem ID-Token der angemeldeten Person; die Regeln stehen in
  // firestore.rules. requests/{uid}: Anfrage; grants/{uid}: freigegebener Nexos-Schlüssel
  // (nur für die Person selbst und Verwalter lesbar); admins/{uid}: Verwalter (nur Konsole).
  function fsBase() {
    var c = state.config || {};
    if (c.firestore_base) return c.firestore_base.replace(/\/$/, "");
    return "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent((c.firebase || {}).projectId || "") +
      "/databases/(default)/documents";
  }
  function roleConfigured() {
    var firebase = (state.config && state.config.firebase) || {};
    return !!(firebase.apiKey && firebase.projectId);
  }
  function fsVal(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (Array.isArray(v)) return { arrayValue: v.length ? { values: v.map(fsVal) } : {} };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    return { stringValue: String(v) };
  }
  // Firestore-Wert als einfacher Wert; Zeitpunkte bleiben als Text (ISO) erhalten, damit sie unverändert
  // zurückgeschrieben werden können (Zähler der Feedback-Mengenbegrenzung), Maps werden zu Objekten.
  function fsPlainValue(f) {
    if (!f || typeof f !== "object") return null;
    if ("arrayValue" in f) return ((f.arrayValue && f.arrayValue.values) || []).map(fsPlainValue);
    return "stringValue" in f ? f.stringValue : "integerValue" in f ? Number(f.integerValue) :
      "doubleValue" in f ? f.doubleValue : "booleanValue" in f ? f.booleanValue :
      "timestampValue" in f ? f.timestampValue : "mapValue" in f ? fsPlain(f.mapValue) : null;
  }
  function fsPlain(doc) {
    var out = {};
    Object.keys((doc && doc.fields) || {}).forEach(function (k) { out[k] = fsPlainValue(doc.fields[k]); });
    if (doc && doc.name) out._id = doc.name.split("/").pop();
    return out;
  }
  async function fsFetch(path, opts) {
    opts = opts || {};
    var headers = {};
    if (opts.token) headers.Authorization = "Bearer " + opts.token;
    else if (!opts.public) {
      var fb = state.fb;
      var u = fb && fb.auth && fb.auth.currentUser;
      if (!u) throw new Error("not-signed-in");
      headers.Authorization = "Bearer " + await u.getIdToken();
    }
    if (opts.body) headers["Content-Type"] = "application/json";
    var res = await fetch(fsBase() + path, { method: opts.method || "GET", headers: headers, body: opts.body });
    if (res.status === 404 && (opts.method || "GET") === "GET") return null;
    if (res.status === 403 && opts.quiet) return null;
    if (!res.ok) {
      var err = await failFrom(res);
      err.fsPath = String(path || "");
      throw err;
    }
    var txt = await res.text();
    return txt ? JSON.parse(txt) : {};
  }
  function fsGet(path, quiet) { return fsFetch("/" + path, { quiet: quiet }).then(function (d) { return d ? fsPlain(d) : null; }); }
  function fsSet(path, obj, mask) {
    var q = mask ? "?" + mask.map(function (f) { return "updateMask.fieldPaths=" + encodeURIComponent(f); }).join("&") : "";
    var fields = {};
    Object.keys(obj).forEach(function (k) { fields[k] = fsVal(obj[k]); });
    return fsFetch("/" + path + q, { method: "PATCH", body: JSON.stringify({ fields: fields }) });
  }
  function fsDelete(path) { return fsFetch("/" + path, { method: "DELETE" }); }
  var ROLE_SERVER_TIME = "__server_time__";
  function fsSetServerTimes(path, obj, fields, createOnly) {
    var bodyFields = {}, transforms = fields || [];
    Object.keys(obj).forEach(function (k) { if (transforms.indexOf(k) === -1) bodyFields[k] = fsVal(obj[k]); });
    var q = [];
    if (createOnly) q.push("currentDocument.exists=false");
    transforms.forEach(function (field) {
      q.push("updateTransforms.fieldPath=" + encodeURIComponent(field));
      q.push("updateTransforms.setToServerValue=REQUEST_TIME");
    });
    return fsFetch("/" + path + (q.length ? "?" + q.join("&") : ""), {
      method: "PATCH", body: JSON.stringify({ fields: bodyFields })
    });
  }
  function validRoleReason(reason) {
    var n = Array.from(String(reason == null ? "" : reason).trim()).length;
    return n >= 1 && n <= 1000;
  }
  function validRoleLogin(login) {
    login = String(login == null ? "" : login).trim().replace(/^@/, "");
    return /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(login);
  }
  function validRoleGithubId(id) { return /^[0-9]{1,20}$/.test(String(id == null ? "" : id).trim()); }
  function buildRoleRequest(kind, reason) {
    reason = String(reason == null ? "" : reason).trim();
    if (["reviewer", "curator"].indexOf(kind) === -1) throw new Error("invalid-role-kind");
    if (!validRoleReason(reason)) throw new Error("invalid-role-reason");
    return { kind: kind, reason: reason, status: "offen", created: ROLE_SERVER_TIME };
  }
  function buildRoleGrant(kind, grantedBy, note, githubLogin, githubId, consentAt) {
    if (["reviewer", "curator"].indexOf(kind) === -1) throw new Error("invalid-role-kind");
    var out = { granted_by: String(grantedBy), granted_at: ROLE_SERVER_TIME };
    note = String(note == null ? "" : note).trim();
    githubLogin = String(githubLogin == null ? "" : githubLogin).trim().replace(/^@/, "");
    githubId = String(githubId == null ? "" : githubId).trim();
    if (note) out.note = note.slice(0, 200);
    if (githubLogin) {
      if (!validRoleLogin(githubLogin)) throw new Error("invalid-github-login");
      out.github_login = githubLogin;
    }
    if (githubId) {
      if (!validRoleGithubId(githubId)) throw new Error("invalid-github-id");
      out.github_id = githubId;
    }
    if (kind === "curator") out.consent_at = consentAt || new Date().toISOString();
    return out;
  }
  async function fsList(collection, field, value) {
    var where = field ? { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: fsVal(value) } } : undefined;
    var rows = await fsFetch(":runQuery", { method: "POST",
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: where } }) });
    return (rows || []).filter(function (r) { return r.document; }).map(function (r) { return fsPlain(r.document); });
  }
  async function fsListPath(collectionPath, token, limit) {
    var parts = String(collectionPath || "").split("/").filter(Boolean);
    var collectionId = parts.pop();
    if (!collectionId) throw new Error("invalid-collection-path");
    var endpoint = (parts.length ? "/" + parts.join("/") : "") + ":runQuery";
    var rows = await fsFetch(endpoint, { method: "POST", token: token, body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: collectionId }],
      orderBy: [{ field: { fieldPath: "created" }, direction: "DESCENDING" }],
      limit: Math.max(1, Math.min(200, Number(limit) || 200))
    } }) });
    return (rows || []).filter(function (row) { return row.document; }).map(function (row) { return row.document; });
  }
  var GRANT_SEEN = "autodocs-ai-grant-seen";
  var quota = { request: null, grant: null, admin: false, open: [], grants: [], loaded: false };
  var doclistApproval = { loaded: false, loading: false, hash: null, scope: null, state: null,
                          record: null, error: "", approving: false, canApprove: true };
  var roles = { request: null, reviewer: null, curator: null, open: [], reviewers: [], curators: [], loaded: false };
  async function syncRoles() {
    if (!state.user || state.user.anonymous || !state.fb || !roleConfigured()) {
      roles = { request: null, reviewer: null, curator: null, open: [], reviewers: [], curators: [], loaded: false };
      return;
    }
    var uid = state.user.uid;
    var rows = await Promise.all([
      fsGet("role_requests/" + uid, true), fsGet("reviewers/" + uid, true), fsGet("curators/" + uid, true)
    ]);
    roles.request = rows[0]; roles.reviewer = rows[1]; roles.curator = rows[2]; roles.loaded = true;
  }
  function roleLabel(kind) { return tr(kind === "curator" ? "roleCurator" : "roleReviewer"); }
  function roleReasonWithLogin(reason, login) {
    reason = String(reason == null ? "" : reason).trim();
    login = String(login == null ? "" : login).trim().replace(/^@/, "");
    if (login && !validRoleLogin(login)) throw new Error(tr("roleBadLogin"));
    var joined = reason + (login ? "\nGitHub: @" + login : "");
    if (!validRoleReason(joined)) throw new Error(tr("roleBadReason"));
    return joined;
  }
  function roleLoginFromReason(reason) {
    var match = String(reason || "").match(/(?:^|\n)GitHub:\s*@?([A-Za-z0-9-]{1,39})\s*$/i);
    return match && validRoleLogin(match[1]) ? match[1] : "";
  }
  async function requestRole(kind, reason, githubLogin) {
    await loadConfig();
    await ensureFirebase();
    if (!state.user || state.user.anonymous) throw new Error("not-signed-in");
    await syncRoles();
    if (roles.request && roles.request.status === "offen") throw new Error("role-request-open");
    if (roles[kind]) throw new Error("role-already-held");
    if (roles.request) await fsDelete("role_requests/" + state.user.uid);
    var doc = buildRoleRequest(kind, roleReasonWithLogin(reason, githubLogin));
    await fsSetServerTimes("role_requests/" + state.user.uid, doc, ["created"], true);
    await syncRoles();
    toast(tr("reqDone")); emit();
    return roles.request;
  }
  async function myRoleRequest() {
    await loadConfig(); await ensureFirebase(); await syncRoles();
    return roles.request;
  }
  async function withdrawRoleRequest() {
    if (!state.user || state.user.anonymous) throw new Error("not-signed-in");
    await fsDelete("role_requests/" + state.user.uid);
    await syncRoles(); emit();
    return true;
  }
  // Beim Anmelden: Freigabe übernehmen bzw. entzogene entfernen, Anfrage und Verwalterrolle lesen.
  async function syncQuota() {
    if (!state.user || !state.fb || !projectOffered()) {
      quota = { request: null, grant: null, admin: false, open: [], grants: [], loaded: false, models: null };
      await syncRoles().catch(function (e) { if (root.console) root.console.warn("ai-access: Rollen nicht lesbar", e); });
      fbAdm.items = []; fbAdm.loaded = false;
      // Feedback sichten geht auch ohne Projektkontingent; dafür nur die Verwalterrolle lesen.
      if (state.user && state.fb && fbConfigured()) {
        try {
          quota.admin = !!(await fsGet("admins/" + state.user.uid, true));
          if (quota.admin) { await loadAdmin(); await loadFeedbackAdmin(); }
        }
        catch (e) { if (root.console) root.console.warn("ai-access: Verwalterrolle nicht lesbar", e); }
      }
      emit(); emitFeedback(); return;
    }
    var uid = state.user.uid;
    try {
      var res = await Promise.all([fsGet("grants/" + uid, true), fsGet("requests/" + uid, true), fsGet("admins/" + uid, true)]);
      quota.grant = res[0]; quota.request = res[1]; quota.admin = !!res[2]; quota.loaded = true;
      await syncRoles();
      var v = vault();
      if (grantActive() && projectBase()) {
        // Nexos-Modelle kommen vom Dienst; die Modelle des Gemini-Abos stehen fest (aboModels).
        if (!quota.models && grantBackend() === "nexos") {
          try { quota.models = await PROVIDERS.project.list(await state.fb.auth.currentUser.getIdToken()); }
          catch (e) { quota.models = []; }
        }
        // Gespeicherte Wahl eines anderen Backends (Freigabe geändert) oder eines nicht freigegebenen Modells verwerfen.
        if (v.choice && isQuota(v.choice.provider) &&
            (v.choice.provider !== grantProvider() || (quota.grant.model && v.choice.model !== quota.grant.model))) setChoice(null);
        // Die Reihenfolge ergibt sich aus routeSync; hier nur einmal je Freigabe melden.
        if (sget("local", GRANT_SEEN) !== quota.grant.until) {
          sset("local", GRANT_SEEN, quota.grant.until);
          toast(tr("grantedToast"));
        }
      } else if (v.choice && isQuota(v.choice.provider)) {
        setChoice(null);
      }
      if (quota.admin) await loadAdmin();
      if (quota.admin) await loadFeedbackAdmin().catch(function (e) { if (root.console) root.console.warn("ai-access: Feedback nicht lesbar", e); });
    } catch (e) {
      // Hintergrundabgleich: kein Fehlerhinweis im Dialog, die Statusseite zeigt den bekannten Stand.
      if (root.console) root.console.warn("ai-access: Abgleich des Projektkontingents fehlgeschlagen", e);
    }
    emit();
  }
  async function loadAdmin() {
    var rows = await Promise.all([fsList("requests"), fsList("grants"), fsList("role_requests"), fsList("reviewers"), fsList("curators")]);
    quota.open = rows[0].filter(function (r) { return r.status === "offen"; });
    quota.people = {};
    rows[0].forEach(function (r) { quota.people[r._id] = { uid: r._id, name: r.name || "", email: r.email || "", provider: r.provider || "" }; });
    quota.grants = rows[1];
    roles.open = rows[2].filter(function (r) { return r.status === "offen"; });
    roles.reviewers = rows[3];
    roles.curators = rows[4];
    quota.settings = (await fsGet("settings/projekt", true)) || { nexos: "1", openai: "nein", name1: "", name2: "" };
    // Modellauswahl beim Freischalten: vollständige Nexos-Liste (der Dienst erlaubt sie Verwaltern mit ?all=1).
    if (!quota.adminModels && projectBase()) {
      var nx = [];
      try {
        var res = await fetch(projectBase() + "/v1/models?all=1", { headers: { Authorization: "Bearer " + await state.fb.auth.currentUser.getIdToken() } });
        if (res.ok) nx = ((await readJson(res)).data || []).map(function (m) { return m.id; }).filter(Boolean);
      } catch (e) { nx = []; }
      quota.adminModels = { nexos: nx };
    }
    await loadDoclistApproval();
  }
  async function doclistJson(path) {
    var res = await fetch(path, { cache: "no-store" });
    if (res.status === 404) return null;
    if (!res.ok) {
      var body = null;
      try { body = await res.json(); } catch (e) {}
      var code = body && body.error;
      var err = new Error(typeof code === "string" ? code : "HTTP " + res.status);
      err.status = res.status; err.code = typeof code === "string" ? code : "";
      throw err;
    }
    return readJson(res);
  }
  function validDoclistScope(scope) {
    return !!scope && Array.isArray(scope.platforms) && Array.isArray(scope.releases) &&
      scope.platforms.every(function (x) { return typeof x === "string" && x; }) &&
      scope.releases.every(function (x) { return typeof x === "string" && x; });
  }
  async function loadDoclistApproval() {
    if (!quota.admin) return doclistApproval;
    doclistApproval.loading = true; doclistApproval.error = "";
    try {
      var dashboard = await doclistJson("/dashboard.json");
      var s0 = dashboard && dashboard.s0 || {};
      var hash = typeof s0.doclist_sha256 === "string" ? s0.doclist_sha256 : null;
      doclistApproval.hash = hash;
      doclistApproval.scope = validDoclistScope(s0.doclist_scope) ? s0.doclist_scope : null;
      doclistApproval.record = null;
      if (!hash) doclistApproval.state = "no_published_hash";
      else {
        var record = await doclistJson("/dashboard/approvals/history/" + encodeURIComponent(hash) + ".json");
        if (!record) record = await doclistJson("/dashboard/approvals/current.json");
        doclistApproval.record = record;
        doclistApproval.state = record && record.list_sha256 === hash ? "approved" :
          record && typeof record.list_sha256 === "string" ? "stale" : "pending";
      }
      doclistApproval.loaded = true;
    } catch (e) {
      doclistApproval.error = (e && (e.code || e.message)) || tr("doclistLoadFailed");
      doclistApproval.loaded = true;
    } finally { doclistApproval.loading = false; }
    return doclistApproval;
  }
  async function approveDoclist() {
    if (!quota.admin || !doclistApproval.hash || !validDoclistScope(doclistApproval.scope)) return;
    doclistApproval.approving = true; doclistApproval.error = ""; emit();
    try {
      var token = await idToken();
      var res = await fetch("/dashboard/doclist-approval", { method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ list_sha256: doclistApproval.hash, scope: doclistApproval.scope }) });
      if (!res.ok) {
        var body = null;
        try { body = await res.json(); } catch (e) {}
        var code = body && body.error;
        var err = new Error(typeof code === "string" ? code : "HTTP " + res.status);
        err.status = res.status; err.code = typeof code === "string" ? code : "";
        throw err;
      }
      await loadDoclistApproval();
    } catch (e) {
      doclistApproval.error = (e && (e.code || e.message)) || "error";
      if (e && e.status === 403) {
        doclistApproval.canApprove = false;
        if (root.dispatchEvent && typeof root.CustomEvent === "function")
          root.dispatchEvent(new root.CustomEvent("doclist-approval-forbidden"));
      }
    } finally { doclistApproval.approving = false; emit(); }
  }
  async function saveSettings(form) {
    await fsSet("settings/projekt", { nexos: form.nexos.value, openai: form.openai.checked ? "ja" : "nein",
      updated: new Date().toISOString(), updated_by: state.user.uid });
    quota.adminModels = null;
    await loadAdmin();
    toast(tr("admDone"));
    emit();
  }
  async function sendRequest(reason) {
    var u = state.user;
    // Eine erledigte Anfrage (abgelaufene Freigabe) zuerst entfernen; die Regeln erlauben kein Überschreiben.
    if (quota.request && quota.request.status === "freigegeben") await fsDelete("requests/" + u.uid);
    await fsSet("requests/" + u.uid, { uid: u.uid, email: u.email || "", name: u.name || "", reason: reason,
      status: "offen", created: new Date().toISOString(), lang: lang(), page: root.location.pathname });
    await noteRequestProvider(u);
    toast(tr("reqDone"));
    // Betreiber benachrichtigen (GitHub-Issue, Push); Fehler hier halten die Anfrage nicht auf.
    if (projectBase()) {
      try {
        await fetch(projectBase() + "/notify", { method: "POST",
          headers: { Authorization: "Bearer " + await state.fb.auth.currentUser.getIdToken() } });
      } catch (e) { /* Anfrage liegt trotzdem in Firestore */ }
    }
    await syncQuota();
  }
  async function updateRequest(reason) {
    var u = state.user, r = quota.request;
    await fsSet("requests/" + u.uid, { uid: u.uid, email: u.email || "", name: u.name || "", reason: reason,
      status: "offen", created: r.created, lang: lang(), page: root.location.pathname });
    await noteRequestProvider(u);
    toast(tr("reqUpdated"));
    await syncQuota();
  }
  // Anmeldeweg (google.com, github.com, …) an der Anfrage vermerken, damit Verwalter Anfragende eindeutig
  // zuordnen können. Eigener Schreibvorgang: Kennen die bereitgestellten Firestore-Regeln das Feld noch
  // nicht, wird er abgelehnt, und die Anfrage selbst bleibt unberührt.
  async function noteRequestProvider(u) {
    if (!u || !u.provider) return;
    try { await fsSet("requests/" + u.uid, { provider: u.provider }, ["provider"]); } catch (e) { /* ältere Regeln */ }
  }
  async function withdrawRequest() { await fsDelete("requests/" + state.user.uid); await syncQuota(); }
  function getCheckedValues(form, name) {
    if (!form) return [];
    var val = form[name];
    if (Array.isArray(val)) return val.slice();
    if (form.querySelectorAll) {
      var cbs = form.querySelectorAll('input[name="' + name + '"]:checked');
      if (cbs && cbs.length) {
        return Array.from(cbs).map(function (cb) { return cb.value; });
      }
    }
    if (val && typeof val === "object") {
      if (typeof val.length === "number") {
        var out = [];
        for (var i = 0; i < val.length; i++) {
          if (val[i].checked) out.push(val[i].value);
        }
        return out;
      }
      if (val.checked) return [val.value];
    }
    return [];
  }
  // Entwurf und Kartenfehler nur im Speicher: ein abgelehnter Schreibvorgang darf die Auswahl nicht zurücksetzen.
  var adminDrafts = {};
  var cardErrors = {};
  var decidingUids = {};
  function readAdminForm(form) {
    return {
      days: String((form && form.days && form.days.value) || ""),
      abos: getCheckedValues(form, "abos"),
      endpoints: getCheckedValues(form, "endpoints"),
      model: String((form && form.model && form.model.value) || "").trim(),
      note: form && form.note && form.note.value ? String(form.note.value) : ""
    };
  }
  function rememberAdminDraft(uid, form) {
    if (uid && form) adminDrafts[uid] = readAdminForm(form);
  }
  function clearAdminCard(uid) {
    delete adminDrafts[uid];
    delete cardErrors[uid];
  }
  function adminActionError(e) {
    var path = e && e.fsPath ? String(e.fsPath) : "";
    var http = e && typeof e.status === "number" ? e.status : null;
    var fs = e && typeof e.fsStatus === "string" ? e.fsStatus : "";
    if (/\/(?:grants|requests)\//.test(path) && (http === 403 || fs === "PERMISSION_DENIED")) {
      var parts = [];
      if (http !== null) parts.push(String(http));
      if (fs) parts.push(fs);
      return tr("admErrRules", parts.length ? parts.join(", ") : "nicht belegt");
    }
    return (e && e.message) ? e.message : String(e);
  }
  function cardAlert(uid) {
    var msg = cardErrors[uid];
    if (!msg) return "";
    return '<p class="aia-error" role="alert" data-aia-card-error="' + esc(uid) + '"><span>' + esc(msg) + "</span></p>";
  }
  async function decide(uid, grant, form) {
    rememberAdminDraft(uid, form);
    decidingUids[uid] = true;
    var now = new Date().toISOString(), me = (state.user && state.user.uid) || "unknown";
    try {
      if (grant) {
        var days = parseInt((form.days && form.days.value) || "7", 10) || 7;
        var until = new Date(Date.now() + days * 86400000).toISOString();
        var abos = getCheckedValues(form, "abos");
        var endpoints = getCheckedValues(form, "endpoints");
        if (!abos.length && !endpoints.length) {
          throw new Error(tr("admErrNoSelection") || "Mindestens ein Abo oder Endpunkt erforderlich");
        }
        var backend = endpoints.length ? "nexos" : "abo";
        var doc = {
          until: until,
          abos: abos,
          endpoints: endpoints,
          model: String((form.model && form.model.value) || "").trim(),
          backend: backend,
          note: (form.note && form.note.value ? form.note.value : "").trim(),
          granted: now,
          granted_by: me
        };
        await fsSet("grants/" + uid, doc);
      }
      await fsSet("requests/" + uid, { status: grant ? "freigegeben" : "abgelehnt", note: (form.note && form.note.value ? form.note.value : "").trim(),
                                       decided: now, decided_by: me }, ["status", "note", "decided", "decided_by"]);
      toast(tr("admDone"));
      await afterAdminChange(uid);
      clearAdminCard(uid);
    } catch (e) {
      cardErrors[uid] = adminActionError(e);
      throw e;
    } finally {
      delete decidingUids[uid];
      renderDialog();
    }
  }
  async function saveGrantEdit(uid, form) {
    rememberAdminDraft(uid, form);
    decidingUids[uid] = true;
    var now = new Date().toISOString(), me = (state.user && state.user.uid) || "unknown";
    try {
      var days = parseInt((form.days && form.days.value) || "7", 10) || 7;
      var until = new Date(Date.now() + days * 86400000).toISOString();
      var abos = getCheckedValues(form, "abos");
      var endpoints = getCheckedValues(form, "endpoints");
      if (!abos.length && !endpoints.length) {
        throw new Error(tr("admErrNoSelection") || "Mindestens ein Abo oder Endpunkt erforderlich");
      }
      var backend = endpoints.length ? "nexos" : "abo";
      var doc = {
        until: until,
        abos: abos,
        endpoints: endpoints,
        model: String((form.model && form.model.value) || "").trim(),
        backend: backend,
        note: (form.note && form.note.value ? form.note.value : "").trim(),
        granted: now,
        granted_by: me
      };
      await fsSet("grants/" + uid, doc);
      toast(tr("admDone"));
      state.editingGrant = null;
      await afterAdminChange(uid);
      clearAdminCard(uid);
    } catch (e) {
      cardErrors[uid] = adminActionError(e);
      throw e;
    } finally {
      delete decidingUids[uid];
      renderDialog();
    }
  }
  async function revoke(uid) { await fsDelete("grants/" + uid); await afterAdminChange(uid); }
  // Betrifft die Entscheidung das eigene Konto, auch die eigene Freigabe neu lesen (Kopfleiste, Knöpfe).
  async function afterAdminChange(uid) {
    if (state.user && uid === state.user.uid) { await syncQuota(); return; }
    await loadAdmin();
    emit();
  }
  function roleRequestByUid(uid) {
    return roles.open.filter(function (r) { return r._id === uid; })[0] || null;
  }
  async function decideRole(uid, accept, form) {
    if (!quota.admin) throw new Error("not-admin");
    var request = roleRequestByUid(uid);
    if (!request) throw new Error("role-request-missing");
    var note = String((form.note && form.note.value) || "").trim().slice(0, 200);
    if (accept) {
      var login = String((form.github_login && form.github_login.value) || roleLoginFromReason(request.reason) || "").trim();
      var githubId = String((form.github_id && form.github_id.value) || "").trim();
      if (login && !validRoleLogin(login)) throw new Error(tr("roleBadLogin"));
      if (githubId && !validRoleGithubId(githubId)) throw new Error(tr("roleBadGithubId"));
      var grant = buildRoleGrant(request.kind, state.user.uid, note, login, githubId);
      await fsSetServerTimes((request.kind === "curator" ? "curators/" : "reviewers/") + uid, grant, ["granted_at"]);
    }
    await fsSet("role_requests/" + uid, { status: accept ? "angenommen" : "abgelehnt", note: note,
      decided: new Date().toISOString(), decided_by: state.user.uid }, ["status", "note", "decided", "decided_by"]);
    await loadAdmin(); toast(tr("roleSaved")); emit();
  }
  async function saveRoleIdentity(kind, uid, form) {
    if (!quota.admin) throw new Error("not-admin");
    var source = (kind === "curator" ? roles.curators : roles.reviewers).filter(function (r) { return r._id === uid; })[0] || {};
    var login = String((form.github_login && form.github_login.value) || "").trim();
    var githubId = String((form.github_id && form.github_id.value) || "").trim();
    if (login && !validRoleLogin(login)) throw new Error(tr("roleBadLogin"));
    if (!validRoleGithubId(githubId)) throw new Error(tr("roleBadGithubId"));
    var doc = buildRoleGrant(kind, state.user.uid, source.note || "", login, githubId, source.consent_at);
    await fsSetServerTimes((kind === "curator" ? "curators/" : "reviewers/") + uid, doc, ["granted_at"]);
    await loadAdmin(); toast(tr("roleSaved")); emit();
  }
  async function revokeRole(kind, uid) {
    if (!quota.admin) throw new Error("not-admin");
    await fsDelete((kind === "curator" ? "curators/" : "reviewers/") + uid);
    await loadAdmin(); toast(tr("roleSaved")); emit();
  }

  // ------------------------------------------------------------ Leser-Feedback
  // Konzept: docs/concepts/fachkonzept-feedback-und-rollen.md. Melden kann jede Person:
  //   * lokal (serve.py erreichbar): POST /api/user-feedback → _src/spec/feedback-queue/user/
  //   * öffentlich mit Firebase: Firestore feedback/{id}; angemeldet mit dem eigenen Konto, sonst mit einem
  //     anonymen Firebase-Konto in einer eigenen App-Instanz („autodocs-feedback“), das erst beim ersten Senden
  //     entsteht (kein stilles Anlegen beim Seitenaufruf). Die Mengenbegrenzung (feedback_quota/{uid}) schreibt
  //     derselbe Schreibvorgang fort; die Regeln prüfen beides (firestore.rules).
  //   * sonst: vorausgefülltes, öffentliches GitHub-Issue (der Dialog sagt das vorher).
  // Danach optional die Spiegelung als Issue im privaten Repository über den Worker (POST /feedback/notify).
  var FB_SCHEMA = "user-feedback@v2";
  var FB_ANON = "autodocs-feedback-anon";
  var FB_ARTS = ["hinweis", "fehler", "wunsch"];
  var FB_STATUSES = ["neu", "in_pruefung", "erledigt", "verworfen"];
  var FB_CTX = { page: 300, title: 200, target: 256, fold: 200, selection: 1000, release: 40, lang: 8 };
  var FB_GAP_MS = 30000, FB_DAY_MS = 86400000, FB_PER_DAY = 20;
  var fbAnonPromise = null, fbSettingsCache = null;
  var fbAdm = { items: [], loaded: false, settings: { offen: true, anonym: true }, filter: "open" };
  function fbConfigured() {
    var c = state.config || {}, f = c.firebase || {};
    return !!(f.apiKey && f.projectId) && c.feedback !== "issue" && c.feedback !== "aus";
  }
  function fbDocName(path) {
    return "projects/" + ((state.config && state.config.firebase) || {}).projectId + "/databases/(default)/documents/" + path;
  }
  function fbErr(code, extra) { var e = new Error(code); e.code = code; if (extra) Object.assign(e, extra); return e; }
  // Eingaben wie die Regeln normalisieren: Text 3–4000 Zeichen, Bezug nur bekannte Felder, Kontakt höchstens 120.
  function fbNormalize(input) {
    input = input || {};
    var text = String(input.text == null ? "" : input.text).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
    // Längen in Unicode-Zeichen wie size() der Regeln und len() in Python.
    if (Array.from(text).length < 3) throw fbErr("text_short");
    if (Array.from(text).length > 4000) throw fbErr("text_long");
    var art = FB_ARTS.indexOf(input.art) === -1 ? "hinweis" : input.art;
    var ctx = {};
    Object.keys(input.ctx || {}).forEach(function (k) {
      var v = input.ctx[k];
      if (!FB_CTX[k] || v == null) return;
      v = String(v).replace(/\s+/g, " ").trim();
      if (v) ctx[k] = Array.from(v).slice(0, FB_CTX[k]).join("");
    });
    var out = { schema: FB_SCHEMA, art: art, text: text };
    if (Object.keys(ctx).length) out.ctx = ctx;
    var contact = Array.from(String(input.contact == null ? "" : input.contact).replace(/\s+/g, " ").trim()).slice(0, 120).join("");
    if (contact) out.contact = contact;
    return out;
  }
  function fbNewId() {
    var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", b = new Uint8Array(20), s = "fb";
    (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.floor(Math.random() * 256); });
    for (var i = 0; i < 18; i++) s += abc[b[i] % abc.length];
    return s;
  }
  // Wert für das REST-Format; Maps für den Bezug, Zeitpunkte als timestampValue.
  function fbVal(v) {
    if (v && typeof v === "object" && v.timestampValue) return { timestampValue: v.timestampValue };
    if (v && typeof v === "object") {
      var f = {};
      Object.keys(v).forEach(function (k) { f[k] = fbVal(v[k]); });
      return { mapValue: { fields: f } };
    }
    return fsVal(v);
  }
  function fbFields(obj) { var f = {}; Object.keys(obj).forEach(function (k) { f[k] = fbVal(obj[k]); }); return f; }
  // Anonymes Konto in eigener App-Instanz: lässt die eigentliche Anmeldung unberührt (Kopfleiste, Kontingent).
  async function fbAnonAuth(create) {
    await loadConfig();
    if (!fbConfigured()) return null;
    if (!create && !sget("local", FB_ANON)) return null;
    if (!fbAnonPromise) {
      fbAnonPromise = (async function () {
        var sdk = state.config.sdk || DEFAULT_SDK;
        var appMod = await import(/* webpackIgnore: true */ sdk + "/firebase-app.js");
        var authMod = await import(/* webpackIgnore: true */ sdk + "/firebase-auth.js");
        var app = appMod.initializeApp(state.config.firebase, "autodocs-feedback");
        var auth = authMod.getAuth(app);
        await new Promise(function (resolve) {
          var done = false;
          authMod.onAuthStateChanged(auth, function () { if (!done) { done = true; resolve(); } });
        });
        return { mod: authMod, auth: auth };
      })().catch(function (e) { fbAnonPromise = null; throw e; });
    }
    var fa = await fbAnonPromise;
    if (!fa.auth.currentUser && create) {
      await fa.mod.signInAnonymously(fa.auth);
      sset("local", FB_ANON, "1");
    }
    return fa.auth.currentUser ? fa : null;
  }
  // Wer meldet: das angemeldete Konto, sonst (create) das anonyme Konto dieses Browsers.
  async function fbIdentity(create) {
    await loadConfig();
    if (state.auth !== "unconfigured" && sget("local", SESSION_FLAG)) await ensureFirebase();
    var u = state.fb && state.fb.auth && state.fb.auth.currentUser;
    if (state.user && u) {
      var tok, claims = {};
      if (typeof u.getIdTokenResult === "function") { var r = await u.getIdTokenResult(); tok = r.token; claims = r.claims || {}; }
      else tok = await u.getIdToken();
      return { kind: "konto", uid: u.uid, token: tok, name: claims.name ? String(claims.name) : "" };
    }
    var a = await fbAnonAuth(create);
    if (!a) return null;
    return { kind: "anonym", uid: a.auth.currentUser.uid, token: await a.auth.currentUser.getIdToken() };
  }
  // Not-Aus des Verwalters (settings/feedback, öffentlich lesbar); fehlt das Dokument, ist das Melden offen.
  async function fbSettings(fresh) {
    if (!fresh && fbSettingsCache && Date.now() - fbSettingsCache.at < 60000) return fbSettingsCache.value;
    var d = null;
    try { d = await fsFetch("/settings/feedback", { public: true, quiet: true }); } catch (e) { d = null; }
    var p = d ? fsPlain(d) : {};
    var value = { offen: p.offen !== false, anonym: p.anonym !== false };
    fbSettingsCache = { at: Date.now(), value: value };
    return value;
  }
  // Wohin eine Meldung geht und wer gerade meldet (für den Dialog).
  async function fbChannel() {
    await loadConfig();
    if (isLocalHost() && root.location.protocol !== "file:" && await backendStatus()) return { kind: "local" };
    if (!fbConfigured()) return { kind: "issue", repo: repo() };
    if (state.auth !== "unconfigured" && sget("local", SESSION_FLAG)) await ensureFirebase();
    else if (signInOffered() && !state.authTimedOut) ensureFirebase();
    var st = await fbSettings();
    return { kind: "firestore", open: st.offen, anonym: st.anonym, signedIn: !!state.user,
             name: state.user ? (state.user.name || state.user.email || "") : "", email: state.user ? state.user.email || "" : "",
             canSignIn: signInOffered() };
  }
  async function fbSend(input) {
    var rec = fbNormalize(input);
    var ch = await fbChannel();
    if (ch.kind === "local") {
      var res = await fetch("/api/user-feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) });
      var j = null;
      try { j = await res.json(); } catch (e) { j = null; }
      if (!res.ok || !j || !j.ok) throw fbErr("local", { detail: (j && j.error) || ("HTTP " + res.status) });
      return { kind: "local", id: j.feedback_id, path: j.path || "" };
    }
    if (ch.kind !== "firestore") throw fbErr("channel");
    if (!ch.open) throw fbErr("paused");
    if (!ch.signedIn && !ch.anonym) throw fbErr("anon_off");
    var who;
    try { who = await fbIdentity(true); }
    catch (e) {
      // Anonyme Anmeldung in Firebase (noch) nicht aktiviert: wie „ohne Anmeldung abgeschaltet“ behandeln.
      if (e && /operation-not-allowed|admin-restricted-operation/.test(String(e.code || e.message))) throw fbErr("anon_off");
      throw fbErr("net", { detail: (e && e.message) || String(e) });
    }
    if (!who) throw fbErr("channel");
    var q = await fsGetWith("feedback_quota/" + who.uid, who.token);
    var now = Date.now();
    if (q && q.last && Date.parse(q.last) + FB_GAP_MS > now) throw fbErr("wait", { wait: Math.ceil((Date.parse(q.last) + FB_GAP_MS - now) / 1000) });
    var sameDay = !!(q && q.day && Date.parse(q.day) + FB_DAY_MS > now);
    if (sameDay && (q.n || 0) >= FB_PER_DAY) throw fbErr("day");
    var id = fbNewId();
    var doc = Object.assign({ uid: who.uid, auth: who.kind, status: "neu" }, rec);
    if (who.kind === "konto" && who.name) doc.name = Array.from(who.name).slice(0, 80).join("");
    var quotaDoc = sameDay ? { day: { timestampValue: q.day }, n: (q.n || 0) + 1, ref: id } : { n: 1, ref: id };
    var writes = [
      { update: { name: fbDocName("feedback/" + id), fields: fbFields(doc) }, currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: "created", setToServerValue: "REQUEST_TIME" }] },
      { update: { name: fbDocName("feedback_quota/" + who.uid), fields: fbFields(quotaDoc) },
        updateTransforms: [{ fieldPath: "last", setToServerValue: "REQUEST_TIME" }]
          .concat(sameDay ? [] : [{ fieldPath: "day", setToServerValue: "REQUEST_TIME" }]) }
    ];
    try {
      await fsFetch(":commit", { method: "POST", token: who.token, body: JSON.stringify({ writes: writes }) });
    } catch (e) {
      if (e && e.status === 403) { fbSettingsCache = null; throw fbErr("rules"); }
      throw fbErr("net", { detail: (e && e.message) || String(e) });
    }
    // Spiegelung als Issue im privaten Repository (optional, der Dienst entscheidet); Fehler halten nichts auf.
    if (projectBase()) {
      try {
        fetch(projectBase() + "/feedback/notify", { method: "POST", headers: { Authorization: "Bearer " + who.token, "Content-Type": "application/json" },
          body: JSON.stringify({ id: id }) }).catch(function () {});
      } catch (e) { /* Meldung liegt trotzdem in Firestore */ }
    }
    emitFeedback();
    return { kind: "firestore", id: id, auth: who.kind };
  }
  async function fsGetWith(path, token) {
    var d = await fsFetch("/" + path, { token: token, quiet: true });
    return d ? fsPlain(d) : null;
  }
  async function fbOwn(who) {
    var rows = await fsFetch(":runQuery", { method: "POST", token: who.token, body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "feedback" }], limit: 50,
      where: { fieldFilter: { field: { fieldPath: "uid" }, op: "EQUAL", value: { stringValue: who.uid } } } } }) });
    return (rows || []).filter(function (r) { return r.document; }).map(function (r) { var x = fsPlain(r.document); x._who = who.kind; return x; });
  }
  function byCreatedDesc(a, b) { return String(b.created || "").localeCompare(String(a.created || "")); }
  // Eigene Meldungen: die des angemeldeten Kontos und die des anonymen Kontos dieses Browsers.
  async function fbMine() {
    var ch = await fbChannel();
    if (ch.kind !== "firestore") return { kind: ch.kind, items: [] };
    var out = [], seen = {};
    var konto = state.user ? await fbIdentity(false) : null;
    if (konto && konto.kind === "konto") (await fbOwn(konto)).forEach(function (x) { seen[x._id] = 1; out.push(x); });
    var a = await fbAnonAuth(false);
    if (a) {
      var anon = { kind: "anonym", uid: a.auth.currentUser.uid, token: await a.auth.currentUser.getIdToken() };
      (await fbOwn(anon)).forEach(function (x) { if (!seen[x._id]) out.push(x); });
    }
    out.sort(byCreatedDesc);
    return { kind: "firestore", items: out, signedIn: !!state.user, anonKnown: !!a, canSignIn: signInOffered() };
  }
  async function fbWithdraw(id, whoKind) {
    var who = whoKind === "anonym" ? null : state.user ? await fbIdentity(false) : null;
    if (!who || who.kind !== whoKind) {
      var a = await fbAnonAuth(false);
      if (a) who = { kind: "anonym", uid: a.auth.currentUser.uid, token: await a.auth.currentUser.getIdToken() };
    }
    if (!who) throw fbErr("channel");
    await fsFetch("/feedback/" + encodeURIComponent(id), { method: "DELETE", token: who.token });
    emitFeedback();
  }

  // ------------------------------------------------------- Contributions transport
  // Pure Firestore request bodies live in contributions-core.js; this block only resolves
  // identity, reads the current quota and performs the two transports.
  var contributionsRoleCache = null;
  function contributionsCore() {
    var core = root.ContributionsCore;
    if (!core && typeof require === "function") {
      try { core = require("./contributions-core.js"); } catch (e) { core = null; }
    }
    if (!core) throw fbErr("unconfigured");
    return core;
  }
  async function contributionsReady() {
    await loadConfig();
    if (!fbConfigured()) throw fbErr("unconfigured");
    return contributionsCore();
  }
  function contributionsDocBase() { return fbDocName("").replace(/\/$/, ""); }
  function contributionBuilderError(err) {
    if (!err || !err.code) return err;
    if (err.code === "quota_gap") return fbErr("wait");
    if (err.code === "quota_day") return fbErr("day");
    return err;
  }
  async function contributionCommit(body, token) {
    try {
      await fsFetch(":commit", { method: "POST", token: token, body: JSON.stringify(body) });
    } catch (e) {
      if (e && e.status === 403) { fbSettingsCache = null; throw fbErr("rules"); }
      throw fbErr("net", { detail: (e && e.message) || String(e) });
    }
  }
  async function contributionMirror(record, who) {
    var core = await contributionsReady();
    var base = projectBase();
    if (!base) return { ok: false, mirrored: false };
    who = who || await fbIdentity(false);
    if (!who || who.kind === "anonym" && !who.token) return { ok: false, mirrored: false };
    try {
      var res = await fetch(base + "/contributions/mirror", {
        method: "POST",
        headers: { Authorization: "Bearer " + who.token, "Content-Type": "application/json" },
        body: JSON.stringify(core.normalize(record))
      });
      if (!res.ok) return { ok: false, mirrored: false };
      return { ok: true, mirrored: true };
    } catch (e) {
      return { ok: false, mirrored: false };
    }
  }
  async function contributionSend(record, contact) {
    var core = await contributionsReady();
    var settings = await fbSettings();
    if (!settings.offen) throw fbErr("paused");
    var who;
    try { who = await fbIdentity(true); }
    catch (e) {
      if (e && /operation-not-allowed|admin-restricted-operation/.test(String(e.code || e.message))) throw fbErr("anon_off");
      throw fbErr("net", { detail: (e && e.message) || String(e) });
    }
    if (!who) throw fbErr("channel");
    if (who.kind === "anonym" && !settings.anonym) throw fbErr("anon_off");
    var quotaDoc = await fsGetWith("feedback_quota/" + who.uid, who.token);
    var body;
    try {
      body = core.buildContributionCommit({ docBase: contributionsDocBase(), record: record, uid: who.uid,
        auth: who.kind, contact: contact, quota: quotaDoc, nowMs: Date.now(), axis: root.ReleaseAxis || null });
    } catch (e) { throw contributionBuilderError(e); }
    await contributionCommit(body, who.token);
    var mirror = await contributionMirror(record, who);
    emitFeedback();
    return { ok: true, kind: "firestore", id: record.id, auth: who.kind, mirrored: mirror.mirrored };
  }
  async function contributionSendVote(record) {
    var core = await contributionsReady();
    var settings = await fbSettings();
    if (!settings.offen) throw fbErr("paused");
    var who = await fbIdentity(true);
    if (!who) throw fbErr("channel");
    if (who.kind === "anonym" && !settings.anonym) throw fbErr("anon_off");
    var key = await core.voteKey(who.uid, record);
    var textHash = await core.voteTextHash(record);
    var quotaDoc = await fsGetWith("vote_quota/" + who.uid, who.token);
    var body;
    try {
      body = core.buildVoteCommit({ docBase: contributionsDocBase(), record: record, uid: who.uid,
        auth: who.kind, voteKey: key, textHash: textHash, quota: quotaDoc, nowMs: Date.now(), axis: root.ReleaseAxis || null });
    } catch (e) { throw contributionBuilderError(e); }
    await contributionCommit(body, who.token);
    emitFeedback();
    return { ok: true, kind: "firestore", id: key, auth: who.kind };
  }
  async function contributionsOwn(core, who) {
    var rows = await fsFetch(":runQuery", { method: "POST", token: who.token, body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "contributions" }], limit: 50,
      where: { fieldFilter: { field: { fieldPath: "uid" }, op: "EQUAL", value: { stringValue: who.uid } } }
    } }) });
    return (rows || []).filter(function (row) { return row.document; }).map(function (row) {
      var item = core.docToPlain(row.document);
      delete item.uid;
      delete item.contact;
      item._id = row.document.name.split("/").pop();
      item._who = who.kind;
      return item;
    });
  }
  async function contributionsMine() {
    var core = await contributionsReady();
    var out = [], seen = {};
    var account = state.user ? await fbIdentity(false) : null;
    if (account && account.kind === "konto") (await contributionsOwn(core, account)).forEach(function (item) {
      seen[item._id] = true; out.push(item);
    });
    var anonAuth = await fbAnonAuth(false);
    if (anonAuth) {
      var anon = { kind: "anonym", uid: anonAuth.auth.currentUser.uid, token: await anonAuth.auth.currentUser.getIdToken() };
      (await contributionsOwn(core, anon)).forEach(function (item) { if (!seen[item._id]) out.push(item); });
    }
    out.sort(byCreatedDesc);
    return { kind: "firestore", items: out, signedIn: !!state.user, anonKnown: !!anonAuth, canSignIn: signInOffered() };
  }
  async function contributionWithdraw(id) {
    var core = await contributionsReady();
    var who = state.user ? await fbIdentity(false) : null;
    if (!who) {
      var anonAuth = await fbAnonAuth(false);
      if (anonAuth) who = { kind: "anonym", uid: anonAuth.auth.currentUser.uid, token: await anonAuth.auth.currentUser.getIdToken() };
    }
    if (!who) throw fbErr("channel");
    await contributionCommit(core.buildWithdrawCommit({ docBase: contributionsDocBase(), id: id }), who.token);
    emitFeedback();
    return { ok: true, id: id };
  }
  async function contributionRememberExternal(entry) {
    var core = await contributionsReady();
    var who = await fbIdentity(false);
    if (!who || who.kind !== "konto") throw fbErr("anon_not_allowed");
    var body = core.buildIndexWrite({ docBase: contributionsDocBase(), uid: who.uid, receipt: entry.receipt,
      kind: entry.kind, subject: entry.subject, channel: entry.channel });
    await contributionCommit(body, who.token);
    return { ok: true, receipt: entry.receipt };
  }
  async function contributionStatus(receipt) {
    try {
      receipt = String(receipt || "");
      var core = await contributionsReady();
      if (!core.isReceipt(receipt)) return null;
      await loadConfig();
      if (!fbConfigured()) return null;
      var doc = await fsFetch("/contributions_status/" + encodeURIComponent(receipt), { public: true, quiet: true });
      if (!doc) return null;
      var plain = core.docToPlain(doc);
      return { status: plain.status, result: plain.result, updated: plain.updated };
    } catch (e) { return null; }
  }
  async function contributionIndex() {
    var core = await contributionsReady();
    var who = await fbIdentity(false);
    if (!who || who.kind !== "konto") throw fbErr("not-signed-in");
    var docs = await fsListPath("my_contributions/" + who.uid + "/items", who.token, 200);
    return docs.map(function (doc) {
      var item = core.docToPlain(doc);
      item._id = doc.name.split("/").pop();
      return item;
    }).sort(byCreatedDesc);
  }
  async function contributionListForSteward(opts) {
    opts = opts || {};
    var core = await contributionsReady();
    var who = await fbIdentity(false);
    if (!who || who.kind !== "konto") throw fbErr("forbidden");
    var role = await contributionRole();
    if (role !== "admin" && role !== "curator") throw fbErr("forbidden");
    var collection = role === "admin" ? "contributions" : "contributions_view";
    var limit = Math.max(1, Math.min(200, Number(opts.limit) || 200));
    var kind = opts.kind == null ? "" : String(opts.kind);
    var status = opts.status == null ? "" : String(opts.status);
    if (kind && ["kuratierung", "review", "feedback"].indexOf(kind) === -1) throw new Error("invalid-kind");
    if (status && ["neu", "in_pruefung", "erledigt", "verworfen", "empfangen", "angenommen", "veroeffentlicht",
                   "zurueckgestellt", "abgelehnt", "gegenstandslos"].indexOf(status) === -1) throw new Error("invalid-status");
    var docs = await fsListPath(collection, who.token, 200);
    return docs.map(function (doc) {
      var item = core.docToPlain(doc);
      item._id = doc.name.split("/").pop();
      if (role === "curator") { delete item.uid; delete item.contact; }
      return item;
    }).filter(function (item) {
      return (!kind || item.kind === kind) && (!status || item.status === status);
    }).sort(byCreatedDesc).slice(0, limit);
  }
  async function contributionSetStatus(id, patch) {
    var core = await contributionsReady();
    var who = await fbIdentity(false);
    if (!who || who.kind !== "konto" || await contributionRole() !== "admin") throw fbErr("forbidden");
    id = String(id || "");
    patch = patch && typeof patch === "object" ? patch : {};
    if (!/^[A-Za-z0-9_-]{22}$/.test(id)) throw new Error("invalid-id");
    var statuses = ["neu", "in_pruefung", "erledigt", "verworfen", "empfangen", "angenommen", "veroeffentlicht",
                    "zurueckgestellt", "abgelehnt", "gegenstandslos"];
    if (statuses.indexOf(patch.status) === -1) throw new Error("invalid-status");
    var update = { status: patch.status, triaged_by: who.uid };
    if (Object.prototype.hasOwnProperty.call(patch, "result")) {
      if (!(patch.result === null || typeof patch.result === "string" && patch.result.length <= 2000 ||
            patch.result && typeof patch.result === "object" && !Array.isArray(patch.result) && Object.keys(patch.result).length <= 20)) {
        throw new Error("invalid-result");
      }
      update.result = patch.result;
    }
    ["processed", "triaged"].forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(patch, key)) return;
      if (typeof patch[key] !== "string" || patch[key].length > 40) throw new Error("invalid-" + key);
      update[key] = patch[key];
    });
    var mainUpdate = update;
    var viewUpdate = {};
    ["status", "result", "processed", "triaged", "triaged_by"].forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(update, key)) viewUpdate[key] = update[key];
    });
    var mainFields = {};
    var viewFields = {};
    Object.keys(mainUpdate).forEach(function (key) { mainFields[key] = fsVal(mainUpdate[key]); });
    Object.keys(viewUpdate).forEach(function (key) { viewFields[key] = fsVal(viewUpdate[key]); });
    var writes = [
      { update: { name: contributionsDocBase() + "/contributions/" + id, fields: mainFields },
        updateMask: { fieldPaths: Object.keys(mainUpdate) } },
      { update: { name: contributionsDocBase() + "/contributions_view/" + id, fields: viewFields },
        updateMask: { fieldPaths: Object.keys(viewUpdate) } }
    ];
    await contributionCommit({ writes: writes }, who.token);
    return update;
  }
  async function contributionRevokeNotify(receipt) {
    var core = await contributionsReady();
    var who = await fbIdentity(false);
    if (!who || who.kind !== "konto") throw fbErr("not-signed-in");
    await contributionCommit(core.buildRevokeNotify({ docBase: contributionsDocBase(), uid: who.uid, receipt: receipt }), who.token);
    return { ok: true, receipt: receipt, notify_revoked: true };
  }
  async function contributionRole() {
    await loadConfig();
    if (!fbConfigured()) return "anonymous";
    var who;
    try { who = await fbIdentity(false); } catch (e) { who = null; }
    if (!who || who.kind === "anonym") return "anonymous";
    if (contributionsRoleCache && contributionsRoleCache.uid === who.uid && Date.now() - contributionsRoleCache.at < 300000) {
      return contributionsRoleCache.role;
    }
    var role = "user";
    try {
      var base = projectBase();
      if (base) {
        var res = await fetch(base + "/question-answers/role", { headers: { Authorization: "Bearer " + who.token } });
        var payload = res.ok ? await res.json() : null;
        if (payload && ["user", "reviewer", "curator", "admin"].indexOf(payload.role) !== -1) role = payload.role;
      }
    } catch (e) { role = "user"; }
    contributionsRoleCache = { uid: who.uid, at: Date.now(), role: role };
    return role;
  }
  function emitFeedback() {
    try { root.dispatchEvent(new CustomEvent("aiaccess-feedback")); } catch (e) { /* alt */ }
  }
  // ---- Verwaltung: Sichtung (Status, Antwort), Löschen, Not-Aus
  async function loadFeedbackAdmin() {
    if (!quota.admin || !fbConfigured()) return;
    var rows = await fsFetch(":runQuery", { method: "POST", body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "feedback" }], orderBy: [{ field: { fieldPath: "created" }, direction: "DESCENDING" }], limit: 200 } }) });
    fbAdm.items = (rows || []).filter(function (r) { return r.document; }).map(function (r) { return fsPlain(r.document); });
    fbAdm.settings = await fbSettings(true);
    fbAdm.loaded = true;
    emitFeedback();
  }
  function fbNewCount() { return quota.admin ? fbAdm.items.filter(function (x) { return x.status === "neu"; }).length : 0; }
  async function fbTriage(id, form) {
    var status = FB_STATUSES.indexOf(form.status.value) === -1 ? "neu" : form.status.value;
    var fields = { status: status, note: String(form.note.value || "").trim().slice(0, 1000), triaged_by: state.user.uid };
    // Zeit der Sichtung als Serverzeit über einen Commit mit Transformation.
    await fsFetch(":commit", { method: "POST", body: JSON.stringify({ writes: [{
      update: { name: fbDocName("feedback/" + id), fields: fbFields(fields) }, updateMask: { fieldPaths: ["status", "note", "triaged_by"] },
      currentDocument: { exists: true }, updateTransforms: [{ fieldPath: "triaged", setToServerValue: "REQUEST_TIME" }] }] }) });
    toast(tr("fbAdmSaved"));
    await loadFeedbackAdmin();
    emit();
  }
  async function fbAdminDelete(id) {
    await fsFetch("/feedback/" + encodeURIComponent(id), { method: "DELETE" });
    await loadFeedbackAdmin();
    emit();
  }
  async function fbSaveSwitch(form) {
    await fsSet("settings/feedback", { offen: !!form.offen.checked, anonym: !!form.anonym.checked,
      updated: new Date().toISOString(), updated_by: state.user.uid });
    toast(tr("fbAdmSaved"));
    await loadFeedbackAdmin();
    emit();
  }
  function openFeedbackAdmin() {
    ensureDialogs();
    state.error = "";
    if (dlg.open) dlg.close();
    state.view = "fbadmin";
    renderDialog();
    loadFeedbackAdmin().then(emit).catch(fail);
  }

  // -------------------------------------------------------- Lokales Backend
  var backendPromise = null;
  function backendStatus() {
    if (!isLocalHost() || root.location.protocol === "file:") return Promise.resolve(null);
    if (backendPromise) return backendPromise;
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 2500) : null;
    backendPromise = fetch("/api/ai/status", { cache: "no-store", signal: ctl && ctl.signal })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) {
        if (timer) clearTimeout(timer);
        state.backend = j ? localState(j, "") : null;
        emit();
        return state.backend;
      });
    return backendPromise;
  }
  // Gefundene CLIs aus /api/ai/status bzw. /api/ai/check: jede installierte CLI mit Zustand, in der Reihenfolge des Dienstes.
  // { id, cli (Name der CLI), model, label (Modell bzw. CLI · Modell), version, status, healthy, error, runnable }
  function cliList(j) {
    var provs = (j && j.providers) || {}, keys = Object.keys(provs);
    var order = (j && Array.isArray(j.order) ? j.order : []).filter(function (k) { return provs[k]; });
    keys.forEach(function (k) { if (order.indexOf(k) === -1) order.push(k); });
    var list = [];
    order.forEach(function (k) {
      var p = provs[k] || {};
      if (!p.available) return;
      list.push({ id: k, cli: p.cli_name || p.name || k, model: p.model || "", label: p.display_name || p.cli_name || k,
                  version: p.cli_version || "", status: p.status || "untested", healthy: p.status === "healthy",
                  error: p.error || "", runnable: p.runnable !== false });
    });
    return list;
  }
  function localState(j, base) {
    var st = { ok: true, clis: cliList(j), active: j.active_provider || "", max: Number(j.max_chain) || MAX_LOCAL };
    if (base) st.base = base;
    return st;
  }

  // Von einer öffentlichen Seite aus prüfen, ob unter localhost ein _src/serve.py mit KI-CLIs läuft.
  // Nur auf Knopfdruck: Browser fragen dabei ggf. nach Zugriff auf das lokale Netzwerk.
  function localBase() { return String((state.config && state.config.lokaler_dienst) || "http://localhost:8100").replace(/\/$/, ""); }
  var LOCAL_OK = "autodocs-ai-local";
  // Höchstens so viele lokale CLIs je Anfrage: die aktive und bis zu zwei Ausweich-CLIs (wie MAX_CHAIN in ai_agent_bridge.py).
  var MAX_LOCAL = 3;
  // Adresse für Aufrufe an den lokalen Dienst: relativ auf localhost, sonst die geprüfte localhost-Adresse.
  function localUrl(path) { return ((state.backend && state.backend.base) || "") + path; }
  async function probeLocal(quiet) {
    var base = localBase();
    state.away = { base: base, busy: !quiet };
    emit();
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 3000) : null;
    try {
      var r = await fetch(base + "/api/ai/status", { cache: "no-store", signal: ctl && ctl.signal });
      var j = r.ok ? await r.json() : null;
      state.backend = j ? localState(j, base) : null;
      state.away = { base: base, found: !!j, clis: state.backend ? state.backend.clis : [] };
      sset("local", LOCAL_OK, j ? "1" : null);
    } catch (e) {
      state.away = { base: base, found: false, clis: [] };
      if (state.backend && state.backend.base) state.backend = null;
    }
    if (timer) clearTimeout(timer);
    emit();
  }

  // ------------------------------------------------------------- Route
  // anmeldung: "aus" (Standard), "optional" oder "pflicht" (ai-access.config.json); lokal nie Pflicht.
  function signInMode() {
    var m = state.config && state.config.anmeldung;
    return m === "pflicht" || m === "optional" ? m : "aus";
  }
  function signInOffered() { return signInMode() !== "aus" && state.auth !== "unconfigured"; }
  function requiresSignIn() { return !isLocalHost() && signInMode() === "pflicht"; }
  function snapshot() {
    var v = vault();
    return { auth: state.auth, user: state.user, providers: Object.keys(v.providers), choice: v.choice, picks: picks(v),
             order: accessOrder(), backend: state.backend, local: isLocalHost() };
  }
  // Firebase-ID-Token der angemeldeten Person für eigene Dienste (z. B. geschützte Schaubilder,
  // proxy/figure-access.mjs); null ohne Anmeldung. Stellt eine gemerkte Sitzung wieder her, zeigt aber nichts an.
  async function idToken(force) {
    await loadConfig();
    if (state.auth === "unconfigured") return null;
    if (!state.fb && sget("local", SESSION_FLAG)) await ensureFirebase();
    var u = state.fb && state.fb.auth && state.fb.auth.currentUser;
    return u ? u.getIdToken(!!force) : null;
  }
  // Authentifizierter Abruf für KShard.open(basis, { fetch: AiAccess.authFetch }) und andere geschützte
  // Worker-Routen (/b/<familie>/…). Baut auf idToken auf; ohne Token 401 ohne Netzabruf, bei 401 einmal
  // mit erneuertem Token (idToken(true)) wiederholen.
  async function authFetch(url, init) {
    var getToken = root.AiAccess && typeof root.AiAccess.idToken === "function" ? root.AiAccess.idToken : idToken;
    var tok = await getToken(false);
    if (!tok) {
      return new Response(JSON.stringify({ error: { code: "sign_in_required", message: "sign-in required" } }),
        { status: 401, headers: { "Content-Type": "application/json" } });
    }
    var fetchFn = root.fetch || fetch;
    function send(t) {
      var opts = Object.assign({}, init || {});
      var headers = new Headers((init && init.headers) || undefined);
      headers.set("Authorization", "Bearer " + t);
      opts.headers = headers;
      return fetchFn(url, opts);
    }
    var res = await send(tok);
    if (res && res.status === 401) {
      var fresh = await getToken(true);
      if (fresh && fresh !== tok) res = await send(fresh);
    }
    return res;
  }
  async function route() {
    await loadConfig();
    // Das Google-SDK nur laden, wenn es eine Sitzung wiederherzustellen gibt.
    if (requiresSignIn() && state.auth !== "unconfigured" && !state.user && sget("local", SESSION_FLAG)) await ensureFirebase();
    await backendStatus();
    return routeSync();
  }
  // Alle Zugänge für Diskussionen mit ihrem Zustand: grün = alle funktionieren, gelb = nur manche, rot = keiner.
  function accessHealth() {
    var v = vault(), src = [];
    keyIds(v).forEach(function (id) { src.push({ kind: "key", id: id, ok: !v.providers[id].failed }); });
    if (quota.grant) src.push({ kind: "project", ok: grantActive() && !!projectBase() });
    ((state.backend && state.backend.clis) || []).forEach(function (c) { src.push({ kind: "local", id: c.id, ok: c.healthy }); });
    var good = src.filter(function (x) { return x.ok; }).length;
    return { state: !good ? "none" : good < src.length ? "partial" : "ok", sources: src };
  }
  // Bis zu drei Symbole: eigener Schlüssel, Geschenkbox fürs Projektkontingent, Terminal für lokale CLIs.
  function accessIcons() {
    var v = vault(), out = [];
    var ids = keyIds(v);
    if (ids.length) {
      var bad = ids.filter(function (id) { return v.providers[id].failed; }).length;
      out.push({ src: "byok", ico: ICO.key, cls: bad === ids.length ? "is-bad" : bad ? "is-warn" : "is-ok",
                 tip: tr(bad === ids.length ? "icoKeyBad" : bad ? "icoKeyPart" : "icoKeyOk") });
    }
    if (projectOffered() && (quota.grant || quota.request)) {
      // Angefragt, aber noch nicht bewilligt: nicht nutzbar (gelb), deshalb beim Klick ein Hinweis statt Rang 1.
      if (grantActive()) out.push({ src: "project", ico: ICO.giftOpen, cls: "is-ok", tip: tr("icoGiftOpen") });
      else if (quota.request && quota.request.status === "offen") out.push({ src: "project", ico: ICO.giftClosed, cls: "is-warn", usable: false, tip: tr("icoGiftPending") });
      else out.push({ src: "project", ico: ICO.giftClosed, cls: "is-bad", tip: tr("icoGiftBad") });
    }
    if (isLocalHost() || (state.backend && state.backend.base)) {
      var ok = ((state.backend && state.backend.clis) || []).some(function (c) { return c.healthy; });
      out.push({ src: "local", ico: ICO.terminal, cls: ok ? "is-ok" : "is-bad", tip: tr(ok ? "icoLocalOk" : "icoLocalBad") });
    }
    return out;
  }
  // Reihenfolge der Zugänge = Priorität; pro Browser gemerkt, Standard: lokal, Kontingent, eigener Schlüssel.
  var ORDER_KEY = "autodocs-ai-order", SOURCES = ["local", "project", "byok"];
  // Frühere Fassungen hießen die Quelle „byot“; eine gespeicherte Reihenfolge wird übernommen und umgeschrieben.
  var LEGACY_SOURCES = { byot: "byok" };
  function accessOrder() {
    var o = [], raw = sget("local", ORDER_KEY);
    try { o = JSON.parse(raw || "[]"); } catch (e) { o = []; }
    o = Array.isArray(o) ? o : [];
    if (o.some(function (x) { return LEGACY_SOURCES[x]; })) {
      o = o.map(function (x) { return LEGACY_SOURCES[x] || x; });
      sset("local", ORDER_KEY, JSON.stringify(o.filter(function (x, i, a) { return a.indexOf(x) === i; })));
    }
    o = o.filter(function (x, i, a) { return SOURCES.indexOf(x) !== -1 && a.indexOf(x) === i; });
    SOURCES.forEach(function (x) { if (o.indexOf(x) === -1) o.push(x); });
    return o;
  }
  function moveSource(id, to) {
    var o = accessOrder().filter(function (x) { return x !== id; });
    o.splice(Math.max(0, Math.min(o.length, to)), 0, id);
    sset("local", ORDER_KEY, JSON.stringify(o));
    emit();
  }
  function markKey(id, failed) {
    var v = vault(), rec = v.providers[id];
    if (!rec || !!rec.failed === failed) return;
    rec.failed = failed;
    saveProvider(id, rec, !rec.session);
    emit();
  }
  // Lokale CLIs der Route: die gewählte (sonst die aktive des Dienstes, die erste gesunde, die erste) und die
  // Ausweichliste in ihrer Reihenfolge, nur gefundene CLIs, zusammen höchstens MAX_LOCAL.
  function localChain(pk) {
    var b = state.backend, clis = (b && b.clis) || [];
    var ids = clis.map(function (c) { return c.id; });
    var want = pk && pk.local && pk.local.cli;
    var healthy = clis.filter(function (c) { return c.healthy; });
    var cli = ids.indexOf(want) !== -1 ? want
      : (b && b.active && healthy.some(function (c) { return c.id === b.active; })) ? b.active
      : (healthy[0] || clis[0] || {}).id;
    var max = Math.max(1, Math.min(MAX_LOCAL, (b && b.max) || MAX_LOCAL));
    var fb = ((pk && pk.local && pk.local.fallback) || []).filter(function (id, i, a) {
      return id !== cli && ids.indexOf(id) !== -1 && a.indexOf(id) === i;
    }).slice(0, max - 1);
    return { cli: cli, fallback: fb };
  }
  function localRoute(c) {
    var r = { kind: "local" };
    if (c.cli) r.cli = c.cli;
    if (c.fallback.length) r.fallback = c.fallback.slice();
    return r;
  }
  // Route je Quelle mit der Modellwahl ihres Abschnitts; null, wenn die Quelle gerade nicht nutzbar ist.
  function sourceRoute(src, v, pk) {
    var backend = state.backend;
    if (src === "local") {
      if (!backend) return null;
      var clis = backend.clis;
      if (!clis) return { kind: "local" };
      var c = localChain(pk), chain = [c.cli].concat(c.fallback);
      return clis.some(function (x) { return x.healthy && chain.indexOf(x.id) !== -1; }) ? localRoute(c) : null;
    }
    if (src === "project") {
      if (!quotaUsable()) return null;
      var pp = pk.project;
      var gp = (pp && pp.provider && quotaUsable(pp.provider)) ? pp.provider : (quotaUsable("project") ? "project" : "abo");
      var gm = grantModels(gp);
      var model = pp && pp.provider === gp && gm.indexOf(pp.model) !== -1 ? pp.model : (quota.grant.model && gm.indexOf(quota.grant.model) !== -1 ? quota.grant.model : PROVIDERS[gp].pick(gm));
      return { kind: "byok", provider: gp, model: model };
    }
    var ids = keyIds(v);
    if (!ids.length) return null;
    var pb = pk.byok;
    if (pb && v.providers[pb.provider] && provOf(pb.provider, v)) {
      return { kind: "byok", provider: pb.provider, model: pb.model || v.providers[pb.provider].model };
    }
    return { kind: "byok", provider: ids[0], model: v.providers[ids[0]].model };
  }
  function routeSource(r) { return !r || r.kind === "none" ? "" : r.kind === "local" ? "local" : isQuota(r.provider) ? "project" : "byok"; }
  // Aktuelle Route aus dem bekannten Zustand (ohne Netz) – für Kopfleiste und Übersicht.
  // Es antwortet die oberste nutzbare Quelle der Reihenfolge (Standard: lokal, Kontingent, Schlüssel); die Wahl
  // in einem Abschnitt legt nur fest, mit welchem Modell bzw. welcher CLI diese Quelle antwortet.
  function routeSync() {
    var backend = state.backend;
    if (requiresSignIn() && !state.user) return { kind: "none", reason: state.auth === "unconfigured" ? "unconfigured" : "signin" };
    var v = vault(), pk = picks(v);
    var order = accessOrder();
    for (var i = 0; i < order.length; i++) { var r = sourceRoute(order[i], v, pk); if (r) return r; }
    if (backend) return backend.clis ? localRoute(localChain(pk)) : { kind: "local" };
    return { kind: "none", reason: "key" };
  }
  function cliInfo(id) { return ((state.backend && state.backend.clis) || []).filter(function (c) { return c.id === id; })[0] || null; }
  function cliName(id) { var c = cliInfo(id); return c ? c.cli : String(id || ""); }
  function routeLabel(r) {
    if (!r) return "";
    if (r.kind === "byok") return isQuota(r.provider) ? quotaLabel(r.provider) + " · " + (r.model || "?")
      : providerLabel(r.provider) + " · " + (r.model || "?") + " · " + tr("viaKey");
    if (r.kind === "local") return (r.cli ? cliName(r.cli) : (state.backend && state.backend.active) || "CLI") + " · " + tr("viaLocal");
    return tr(r.reason === "key" ? "chipConnect" : "chipSignIn");
  }
  // Herkunft einer Antwort für die Anzeige in der Diskussion („Antwort von …“).
  function answerLabel(answer, r) {
    // Gemini-Abo: Modell aus der Antwort und das Profil, das geantwortet hat (leo oder neo).
    if (r && r.kind === "byok" && r.provider === "abo") {
      var m = (answer && answer.model) || r.model;
      return tr("answeredBy") + ": " + quotaLabel("abo") + " · " + (m || "?") + (answer && answer.profile ? " (" + answer.profile + ")" : "");
    }
    if (r && r.kind === "byok") return tr("answeredBy") + ": " + routeLabel(r);
    if (answer && answer.provider) {
      // Lokal: die CLI, die wirklich geantwortet hat, und welche davor übersprungen wurden (Ausweichliste).
      var skipped = (answer.fallback_from || []).map(function (f) {
        return trf("answeredInstead", { s: f.cli_name || cliName(f.provider), r: tr("kind_" + (f.kind || "error")) });
      });
      if (skipped.length) refreshLocalSoon();
      return tr("answeredBy") + ": " + tr("stLocalTitle") + " · " + (answer.cli_name || cliName(answer.provider)) +
        (answer.model ? " · " + answer.model : "") + (skipped.length ? " (" + skipped.join("; ") + ")" : "");
    }
    return "";
  }
  // Zwischenstand, wenn die gewählte CLI am Kontingent/an der Erreichbarkeit scheitert und die nächste übernimmt.
  function fallbackText(ev) {
    ev = ev || {};
    return trf("fallbackNow", { s: ev.from_name || cliName(ev.from), r: tr("kind_" + (ev.kind || "error")), t: ev.to_name || cliName(ev.to) });
  }
  // Nach einem Ausweichen den Zustand der CLIs neu holen (die übersprungene steht dann z. B. auf „Kontingent erschöpft“).
  var refreshTimer = null;
  function refreshLocalSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      if (state.backend && state.backend.base) probeLocal(true);
      else { backendPromise = null; backendStatus(); }
    }, 300);
  }
  // Fehler mit Art statt Text: "local" = lokalen Dienst nehmen, "none" = kein Zugang (reason für gate()).
  function routeError(code, r) {
    var e = new Error(code === "local" ? "local-route" : "no-route");
    e.name = "AiAccessRouteError";
    e.code = code;
    e.route = r || null;
    e.reason = (r && r.reason) || (code === "none" ? "key" : "");
    return e;
  }
  // Ein Aufruf beim Anbieter der Route (eigener Schlüssel, eigener Endpunkt oder Projektkontingent).
  async function runChat(r, prompt, onDelta, opt) {
    var v = vault(), p = provOf(r.provider, v), quotaRoute = isQuota(r.provider);
    if (quotaRoute ? !(quotaUsable(r.provider) && state.fb) : !(p && v.providers[r.provider])) {
      throw routeError("none", { kind: "none", reason: requiresSignIn() && !state.user ? "signin" : "key" });
    }
    var cred = quotaRoute ? await state.fb.auth.currentUser.getIdToken() : v.providers[r.provider].key;
    // Lange Wartezeiten (Gemini-Abo): bei jeder Abfrage ein frisches ID-Token.
    if (quotaRoute) opt = Object.assign({}, opt || {}, { token: function () { return state.fb.auth.currentUser.getIdToken(); } });
    var reply;
    try { reply = await p.chat(cred, r.model, prompt, onDelta, opt); }
    catch (e) {
      if (e && e.name === "AbortError") throw e;
      if (r.provider === "project" && e.status === 403) throw new Error(tr("projDenied"));
      if (!quotaRoute && [401, 402, 403].indexOf(e.status) !== -1) markKey(r.provider, true);
      throw e;
    }
    if (!quotaRoute) markKey(r.provider, false);
    return reply;
  }
  // Gemini-Abo: Auftrag an den Dienst (POST /abo/jobs), dann Status abfragen, bis der Läufer geantwortet hat.
  // Kein Streaming; opt.onStatus bekommt „Wartet auf Läufer…“ bzw. „Modell denkt…“ mit der Wartezeit.
  function aboWait(ms, signal) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(resolve, ms);
      if (signal) signal.addEventListener("abort", function () { clearTimeout(t); reject(abortErr()); }, { once: true });
    });
  }
  function abortErr() {
    try { return new DOMException("The operation was aborted.", "AbortError"); }
    catch (e) { var x = new Error("aborted"); x.name = "AbortError"; return x; }
  }
  function clock(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function waitSpan(sec) {
    var m = Math.max(1, Math.round((sec || 0) / 60));
    return m >= 60 ? Math.floor(m / 60) + " h " + (m % 60 ? (m % 60) + " min" : "") : m + " min";
  }
  function aboStatusText(job, ms) {
    if (job.status === "running") return tr("aboThinking", clock(ms));
    var k = { busy: "aboWaitBusy", starting: "aboWaitStart", failed: "aboWaitFailed", none: "aboWaitNone" }[job.runner] || "aboWait";
    return tr(k, clock(ms)).replace("%d", String(job.dispatch_status || ""));
  }
  // Fehlercodes von Dienst und Läufer in Klartext (exhausted = agy_switch 75, login = 77).
  function aboError(code, detail, status) {
    var map = { exhausted: "aboErrExhausted", login: "aboErrLogin", no_runner: "aboErrNoRunner", timeout: "aboErrTimeout",
                denied: "aboErrDenied", empty: "pvEmpty", model_unavailable: "aboErrModel", abo_model: "aboErrModel",
                abo_model_not_granted: "aboErrModel", abo_not_allowed: "aboOnlyOwn", abo_no_grant: "aboErrGrant",
                abo_too_large: "aboErrTooLarge", abo_off: "aboErrOff", decrypt: "aboErrKey", cancelled: "aboErrCancelled",
                too_large: "aboErrTooLarge" };
    var key = map[code];
    var e = new Error(key ? tr(key, code === "exhausted" ? waitSpan(detail && detail.wait_s) : undefined) : tr("aboErrOther", String(code || status || "?")));
    e.code = code || "";
    if (status) e.status = status;
    return e;
  }
  async function aboFail(res) {
    var j = null;
    try { j = await res.json(); } catch (e) { j = null; }
    var c = j && j.error && j.error.code;
    if (c) return aboError(c, null, res.status);
    var e = new Error("HTTP " + res.status + (j && j.error && j.error.message ? " – " + j.error.message : ""));
    e.status = res.status;
    return e;
  }
  async function aboChat(model, prompt, onDelta, opt) {
    opt = opt || {};
    var cfg = state.config || {};
    var pollMs = Number(cfg.abo_poll_ms) || 2000, maxMs = Number(cfg.abo_max_ms) || 12 * 60000;
    var token = opt.token || function () { return state.fb.auth.currentUser.getIdToken(); };
    var status = opt.onStatus || function () {};
    var signal = opt.signal;
    var t0 = Date.now();
    status(tr("aboSending"), null);
    var res = await fetch(projectBase() + "/abo/jobs", { method: "POST", signal: signal,
      headers: { Authorization: "Bearer " + await token(), "Content-Type": "application/json" },
      body: JSON.stringify({ model: model, prompt: prompt }) });
    if (!res.ok) throw await aboFail(res);
    var job = await readJson(res), id = job.id;
    var cancel = function () {
      token().then(function (t) {
        return fetch(projectBase() + "/abo/jobs/" + encodeURIComponent(id), { method: "DELETE", headers: { Authorization: "Bearer " + t } });
      }).catch(function () { /* der Dienst räumt nach Ablauf selbst auf */ });
    };
    var misses = 0;
    try {
      for (;;) {
        status(aboStatusText(job, Date.now() - t0), job);
        if (Date.now() - t0 > maxMs) { cancel(); throw aboError("timeout"); }
        await aboWait(pollMs, signal);
        var r;
        try {
          r = await fetch(projectBase() + "/abo/jobs/" + encodeURIComponent(id), { signal: signal,
            headers: { Authorization: "Bearer " + await token() } });
        } catch (e) {
          if (e && e.name === "AbortError") throw e;
          if (++misses > 5) throw e;          // kurze Netzstörung: weiter abfragen
          continue;
        }
        if (!r.ok) throw await aboFail(r);
        misses = 0;
        job = await readJson(r);
        if (job.status === "done") {
          var text = String(job.answer || "");
          if (opt.meta) { opt.meta.profile = job.profile || ""; opt.meta.model = job.model || model; }
          if (onDelta && text) onDelta(text, text);
          return text;
        }
        if (job.status === "error" || job.status === "cancelled") throw aboError(job.status === "cancelled" ? "cancelled" : job.error, job.detail);
      }
    } catch (e) {
      if (e && e.name === "AbortError") cancel();
      throw e;
    }
  }
  function baseModelName(id) {
    return String(id || "").replace(/\s+\(\d+\)$/, "");
  }
  function canonicalProvider(item) {
    if (item.source === "local") return "local:" + (item.cli || item.provider);
    if (item.provider === "project") return "nexos";
    return item.provider;
  }
  // Alle nutzbaren Modelle über alle Quellen, in der Reihenfolge der Statusseite – für Auswahllisten
  // außerhalb des Dialogs (Vorschau im Kurationsfenster). Je Eintrag:
  // { source: "local"|"project"|"byok", provider, model, label, group, current[, healthy|failed] }.
  function models() {
    if (requiresSignIn() && !state.user) return [];
    var v = vault(), r = routeSync(), b = state.backend, by = { local: [], project: [], byok: [] };
    ((b && b.clis) || []).forEach(function (c) {
      by.local.push({ source: "local", provider: c.id, model: c.model, label: c.label || c.id, group: tr("local"), healthy: !!c.healthy,
                      cli: c.cli || c.id, status: c.status || "", runnable: c.runnable !== false });
    });
    if (quotaUsable()) {
      if (quotaUsable("abo")) {
        grantModels("abo").forEach(function (m) {
          by.project.push({ source: "project", provider: "abo", model: m, label: m, group: quotaLabel("abo") });
        });
      }
      if (quotaUsable("project")) {
        grantModels("project").forEach(function (m) {
          by.project.push({ source: "project", provider: "project", model: m, label: m, group: quotaLabel("project") });
        });
      }
    }
    keyIds(v).forEach(function (id) {
      // „eigener Schlüssel“ im Gruppennamen, damit z. B. Nexos mit eigenem Schlüssel nicht wie das Projektkontingent aussieht.
      var rec = v.providers[id], label = keyGroupLabel(id, v);
      (rec.models && rec.models.length ? rec.models : [rec.model]).filter(Boolean).forEach(function (m) {
        by.byok.push({ source: "byok", provider: id, model: m, label: m, group: label, failed: !!rec.failed });
      });
    });
    var raw = [];
    accessOrder().forEach(function (k) { raw = raw.concat(by[k] || []); });
    var out = [];
    var seen = {};
    raw.forEach(function (x) {
      var cp = canonicalProvider(x);
      var key = cp + "|" + x.model;
      if (seen[key]) {
        var existing = seen[key];
        if (!existing.sources) existing.sources = [existing.source];
        if (existing.sources.indexOf(x.source) === -1) existing.sources.push(x.source);
        return;
      }
      var item = Object.assign({}, x);
      item.sources = [x.source];
      seen[key] = item;
      out.push(item);
    });
    var firstLocal = by.local.filter(function (x) { return x.healthy; })[0] || by.local[0];
    out.forEach(function (x) {
      // current = genau das Modell, das jetzt antworten würde (Reihenfolge + Wahl im Abschnitt).
      x.current = r.kind === "local" ? x.source === "local" && (r.cli ? x.provider === r.cli : x === firstLocal)
        : r.kind === "byok" && x.source !== "local" && x.provider === r.provider && x.model === r.model;
    });
    return out;
  }
  // Einfacher Prompt ohne Diskussionsrahmen über die angegebene oder die aktuelle Route.
  // opts: { route | source+provider+model, prompt, onDelta(delta, all), signal, maxTokens } → Promise<string>.
  // Lokale Route: wirft AiAccessRouteError mit code "local" (der Aufrufer nimmt localUrl(...));
  // kein Zugang: code "none" und reason für gate(reason).
  async function complete(opts) {
    opts = opts || {};
    var r = opts.route;
    if (!r && opts.provider) {
      r = opts.source === "local" || opts.provider === "local" ? { kind: "local", cli: opts.provider === "local" ? opts.model : opts.provider }
        : { kind: "byok", provider: opts.provider, model: opts.model };
    }
    if (!r) r = await route();
    if (r.kind === "local") throw routeError("local", r);
    if (r.kind !== "byok") throw routeError("none", r);
    var meta = {};
    var reply = await runChat(r, redact(String(opts.prompt || "")), opts.onDelta,
                              { signal: opts.signal, maxTokens: opts.maxTokens || 8192, onStatus: opts.onStatus, meta: meta });
    if (!pyStrip(reply || "")) throw new Error(tr("pvEmpty"));
    if (opts.meta) Object.assign(opts.meta, meta);
    return reply;
  }
  // opts.onStatus(text, job): Zwischenstand bei Routen ohne Streaming (Gemini-Abo: „Wartet auf Läufer…“, „Modell denkt…“).
  async function discuss(opts) {
    var r = opts.route || await route();
    if (r.kind !== "byok") throw new Error("no-byok-route");
    var promptContext = Object.assign({}, opts.context || {});
    if (opts.review) promptContext.review_mode = true;
    var prompt = redact(buildDiscussPrompt(opts.message, promptContext));
    var meta = {};
    var reply = await runChat(r, prompt, opts.onDelta, { onStatus: opts.onStatus, signal: opts.signal, meta: meta });
    if (!pyStrip(reply)) throw new Error("Leere Antwort vom Modell.");
    var recId = (opts.context && opts.context.record_id) || "";
    var reviewVerdict = promptContext.review_mode ? extractReviewVerdict(reply) : null;
    var f = promptContext.review_mode ? { suggestion: null, rationale: "", finding: null }
      : extractFinding(reply, opts.message, recId);
    var questionOffer = promptContext.review_mode ? null : extractContextQuestion(reply, recId);
    return { ok: true, reply: pyStrip(reply), suggestion: f.suggestion, rationale: f.rationale, finding: f.finding,
             question_offer: questionOffer, review_verdict: reviewVerdict,
             provider: r.provider, model: meta.model || r.model, profile: meta.profile || "", mode: "byok" };
  }

  async function dialogProof(contributionHash, verdict, model) {
    try {
      var token = await idToken();
      var base = projectBase();
      if (!token || !base) return null;
      var response = await fetch(base + "/dialog-proof", {
        method: "POST", credentials: "omit", mode: "cors",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ contribution_hash: contributionHash, verdict: verdict, model: model || "" })
      });
      if (!response.ok) return null;
      var payload = await response.json();
      return payload && typeof payload.proof === "string" ? payload.proof : null;
    } catch (error) { return null; }
  }

  // --------------------------------------------------- Übergabe als Issue
  function repo() {
    var m = root.document && root.document.querySelector('meta[name="review-github-repo"]');
    return (m && m.content) || "2b-rs/autodocs";
  }
  function proposalIssue(p) {
    var payload = {
      schema: "ai-discussion-proposal@v1",
      record_id: p.record_id,
      attached_ids: p.attached_ids || [],
      suggestion: redact(p.suggestion),
      rationale: redact(p.rationale),
      provider: p.provider || "", model: p.model || "",
      page: root.location ? root.location.pathname : "",
      submitted_at: new Date().toISOString(),
      client: "autodocs-web", authority: "proposal-only"
    };
    var title = "Kuration: KI-Diskussionsvorschlag zu " + p.record_id;
    var body = "**KI-Diskussionsvorschlag** zu `" + p.record_id + "`\n\n" +
      "> " + payload.rationale.replace(/\n/g, "\n> ") + "\n\n" +
      "```json\n" + JSON.stringify(payload, null, 2) + "\n```\n";
    return { title: title, body: body, payload: payload };
  }
  function questionIssue(p) {
    p = p || {};
    var payload = {
      schema: "ai-context-question-proposal@v1",
      authority: "proposal-only",
      record_id: String(p.record_id || ""),
      kind: p.kind === "gap" || p.kind === "unclear" ? p.kind : "",
      assumption: cp(redact(p.assumption || ""), 1000),
      question: cp(redact(p.question || ""), 2000),
      rationale: cp(redact(p.rationale || ""), 4000),
      provider: cp(String(p.provider || ""), 200),
      model: cp(String(p.model || ""), 200),
      page: root.location ? cp(String(root.location.pathname || ""), 1000) : "",
      submitted_at: new Date().toISOString(),
      client: "autodocs-web"
    };
    var title = "Kontextfrage zu " + payload.record_id + ": " + cp(payload.question, 120);
    var body = "**Vorschlag für eine offene Kontextfrage** zu `" + payload.record_id + "`\n\n" +
      "Dieser Vorschlag ist nicht bestätigt und ändert weder Spezifikation noch Dokumentation.\n\n" +
      "```json\n" + JSON.stringify(payload, null, 2) + "\n```\n";
    return { title: title, body: body, payload: payload };
  }
  async function openIssue(title, body) {
    var base = "https://github.com/" + repo() + "/issues/new?title=" + encodeURIComponent(title) + "&body=";
    var url = base + encodeURIComponent(body);
    var mode = "url";
    if (url.length > 7500) {
      try { await root.navigator.clipboard.writeText(body); } catch (e) { /* bleibt ohne Kopie */ }
      url = base + encodeURIComponent(tr("pasteHere"));
      mode = "clipboard";
    }
    root.open(url, "_blank", "noopener");
    toast(tr(mode === "clipboard" ? "issueClip" : "issueOpened"));
    return { mode: mode, url: url };
  }

  // ---------------------------------------------------------------- UI
  var dlg = null, sub = null, headerBtn = null;
  var G_LOGO = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  var APPLE_LOGO = '<svg viewBox="0 0 384 512" width="16" height="18" fill="currentColor" aria-hidden="true"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>';
  // Farbige Symbole für den KI-Knopf; die Verläufe stehen einmal in ICO_DEFS (mountHeader).
  var ICO_DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    '<linearGradient id="aiaGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".35" stop-color="#f7c948"/><stop offset=".7" stop-color="#c98a0b"/><stop offset="1" stop-color="#8a5a00"/></linearGradient>' +
    '<linearGradient id="aiaRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a7a"/><stop offset=".55" stop-color="#e02424"/><stop offset="1" stop-color="#9b1010"/></linearGradient>' +
    '<linearGradient id="aiaLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a9a"/><stop offset="1" stop-color="#c81e1e"/></linearGradient>' +
    '<linearGradient id="aiaSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#b9c0c8"/><stop offset="1" stop-color="#7d8792"/></linearGradient>' +
    '<linearGradient id="aiaScreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26324a"/><stop offset="1" stop-color="#0b1020"/></linearGradient>' +
    '<radialGradient id="aiaShine" cx=".3" cy=".25" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<filter id="aiaGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '<filter id="aiaDrop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#000" flood-opacity=".35"/></filter>' +
    "</defs></svg>";
  var ICO = {
    key: '<svg viewBox="0 0 32 32" aria-hidden="true"><g filter="url(#aiaDrop)">' +
      '<path d="M15.6 15.4 27 4l2.4 2.4-2 2 2 2-2.2 2.2-2-2-1.4 1.4 1.6 1.6-2.2 2.2-1.6-1.6-4.6 4.6z" fill="url(#aiaGold)" stroke="#7a4f00" stroke-width=".7"/>' +
      '<circle cx="10.5" cy="21.5" r="8" fill="url(#aiaGold)" stroke="#7a4f00" stroke-width=".8"/>' +
      '<circle cx="8.6" cy="23.4" r="2.6" fill="#5b3a00" opacity=".85"/><ellipse cx="8" cy="17.6" rx="4" ry="2.4" fill="url(#aiaShine)"/></g></svg>',
    giftClosed: '<svg viewBox="0 0 32 32" aria-hidden="true"><g filter="url(#aiaDrop)">' +
      '<rect x="5" y="14" width="22" height="15" rx="1.6" fill="url(#aiaRed)"/>' +
      '<rect x="3.5" y="10" width="25" height="5.5" rx="1.4" fill="url(#aiaLid)"/>' +
      '<rect x="14" y="10" width="4" height="19" fill="url(#aiaGold)"/>' +
      '<path d="M16 10c-1-4.5-6.5-6.5-7.5-3.4C7.7 9 12 10.2 16 10zM16 10c1-4.5 6.5-6.5 7.5-3.4C24.3 9 20 10.2 16 10z" fill="url(#aiaGold)" stroke="#8a5a00" stroke-width=".6"/>' +
      '<rect x="5.5" y="10.6" width="10" height="2" rx="1" fill="#fff" opacity=".35"/></g></svg>',
    giftOpen: '<svg viewBox="0 0 32 32" aria-hidden="true"><g filter="url(#aiaDrop)">' +
      '<rect x="5" y="16" width="22" height="13" rx="1.6" fill="url(#aiaRed)"/>' +
      '<rect x="14" y="16" width="4" height="13" fill="url(#aiaGold)"/>' +
      '<ellipse cx="16" cy="16.2" rx="11" ry="1.6" fill="#5c0b0b" opacity=".55"/>' +
      '<g transform="rotate(-24 5 12)"><rect x="3" y="9" width="24" height="5" rx="1.4" fill="url(#aiaLid)"/><rect x="13.5" y="9" width="4" height="5" fill="url(#aiaGold)"/></g>' +
      '<g fill="#ffe066" filter="url(#aiaGlow)"><path d="M20 3l.9 2.4 2.4.9-2.4.9L20 9.6l-.9-2.4-2.4-.9 2.4-.9z"/><path d="M26 8l.6 1.5 1.5.6-1.5.6L26 12.2l-.6-1.5-1.5-.6 1.5-.6z"/><circle cx="23.5" cy="13.2" r=".9"/></g></g></svg>',
    terminal: '<svg viewBox="0 0 32 32" aria-hidden="true"><g filter="url(#aiaDrop)">' +
      '<rect x="2.5" y="5" width="27" height="21" rx="3" fill="url(#aiaSteel)" stroke="#5f6873" stroke-width=".6"/>' +
      '<rect x="4.5" y="7" width="23" height="17" rx="1.6" fill="url(#aiaScreen)"/>' +
      '<g filter="url(#aiaGlow)" stroke="#3dff8b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="m8 11.5 4 3.5-4 3.5"/><path d="M14.5 19.5h6"/></g>' +
      '<path d="M4.5 7h23v5c-8 1.5-15 1.5-23 0z" fill="#fff" opacity=".08"/><rect x="11" y="26" width="10" height="2" rx="1" fill="url(#aiaSteel)"/></g></svg>'
  };
  var GH_LOGO = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>';
  var SPARK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
  function initials(u) {
    var s = (u && (u.name || u.email)) || "?";
    return s.trim().charAt(0).toUpperCase();
  }
  function firstName(u) { return u ? ((u.name || "").split(/\s+/)[0] || (u.email || "").split("@")[0]) : ""; }
  function avatar(u, size) {
    if (u && u.photo) return '<img class="aia-avatar" src="' + esc(u.photo) + '" alt="" width="' + size + '" height="' + size + '" referrerpolicy="no-referrer">';
    return '<span class="aia-avatar aia-avatar-i" style="width:' + size + "px;height:" + size + 'px">' + esc(initials(u)) + "</span>";
  }
  function shortSource(r) {
    if (r.kind === "local") return r.cli ? cliName(r.cli) : (state.backend && state.backend.active) || tr("stLocal");
    if (r.provider === "project") return tr("viaProject");
    if (r.provider === "abo") return "Gemini-Abo";
    return { gemini: "Gemini", anthropic: "Claude", openai: "OpenAI", nexos: "Nexos" }[r.provider] || providerLabel(r.provider);
  }
  function renderHeader() {
    if (typeof document === "undefined") return;
    var r = routeSync(), ok = r.kind !== "none", h = accessHealth();
    syncDiscussControls(ok);
    document.querySelectorAll("[data-aia-chip]").forEach(updateChip);
    if (!headerBtn) return;
    headerBtn.hidden = false;
    var badge = "";
    var label = ok ? tr("hdrKi") + ": " + shortSource(r) : tr("headerConnect");
    var icons = accessIcons();
    var label2 = icons.length ? tr("hdrKi") : tr("headerConnect");
    // Ein Klick auf ein Symbol setzt dessen Quelle an Rang 1 (promoteSource); sonst öffnet der Knopf den Dialog.
    headerBtn.innerHTML = SPARK + '<span class="aia-hname">' + esc(label2) + "</span>" +
      icons.map(function (i) {
        return '<span class="aia-ico ' + i.cls + '" data-aia-src="' + i.src + '" title="' + esc(i.tip + " · " + tr("icoPromote")) + '">' + i.ico + "</span>";
      }).join("") + badge;
    var htxt = icons.map(function (i) { return i.tip; }).join(", ") || tr("hdrNone");
    headerBtn.setAttribute("aria-label", label2 + " – " + htxt);
    headerBtn.title = htxt;
    headerBtn.classList.toggle("is-in", !!state.user);
    if (adminBtn) {
      adminBtn.hidden = !quota.admin;
      var fbNew = fbNewCount(), pending = quota.open.length + roles.open.length + fbNew;
      adminBtn.innerHTML = ICO_ADMIN + "<span>" + esc(tr("admBtn")) + "</span>" +
        (pending ? '<span class="aia-badge">' + pending + "</span>" : "");
      adminBtn.title = tr("admTitle") + ": " + quota.open.length + " · " + tr("fbAdmTitle") + ": " + tr("fbAdmNew", String(fbNew));
    }
  }
  var DISCUSS_CONTROLS = "[data-open-discuss], .curation-btn[data-action=\"discuss\"], .btn-toggle-workbench-chat";
  function syncDiscussControls(ok) {
    if (typeof document === "undefined") return;
    var hint = tr("noAccessHint");
    document.querySelectorAll(DISCUSS_CONTROLS).forEach(function (el) {
      el.classList.toggle("aia-off", !ok);
      el.setAttribute("aria-disabled", ok ? "false" : "true");
      // Bedienbar bleiben (der Klick öffnet den KI-Dialog); der Hinweis steht im Tooltip.
      if (ok) {
        if (el.dataset.aiaTitle != null) { el.title = el.dataset.aiaTitle; delete el.dataset.aiaTitle; }
        if (el.dataset.aiaAriaLabel != null) {
          if (el.dataset.aiaAriaLabel) el.setAttribute("aria-label", el.dataset.aiaAriaLabel);
          else el.removeAttribute("aria-label");
          delete el.dataset.aiaAriaLabel;
        }
      } else {
        if (el.dataset.aiaTitle == null) el.dataset.aiaTitle = el.title || "";
        if (el.dataset.aiaAriaLabel == null) el.dataset.aiaAriaLabel = el.getAttribute("aria-label") || "";
        el.title = hint;
        el.setAttribute("aria-label", hint);
      }
    });
  }
  var PRELOAD_CONTROLS = ".fia-btn, [data-fig-act], [data-feedback-open], .feedback-open, [data-review-open], [data-review-outcome], .curation-btn, [data-open-discuss], .btn-toggle-workbench-chat, #btn-toggle-workbench-chat, .ai-badge-dossier-btn, .dossier-open-link";
  function guardDiscussClicks() {
    document.addEventListener("click", function (e) {
      var pre = e.target.closest && e.target.closest(PRELOAD_CONTROLS);
      if (pre) preloadFirebase();
      var el = e.target.closest && e.target.closest(DISCUSS_CONTROLS);
      if (!el || !el.classList.contains("aia-off")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openDialog();
    }, true);
  }
  function guardExplainerLinks() {
    document.addEventListener("click", function (e) {
      var el = e.target && e.target.closest;
      if (!el) return;
      if (e.target.closest("[data-open-signin]")) {
        e.preventDefault();
        openDialog();
        return;
      }
      if (e.target.closest("[data-open-role-request]")) {
        e.preventDefault();
        root.dispatchEvent(new CustomEvent("autodocs:request-role", { detail: { kind: "reviewer" } }));
      }
    });
    // generate.action_buttons veröffentlicht beide Aktionen deaktiviert; bedienbar erst, wenn diese Bindung steht.
    document.querySelectorAll("button[data-open-signin],button[data-open-role-request]").forEach(function (b) {
      b.disabled = false;
    });
  }
  // Symbole wachsen bei Annäherung des Mauszeigers (wie ein Dock); bei reduzierter Bewegung nicht.
  function magnify(btn) {
    var mq = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)");
    var area = btn.closest("header") || document;
    function reset() { btn.querySelectorAll(".aia-ico").forEach(function (i) { i.style.transform = ""; }); }
    area.addEventListener("mousemove", function (e) {
      if (mq && mq.matches) return;
      btn.querySelectorAll(".aia-ico").forEach(function (i) {
        var r = i.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        var f = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 70);
        i.style.transform = f ? "scale(" + (1 + 0.75 * f).toFixed(3) + ")" : "";
      });
    });
    area.addEventListener("mouseleave", reset);
  }
  function srcName(src) { return tr(src === "local" ? "srcLocal" : src === "project" ? "srcProject" : "srcByok"); }
  // Quellen, die im Dialog als Abschnitt stehen, in ihrer Reihenfolge (Rang 1 = erster Eintrag).
  function shownSources() {
    return accessOrder().filter(function (k) { return k !== "project" || projectOffered(); });
  }
  // Kopfleiste: Symbol angeklickt → diese Quelle an Rang 1. Eine gerade nicht nutzbare Quelle (rot, oder Kontingent
  // nur angefragt) wird nicht still nach oben gesetzt: Hinweis und Dialog an ihrem Abschnitt, dort lässt sie sich
  // prüfen, einrichten oder trotzdem verschieben.
  function promoteSource(src) {
    var info = accessIcons().filter(function (i) { return i.src === src; })[0];
    var name = srcName(src);
    if (!info) { openDialog(); return; }
    if (info.cls === "is-bad" || info.usable === false) {
      openDialog();
      toast(trf("prioUnhealthy", { s: name, r: info.tip }));
      focusGrip(src);
      // openDialog setzt den Fokus kurz darauf auf das erste Bedienelement; danach wieder auf den Griff.
      setTimeout(function () { focusGrip(src); }, 80);
      return;
    }
    var shown = shownSources();
    if (shown[0] === src) { toast(trf("prioAlready", { s: name })); return; }
    moveSource(src, 0);
    var answers = routeSource(routeSync()) === src;
    toast(trf(answers ? "prioTop" : "prioTopWait", { s: name }));
    announce(trf("prioMoved", { s: name, n: 1, t: shownSources().length }));
  }
  var adminBtn = null;
  var ICO_ADMIN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>';
  function mountHeader() {
    var host = document.querySelector("header.shell .shell-controls");
    if (!host || host.querySelector("[data-ai-account]")) return;
    headerBtn = document.createElement("button");
    headerBtn.type = "button";
    headerBtn.className = "aia-account-btn";
    headerBtn.setAttribute("data-ai-account", "");
    headerBtn.setAttribute("aria-haspopup", "dialog");
    headerBtn.hidden = true;
    var before = host.querySelector(".feedback-open, .reviewbar");
    host.insertBefore(headerBtn, before || null);
    headerBtn.addEventListener("click", function (e) {
      var ico = e.target && e.target.closest ? e.target.closest("[data-aia-src]") : null;
      if (ico && headerBtn.contains(ico)) { promoteSource(ico.getAttribute("data-aia-src")); return; }
      openDialog();
    });
    adminBtn = document.createElement("button");
    adminBtn.type = "button";
    adminBtn.className = "aia-admin-btn";
    adminBtn.setAttribute("data-ai-admin", "");
    adminBtn.setAttribute("aria-haspopup", "dialog");
    adminBtn.hidden = true;
    host.insertBefore(adminBtn, headerBtn.nextSibling);
    adminBtn.addEventListener("click", openAdmin);
    if (!document.getElementById("aiaGold")) document.body.insertAdjacentHTML("afterbegin", ICO_DEFS);
    magnify(headerBtn);
    renderHeader();
  }
  function defaultView() { return "account"; }
  // Verwaltung als eigenes Fenster (Knopf neben dem KI-Knopf), ohne die Statusseite darunter.
  function openAdmin() {
    ensureDialogs();
    state.error = "";
    state.authRetry = false;
    if (dlg.open) dlg.close();
    state.view = "admin";
    renderDialog();
    loadAdmin().then(emit).catch(fail);
  }
  function openRoleRequest(kind) {
    state.roleKind = kind === "curator" ? "curator" : "reviewer";
    if (!state.user || state.user.anonymous) {
      state.afterSignIn = "role";
      openDialog("signin");
      state.error = tr("roleSignIn");
      renderDialog();
      return;
    }
    openDialog("role");
    syncRoles().then(emit).catch(fail);
  }
  // Hauptdialog = Statusseite; BYOK hinzufügen, Kontingent anfragen und Verwaltung als modales Popup darüber.
  function makeDialog(cls, label) {
    var d = document.createElement("dialog");
    d.className = cls;
    d.setAttribute("aria-labelledby", label);
    document.body.appendChild(d);
    d.addEventListener("click", onDialogClick);
    d.addEventListener("submit", onDialogSubmit);
    d.addEventListener("change", onDialogChange);
    d.addEventListener("input", onDialogInput);
    d.addEventListener("keydown", onDialogKeydown);
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    return d;
  }
  function ensureDialogs() {
    if (!dlg) {
      dlg = makeDialog("aia-dialog", "aia-title");
      sub = makeDialog("aia-dialog aia-sub", "aia-subtitle");
      dlg.addEventListener("close", function () { if (sub.open) sub.close(); });
      sub.addEventListener("close", function () {
        if (!sub.open && state.view !== "account") { state.view = "account"; state.error = ""; state.authRetry = false; renderDialog(); }
      });
      bindReorder(dlg);
    }
  }
  function openDialog(view) {
    ensureDialogs();
    state.error = "";
    state.authRetry = false;
    state.view = view || defaultView();
    // Statusseite zuerst öffnen, damit ein Popup (BYOK, Anfrage, Verwaltung) darüber liegt.
    if (!dlg.open) { if (sub.open) sub.close(); try { dlg.showModal(); } catch (e) { dlg.setAttribute("open", ""); } }
    if (view === "signin" || view === "request" || view === "role") ensureFirebase();
    else preloadFirebase();
    renderDialog();
    loadConfig().then(function () {
      backendStatus();
      // Vorladen, damit der Klick auf „Mit Google fortfahren“ das Popup direkt öffnen darf.
      if (state.auth !== "unconfigured" && (signInOffered() || sget("local", SESSION_FLAG) || state.view === "signin" || state.view === "request" || state.view === "role")) ensureFirebase();
      renderDialog();
    });
    var f = dlg.querySelector("[autofocus]") || dlg.querySelector("button.aia-google, input, button");
    if (f) setTimeout(function () { try { f.focus(); } catch (e) { /* ignore */ } }, 30);
  }
  function errLine() {
    if (!state.error) return "";
    var sameOnCard = Object.keys(cardErrors).some(function (id) { return cardErrors[id] === state.error; });
    if (sameOnCard) return "";
    var retryBtn = state.authRetry ? ' <button type="button" class="aia-link aia-retry" data-aia="retry">' + esc(tr("authRetry")) + "</button>" : "";
    return '<p class="aia-error" role="alert"><span>' + esc(state.error) + "</span>" + retryBtn + "</p>";
  }
  function closeBtn() {
    return '<button type="button" class="aia-x" data-aia="close" aria-label="' + esc(tr("close")) + '">✕</button>';
  }
  // Anmeldung als zweiter Weg zum selben Ziel (nur wenn zugeschaltet), unter dem Schlüsselfeld.
  // Welche Anmeldewege angeboten werden: ai-access.config.json "anbieter" (Standard Google, GitHub, E-Mail).
  function offers(name) {
    var list = (state.config && state.config.anbieter) || ["google", "github", "email"];
    return list.indexOf(name) !== -1;
  }
  function signInBlock(plain) {
    var off = state.auth === "unconfigured";
    var busy = state.auth === "loading";
    var dis = off || busy ? " disabled" : "";
    var loadingLine = busy ? '<p class="aia-auth-loading" role="status" aria-live="polite" data-aia-loading>' +
      '<span class="aia-spin" aria-hidden="true"></span><span>' + esc(tr("authLoading")) + "</span></p>" : "";
    return '<section class="aia-sec aia-signin"' + (busy ? ' aria-busy="true"' : "") + ">" +
      (plain ? "" : '<div class="aia-or"><span>' + esc(tr(requiresSignIn() ? "signInRequired" : "orSignIn")) + "</span></div>") +
      loadingLine +
      errLine() +
      (offers("google") ? '<button type="button" class="aia-google" data-aia="google"' + dis + ">" + G_LOGO + "<span>" + esc(tr("google")) + "</span></button>" : "") +
      (offers("apple") ? '<button type="button" class="aia-google aia-apple" data-aia="apple"' + dis + ">" + APPLE_LOGO + "<span>" + esc(tr("apple")) + "</span></button>" : "") +
      (offers("github") ? '<button type="button" class="aia-google aia-github" data-aia="github"' + dis + ">" + GH_LOGO + "<span>" + esc(tr("github")) + "</span></button>" : "") +
      (offers("email") ? '<form class="aia-row" data-aia-form="mail"><input type="email" name="email" required autocomplete="email" placeholder="' +
        esc(tr("mailPh")) + '" aria-label="E-Mail"' + dis + ' value="' + esc(state.pendingEmail || "") + '">' +
        '<button type="submit" class="aia-btn"' + dis + ">" + esc(tr("sendLink")) + "</button></form>" : "") +
      '<p class="aia-fine">' + esc(tr("fine")) + "</p></section>";
  }
  function viewSent() {
    return closeBtn() +
      '<div class="aia-hero"><div class="aia-mark aia-mail">✉</div><h2 id="aia-title">' + esc(tr("sentTitle")) + "</h2>" +
      "<p>" + tr("sentLead", "<strong>" + esc(state.pendingEmail) + "</strong>") + "</p></div>" +
      '<details class="aia-other"><summary>' + esc(tr("otherDevice")) + "</summary><p>" + esc(tr("pasteLead")) + "</p>" +
      '<form class="aia-row" data-aia-form="paste"><input type="url" name="link" required placeholder="' + esc(tr("pastePh")) + '" aria-label="Link">' +
      '<button type="submit" class="aia-btn">' + esc(tr("pasteGo")) + "</button></form></details>" +
      errLine() +
      '<p class="aia-fine">' + esc(tr("noMail")) + ' <button type="button" class="aia-link" data-aia="resend">' + esc(tr("resend")) +
      '</button> · <button type="button" class="aia-link" data-aia="restart">' + esc(tr("otherMail")) + "</button></p>";
  }
  function viewConfirm() {
    return closeBtn() +
      '<div class="aia-hero"><div class="aia-mark aia-mail">✉</div><h2 id="aia-title">' + esc(tr("confirmTitle")) + "</h2><p>" +
      esc(tr("confirmLead")) + "</p></div>" +
      '<form class="aia-row" data-aia-form="confirm"><input type="email" name="email" required autocomplete="email" autofocus placeholder="' +
      esc(tr("mailPh")) + '" aria-label="E-Mail"><button type="submit" class="aia-btn">' + esc(tr("confirmGo")) + "</button></form>" + errLine();
  }
  var connectSel = "gemini", keyStatus = { text: "", kind: "" };
  // Ein Klick auf eine Karte verbindet sofort mit dem eingegebenen Schlüssel; ohne Schlüssel merkt
  // sie sich den Anbieter, und Enter im Schlüsselfeld verbindet dann.
  function providerCards() {
    var v = vault();
    return '<p class="aia-label" id="aia-provpick">' + esc(tr("provPick")) + '</p><div class="aia-provs" role="group" aria-labelledby="aia-provpick">' +
      ORDER.map(function (id) {
        var p = PROVIDERS[id];
        // Hinweis nur über dem Info-Zeichen (Maus oder Tastaturfokus), nicht über der ganzen Karte.
        var tag = p.free ? '<span class="aia-tag">' + esc(tr("freeKey")) +
          ' <span class="aia-info" tabindex="0" role="img" aria-label="Info" aria-describedby="aia-tip-' + id + '">ⓘ</span></span>' : "";
        var tip = p.free ? '<span class="aia-tip" role="tooltip" id="aia-tip-' + id + '">' + esc(tr("geminiNote")) + "</span>" : "";
        var done = v.providers[id] ? ' <span class="aia-ok" aria-hidden="true">✓</span>' : "";
        return '<div class="aia-prov' + (connectSel === id ? " is-sel" : "") + '" data-aia-card="' + id + '">' +
          '<button type="button" class="aia-prov-pick" aria-pressed="' + (connectSel === id) + '" data-aia-prov="' + id + '">' +
          "<strong>" + esc(p.label) + done + "</strong></button>" + tag +
          '<a class="aia-prov-key" href="' + esc(p.keyUrl) + '" target="_blank" rel="noopener">' + esc(tr("keyCreate")) + " ↗</a>" + tip + "</div>";
      }).join("") + "</div>";
  }
  function localSection() {
    var b = state.backend;
    if (!b || !b.clis.length) return "";
    var active = localChain(picks()).cli;
    return '<section class="aia-sec"><h3>' + esc(tr("local")) + '</h3><p class="aia-fine">' + esc(tr("localFound")) + "</p><ul class=\"aia-list\">" +
      b.clis.map(function (c) {
        var on = active === c.id;
        return "<li><span><strong>" + esc(c.cli || c.label) + "</strong> " + esc(c.model) + "</span>" +
          (on ? '<span class="aia-ok">✓</span>' : '<button type="button" class="aia-btn aia-btn-quiet" data-aia-local="' + esc(c.id) + '">' + esc(tr("useThis")) + "</button>") + "</li>";
      }).join("") + "</ul></section>";
  }
  function providerName(id) {
    return { "google.com": "Google", "github.com": "GitHub", "apple.com": "Apple", password: tr("stViaMail"), emailLink: tr("stViaMail") }[id] || id || "";
  }
  function awayHtml() {
    var a = state.away, host = localBase().replace(/^https?:\/\//, "");
    var out = '<p class="aia-fine aia-left">' + esc(tr("localOnlyLocal")) + "</p>";
    if (a && a.found) {
      out = '<ul class="aia-list">' + a.clis.map(function (c) {
          return '<li><span><span class="aia-dot ' + (c.healthy ? "is-ok" : "is-bad") + '"></span>' + esc(c.label) + "</span></li>";
        }).join("") + '</ul><p class="aia-left">' + esc(tr("localFoundAway", host)) + ' <a href="' +
        esc(a.base + root.location.pathname + root.location.search) + '">' + esc(tr("localOpen")) + " ↗</a></p>";
    } else if (a && !a.busy) {
      out += '<p class="aia-fine aia-left">' + esc(tr("localNotFound", host)) + "</p>";
    }
    return out + '<p><button type="button" class="aia-btn aia-btn-quiet" data-aia="probe"' + (a && a.busy ? " disabled" : "") + ">↻ " +
      esc(tr("localProbe")) + "</button></p>";
  }
  // Verwalter: über welches Nexos-Konto (und in welcher Reihenfolge) das Projektkontingent abgerechnet wird.
  function billingForm() {
    var st = quota.settings || { nexos: "1", openai: "nein" };
    var acc = function (n) { return tr("admAcc" + n); };
    return '<section class="aia-sec"><h3>' + esc(tr("admBilling")) + '</h3><form class="aia-key" data-aia-form="settings">' +
      '<label class="aia-label" for="aia-billvia">' + esc(tr("admBillVia")) + '</label><select id="aia-billvia" class="aia-input" name="nexos">' +
      [["1", acc(1)], ["2", acc(2)], ["1,2", acc(1) + " → " + acc(2)], ["2,1", acc(2) + " → " + acc(1)]].map(function (o) {
        return '<option value="' + o[0] + '"' + (st.nexos === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>" +

      '<label class="aia-check"><input type="checkbox" name="openai"' + (st.openai === "ja" ? " checked" : "") + "> " + esc(tr("admOpenai")) + "</label>" +
      '<button type="submit" class="aia-btn">' + esc(tr("admSave")) + '</button><p class="aia-fine">' + esc(tr("admBillHint")) + "</p></form></section>";
  }
  // Kopf eines verschiebbaren Abschnitts: Griff (ziehen mit Maus/Finger, Pfeiltasten), Rangnummer, Titel und
  // „antwortet“ am Abschnitt, der gerade antworten würde. Rang und Beschriftung setzt statusPanel.
  function secHead(id, title, answering) {
    return '<section class="aia-sec aia-prio" data-aia-sec="' + id + '"><div class="aia-sechead">' +
      '<button type="button" class="aia-grip" data-aia-grip="' + id + '" aria-describedby="aia-prio-help" aria-keyshortcuts="ArrowUp ArrowDown"></button>' +
      '<span class="aia-rank" data-aia-prio-n aria-hidden="true"></span><h3>' + esc(title) + "</h3>" +
      (answering ? '<span class="aia-now">' + esc(tr("answersNow")) + "</span>" : "") + "</div>";
  }
  // Ansage für Screenreader (Verschieben per Tastatur oder Symbol); bleibt beim Neuzeichnen erhalten.
  var liveEl = null;
  function announce(msg) {
    if (!root.document || !msg) return;
    if (!liveEl) {
      liveEl = document.createElement("div");
      liveEl.className = "visually-hidden";
      liveEl.setAttribute("aria-live", "polite");
      liveEl.setAttribute("data-aia-live", "");
    }
    var host = dlg && dlg.open ? dlg : document.body;
    if (liveEl.parentNode !== host) host.appendChild(liveEl);
    liveEl.textContent = "";
    setTimeout(function () { liveEl.textContent = msg; }, 30);
  }
  function focusGrip(src) {
    var g = dlg && dlg.querySelector('[data-aia-grip="' + src + '"]');
    if (!g) return;
    try { g.focus(); } catch (e) { /* ignore */ }
    if (g.scrollIntoView) try { g.scrollIntoView({ block: "nearest" }); } catch (e) { /* ignore */ }
  }
  // Abschnitt src vor den Abschnitt before setzen (null = ans Ende der angezeigten), in der vollen Reihenfolge.
  function placeSource(src, before) {
    var shown = shownSources(), o = accessOrder().filter(function (x) { return x !== src; });
    var at;
    if (before) at = o.indexOf(before);
    else {
      var last = shown.filter(function (x) { return x !== src; }).pop();
      at = last ? o.indexOf(last) + 1 : o.length;
    }
    o.splice(Math.max(0, at), 0, src);
    if (o.join() === accessOrder().join()) return false;
    sset("local", ORDER_KEY, JSON.stringify(o));
    emit();
    var n = shownSources().indexOf(src) + 1;
    announce(trf("prioMoved", { s: srcName(src), n: n, t: shownSources().length }));
    return true;
  }
  // Sortieren mit Zeigerereignissen statt HTML5-Drag&Drop (kein durchscheinendes Abbild mit blauem Schatten):
  // ein kleines deckendes Schild mit Griff, Rang und Titel folgt dem Zeiger senkrecht, der Abschnitt bleibt als
  // ruhige Fläche stehen, eine schmale Linie zeigt, wo er landet. Die anderen Abschnitte bleiben sichtbar.
  // Tastatur: Griff fokussieren, Pfeil hoch/runter (Pos1/Ende: ganz nach oben/unten). Esc bricht das Ziehen ab.
  function bindReorder(d) {
    var drag = null;
    function sections() { return Array.prototype.slice.call(d.querySelectorAll("[data-aia-sec]")); }
    function cleanup() {
      if (!drag) return;
      drag.sec.classList.remove("is-source");
      if (drag.chip && drag.chip.parentNode) drag.chip.parentNode.removeChild(drag.chip);
      if (drag.line && drag.line.parentNode) drag.line.parentNode.removeChild(drag.line);
      d.classList.remove("aia-sorting");
      try { drag.grip.releasePointerCapture(drag.pointerId); } catch (x) { /* schon frei */ }
      drag = null;
    }
    function start() {
      var body = drag.sec.parentNode, secs = sections();
      drag.others = secs.filter(function (x) { return x !== drag.sec; });
      var head = drag.sec.querySelector(".aia-sechead"), hr = head.getBoundingClientRect();
      var top = secs[0].getBoundingClientRect().top, bottom = secs[secs.length - 1].getBoundingClientRect().bottom;
      drag.body = body;
      drag.line = document.createElement("div");
      drag.line.className = "aia-drop-line";
      drag.line.setAttribute("aria-hidden", "true");
      body.appendChild(drag.line);
      // Schild: Griff, Rang, Titel; deckend, liegt in der obersten Ebene des Dialogs.
      drag.chip = document.createElement("div");
      drag.chip.className = "aia-drag-chip";
      drag.chip.setAttribute("aria-hidden", "true");
      var rank = head.querySelector("[data-aia-prio-n]"), h3 = head.querySelector("h3");
      drag.chip.innerHTML = '<span class="aia-grip" aria-hidden="true"></span><span class="aia-rank" data-aia-prio-n="' +
        esc(rank ? rank.getAttribute("data-aia-prio-n") : "") + '"></span><span class="aia-drag-title">' + esc(h3 ? h3.textContent : "") + "</span>";
      d.appendChild(drag.chip);
      drag.chip.style.left = Math.round(hr.left - 6) + "px";
      drag.chipY0 = hr.top - 5;
      drag.minY = top - 5;
      drag.maxY = bottom - drag.chip.offsetHeight;
      drag.chip.style.top = Math.round(drag.chipY0) + "px";
      drag.sec.classList.add("is-source");
      d.classList.add("aia-sorting");
      drag.started = true;
    }
    function target(y) {
      var i = 0;
      drag.others.forEach(function (x) { var b = x.getBoundingClientRect(); if (y > b.top + b.height / 2) i++; });
      return i;
    }
    function showLine(i) {
      var br = drag.body.getBoundingClientRect(), o = drag.others, y;
      if (!o.length) return;
      if (i < o.length) y = o[i].getBoundingClientRect().top - 7;
      else y = o[o.length - 1].getBoundingClientRect().bottom + 5;
      drag.line.style.top = Math.round(y - br.top) + "px";
    }
    d.addEventListener("pointerdown", function (e) {
      var grip = e.target.closest && e.target.closest("[data-aia-grip]");
      if (!grip || e.button !== 0 || !d.contains(grip)) return;
      var sec = grip.closest("[data-aia-sec]");
      if (!sec) return;
      e.preventDefault();
      try { grip.setPointerCapture(e.pointerId); } catch (x) { /* ältere Browser */ }
      drag = { id: sec.getAttribute("data-aia-sec"), sec: sec, grip: grip, y0: e.clientY, pointerId: e.pointerId, started: false, index: null };
    });
    d.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      var dy = e.clientY - drag.y0;
      if (!drag.started) { if (Math.abs(dy) < 4) return; start(); }
      e.preventDefault();
      drag.chip.style.top = Math.round(Math.max(drag.minY, Math.min(drag.maxY, drag.chipY0 + dy))) + "px";
      drag.index = target(e.clientY);
      showLine(drag.index);
    });
    function finish(e) {
      if (!drag || (e && e.pointerId !== drag.pointerId)) return;
      var id = drag.id, idx = drag.index, others = (drag.others || []).map(function (x) { return x.getAttribute("data-aia-sec"); });
      var moved = drag.started && idx !== null;
      var grip = drag.grip;
      cleanup();
      if (!moved) return;
      if (placeSource(id, idx < others.length ? others[idx] : null)) focusGrip(id);
      else try { grip.focus(); } catch (x) { /* ignore */ }
    }
    d.addEventListener("pointerup", finish);
    d.addEventListener("pointercancel", function () { cleanup(); });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drag) { e.preventDefault(); e.stopPropagation(); cleanup(); return; }
      var grip = e.target.closest && e.target.closest("[data-aia-grip]");
      if (!grip || e.altKey || e.ctrlKey || e.metaKey) return;
      var id = grip.getAttribute("data-aia-grip");
      var shown = sections().map(function (x) { return x.getAttribute("data-aia-sec"); });
      var i = shown.indexOf(id), j = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: shown.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      if (j < 0 || j >= shown.length || j === i) { announce(trf("prioMoved", { s: srcName(id), n: i + 1, t: shown.length })); return; }
      var rest = shown.filter(function (x) { return x !== id; });
      placeSource(id, j < rest.length ? rest[j] : null);
      focusGrip(id);
    });
  }
  // Abschnitt „Lokale KI-CLIs“: jede gefundene CLI mit Zustand, genau eine aktiv (Auswahlknopf), dazu optional bis
  // zu MAX_LOCAL - 1 Ausweich-CLIs in fester Reihenfolge. Die nächste antwortet nur, wenn die vorige am Kontingent
  // oder an der Erreichbarkeit scheitert (ai_agent_bridge.stream_with_fallback).
  // „codex-cli 0.162.0“, „2.1.287 (Claude Code)“, „grok 1.0.41 (4220f3b) [stable]“ → nur die Versionsnummer.
  function shortVersion(v) {
    var m = String(v || "").match(/\d+(?:\.\d+)+(?:-[0-9a-z]+)?/i);
    return m ? m[0] : String(v || "").slice(0, 24);
  }
  function cliMeta(c) {
    var model = !c.model ? tr("cliDefaultModel") : c.label && c.label !== c.cli && c.label.indexOf(c.cli + " · ") !== 0 ? c.label : c.model;
    return [c.version ? shortVersion(c.version) : "", model].filter(Boolean).join(" · ");
  }
  function localClis(pk) {
    var b = state.backend, clis = (b && b.clis) || [];
    if (!clis.length) return "";
    var c = localChain(pk), max = Math.max(1, Math.min(MAX_LOCAL, b.max || MAX_LOCAL));
    var rows = clis.map(function (x) {
      var on = x.id === c.cli, fbn = c.fallback.indexOf(x.id);
      var st = x.healthy ? "is-ok" : x.status === "untested" ? "is-off" : x.status === "quota" ? "is-warn" : "is-bad";
      return '<li class="aia-cli' + (on ? " is-active" : "") + '"><label class="aia-cli-pick">' +
        '<input type="radio" name="aia-cli" value="' + esc(x.id) + '" data-aia-cli' + (on ? " checked" : "") + ">" +
        '<span class="aia-dot ' + st + '"></span><span class="aia-cli-text"><strong>' + esc(x.cli) + "</strong>" +
        (cliMeta(x) ? " <small>" + esc(cliMeta(x)) + "</small>" : "") + "</span></label>" +
        '<span class="aia-cli-st ' + st + '"' + (x.error && !x.healthy ? ' title="' + esc(x.error) + '"' : "") + ">" +
        esc((fbn !== -1 ? trf("cliFbShort", { s: fbn + 1 }) + " · " : "") + (tr("st_" + x.status) !== "st_" + x.status ? tr("st_" + x.status) : x.status)) + "</span></li>";
    }).join("");
    var fb = "";
    if (clis.length > 1 && max > 1) {
      var sel = [];
      for (var i = 0; i < max - 1; i++) {
        if (i > 0 && !c.fallback[i - 1]) break;
        var taken = [c.cli].concat(c.fallback.slice(0, i));
        sel.push('<select class="aia-input aia-fb-sel" data-aia-fb="' + i + '" aria-label="' + esc(trf("cliFallbackN", { s: i + 1 })) + '">' +
          '<option value="">' + esc(tr("cliFallbackNone")) + "</option>" +
          clis.filter(function (x) { return taken.indexOf(x.id) === -1; }).map(function (x) {
            return '<option value="' + esc(x.id) + '"' + (c.fallback[i] === x.id ? " selected" : "") + ">" + esc(x.cli) + "</option>";
          }).join("") + "</select>");
      }
      fb = '<div class="aia-fb"><p class="aia-label" id="aia-fb-label">' + esc(tr("cliFallback")) + "</p>" +
        '<div class="aia-fb-row" role="group" aria-labelledby="aia-fb-label">' + sel.join('<span class="aia-fb-arrow" aria-hidden="true">→</span>') + "</div></div>";
    }
    return '<ul class="aia-list aia-clis" role="radiogroup" aria-label="' + esc(tr("cliActive")) + '">' + rows + "</ul>" + fb;
  }
  // Modellwahl im Abschnitt Projektkontingent: alle Modelle der eigenen Freigabe.
  function projectModelField(pk) {
    if (!quotaUsable()) return "";
    var cur = sourceRoute("project", vault(), pk);
    var groups = [];
    if (quotaUsable("abo")) {
      var gm = grantModels("abo");
      if (gm.length) {
        var opts = gm.map(function (m) {
          return '<option value="' + esc("abo|" + m) + '"' + (cur && cur.provider === "abo" && cur.model === m ? " selected" : "") + ">" + esc(m) + "</option>";
        }).join("");
        groups.push('<optgroup label="' + esc(quotaLabel("abo")) + '" data-aia-group="abo">' + opts + '</optgroup>');
      }
    }
    if (quotaUsable("project")) {
      var gm = grantModels("project");
      if (gm.length) {
        var byBase = {}, baseOrder = [];
        gm.forEach(function (m) {
          var base = baseModelName(m);
          if (!byBase[base]) { byBase[base] = []; baseOrder.push(base); }
          byBase[base].push(m);
        });
        var opts = baseOrder.map(function (base) {
          var variants = byBase[base];
          var baseExact = variants.filter(function (v) { return v === base; })[0];
          var winner = baseExact || variants[0];
          return '<option value="' + esc("project|" + winner) + '"' + (cur && cur.provider === "project" && cur.model === winner ? " selected" : "") + ">" + esc(base) + "</option>";
        }).join("");
        groups.push('<optgroup label="' + esc(quotaLabel("project")) + '" data-aia-group="project">' + opts + '</optgroup>');
      }
    }
    if (!groups.length) return "";
    return '<div class="aia-modelrow"><label class="aia-label" for="aia-model-project">' + esc(tr("secModel")) + "</label>" +
      '<select id="aia-model-project" class="aia-input" data-aia-model="project">' + groups.join("") + "</select></div>";
  }
  // Modellwahl im Abschnitt Eigene Schlüssel: Modelle aller verbundenen Schlüssel, gruppiert nach Anbieter.
  function byokModelField(v, pk) {
    var ids = keyIds(v);
    if (!ids.length) return "";
    var cur = sourceRoute("byok", v, pk) || {};
    var groups = ids.map(function (id) {
      var rec = v.providers[id];
      var models = (rec.models && rec.models.length ? rec.models : [rec.model]).filter(Boolean);
      if (cur.provider === id && cur.model && models.indexOf(cur.model) === -1) models = [cur.model].concat(models);
      if (!models.length) models = [""];
      return '<optgroup label="' + esc(keyGroupLabel(id, v)) + '" data-aia-group="key">' + models.map(function (m) {
        return '<option value="' + esc(id + "|" + m) + '"' + (cur.provider === id && (cur.model || "") === m ? " selected" : "") + ">" + esc(m || tr("modelId")) + "</option>";
      }).join("") + "</optgroup>";
    });
    var manual = "", rec = cur.provider && v.providers[cur.provider];
    if (rec && !(rec.models && rec.models.length)) {
      manual = '<label class="aia-label" for="aia-mid">' + esc(tr("modelId")) + '</label><input id="aia-mid" class="aia-input" data-aia-manual="' +
        esc(cur.provider) + '" value="' + esc(cur.model || rec.model || "") + '">';
    }
    return '<div class="aia-modelrow"><label class="aia-label" for="aia-model-byok">' + esc(tr("secModel")) + "</label>" +
      '<select id="aia-model-byok" class="aia-input" data-aia-model="byok">' + groups.join("") + "</select>" + manual + "</div>";
  }
  function statusPanel() {
    var v = vault(), pk = picks(v), titles = {};
    var answering = routeSource(routeSync());
    var keys = keyIds(v).map(function (id) {
      var rec = v.providers[id];
      return '<li><span><span class="aia-dot ' + (rec.failed ? "is-bad" : "is-ok") + '"></span><strong>' + esc(providerLabel(id, v)) + "</strong> ••••" +
        esc((rec.key || "").slice(-4)) + " · " + esc(tr(rec.failed ? "stKeyFailed" : "stWorks")) +
        (isCustom(id) ? "<br><small>" + esc(tr("epTag")) + ": " + esc(rec.base) + "</small>" : "") +
        "<br><small>" + esc(tr(rec.session ? "storeSession" : "storeLocal")) + "</small>" +
        '</span><button type="button" class="aia-btn aia-btn-quiet" data-aia-remove="' + esc(id) + '">' + esc(tr("remove")) + "</button></li>";
    }).join("");
    titles.byok = tr("secByok");
    var byok = secHead("byok", titles.byok, answering === "byok") +
      (keys ? '<ul class="aia-list">' + keys + "</ul>" + byokModelField(v, pk) : '<p class="aia-fine aia-left">' + esc(tr("stNoKeys")) + "</p>") +
      '<p><button type="button" class="aia-btn' + (keys ? "" : " aia-btn-primary") + '" data-aia="connect">+ ' + esc(tr("tabAdd")) + "</button></p></section>";
    var project = "";
    if (projectOffered()) {
      var pr = grantActive() ? ["is-ok", tr(grantBackend() === "abo" ? "stAboActive" : "stProjActive", fmtDate(quota.grant.until))]
        : quota.grant ? ["is-bad", tr("stProjExpired", fmtDate(quota.grant.until))]
        : quota.request && quota.request.status === "offen" ? ["is-warn", tr("stProjPending")]
        : ["is-off", tr("stProjNone")];
      // Ohne Freigabe der allgemeine Titel; mit Freigabe das Backend („Projektkontingent · Gemini-Abo“ bzw. „· Nexos“).
      // Anmeldung und Modell gehören zum Kontingent und wandern mit dem Abschnitt.
      titles.project = quota.grant ? quotaLabel(grantProvider()) : tr("viaProject").replace(/^./, function (c) { return c.toUpperCase(); });
      project = secHead("project", titles.project, answering === "project") +
        '<p class="aia-left"><span class="aia-dot ' + pr[0] + '"></span>' + esc(pr[1]) + "</p>" +
        projectModelField(pk) +
        (grantActive() ? "" : '<p><button type="button" class="aia-btn" data-aia="request">' + esc(tr(
          quota.request && quota.request.status === "offen" ? "reqView" : (quota.grant || (quota.request && quota.request.status === "abgelehnt")) ? "reqAgain" : "tabQuota")) +
          "</button></p>") + signedLine() + "</section>";
    }
    var clis = (state.backend && state.backend.clis) || [];
    var remote = state.backend && state.backend.base;
    var checking = state.checking ? " disabled" : "";
    titles.local = tr("secLocal");
    var local = secHead("local", titles.local, answering === "local") +
      (clis.length ? localClis(pk) + (remote ? '<p class="aia-fine aia-left">' + esc(tr("viaLocalhost", remote.replace(/^https?:\/\//, ""))) + "</p>" : "") +
        '<p class="aia-checkrow"><button type="button" class="aia-btn aia-btn-quiet" data-aia="recheck"' + checking + ">↻ " +
        esc(tr(state.checking ? "cliChecking" : "recheck")) + "</button>" +
        (state.checkedN != null && !state.checking ? ' <span class="aia-fine" role="status">' +
          esc(state.checkedN === 1 ? tr("cliFound1") : trf("cliFoundN", { n: state.checkedN })) + "</span>" : "") + "</p>"
        : isLocalHost() ? '<p class="aia-fine aia-left">' + esc(tr("localNoServer")) + "</p>" : awayHtml()) + "</section>";
    var role = "";
    if (state.user && !state.user.anonymous) {
      var heldRole = roles.curator ? "curator" : roles.reviewer ? "reviewer" : "";
      role = '<section class="aia-sec"><h3>' + esc(tr("roleAskTitle")) + "</h3>" +
        (heldRole ? '<p class="aia-status is-ok">' + esc(tr("roleHas", roleLabel(heldRole))) + "</p>" :
          roles.request ? '<p class="aia-left">' + esc(tr(roles.request.status === "angenommen" ? "roleAccepted" : roles.request.status === "abgelehnt" ? "roleRejected" : "roleOpen")) + "</p>" : "") +
        '<button type="button" class="aia-btn" data-aia="role-request">' + esc(tr("roleAskTitle")) + "</button></section>";
    }
    var parts = { byok: byok, project: project, local: local };
    var shown = accessOrder().filter(function (k) { return parts[k]; });
    return '<p class="aia-fine aia-left aia-prio-hint" id="aia-prio-help">' + esc(tr("prioHint")) + "</p>" +
      shown.map(function (k, i) {
        var title = titles[k];
        return parts[k].replace("data-aia-prio-n", 'data-aia-prio-n="' + (i + 1) + '"').replace("<section class=\"aia-sec", "<section class=\"aia-sec" + (i ? "" : " aia-sec-first"))
          .replace('data-aia-grip="' + k + '"', 'data-aia-grip="' + k + '" aria-label="' + esc(trf("gripLabel", { s: title, n: (i + 1) + "/" + shown.length })) +
            '" title="' + esc(trf("gripLabel", { s: title, n: (i + 1) + "/" + shown.length })) + '"');
      }).join("") + role +
      (!state.user && requiresSignIn() ? signInBlock() : "");
  }
  // Man ist immer nur auf eine Weise angemeldet; zum Wechseln abmelden.
  function signedLine() {
    var via = providerName(state.user && state.user.provider);
    // Abgemeldet: Anmelden ohne Umweg über eine Anfrage (z. B. für Verwalter).
    if (!state.user && signInOffered() && state.auth !== "unconfigured") {
      return '<p class="aia-signed">' + esc(tr("stSignedOut")) + ' <button type="button" class="aia-link" data-aia="signin">' + esc(tr("signIn")) + "</button></p>";
    }
    return state.user ? '<p class="aia-signed">' + esc(via ? tr("stSignedVia", via) : tr("stAccount")) + ": <strong>" +
      esc(state.user.email || state.user.name) + '</strong> <button type="button" class="aia-link" data-aia="signout">' + esc(tr("signOut")) + "</button></p>" : "";
  }
  function byokForm() {
    var p = PROVIDERS[connectSel] || PROVIDERS.gemini;
    var hasAny = Object.keys(vault().providers).length > 0;
    // Reihenfolge: worum es geht, Schlüssel, Merken, Anbieter. Verbunden wird per Klick auf die
    // Anbieterkarte oder mit Enter im Schlüsselfeld; ein eigener Bestätigungsknopf entfällt.
    return (hasAny ? "" : '<p class="aia-lead">' + esc(tr("byokLead")) + "</p>" + '<ul class="aia-benefits">' + ["b1", "b2"].map(function (k) {
        return "<li><strong>" + esc(tr(k + "t")) + "</strong> " + esc(tr(k)) + "</li>";
      }).join("") + "</ul>") +
      '<form class="aia-key" id="aia-keyform" data-aia-form="key">' +
      '<label class="aia-label" for="aia-key">' + esc(tr("keyLabel")) + "</label>" +
      '<div class="aia-row"><input id="aia-key" type="password" name="key" required autocomplete="off" spellcheck="false" autofocus enterkeyhint="go" placeholder="' + esc(p.keyPh) + '">' +
      '<button type="button" class="aia-btn aia-btn-quiet" data-aia="reveal">' + esc(tr("show")) + "</button></div>" +
      '<div class="aia-tipwrap"><label class="aia-check" aria-describedby="aia-tip-store"><input type="checkbox" name="remember" checked> ' +
      esc(tr("remember")) + ' <span class="aia-info" aria-hidden="true">ⓘ</span></label>' +
      '<span class="aia-tip" role="tooltip" id="aia-tip-store">' + esc(tr("storeNote")) + "</span></div>" +
      providerCards() + endpointRow() +
      (keyStatus.text ? '<p class="aia-status is-' + keyStatus.kind + '" role="status">' + esc(keyStatus.text) + "</p>" : "") +
      "</form>" +
      (!state.user && requiresSignIn() ? signInBlock() : errLine()) +
      localSection();
  }
  // Alternative zu den vier Karten: ein weiterer OpenAI-kompatibler Endpunkt; Enter verbindet.
  function endpointRow() {
    return '<div class="aia-ep' + (connectSel === "custom" ? " is-sel" : "") + '"><label class="aia-label" for="aia-endpoint">' + esc(tr("epLabel")) + "</label>" +
      '<div class="aia-row"><input id="aia-endpoint" type="url" name="endpoint" inputmode="url" autocomplete="off" spellcheck="false" enterkeyhint="go"' +
      ' placeholder="https://openrouter.ai/api/v1" aria-describedby="aia-ep-hint"></div>' +
      '<p class="aia-fine aia-left" id="aia-ep-hint">' + esc(tr("epHint")) + "</p></div>";
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleDateString(root.document.documentElement.lang || "de"); } catch (e) { return iso || ""; }
  }
  function viewRequest() {
    var r = quota.request, body;
    if (!state.user) body = '<p class="aia-lead">' + esc(tr("reqSignIn")) + "</p>" + signInBlock(true);
    else if (grantActive()) body = '<p class="aia-status is-ok">' + esc(tr("reqGranted", fmtDate(quota.grant.until))) + "</p>";
    else if (r && r.status === "offen") body = '<p class="aia-status is-busy">' + esc(tr("reqPending", fmtDate(r.created))) + "</p>" +
      '<form class="aia-key" data-aia-form="reqedit"><label class="aia-label" for="aia-reason">' + esc(tr("reqReason")) + "</label>" +
      '<textarea id="aia-reason" name="reason" class="aia-input" rows="3" maxlength="1000" required>' + esc(r.reason || "") + "</textarea>" +
      '<div class="aia-row"><button type="submit" class="aia-btn">' + esc(tr("reqUpdate")) + "</button>" +
      '<button type="button" class="aia-btn aia-btn-quiet" data-aia="withdraw">' + esc(tr("reqWithdraw")) + "</button></div></form>";
    else body = (quota.grant && !grantActive() ? '<p class="aia-status is-error">' + esc(tr("reqExpired", fmtDate(quota.grant.until))) + "</p>" :
        r && r.status === "abgelehnt" ? '<p class="aia-status is-error">' + esc(tr("reqRejected")) + (r.note ? " " + esc(r.note) : "") + "</p>" : "") +
      '<form class="aia-key" data-aia-form="request"><label class="aia-label" for="aia-reason">' + esc(tr("reqReason")) + "</label>" +
      '<textarea id="aia-reason" name="reason" class="aia-input" rows="3" maxlength="1000" required autofocus placeholder="' +
      esc(tr("reqReasonPh")) + '"></textarea><button type="submit" class="aia-btn aia-btn-primary">' + esc(tr("reqSend")) + "</button></form>";
    return '<p class="aia-lead">' + esc(tr("reqLead")) + "</p>" + body + (state.user ? errLine() : "");
  }
  function viewRoleRequest() {
    var request = roles.request, held = roles.curator ? "curator" : roles.reviewer ? "reviewer" : "";
    if (!state.user || state.user.anonymous) return '<p class="aia-lead">' + esc(tr("roleSignIn")) + "</p>" + signInBlock(true);
    if (held) return '<p class="aia-status is-ok">' + esc(tr("roleHas", roleLabel(held))) + "</p>";
    if (request) {
      var statusKey = request.status === "angenommen" ? "roleAccepted" : request.status === "abgelehnt" ? "roleRejected" : "roleOpen";
      return '<p class="aia-status ' + (request.status === "abgelehnt" ? "is-error" : request.status === "angenommen" ? "is-ok" : "is-busy") + '">' +
        esc(tr(statusKey)) + (request.note ? " " + esc(request.note) : "") + "</p>" +
        '<p class="aia-left"><strong>' + esc(roleLabel(request.kind)) + "</strong> · " + esc(fmtDate(request.created)) + "</p>" +
        '<p class="aia-left">' + esc(request.reason || "") + '</p><p><button type="button" class="aia-btn aia-btn-quiet" data-aia="role-withdraw">' +
        esc(tr("roleWithdraw")) + "</button></p>";
    }
    var selected = state.roleKind === "curator" ? "curator" : "reviewer";
    return '<form class="aia-key" data-aia-form="role-request"><label class="aia-label" for="aia-role-kind">' + esc(tr("roleAskTitle")) +
      '</label><select id="aia-role-kind" class="aia-input" name="kind"><option value="reviewer"' + (selected === "reviewer" ? " selected" : "") + ">" +
      esc(tr("roleReviewer")) + '</option><option value="curator"' + (selected === "curator" ? " selected" : "") + ">" + esc(tr("roleCurator")) +
      '</option></select><label class="aia-label" for="aia-role-reason">' + esc(tr("roleReason")) +
      '</label><textarea id="aia-role-reason" name="reason" class="aia-input" rows="4" maxlength="1000" required></textarea>' +
      '<label class="aia-label" for="aia-role-login">' + esc(tr("roleGithub")) + '</label><input id="aia-role-login" class="aia-input" name="github_login" maxlength="40" autocomplete="off">' +
      '<label class="aia-check"><input type="checkbox" name="consent"><span>' + esc(tr("roleConsent")) + '</span></label>' +
      '<button type="submit" class="aia-btn aia-btn-primary">' + esc(tr("roleSend")) + "</button></form>";
  }
  function shortUid(uid) { uid = String(uid || ""); return uid.length > 10 ? uid.slice(0, 8) + "…" : uid; }
  // Eine Person eindeutig: Name, E-Mail, Anmeldeweg (falls bekannt) und UID-Kurzform; das eigene Konto mit „(du selbst)“.
  function personHtml(p) {
    var me = state.user && p.uid === state.user.uid;
    var via = providerName(p.provider || (me ? state.user.provider : ""));
    var meta = (via ? via + " · " : "") + "UID " + shortUid(p.uid);
    return '<span class="aia-person">' + (p.name ? "<strong>" + esc(p.name) + "</strong> " : "") +
      (p.email ? '<span class="aia-mail">' + esc(p.email) + "</span> " : "") +
      '<span class="aia-who" title="UID ' + esc(p.uid) + '">(' + esc(meta) + ")</span>" +
      (me ? ' <span class="aia-self">' + esc(tr("admSelf")) + "</span>" : "") + "</span>";
  }
  // Kopf der Verwaltung: als welches Konto man gerade handelt (es kann mehrere Verwalter geben).
  function actingHtml() {
    var u = state.user;
    if (!u) return "";
    var who = '<strong>' + esc(u.email || u.name || u.uid) + "</strong> (" + esc((providerName(u.provider) ? providerName(u.provider) + " · " : "") +
      "UID " + shortUid(u.uid)) + ")";
    return '<div class="aia-acting" data-aia-acting><p>' + esc(tr("admActing", "\u0000")).replace("\u0000", who) + "</p>" +
      '<p class="aia-fine aia-left">' + esc(tr("admActingHint")) + "</p></div>";
  }
  // Modellauswahl je Backend/Endpunkt; leer = alle Modelle.
  function adminModelOptions(hasAbos, hasEndpoints, current) {
    if (typeof hasAbos === "string") {
      current = hasEndpoints || "";
      var b = hasAbos;
      hasAbos = b === "abo";
      hasEndpoints = b !== "abo";
    }
    current = current || "";
    var raw = [];
    if (hasAbos) {
      aboModels().forEach(function (m) { raw.push(m); });
    }
    if (hasEndpoints) {
      ((quota.adminModels && quota.adminModels.nexos) || []).forEach(function (m) { raw.push(m); });
    }
    var byBase = {}, baseOrder = [];
    raw.forEach(function (m) {
      var base = baseModelName(m);
      if (!byBase[base]) { byBase[base] = []; baseOrder.push(base); }
      byBase[base].push(m);
    });
    var items = baseOrder.map(function (base) {
      var variants = byBase[base];
      var baseExact = variants.filter(function (v) { return v === base; })[0];
      var winner = baseExact || variants[0];
      return { value: winner, label: base };
    });
    if (current && !items.some(function (it) { return it.value === current; })) {
      items.unshift({ value: current, label: baseModelName(current) });
    }
    var defLabel = (hasAbos && !hasEndpoints) ? tr("admModelAllAbo") : (!hasAbos && hasEndpoints) ? tr("admModelAllNexos") : tr("admModelAll");
    return '<option value="">' + esc(defLabel) + '</option>' +
      items.map(function (it) {
        return '<option value="' + esc(it.value) + '"' + (it.value === current ? " selected" : "") + '>' + esc(it.label) + '</option>';
      }).join("");
  }
  function backendFields(uid, currentGrant) {
    var draft = uid && adminDrafts[uid];
    var curAbos = draft ? draft.abos.slice() : (currentGrant ? grantAbos(currentGrant) : []);
    var curEps = draft ? draft.endpoints.slice() : (currentGrant ? grantEndpoints(currentGrant) : ["nexos1"]);
    var curModel = draft ? draft.model : (currentGrant ? (currentGrant.model || "") : "");
    var aboList = aboProfiles().map(function (p) {
      var ch = curAbos.indexOf(p.id) !== -1 ? " checked" : "";
      return '<label style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;font-size:0.9em"><input type="checkbox" name="abos" value="' + esc(p.id) + '"' + ch + '> ' + esc(p.label) + '</label>';
    }).join("");
    var epList = [
      { id: "nexos1", label: tr("admAcc1") },
      { id: "nexos2", label: tr("admAcc2") },
      { id: "openai", label: "OpenAI" }
    ].map(function (ep) {
      var ch = curEps.indexOf(ep.id) !== -1 ? " checked" : "";
      return '<label style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;font-size:0.9em"><input type="checkbox" name="endpoints" value="' + esc(ep.id) + '"' + ch + '> ' + esc(ep.label) + '</label>';
    }).join("");
    var hasAbos = curAbos.length > 0;
    var hasEps = curEps.length > 0;
    return '<div class="aia-field" style="margin-bottom:8px"><span class="aia-label">' + esc(tr("admAbos")) + '</span><div>' + aboList + '</div></div>' +
      '<div class="aia-field" style="margin-bottom:8px"><span class="aia-label">' + esc(tr("admEndpoints")) + '</span><div>' + epList + '</div></div>' +
      '<div class="aia-row"><label class="aia-field"><span class="aia-label">' + esc(tr("admModelSel")) + '</span>' +
      '<select class="aia-input" name="model" data-aia-models>' + adminModelOptions(hasAbos, hasEps, curModel) + '</select></label></div>';
  }
  function grantAssignmentLabel(g) {
    var abos = grantAbos(g), eps = grantEndpoints(g);
    var parts = [];
    if (abos.length) {
      if (g.abos) {
        var pLabels = abos.map(function (id) {
          var p = aboProfiles().filter(function (x) { return x.id === id; })[0];
          return p ? p.label : id;
        });
        parts.push(tr("admBackendAbo") + " (" + pLabels.join(", ") + ")");
      } else {
        parts.push(tr("admBackendAbo"));
      }
    }
    if (eps.length) {
      if (g.endpoints) {
        var eLabels = eps.map(function (id) {
          return id === "openai" ? "OpenAI" : id === "nexos2" ? tr("admAcc2") : tr("admAcc1");
        });
        parts.push(eLabels.join(", "));
      } else {
        parts.push("Nexos");
      }
    }
    return parts.length ? parts.join(" · ") : (grantBackend(g) === "abo" ? tr("admBackendAbo") : "Nexos");
  }
  function roleAdminHtml() {
    var requests = roles.open.map(function (r) {
      var login = roleLoginFromReason(r.reason);
      return '<li data-aia-role-request="' + esc(r._id) + '"><p><strong>' + esc(roleLabel(r.kind)) + '</strong> · UID ' + esc(shortUid(r._id)) +
        " · " + esc(fmtDate(r.created)) + '</p><p class="aia-left">' + esc(r.reason || "") + '</p><form class="aia-key" data-aia-form="role-decide" data-uid="' +
        esc(r._id) + '"><div class="aia-row"><input class="aia-input" name="github_login" maxlength="39" placeholder="' + esc(tr("roleGithub")) + '" value="' +
        esc(login) + '"><input class="aia-input" name="github_id" inputmode="numeric" maxlength="20" placeholder="' + esc(tr("roleGithubId")) + '"></div>' +
        '<input class="aia-input" name="note" maxlength="200" placeholder="' + esc(tr("roleNote")) + '"><div class="aia-row">' +
        '<button type="submit" class="aia-btn aia-btn-primary" data-role-decision="accept">' + esc(tr("roleAccept")) + '</button>' +
        '<button type="submit" class="aia-btn" data-role-decision="decline">' + esc(tr("roleDecline")) + "</button></div></form></li>";
    }).join("");
    function roleRow(kind, doc) {
      return '<li data-aia-role="' + esc(kind + ":" + doc._id) + '"><p><strong>' + esc(roleLabel(kind)) + '</strong> · UID ' + esc(shortUid(doc._id)) +
        (doc.github_id ? " · GitHub " + esc(doc.github_id) : ' · <span class="aia-status is-warn">' + esc(tr("roleNoGithubId")) + "</span>") +
        (doc.github_login ? " · @" + esc(doc.github_login) : "") + '</p><form class="aia-key" data-aia-form="role-identity" data-kind="' + esc(kind) +
        '" data-uid="' + esc(doc._id) + '"><div class="aia-row"><input class="aia-input" name="github_login" maxlength="39" placeholder="' +
        esc(tr("roleGithub")) + '" value="' + esc(doc.github_login || "") + '"><input class="aia-input" name="github_id" inputmode="numeric" maxlength="20" required placeholder="' +
        esc(tr("roleGithubId")) + '" value="' + esc(doc.github_id || "") + '"></div><div class="aia-row"><button type="submit" class="aia-btn">' +
        esc(tr("roleSetIdentity")) + '</button><button type="button" class="aia-btn aia-btn-quiet" data-aia-role-revoke="' + esc(kind + ":" + doc._id) + '">' +
        esc(tr("roleRevoke")) + "</button></div></form></li>";
    }
    var assigned = roles.reviewers.map(function (r) { return roleRow("reviewer", r); })
      .concat(roles.curators.map(function (r) { return roleRow("curator", r); })).join("");
    return '<section class="aia-sec"><h3>' + esc(tr("roleAdminRequests")) + "</h3>" +
      (requests ? '<ul class="aia-list">' + requests + "</ul>" : '<p class="aia-lead">' + esc(tr("admNone")) + "</p>") + "</section>" +
      '<section class="aia-sec"><h3>' + esc(tr("roleAdminRoles")) + "</h3>" +
      (assigned ? '<ul class="aia-list">' + assigned + "</ul>" : '<p class="aia-lead">' + esc(tr("admNone")) + "</p>") + "</section>";
  }
  function doclistApprovalHtml() {
    var d = doclistApproval;
    var published = d.hash ? tr("doclistPublished", d.hash) : tr("doclistNotPublished");
    var stateText = d.state === "approved" ? tr("doclistApproved", fmtDate(d.record && d.record.approved_at)) :
      d.state === "stale" ? tr("doclistStale") : d.state === "pending" ? tr("doclistPending") : tr("doclistNotPublished");
    var action = quota.admin && d.canApprove && d.hash && validDoclistScope(d.scope) &&
      (d.state === "pending" || d.state === "stale") ?
      '<button type="button" class="aia-btn aia-btn-primary" data-aia-doclist-approve' + (d.approving ? " disabled" : "") + ">" +
      esc(tr(d.approving ? "doclistApproving" : "doclistApprove")) + "</button>" : "";
    var gap = d.hash && !validDoclistScope(d.scope) ? '<p class="aia-status is-warn">' + esc(tr("doclistScopeMissing")) + "</p>" : "";
    var error = d.error ? '<p class="aia-status is-error" role="alert">' + esc(d.error) + "</p>" : "";
    return '<section class="aia-sec" data-aia-doclist><h3>' + esc(tr("doclistTitle")) + "</h3><p><code>" +
      esc(published) + '</code></p><p class="aia-lead">' + esc(stateText) + "</p>" + gap + error + action + "</section>";
  }
  function viewAdmin() {
    var open = quota.open.map(function (r) {
      var mine = state.user && r._id === state.user.uid;
      var draft = adminDrafts[r._id];
      var daysSel = draft && draft.days ? draft.days : "7";
      var noteVal = draft ? draft.note : "";
      var dis = decidingUids[r._id] ? " disabled" : "";
      return '<li class="aia-req' + (mine ? " is-self" : "") + '" data-aia-req="' + esc(r._id) + '"><div><span class="aia-label">' + esc(tr("admReqBy")) + "</span> " +
        personHtml({ uid: r._id, name: r.name, email: r.email, provider: r.provider }) + " <span>· " + esc(fmtDate(r.created)) +
        "</span></div><p>" + esc(r.reason) + "</p>" +
        '<form class="aia-key" data-aia-form="decide" data-uid="' + esc(r._id) + '">' +
        '<label class="aia-label">' + esc(tr("admDuration")) + '</label><select class="aia-input" name="days">' +
        [["1", "admD1"], ["7", "admD7"], ["30", "admD30"], ["90", "admD90"]].map(function (d) {
          return '<option value="' + d[0] + '"' + (d[0] === daysSel ? " selected" : "") + ">" + esc(tr(d[1])) + "</option>";
        }).join("") + "</select>" +
        backendFields(r._id) +
        '<div class="aia-row"><input class="aia-input" name="note" placeholder="' + esc(tr("admNote")) + '" value="' + esc(noteVal) + '"></div>' +
        cardAlert(r._id) +
        '<div class="aia-row"><button type="submit" class="aia-btn aia-btn-primary" data-decide="grant"' + dis + ">" + esc(tr("admGrant")) +
        '</button><button type="submit" class="aia-btn" data-decide="reject"' + dis + ">" + esc(tr("admReject")) + "</button></div></form></li>";
    }).join("");
    var grants = quota.grants.map(function (g) {
      var who = (quota.people && quota.people[g._id]) || { uid: g._id };
      var live = g.until && Date.parse(g.until) > Date.now();
      var by = !g.granted_by ? "" : state.user && g.granted_by === state.user.uid ? tr("admGrantedBySelf") : tr("admGrantedBy", "UID " + shortUid(g.granted_by));
      var editDraft = adminDrafts[g._id];
      var editDays = editDraft && editDraft.days ? editDraft.days : "30";
      var editNote = editDraft ? editDraft.note : (g.note || "");
      var editDis = decidingUids[g._id] ? " disabled" : "";
      var editForm = state.editingGrant === g._id ?
        '<form class="aia-key aia-grant-edit" data-aia-form="grantedit" data-uid="' + esc(g._id) + '">' +
        '<div class="aia-field"><label class="aia-label">' + esc(tr("admDuration")) + '</label><select class="aia-input" name="days">' +
        [["1", "admD1"], ["7", "admD7"], ["30", "admD30"], ["90", "admD90"]].map(function (d) {
          return '<option value="' + d[0] + '"' + (d[0] === editDays ? " selected" : "") + ">" + esc(tr(d[1])) + "</option>";
        }).join("") + "</select></div>" +
        backendFields(g._id, g) +
        '<div class="aia-field"><input class="aia-input" name="note" placeholder="' + esc(tr("admNote")) + '" value="' + esc(editNote) + '"></div>' +
        cardAlert(g._id) +
        '<div class="aia-field aia-grant-save"><button type="submit" class="aia-btn aia-btn-primary"' + editDis + ">" + esc(tr("admSave")) +
        '</button><button type="button" class="aia-btn aia-btn-quiet" data-aia-edit-grant="' + esc(g._id) + '"' + editDis + ">" + esc(tr("cancel")) + "</button></div></form>" : "";
      return '<li class="' + (live ? "" : "is-expired") + '" data-aia-grant="' + esc(g._id) + '"><div class="aia-grant-who"><span>' + personHtml(who) + "<br><small>" +
        esc(tr(live ? "admUntil" : "admExpired", fmtDate(g.until))) + " · " + esc(grantAssignmentLabel(g)) +
        " · " + esc(g.model || tr("admModelAll")) +
        (by ? " · " + esc(by) : "") + "</small>" +
        '</span></div><div class="aia-grant-actions"><button type="button" class="aia-btn aia-btn-quiet" data-aia-edit-grant="' + esc(g._id) + '">' + esc(tr("admEdit")) + "</button>" +
        '<button type="button" class="aia-btn aia-btn-quiet" data-aia-revoke="' + esc(g._id) + '">' + esc(tr("admRevoke")) + "</button></div>" +
        editForm + "</li>";
    }).join("");
    var fbRow = fbConfigured() ? '<p class="aia-fb-entry"><button type="button" class="aia-btn" data-aia="fbadmin">' + esc(tr("fbAdmBtn")) +
      (fbNewCount() ? ' <span class="aia-badge">' + esc(tr("fbAdmNew", String(fbNewCount()))) + "</span>" : "") + "</button></p>" : "";
    return actingHtml() + doclistApprovalHtml() + fbRow + '<h3 class="aia-h3">' + esc(tr("admTitle")) + "</h3>" +
      (open ? '<ul class="aia-list aia-reqs">' + open + "</ul>" : '<p class="aia-lead">' + esc(tr("admNone")) + "</p>") +
      (grants ? '<section class="aia-sec"><h3>' + esc(tr("admGrants")) + '</h3><ul class="aia-list">' + grants + "</ul>" +
        '<p class="aia-fine">' + esc(tr("admRevokeHint")) + "</p></section>" : "") + roleAdminHtml() + billingForm() + errLine();
  }
  function fbDate(iso) {
    try { return new Date(iso).toLocaleString(root.document.documentElement.lang || "de", { dateStyle: "short", timeStyle: "short" }); } catch (e) { return iso || ""; }
  }
  function fbCtxHtml(c) {
    c = c || {};
    var bits = [];
    if (c.title || c.page) bits.push(c.page ? '<a href="' + esc(c.page) + '" target="_blank" rel="noopener">' + esc(c.title || c.page) + "</a>" : esc(c.title));
    if (c.fold) bits.push(esc(c.fold));
    if (c.target) bits.push("<code>" + esc(c.target) + "</code>");
    if (c.release) bits.push(esc(c.release));
    if (c.lang) bits.push(esc(String(c.lang).toUpperCase()));
    var sel = c.selection ? '<br><span class="aia-fb-sel">„' + esc(c.selection) + "“</span>" : "";
    return bits.length || sel ? '<p class="aia-fb-ctx">' + bits.join(" · ") + sel + "</p>" : "";
  }
  function viewFeedbackAdmin() {
    var all = fbAdm.filter === "all";
    var items = fbAdm.items.filter(function (x) { return all || x.status === "neu" || x.status === "in_pruefung"; });
    var list = items.map(function (x) {
      var who = x.auth === "konto" ? tr("fbKonto") + (x.name ? " " + x.name : "") : tr("fbAnon");
      var opts = FB_STATUSES.map(function (s) {
        return '<option value="' + s + '"' + (s === x.status ? " selected" : "") + ">" + esc(tr("fbSt_" + s)) + "</option>";
      }).join("");
      return '<li class="aia-fb is-' + esc(x.status || "neu") + '" data-aia-fb="' + esc(x._id) + '">' +
        '<div class="aia-fb-head"><span class="aia-fb-art is-' + esc(x.art) + '">' + esc(tr("fbArt_" + (x.art || "hinweis"))) + "</span>" +
        '<span class="aia-fb-st">' + esc(tr("fbSt_" + (x.status || "neu"))) + "</span>" +
        '<span class="aia-fine">' + esc(fbDate(x.created)) + " · " + esc(who) + ' · <span title="UID ' + esc(x.uid) + '">UID ' + esc(shortUid(x.uid)) + "</span></span></div>" +
        '<p class="aia-fb-text">' + esc(x.text) + "</p>" + fbCtxHtml(x.ctx) +
        (x.contact ? '<p class="aia-fine aia-left">' + esc(tr("fbAdmContact")) + ": <strong>" + esc(x.contact) + "</strong></p>" : "") +
        (x.finding ? '<p class="aia-fine aia-left">' + esc(tr("fbAdmFinding")) + ": <code>" + esc(x.finding) + "</code></p>" : "") +
        '<form class="aia-key aia-fb-form" data-aia-form="fbtriage" data-id="' + esc(x._id) + '"><div class="aia-row">' +
        '<label class="aia-field"><span class="aia-label">' + esc(tr("fbAdmStatus")) + '</span><select class="aia-input" name="status">' + opts + "</select></label>" +
        '<label class="aia-field aia-fb-note"><span class="aia-label">' + esc(tr("fbAdmNote")) + '</span><input class="aia-input" name="note" maxlength="1000" value="' + esc(x.note || "") + '"></label></div>' +
        '<div class="aia-row"><button type="submit" class="aia-btn aia-btn-primary">' + esc(tr("admSave")) + "</button>" +
        '<button type="button" class="aia-btn aia-btn-quiet" data-aia-fbdel="' + esc(x._id) + '">' + esc(tr("fbAdmDel")) + "</button></div></form></li>";
    }).join("");
    var sw = fbAdm.settings || { offen: true, anonym: true };
    var openCount = fbAdm.items.filter(function (x) { return x.status === "neu" || x.status === "in_pruefung"; }).length;
    return actingHtml() + '<p class="aia-lead">' + esc(tr("fbAdmLead")) + "</p>" +
      '<div class="aia-tabs aia-fb-filter" role="group"><button type="button" class="aia-tab' + (all ? "" : " is-on") + '" data-aia-fbfilter="open" aria-pressed="' + !all + '">' +
      esc(tr("fbAdmShowOpen")) + " (" + openCount + ')</button><button type="button" class="aia-tab' + (all ? " is-on" : "") + '" data-aia-fbfilter="all" aria-pressed="' + all + '">' +
      esc(tr("fbAdmShowAll")) + " (" + fbAdm.items.length + ")</button></div>" +
      (!fbAdm.loaded ? '<p class="aia-fine aia-left">' + esc(tr("checking")) + "</p>" :
        list ? '<ul class="aia-list aia-fbs">' + list + "</ul>" : '<p class="aia-lead">' + esc(tr("fbAdmNone")) + "</p>") +
      '<section class="aia-sec"><form class="aia-key" data-aia-form="fbswitch"><h3>' + esc(tr("fbAdmSwitch")) + "</h3>" +
      '<label class="aia-check"><input type="checkbox" name="offen"' + (sw.offen ? " checked" : "") + "><span>" + esc(tr("fbAdmOpen")) + "</span></label>" +
      '<label class="aia-check"><input type="checkbox" name="anonym"' + (sw.anonym ? " checked" : "") + "><span>" + esc(tr("fbAdmAnon")) + "</span></label>" +
      '<div class="aia-row"><button type="submit" class="aia-btn">' + esc(tr("admSave")) + "</button></div>" +
      '<p class="aia-fine aia-left">' + esc(tr("fbAdmSwitchHint")) + "</p></form></section>" + errLine();
  }
  // Fokus über das Neuzeichnen retten: Eingaben über id/name, Griffe, Ausweichfelder und CLI-Auswahl über ihre Daten.
  function focusKey(x) {
    if (!x || !x.getAttribute) return null;
    var g = x.getAttribute("data-aia-grip"), fb = x.getAttribute("data-aia-fb"), n = x.getAttribute("name");
    if (g) return '[data-aia-grip="' + g + '"]';
    if (fb != null) return '[data-aia-fb="' + fb + '"]';
    if (x.hasAttribute("data-aia-cli")) return 'input[data-aia-cli][value="' + String(x.value).replace(/["\\]/g, "") + '"]';
    if (x.id && /^[\w-]+$/.test(x.id)) return "#" + x.id;
    return n ? '[name="' + n + '"]' : null;
  }
  function paint(el, html, cls) {
    var activeKey = document.activeElement && el.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    var kept = {};
    el.querySelectorAll("input[name]").forEach(function (x) { if (x.type !== "checkbox" && x.value) kept[x.name] = x.value; });
    var keptCheck = el.querySelector('input[name="remember"]');
    keptCheck = keptCheck ? keptCheck.checked : null;
    el.innerHTML = '<div class="aia-body ' + (cls || "") + '">' + html + "</div>";
    Object.keys(kept).forEach(function (n) { var x = el.querySelector('input[name="' + n + '"]'); if (x && !x.value) x.value = kept[n]; });
    var rc = el.querySelector('input[name="remember"]');
    if (rc && keptCheck !== null) rc.checked = keptCheck;
    if (activeKey) { var f = el.querySelector(activeKey); if (f) try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
  }
  function renderDialog() {
    if (!dlg) return;
    var v = state.view;
    if (["sent", "confirm", "account", "connect", "request", "role", "admin", "signin", "fbadmin"].indexOf(v) === -1) v = state.view = "account";
    if (v === "signin" && state.user) v = state.view = "account";
    if ((v === "admin" || v === "fbadmin") && !quota.admin) v = state.view = "account";
    if (v === "request" && !projectOffered()) v = state.view = "account";
    // Die Anmeldung steht im Abschnitt Projektkontingent (nur dafür wird sie gebraucht); ohne diesen Abschnitt
    // (z. B. Verwalter ohne Projektdienst) unten wie bisher.
    paint(dlg, closeBtn() + '<h2 id="aia-title" class="aia-dtitle"><span class="aia-mark">' + SPARK + "</span>" + esc(tr("dlgTitle")) + "</h2>" +
      statusPanel() + errLine() + (projectOffered() ? "" : signedLine()), "is-main");
    if (liveEl && dlg.open) dlg.appendChild(liveEl);
    if (v === "account") {
      if (sub && sub.open) sub.close();
    } else {
      var title = { connect: tr("tabAdd"), request: tr("tabQuota"), role: tr("roleAskTitle"), admin: tr("admBtn"), signin: tr("signIn"), fbadmin: tr("fbAdmTitle") }[v];
      var body = v === "sent" ? viewSent() : v === "confirm" ? viewConfirm() : v === "connect" ? byokForm() :
        v === "request" ? viewRequest() : v === "role" ? viewRoleRequest() : v === "signin" ? signInBlock(true) : v === "fbadmin" ? viewFeedbackAdmin() : viewAdmin();
      paint(sub, (title ? (dlg.open ? '<button type="button" class="aia-back" data-aia="account">← ' + esc(tr("back")) + "</button>" : "") + closeBtn() +
        '<h2 id="aia-subtitle" class="aia-dtitle">' + esc(title) + "</h2>" + body + (body.indexOf('class="aia-error"') === -1 ? errLine() : "") : body),
        "is-sub" + (v === "admin" ? " is-admin" : ""));
      if (!sub.open) { try { sub.showModal(); } catch (e) { sub.setAttribute("open", ""); } }
    }
    var host = sub && sub.open ? sub : dlg;
    if (toastEl && toastEl.classList.contains("is-on") && toastEl.parentNode !== host) host.appendChild(toastEl);
  }
  // Ohne Schlüssel: Anbieter merken, ins Schlüsselfeld springen und kurz erklären, wie es weitergeht.
  function askForKey(form, label) {
    keyStatus = { text: tr("keyFirst", label), kind: "hint" };
    renderDialog();
    var inp = (sub && sub.querySelector("#aia-key")) || (form && form.key);
    if (inp) try { inp.focus(); } catch (e) { /* ignore */ }
  }
  function keyForm(from) {
    return (from && from.querySelector && from.querySelector("#aia-keyform")) || (sub && sub.querySelector("#aia-keyform"));
  }
  function connected(form, text) {
    // Schlüssel nicht im (nur geschlossenen) Popup stehen lassen: der nächste Kartenklick würde ihn sonst erneut verwenden.
    if (form) Array.prototype.forEach.call(form.querySelectorAll('input[name="key"],input[name="endpoint"]'), function (x) { x.value = ""; });
    keyStatus = { text: "", kind: "" };
    state.view = "account";
    renderDialog();
    toast(text);
  }
  async function connectKey(form, id) {
    id = id || connectSel;
    if (!form || keyStatus.kind === "busy") return;
    var key = form.key.value.trim();
    var remember = form.remember.checked;
    if (!key) { askForKey(form, PROVIDERS[id].label); return; }
    keyStatus = { text: tr("checking"), kind: "busy" };
    renderDialog();
    var models = [], listed = true;
    try {
      models = await PROVIDERS[id].list(key);
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403 || e.status === 400)) {
        keyStatus = { text: tr("keyBad") + " (" + e.message + ")", kind: "error" };
        renderDialog();
        return;
      }
      if (id !== "nexos" || !(e && e.status === 404)) {
        keyStatus = { text: tr("keyNet") + " (" + ((e && e.message) || e) + ")", kind: "error" };
        renderDialog();
        return;
      }
      listed = false;
    }
    var model = listed ? PROVIDERS[id].pick(models) : "";
    saveProvider(id, { key: key, models: models, model: model, checkedAt: new Date().toISOString() }, remember);
    setChoice({ provider: id, model: model });
    connected(form, listed ? tr("keyOk", String(models.length)) : tr("keyNoList"));
  }
  async function connectEndpoint(form) {
    if (!form || keyStatus.kind === "busy") return;
    connectSel = "custom";
    var ep = normalizeEndpoint(form.endpoint.value);
    if (!ep) {
      keyStatus = { text: tr("epBad"), kind: "error" };
      renderDialog();
      var inp = sub && sub.querySelector("#aia-endpoint");
      if (inp) try { inp.focus(); } catch (e) { /* ignore */ }
      return;
    }
    var key = form.key.value.trim();
    if (!key) { askForKey(form, ep.label); return; }
    var remember = form.remember.checked;
    var id = CUSTOM + ep.host;
    keyStatus = { text: tr("checking"), kind: "busy" };
    renderDialog();
    var models;
    try {
      models = await openAiCompatible(ep.base, customFilter).list(key);
    } catch (e) {
      var st = e && e.status;
      var text = st === 401 || st === 403 || st === 400 ? tr("keyBad") + " (" + e.message + ")"
        : e && e.notJson ? tr("epNoJson", ep.label)
        : st === 404 ? "HTTP 404 – " + tr("epNoJson", ep.label)
        // Ohne HTTP-Status: Netzfehler oder vom Browser blockiert (CORS) – der Browser verrät nicht, was davon.
        : !st ? tr("epCors", ep.label)
        : tr("keyNet") + " (" + ((e && e.message) || e) + ")";
      keyStatus = { text: text, kind: "error" };
      renderDialog();
      return;
    }
    var model = customProvider({ base: ep.base, label: ep.label }, id).pick(models);
    saveProvider(id, { key: key, models: models, model: model, base: ep.base, label: ep.label,
                       checkedAt: new Date().toISOString() }, remember);
    setChoice({ provider: id, model: model });
    connected(form, models.length ? tr("keyOk", String(models.length)) : tr("keyNoList"));
  }
  function onDialogClick(e) {
    if (e.target.closest("a, .aia-info, .aia-tip")) return;
    var doclistApprove = e.target.closest("[data-aia-doclist-approve]");
    if (doclistApprove) { approveDoclist(); return; }
    var rv = e.target.closest("[data-aia-revoke]");
    if (rv) { revoke(rv.getAttribute("data-aia-revoke")).catch(fail); return; }
    var roleRevoke = e.target.closest("[data-aia-role-revoke]");
    if (roleRevoke) {
      var roleParts = roleRevoke.getAttribute("data-aia-role-revoke").split(":");
      revokeRole(roleParts[0], roleParts.slice(1).join(":")).catch(fail); return;
    }
    var eg = e.target.closest("[data-aia-edit-grant]");
    if (eg) {
      var uid = eg.getAttribute("data-aia-edit-grant");
      state.editingGrant = state.editingGrant === uid ? null : uid;
      renderDialog();
      return;
    }
    var fd = e.target.closest("[data-aia-fbdel]");
    if (fd) { fbAdminDelete(fd.getAttribute("data-aia-fbdel")).catch(fail); return; }
    var ff = e.target.closest("[data-aia-fbfilter]");
    if (ff) { fbAdm.filter = ff.getAttribute("data-aia-fbfilter"); renderDialog(); return; }
    var t = e.target.closest("[data-aia],[data-aia-prov],[data-aia-remove],[data-aia-local],[data-aia-card]");
    if (!t) return;
    if (t.hasAttribute("data-aia-card")) t = t.querySelector("[data-aia-prov]");
    var a = t.getAttribute("data-aia");
    if (a === "close") { if (e.currentTarget === sub) { state.view = "account"; state.error = ""; state.authRetry = false; renderDialog(); } else dlg.close(); }
    else if (a === "retry") retryAuth();
    else if (a === "google") signInGoogle();
    else if (a === "probe") probeLocal();
    else if (a === "recheck") recheckLocal();
    else if (a === "github") signInWith("GithubAuthProvider");
    else if (a === "apple") signInWith("OAuthProvider", "apple.com");
    else if (a === "request") { state.error = ""; state.authRetry = false; state.view = "request"; ensureFirebase(); renderDialog(); }
    else if (a === "withdraw") withdrawRequest().catch(fail);
    else if (a === "role-request") openRoleRequest(state.roleKind);
    else if (a === "role-withdraw") withdrawRoleRequest().catch(fail);
    else if (a === "signin") { state.afterSignIn = "account"; state.error = ""; state.authRetry = false; state.view = "signin"; ensureFirebase(); renderDialog(); }
    else if (a === "admin") { state.view = "admin"; renderDialog(); loadAdmin().then(emit).catch(fail); }
    else if (a === "fbadmin") { state.view = "fbadmin"; renderDialog(); loadFeedbackAdmin().then(emit).catch(fail); }
    else if (a === "skip") { state.view = Object.keys(vault().providers).length ? "account" : "connect"; renderDialog(); }
    else if (a === "resend") sendLink(state.pendingEmail).then(function (ok) { if (ok) toast(tr("resent")); });
    else if (a === "restart") { state.view = "connect"; ensureFirebase(); renderDialog(); }
    else if (a === "signout") signOut();
    else if (a === "connect") { keyStatus = { text: "", kind: "" }; state.view = "connect"; renderDialog(); }
    else if (a === "account") { state.view = "account"; state.error = ""; state.authRetry = false; renderDialog(); }
    else if (a === "reveal") {
      var inp = e.currentTarget.querySelector("#aia-key");
      inp.type = inp.type === "password" ? "text" : "password";
      t.textContent = inp.type === "password" ? tr("show") : tr("hide");
    } else if (t.hasAttribute("data-aia-prov")) {
      if (keyStatus.kind === "busy") return; // eine Prüfung läuft schon
      connectSel = t.getAttribute("data-aia-prov");
      keyStatus = { text: "", kind: "" };
      connectKey(keyForm(e.currentTarget), connectSel);
    } else if (t.hasAttribute("data-aia-remove")) removeProvider(t.getAttribute("data-aia-remove"));
    else if (t.hasAttribute("data-aia-local")) setChoice({ provider: "local", model: t.getAttribute("data-aia-local") });
  }
  // „Prüfen“: der Dienst sucht und prüft alle bekannten CLIs (PATH, --version, Anmeldung; kein Modellaufruf) und
  // antwortet mit dem neuen Stand. Kommt keine Antwort (z. B. CORS von der öffentlichen Seite), Status neu laden.
  function recheckLocal() {
    if (state.checking) return;
    state.checking = true;
    state.checkedN = null;
    emit();
    var remote = state.backend && state.backend.base;
    fetch(localUrl("/api/ai/check"), { method: "POST", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) {
        if (j && j.providers) { state.backend = localState(j, remote || ""); backendPromise = Promise.resolve(state.backend); return null; }
        if (remote) return probeLocal(true);
        backendPromise = null;
        return backendStatus();
      })
      .then(function () {
        state.checking = false;
        state.checkedN = ((state.backend && state.backend.clis) || []).length;
        emit();
      });
  }
  function onDialogSubmit(e) {
    var f = e.target.closest ? e.target.closest("[data-aia-form]") : null;
    if (!f) return;
    e.preventDefault();
    var k = f.getAttribute("data-aia-form");
    if (k === "mail") sendLink(f.email.value);
    else if (k === "paste") completeLink(f.link.value.trim());
    else if (k === "confirm") completeLink(state.pendingLink || root.location.href, f.email.value.trim());
    else if (k === "key") { if (connectSel === "custom") connectEndpoint(f); else connectKey(f, connectSel); }
    else if (k === "request") sendRequest(f.reason.value.trim()).catch(fail);
    else if (k === "reqedit") updateRequest(f.reason.value.trim()).catch(fail);
    else if (k === "role-request") {
      if (f.kind.value === "curator" && !f.consent.checked) { fail(new Error(tr("roleConsent"))); return; }
      requestRole(f.kind.value, f.reason.value, f.github_login.value).catch(fail);
    }
    else if (k === "settings") saveSettings(f).catch(fail);
    else if (k === "fbtriage") fbTriage(f.getAttribute("data-id"), f).catch(fail);
    else if (k === "fbswitch") fbSaveSwitch(f).catch(fail);
    else if (k === "decide") {
      var which = e.submitter && e.submitter.getAttribute("data-decide");
      Array.prototype.forEach.call(f.querySelectorAll("button"), function (b) { b.disabled = true; });
      // Fehler bleibt an der Karte; fail() würde dieselbe Meldung zusätzlich in state.error legen.
      decide(f.getAttribute("data-uid"), which !== "reject", f).catch(function () {});
    }
    else if (k === "grantedit") {
      Array.prototype.forEach.call(f.querySelectorAll("button"), function (b) { b.disabled = true; });
      saveGrantEdit(f.getAttribute("data-uid"), f).catch(function () {});
    }
    else if (k === "role-decide") {
      var roleDecision = e.submitter && e.submitter.getAttribute("data-role-decision");
      decideRole(f.getAttribute("data-uid"), roleDecision === "accept", f).catch(fail);
    }
    else if (k === "role-identity") saveRoleIdentity(f.getAttribute("data-kind"), f.getAttribute("data-uid"), f).catch(fail);
  }
  // Anbieter am Präfix des eingefügten Schlüssels erkennen.
  function providerOfKey(key) {
    if (/^AIza/.test(key)) return "gemini";
    if (/^sk-or-/.test(key)) return "";
    if (/^sk-ant-/.test(key)) return "anthropic";
    if (/^sk-/.test(key)) return "openai";
    return "";
  }
  function onDialogInput(e) {
    // Eine Fehlermeldung zum vorigen Versuch verschwindet, sobald Schlüssel oder Adresse geändert werden.
    if ((e.target.id === "aia-endpoint" || e.target.id === "aia-key") && keyStatus.kind === "error") {
      keyStatus = { text: "", kind: "" };
      var st = e.currentTarget.querySelector(".aia-status.is-error");
      if (st) st.remove();
    }
    if (e.target.id === "aia-endpoint") {
      // Ohne neues Zeichnen (Cursor bleibt stehen): Endpunkt als Ziel markieren, Karten abwählen.
      var on = !!e.target.value.trim();
      if (on) connectSel = "custom";
      else if (connectSel === "custom") connectSel = providerOfKey(((keyForm(e.currentTarget) || {}).key || {}).value || "") || "gemini";
      var d = e.currentTarget;
      var ep = d.querySelector(".aia-ep");
      if (ep) ep.classList.toggle("is-sel", connectSel === "custom");
      d.querySelectorAll("[data-aia-card]").forEach(function (c) {
        var sel = c.getAttribute("data-aia-card") === connectSel;
        c.classList.toggle("is-sel", sel);
        var b = c.querySelector("[data-aia-prov]");
        if (b) b.setAttribute("aria-pressed", String(sel));
      });
      return;
    }
    if (e.target.id !== "aia-key") return;
    if (connectSel === "custom") return;
    var id = providerOfKey(e.target.value.trim());
    if (id && id !== connectSel) { connectSel = id; keyStatus = { text: "", kind: "" }; renderDialog(); }
  }
  function onDialogKeydown(e) {
    if (e.key !== "Enter" || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var form = keyForm(e.currentTarget);
    if (e.target.id === "aia-endpoint") { e.preventDefault(); connectEndpoint(form); return; }
    if (e.target.id !== "aia-key") return;
    e.preventDefault();
    if (connectSel === "custom" && form && form.endpoint && form.endpoint.value.trim()) connectEndpoint(form);
    else connectKey(form, connectSel === "custom" ? providerOfKey(e.target.value.trim()) || "gemini" : connectSel);
  }
  function onDialogChange(e) {
    if (e.target.matches('input[name="abos"]') || e.target.matches('input[name="endpoints"]')) {
      var form = e.target.closest("form");
      var sel = form && form.querySelector("[data-aia-models]");
      if (sel) {
        var hasAbos = getCheckedValues(form, "abos").length > 0;
        var hasEps = getCheckedValues(form, "endpoints").length > 0;
        sel.innerHTML = adminModelOptions(hasAbos, hasEps, sel.value || "");
      }
      return;
    }
    if (e.target.matches("[data-aia-backend]")) {
      var form = e.target.closest("form");
      var sel = form && form.querySelector("[data-aia-models]");
      if (sel) sel.innerHTML = adminModelOptions(e.target.value, "");
      var hint = form && form.querySelector("[data-aia-abo-hint]");
      if (hint) hint.hidden = e.target.value !== "abo";
      return;
    }
    if (e.target.matches("[data-aia-model]")) {
      var parts = e.target.value.split("|");
      setChoice({ provider: parts[0], model: parts.slice(1).join("|") });
    } else if (e.target.matches("[data-aia-cli]")) {
      setChoice({ provider: "local", model: e.target.value });
    } else if (e.target.matches("[data-aia-fb]")) {
      // Ausweichliste: Feld i setzt den i-ten Eintrag; leer kürzt die Liste ab hier.
      var i = Number(e.target.getAttribute("data-aia-fb")), cur = localChain(picks());
      var fb = cur.fallback.slice(0, i);
      if (e.target.value) fb.push(e.target.value);
      fb = fb.concat(cur.fallback.slice(i + 1).filter(function (x) { return e.target.value && fb.indexOf(x) === -1; }));
      setPick("local", { cli: cur.cli, fallback: fb });
    } else if (e.target.matches("[data-aia-manual]")) {
      var id = e.target.getAttribute("data-aia-manual");
      var v = vault();
      var rec = v.providers[id];
      if (rec) {
        rec.model = e.target.value.trim();
        saveProvider(id, rec, !rec.session);
        setChoice({ provider: id, model: rec.model });
      }
    }
  }

  // Modell-Chip und Hinweis-Karte für die Diskussionsfenster
  function chip() {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "aia-chip";
    b.setAttribute("data-aia-chip", "");
    b.addEventListener("click", function () { openDialog(); });
    updateChip(b);
    return b;
  }
  function updateChip(b) {
    route().then(function (r) {
      b.classList.toggle("is-ready", r.kind !== "none");
      b.innerHTML = SPARK + "<span>" + esc(routeLabel(r)) + "</span>";
    });
  }
  function gate(reason) {
    var box = document.createElement("div");
    box.className = "aia-gate";
    var btn = reason === "unconfigured" || state.auth === "unconfigured" ? "" :
      '<button type="button" class="aia-btn aia-btn-primary" data-aia-gate>' + esc(tr(reason === "key" ? "gateBtnKey" : "gateBtnSignIn")) + "</button>";
    box.innerHTML = '<div class="aia-mark">' + SPARK + "</div><p>" +
      esc(tr(reason === "key" ? "gateKey" : "gateSignIn")) + "</p>" + btn;
    var bt = box.querySelector("[data-aia-gate]");
    if (bt) bt.addEventListener("click", function () { openDialog(reason === "key" ? "connect" : undefined); });
    return box;
  }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!root.document || !msg) return;
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "aia-toast";
      toastEl.setAttribute("role", "status");
    }
    // Ein offener Dialog liegt in der obersten Ebene; dort muss auch die Meldung hin.
    var host = sub && sub.open ? sub : dlg && dlg.open ? dlg : document.body;
    if (toastEl.parentNode !== host) host.appendChild(toastEl);
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-on"); }, 4200);
  }

  var inited = false;
  function scheduleIdlePreload() {
    function run() {
      if (typeof root.requestIdleCallback === "function") {
        root.requestIdleCallback(function () { if (state.auth !== "unconfigured" && signInOffered()) ensureFirebase(); }, { timeout: 2000 });
      } else {
        setTimeout(function () { if (state.auth !== "unconfigured" && signInOffered()) ensureFirebase(); }, 2000);
      }
    }
    if (root.document && root.document.readyState !== "complete" && typeof root.addEventListener === "function") {
      root.addEventListener("load", run, { once: true });
    } else {
      run();
    }
  }
  function init() {
    if (inited || !root.document) return;
    inited = true;
    mountHeader();
    guardDiscussClicks();
    guardExplainerLinks();
    // Wartet eine Anfrage, beim Zurückkehren auf die Seite nachsehen, ob sie inzwischen entschieden ist.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && state.user && quota.request && quota.request.status === "offen") syncQuota();
      else if (document.visibilityState === "visible" && state.user && roles.request && roles.request.status === "offen") syncRoles().then(emit);
    });
    root.addEventListener("autodocs:request-role", function (event) {
      openRoleRequest(event && event.detail && event.detail.kind);
    });
    document.querySelectorAll("[data-aia-slot]").forEach(function (slot) {
      if (!slot.querySelector("[data-aia-chip]")) slot.appendChild(chip());
    });
    loadConfig().then(function () {
      backendStatus();
      // Einmal gefundener lokaler Dienst: auch auf der öffentlichen Seite still wieder prüfen.
      if (!isLocalHost() && sget("local", LOCAL_OK)) probeLocal(true);
      var href = root.location.href;
      if (state.auth !== "unconfigured" && (sget("local", SESSION_FLAG) || linkInUrl(href))) {
        ensureFirebase().then(function () {
          if (linkInUrl(href)) completeLink(href).then(function (ok) {
            if (ok) { toast(tr("signedIn", state.user && state.user.email)); openDialog(); }
          });
        });
      } else if (state.auth !== "unconfigured" && signInOffered()) {
        scheduleIdlePreload();
      }
      renderHeader();
    });
  }

  return {
    init: init, route: route, localUrl: localUrl, answerLabel: answerLabel, routeLabel: routeLabel, discuss: discuss, open: openDialog, chip: chip, gate: gate,
    models: models, complete: complete, text: tr, fallbackText: fallbackText,
    // Leser-Feedback (review_request.js: Dialog, review.js: „Meine Meldungen“, Verwaltung: Sichtung)
    feedback: { channel: fbChannel, send: fbSend, mine: fbMine, withdraw: fbWithdraw, openAdmin: openFeedbackAdmin,
                isAdmin: function () { return !!quota.admin && fbConfigured(); }, newCount: fbNewCount, normalize: fbNormalize,
                signIn: function () { state.afterSignIn = "account"; openDialog("signin"); } },
    contributions: { send: contributionSend, sendVote: contributionSendVote, mirror: contributionMirror,
                     mine: contributionsMine, withdraw: contributionWithdraw, rememberExternal: contributionRememberExternal,
                     status: contributionStatus, index: contributionIndex, listForSteward: contributionListForSteward,
                     setStatus: contributionSetStatus, revokeNotify: contributionRevokeNotify,
                     role: contributionRole, dialogProof: dialogProof },
    role: contributionRole,
    requestRole: requestRole, myRoleRequest: myRoleRequest, withdrawRoleRequest: withdrawRoleRequest,
    proposalIssue: proposalIssue, questionIssue: questionIssue, openIssue: openIssue, toast: toast, snapshot: snapshot, idToken: idToken, authFetch: authFetch,
    // Basis-URL des Projektdienstes (proxy/nexos-worker.mjs), z. B. für die Stimmen zu Leitfaden-Fassungen (fold.js)
    service: async function () { await loadConfig(); return projectBase(); },
    // für Tests
    _buildDiscussPrompt: buildDiscussPrompt, _extractFinding: extractFinding, _extractContextQuestion: extractContextQuestion,
    _extractReviewVerdict: extractReviewVerdict, _reviewDialogRecipe: REVIEW_DIALOG_RECIPE,
    dialogProof: dialogProof, _redact: redact,
    _providers: PROVIDERS, _pickDefault: pickDefault, _state: state, _accessOrder: accessOrder, _routeSync: routeSync,
    _normalizeEndpoint: normalizeEndpoint, _provOf: provOf, _keyIds: keyIds, _viewAdmin: viewAdmin, _quota: function () { return quota; },
    _statusPanel: statusPanel, _decide: decide, _aboModels: aboModels, _setChoice: setChoice,
    _loadAdmin: loadAdmin, _loadDoclistApproval: loadDoclistApproval, _approveDoclist: approveDoclist,
    _doclistApproval: function () { return doclistApproval; }, _saveSettings: saveSettings,
    _grantAbos: grantAbos, _grantEndpoints: grantEndpoints, _adminModelOptions: adminModelOptions, _saveGrantEdit: saveGrantEdit,
    _picks: picks, _setPick: setPick, _localChain: localChain, _localState: localState, _promoteSource: promoteSource,
    _accessIcons: accessIcons,
    _viewFeedbackAdmin: viewFeedbackAdmin, _fbAdm: function () { return fbAdm; },
    _roles: { buildRequest: buildRoleRequest, buildGrant: buildRoleGrant, validReason: validRoleReason,
              validLogin: validRoleLogin, validGithubId: validRoleGithubId, translations: L10 },
    _ensureFirebase: ensureFirebase, _retryAuth: retryAuth, _signInBlock: signInBlock
  };
}, {
  L: {
    de: {
      signIn: "Anmelden", account: "Konto", close: "Schließen",
      heroTitle: "Diskutiere die Spezifikation mit KI",
      heroLead: "Frag nach Zusammenhängen, prüfe Abhängigkeiten und schlag Verbesserungen vor – direkt neben dem Text.", reqView: "Anfragestatus ansehen", reqAgain: "Neu anfragen", reqUpdate: "Begründung speichern", reqUpdated: "Begründung gespeichert.", icoKeyOk: "Eigener Schlüssel funktioniert", icoKeyBad: "Eigener Schlüssel abgelehnt", icoGiftOpen: "Projektkontingent bewilligt", icoGiftPending: "Projektkontingent angefragt", icoGiftBad: "Projektkontingent abgelehnt oder abgelaufen", icoLocalOk: "Lokale KI verfügbar", icoLocalBad: "Keine lokale KI verfügbar", noAccessHint: "Kein KI-Zugang. Hier einrichten.", answeredBy: "Geantwortet von", icoKeyPart: "Eigene Schlüssel teilweise abgelehnt", localProbe: "Lokal prüfen", localFoundAway: "Lokaler Server unter %s gefunden.", localOpen: "Seite dort öffnen", localNotFound: "Unter %s antwortet kein lokaler Server.", secByok: "Eigene Schlüssel (BYOK)", storeLocal: "im Browser-Speicher dieser Website gespeichert", storeSession: "nur für diese Sitzung gespeichert", stNoKeys: "Noch kein eigener Schlüssel.", secLocal: "Lokale KI-CLIs (localhost)", localNoServer: "Kein lokaler Server erreichbar. Starte _src/serve.py.", localOnlyLocal: "Nur verfügbar, wenn die Seite lokal über _src/serve.py läuft.", back: "Zurück", tabStatus: "Status", tabAdd: "BYOK hinzufügen", stSources: "Deine KI-Zugänge für Diskussionen", stKeyFailed: "zuletzt abgelehnt", stWorks: "funktioniert", stSignedVia: "Angemeldet mit %s", stNoSources: "Noch kein Zugang. Füge einen eigenen Schlüssel hinzu oder frag Kontingent an.", stLocalTitle: "Lokale KI", stProjExpired: "Projektkontingent abgelaufen am %s", hdrOk: "KI-Zugang funktioniert", hdrPartial: "KI-Zugang teilweise verfügbar", hdrNone: "kein funktionierender KI-Zugang", appleSetup: "Die Anmeldung mit Apple ist noch nicht eingerichtet.", stProjActive: "aktiv bis %s", stProjNone: "nicht angefragt", dlgTitle: "Dein KI-Zugang", tabByok: "BYOK", tabQuota: "Kontingent anfragen", stDiscuss: "Diskussionen", stBackend: "Backend-Aktionen", stBackendHint: "Kommentare generieren, Prompts ausführen", stAccount: "Anmeldung", stGithub: "GitHub (Kuration, Feedback)", stNone: "nicht verbunden", stSignedOut: "nicht angemeldet", stViaAction: "über die GitHub Action des Betreibers", stGhOn: "Token hinterlegt", stGhLater: "wird beim Absenden im Review-Paket verbunden", stProjUntil: "Projektkontingent bis %s", stProjPending: "Projektkontingent angefragt", recheck: "Prüfen", hdrKi: "KI", stViaMail: "E-Mail-Link", stLocal: "lokale CLI", apple: "Mit Apple fortfahren", admBilling: "Abrechnung", admBillVia: "Projektkontingent läuft über", admAcc1: "Konto 1", admAcc2: "Konto 2", admAcc12: "Konto 1, bei Bedarf Konto 2", admOpenai: "OpenAI-Modelle anbieten", admName: "Name", admSave: "Speichern", admBillHint: "Gilt ab der nächsten Anfrage (nach höchstens 30 Sekunden).", projDenied: "Keine gültige Freigabe für das Projektkontingent.", admD90: "90 Tage", admD30: "30 Tage", admD7: "1 Woche", admD1: "1 Tag", admExpired: "abgelaufen %s", admUntil: "bis %s", admDuration: "Freischalten für", projLabel: "Projektkontingent · Nexos", reqExpired: "Deine Freigabe ist am %s abgelaufen.", github: "Mit GitHub fortfahren", reqLink: "Kein eigener Schlüssel? Projektkontingent anfragen", reqTitle: "Projektkontingent anfragen", reqLead: "Du hast keinen eigenen Schlüssel? Bitte den Betreiber, dich für eine bestimmte Zeit für das Projektkontingent freizuschalten. Die Anfragen laufen dann über das Projekt; dein Browser sieht keinen Schlüssel.", reqReason: "Wofür brauchst du es?", reqReasonPh: "Zum Beispiel: Ich prüfe die COM-Anforderungen für unser Steuergerät.", reqSend: "Anfrage senden", reqPending: "Deine Anfrage vom %s wartet auf Freigabe.", reqWithdraw: "Anfrage zurückziehen", reqRejected: "Deine Anfrage wurde abgelehnt.", reqGranted: "Freigeschaltet bis %s.", reqSignIn: "Melde dich an, damit die Freigabe dir zugeordnet werden kann.", reqDone: "Anfrage gesendet.", grantedToast: "Projektkontingent freigeschaltet.", viaProject: "Projektkontingent", adm: "Verwaltung", admTitle: "Anfragen zum Projektkontingent", admNone: "Keine offenen Anfragen.", admModel: "Modell (optional)", admNote: "Notiz an die Person (optional)", admGrant: "Freischalten", admReject: "Ablehnen", admGrants: "Freigeschaltet", admRevoke: "Entziehen", admRevokeHint: "Wirkt sofort: Der Dienst prüft die Freigabe bei jeder Anfrage.", admDone: "Gespeichert.", provPick: "Von welchem Anbieter ist der Schlüssel?", orSignIn: "Oder anmelden", signInRequired: "Zusätzlich anmelden", optSignIn: "Optional: mit Konto anmelden", welcomeByok: "Danach verbindest du deinen eigenen API-Schlüssel eines KI-Anbieters.", headerConnect: "KI verbinden", geminiNote: "Im kostenlosen Kontingent darf Google deine Eingaben zur Verbesserung seiner Produkte verwenden. Für vertrauliche Inhalte einen Schlüssel mit Abrechnung nutzen.", byokLead: "Dafür bringst du einen eigenen API-Schlüssel eines KI-Anbieters mit. Den Verbrauch rechnet der Anbieter direkt mit dir ab.",
      b1t: "Dein Schlüssel", b1: "Er bleibt in diesem Browser und geht nur direkt an den Anbieter, nie an uns.",
      b2t: "Deine Kosten", b2: "Du zahlst nur, was du beim Anbieter verbrauchst. Gemini bietet ein begrenztes kostenloses Kontingent.",
      b3t: "Wirksam", b3: "Gute Vorschläge landen mit einem Klick bei den Kuratoren.",
      google: "Mit Google fortfahren", orMail: "oder mit E-Mail-Link",
      mailPh: "name@beispiel.example", sendLink: "Link senden",
      fine: "Kein Passwort nötig. Für die Anmeldung speichern wir nur deine E-Mail-Adresse.",
      localSkip: "Ohne Anmeldung weiter",
      sentTitle: "Schau in dein Postfach",
      sentLead: "Wir haben dir einen Anmeldelink an %s geschickt. Klick ihn an – du landest wieder hier und bist angemeldet.",
      otherDevice: "Mail auf einem anderen Gerät geöffnet?",
      pasteLead: "Kopiere den Link aus der Mail und füge ihn hier ein:",
      pastePh: "https://…", pasteGo: "Anmelden",
      resend: "Erneut senden", otherMail: "Andere Adresse", noMail: "Nichts angekommen? Schau auch im Spam-Ordner nach.",
      resent: "Link erneut gesendet.",
      confirmTitle: "Fast geschafft",
      confirmLead: "Bitte bestätige die E-Mail-Adresse, an die der Link ging.",
      confirmGo: "Bestätigen",
      welcome: "Willkommen, %s!", welcomeAnon: "Willkommen!",
      connectLead: "Noch ein Schritt: Verbinde ein KI-Modell. Dein Schlüssel bleibt in diesem Browser.",
      recommended: "Empfohlen", freeKey: "kostenloses Kontingent",
      keyLabel: "API-Schlüssel", keyCreate: "Schlüssel erstellen", show: "Anzeigen", hide: "Verbergen",
      remember: "Auf diesem Gerät merken", connect: "Verbinden",
      checking: "Schlüssel wird geprüft…", keyOk: "Verbunden – %n Modelle verfügbar.",
      keyNoList: "Schlüssel gespeichert. Die Modellliste ist bei diesem Anbieter nicht abrufbar; trag die Modell-ID unten ein.",
      keyBad: "Der Anbieter hat den Schlüssel abgelehnt.", keyNet: "Der Anbieter ist gerade nicht erreichbar.",
      local: "Lokale KI-CLIs", localFound: "Auf diesem Rechner gefunden:", useThis: "Verwenden",
      activeModel: "Aktives Modell", modelId: "Modell-ID", providers: "Verbundene Anbieter",
      addProvider: "Weiteren Anbieter verbinden", remove: "Entfernen", signOut: "Abmelden", session: "Sitzung",
      storeNote: "Schlüssel liegen im Browser-Speicher dieser Website. Auf gemeinsam genutzten Rechnern „merken“ abwählen.",
      viaKey: "eigener Schlüssel", viaLocal: "lokal",
      chipSignIn: "Anmelden für KI-Diskussion", chipConnect: "KI-Modell verbinden",
      gateSignIn: "Melde dich kurz an, um mit der KI zu diskutieren – kostenlos, mit Google oder per E-Mail-Link.",
      gateKey: "Für die KI-Diskussion brauchst du einen eigenen API-Schlüssel, zum Beispiel von Google AI Studio, Anthropic oder OpenAI.",
      gateBtnSignIn: "Anmelden", gateBtnKey: "Modell verbinden",
      errMail: "Bitte gib eine gültige E-Mail-Adresse ein.",
      errDomain: "Diese Adresse ist für die Anmeldung noch nicht freigeschaltet.",
      errLink: "Der Link ist abgelaufen oder wurde schon benutzt. Fordere einfach einen neuen an.",
      errNet: "Keine Verbindung. Bitte versuch es gleich noch einmal.",
      errOff: "Diese Anmeldeart ist noch nicht aktiviert.",
      errGeneric: "Das hat nicht geklappt: %s",
      signedIn: "Angemeldet als %s.", signedOut: "Abgemeldet.",
      issueClip: "Der Vorschlag ist lang und liegt in der Zwischenablage – füge ihn im geöffneten GitHub-Formular ein.",
      issueOpened: "GitHub-Formular geöffnet. Mit „Submit new issue“ geht der Vorschlag an die Kuratoren.",
      pasteHere: "<!-- Inhalt aus der Zwischenablage hier einfügen -->"
    },
    en: {
      signIn: "Sign in", account: "Account", close: "Close",
      heroTitle: "Discuss the specification with AI",
      heroLead: "Ask about relationships, check dependencies and suggest improvements – right next to the text.", reqView: "View request status", reqAgain: "Request again", reqUpdate: "Save reason", reqUpdated: "Reason saved.", icoKeyOk: "Own key works", icoKeyBad: "Own key rejected", icoGiftOpen: "Project quota approved", icoGiftPending: "Project quota requested", icoGiftBad: "Project quota declined or expired", icoLocalOk: "Local AI available", icoLocalBad: "No local AI available", noAccessHint: "No AI access. Set it up here.", answeredBy: "Answer from", icoKeyPart: "Some own keys rejected", localProbe: "Check locally", localFoundAway: "Local server found at %s.", localOpen: "Open the page there", localNotFound: "No local server answers at %s.", secByok: "Own keys (BYOK)", storeLocal: "stored in this website's browser storage", storeSession: "stored for this session only", stNoKeys: "No key of your own yet.", secLocal: "Local AI CLIs (localhost)", localNoServer: "No local server reachable. Start _src/serve.py.", localOnlyLocal: "Only available when the page runs locally via _src/serve.py.", back: "Back", tabStatus: "Status", tabAdd: "Add BYOK", stSources: "Your AI access for discussions", stKeyFailed: "last rejected", stWorks: "works", stSignedVia: "Signed in with %s", stNoSources: "No access yet. Add your own key or request quota.", stLocalTitle: "Local AI", stProjExpired: "Project quota expired on %s", hdrOk: "AI access works", hdrPartial: "AI access partly available", hdrNone: "no working AI access", appleSetup: "Sign-in with Apple is not set up yet.", stProjActive: "active until %s", stProjNone: "not requested", dlgTitle: "Your AI access", tabByok: "BYOK", tabQuota: "Request quota", stDiscuss: "Discussions", stBackend: "Backend actions", stBackendHint: "generate commentary, run prompts", stAccount: "Sign-in", stGithub: "GitHub (curation, feedback)", stNone: "not connected", stSignedOut: "not signed in", stViaAction: "through the operator's GitHub Action", stGhOn: "token stored", stGhLater: "connected when you submit the review package", stProjUntil: "Project quota until %s", stProjPending: "Project quota requested", recheck: "Check", hdrKi: "AI", stViaMail: "email link", stLocal: "local CLI", apple: "Continue with Apple", admBilling: "Billing", admBillVia: "Project quota runs through", admAcc1: "Account 1", admAcc2: "Account 2", admAcc12: "Account 1, account 2 if needed", admOpenai: "Offer OpenAI models", admName: "Name", admSave: "Save", admBillHint: "Applies from the next request (within 30 seconds).", projDenied: "No valid access to the project quota.", admD90: "90 days", admD30: "30 days", admD7: "1 week", admD1: "1 day", admExpired: "expired %s", admUntil: "until %s", admDuration: "Enable for", projLabel: "Project quota · Nexos", reqExpired: "Your access expired on %s.", github: "Continue with GitHub", reqLink: "No key of your own? Request project quota", reqTitle: "Request project quota", reqLead: "No key of your own? Ask the operator to enable you for the project quota for a limited time. Requests then run through the project; your browser never sees a key.", reqReason: "What do you need it for?", reqReasonPh: "For example: I am reviewing the COM requirements for our ECU.", reqSend: "Send request", reqPending: "Your request from %s is waiting for approval.", reqWithdraw: "Withdraw request", reqRejected: "Your request was declined.", reqGranted: "Enabled until %s.", reqSignIn: "Sign in so the approval can be assigned to you.", reqDone: "Request sent.", grantedToast: "Project quota enabled.", viaProject: "project quota", adm: "Admin", admTitle: "Project quota requests", admNone: "No open requests.", admModel: "Model (optional)", admNote: "Note to the person (optional)", admGrant: "Enable", admReject: "Decline", admGrants: "Enabled", admRevoke: "Revoke", admRevokeHint: "Takes effect immediately: the service checks access on every request.", admDone: "Saved.", provPick: "Which provider is the key from?", orSignIn: "Or sign in", signInRequired: "Also sign in", optSignIn: "Optional: sign in with an account", welcomeByok: "Next you connect your own API key from an AI provider.", headerConnect: "Connect AI", geminiNote: "In the free tier, Google may use your inputs to improve its products. For confidential content, use a key with billing enabled.", byokLead: "For this you bring your own API key from an AI provider. The provider bills your usage directly.",
      b1t: "Your key", b1: "It stays in this browser and only goes directly to the provider, never to us.",
      b2t: "Your costs", b2: "You only pay what you use with the provider. Gemini offers a limited free tier.",
      b3t: "Effective", b3: "Good suggestions reach the curators with one click.",
      google: "Continue with Google", orMail: "or with an email link",
      mailPh: "name@example.com", sendLink: "Send link",
      fine: "No password needed. For sign-in we only store your email address.",
      localSkip: "Continue without signing in",
      sentTitle: "Check your inbox",
      sentLead: "We sent a sign-in link to %s. Click it – you will land back here, signed in.",
      otherDevice: "Opened the email on another device?",
      pasteLead: "Copy the link from the email and paste it here:",
      pastePh: "https://…", pasteGo: "Sign in",
      resend: "Send again", otherMail: "Use another address", noMail: "Nothing arrived? Check your spam folder too.",
      resent: "Link sent again.",
      confirmTitle: "Almost there",
      confirmLead: "Please confirm the email address the link was sent to.",
      confirmGo: "Confirm",
      welcome: "Welcome, %s!", welcomeAnon: "Welcome!",
      connectLead: "One more step: connect an AI model. Your key stays in this browser.",
      recommended: "Recommended", freeKey: "free tier",
      keyLabel: "API key", keyCreate: "Create a key", show: "Show", hide: "Hide",
      remember: "Remember on this device", connect: "Connect",
      checking: "Checking key…", keyOk: "Connected – %n models available.",
      keyNoList: "Key saved. This provider does not list its models; enter the model ID below.",
      keyBad: "The provider rejected the key.", keyNet: "The provider cannot be reached right now.",
      local: "Local AI CLIs", localFound: "Found on this machine:", useThis: "Use",
      activeModel: "Active model", modelId: "Model ID", providers: "Connected providers",
      addProvider: "Connect another provider", remove: "Remove", signOut: "Sign out", session: "session",
      storeNote: "Keys are kept in this website's browser storage. On shared computers, untick “remember”.",
      viaKey: "own key", viaLocal: "local",
      chipSignIn: "Sign in for AI discussion", chipConnect: "Connect an AI model",
      gateSignIn: "Sign in to discuss with the AI – free, with Google or an email link.",
      gateKey: "The AI discussion needs your own API key, for example from Google AI Studio, Anthropic or OpenAI.",
      gateBtnSignIn: "Sign in", gateBtnKey: "Connect a model",
      errMail: "Please enter a valid email address.",
      errDomain: "This address is not yet enabled for sign-in.",
      errLink: "The link has expired or was already used. Just request a new one.",
      errNet: "No connection. Please try again in a moment.",
      errOff: "This sign-in method is not enabled yet.",
      errGeneric: "That did not work: %s",
      signedIn: "Signed in as %s.", signedOut: "Signed out.",
      issueClip: "The suggestion is long and is on your clipboard – paste it into the GitHub form that just opened.",
      issueOpened: "GitHub form opened. “Submit new issue” sends the suggestion to the curators.",
      pasteHere: "<!-- Paste the content from your clipboard here -->"
    },
    es: {
      signIn: "Iniciar sesión", account: "Cuenta", close: "Cerrar",
      heroTitle: "Debate la especificación con IA",
      heroLead: "Pregunta por relaciones, revisa dependencias y propone mejoras, justo al lado del texto.", reqView: "Ver estado de la solicitud", reqAgain: "Solicitar de nuevo", reqUpdate: "Guardar motivo", reqUpdated: "Motivo guardado.", icoKeyOk: "La clave propia funciona", icoKeyBad: "Clave propia rechazada", icoGiftOpen: "Cuota del proyecto aprobada", icoGiftPending: "Cuota del proyecto solicitada", icoGiftBad: "Cuota del proyecto rechazada o caducada", icoLocalOk: "IA local disponible", icoLocalBad: "No hay IA local disponible", noAccessHint: "Sin acceso a la IA. Configúralo aquí.", answeredBy: "Respuesta de", icoKeyPart: "Algunas claves propias rechazadas", localProbe: "Comprobar en local", localFoundAway: "Servidor local encontrado en %s.", localOpen: "Abrir la página allí", localNotFound: "Ningún servidor local responde en %s.", secByok: "Claves propias (BYOK)", storeLocal: "guardada en el almacenamiento del navegador de este sitio", storeSession: "guardada solo para esta sesión", stNoKeys: "Aún no hay clave propia.", secLocal: "CLI de IA locales (localhost)", localNoServer: "No hay servidor local accesible. Inicia _src/serve.py.", localOnlyLocal: "Solo disponible si la página se ejecuta localmente con _src/serve.py.", back: "Volver", tabStatus: "Estado", tabAdd: "Añadir BYOK", stSources: "Tus accesos de IA para debates", stKeyFailed: "rechazada la última vez", stWorks: "funciona", stSignedVia: "Sesión iniciada con %s", stNoSources: "Aún no hay acceso. Añade tu propia clave o solicita cuota.", stLocalTitle: "IA local", stProjExpired: "La cuota del proyecto caducó el %s", hdrOk: "El acceso a la IA funciona", hdrPartial: "Acceso a la IA disponible en parte", hdrNone: "ningún acceso a la IA funciona", appleSetup: "El inicio de sesión con Apple aún no está configurado.", stProjActive: "activa hasta el %s", stProjNone: "no solicitada", dlgTitle: "Tu acceso a la IA", tabByok: "BYOK", tabQuota: "Solicitar cuota", stDiscuss: "Debates", stBackend: "Acciones de backend", stBackendHint: "generar comentarios, ejecutar prompts", stAccount: "Inicio de sesión", stGithub: "GitHub (curación, comentarios)", stNone: "no conectado", stSignedOut: "sin iniciar sesión", stViaAction: "mediante la GitHub Action del responsable", stGhOn: "token guardado", stGhLater: "se conecta al enviar el paquete de revisión", stProjUntil: "Cuota del proyecto hasta el %s", stProjPending: "Cuota del proyecto solicitada", recheck: "Comprobar", hdrKi: "IA", stViaMail: "enlace por correo", stLocal: "CLI local", apple: "Continuar con Apple", projDenied: "No tienes acceso válido a la cuota del proyecto.", projLabel: "Cuota del proyecto · Nexos", reqExpired: "Tu acceso caducó el %s.", github: "Continuar con GitHub", reqLink: "¿No tienes clave propia? Solicitar cuota del proyecto", reqTitle: "Solicitar cuota del proyecto", reqLead: "¿No tienes clave propia? Pide al responsable que te habilite la cuota del proyecto durante un tiempo. Las solicitudes pasan entonces por el proyecto; tu navegador nunca ve una clave.", reqReason: "¿Para qué la necesitas?", reqReasonPh: "Por ejemplo: reviso los requisitos de COM para nuestra ECU.", reqSend: "Enviar solicitud", reqPending: "Tu solicitud del %s está pendiente de aprobación.", reqWithdraw: "Retirar solicitud", reqRejected: "Tu solicitud fue rechazada.", reqGranted: "Habilitado hasta el %s.", reqSignIn: "Inicia sesión para que la aprobación se te pueda asignar.", reqDone: "Solicitud enviada.", grantedToast: "Cuota del proyecto habilitada.", viaProject: "cuota del proyecto", provPick: "¿De qué proveedor es la clave?", orSignIn: "O inicia sesión", signInRequired: "Inicia sesión también", optSignIn: "Opcional: iniciar sesión con una cuenta", welcomeByok: "Después conectas tu propia clave de API de un proveedor de IA.", headerConnect: "Conectar IA", geminiNote: "En el nivel gratuito, Google puede usar tus entradas para mejorar sus productos. Para contenido confidencial, usa una clave con facturación.", byokLead: "Para ello aportas tu propia clave de API de un proveedor de IA. El proveedor te factura el consumo directamente.",
      b1t: "Tu clave", b1: "Se queda en este navegador y solo va directamente al proveedor, nunca a nosotros.",
      b2t: "Tus costes", b2: "Solo pagas lo que consumes con el proveedor. Gemini ofrece un nivel gratuito limitado.",
      b3t: "Útil", b3: "Las buenas propuestas llegan a los curadores con un clic.",
      google: "Continuar con Google", orMail: "o con un enlace por correo",
      mailPh: "nombre@ejemplo.example", sendLink: "Enviar enlace",
      fine: "Sin contraseña. Para iniciar sesión solo guardamos tu correo electrónico.",
      localSkip: "Continuar sin iniciar sesión",
      sentTitle: "Revisa tu correo", sentLead: "Te hemos enviado un enlace de acceso a %s. Haz clic en él y volverás aquí con la sesión iniciada.",
      otherDevice: "¿Abriste el correo en otro dispositivo?", pasteLead: "Copia el enlace del correo y pégalo aquí:", pastePh: "https://…", pasteGo: "Iniciar sesión",
      resend: "Enviar de nuevo", otherMail: "Usar otra dirección", noMail: "¿No ha llegado nada? Revisa también la carpeta de spam.", resent: "Enlace enviado de nuevo.",
      confirmTitle: "Casi listo", confirmLead: "Confirma la dirección de correo a la que se envió el enlace.", confirmGo: "Confirmar",
      welcome: "¡Bienvenido/a, %s!", welcomeAnon: "¡Bienvenido/a!",
      connectLead: "Un paso más: conecta un modelo de IA. Tu clave se queda en este navegador.",
      recommended: "Recomendado", freeKey: "nivel gratuito", keyLabel: "Clave de API", keyCreate: "Crear una clave", show: "Mostrar", hide: "Ocultar",
      remember: "Recordar en este dispositivo", connect: "Conectar", checking: "Comprobando la clave…", keyOk: "Conectado: %n modelos disponibles.",
      keyNoList: "Clave guardada. Este proveedor no publica su lista de modelos; introduce el ID del modelo abajo.",
      keyBad: "El proveedor rechazó la clave.", keyNet: "No se puede contactar con el proveedor en este momento.",
      local: "CLI de IA locales", localFound: "Encontradas en este equipo:", useThis: "Usar",
      activeModel: "Modelo activo", modelId: "ID del modelo", providers: "Proveedores conectados", addProvider: "Conectar otro proveedor",
      remove: "Quitar", signOut: "Cerrar sesión", session: "sesión",
      storeNote: "Las claves se guardan en el almacenamiento del navegador de este sitio. En equipos compartidos, desmarca «recordar».",
      viaKey: "clave propia", viaLocal: "local",
      chipSignIn: "Inicia sesión para debatir con IA", chipConnect: "Conectar un modelo de IA",
      gateSignIn: "Inicia sesión para debatir con la IA: gratis, con Google o con un enlace por correo.",
      gateKey: "El debate con IA necesita tu propia clave de API, por ejemplo de Google AI Studio, Anthropic u OpenAI.",
      gateBtnSignIn: "Iniciar sesión", gateBtnKey: "Conectar un modelo",
      errMail: "Introduce una dirección de correo válida.", errDomain: "Esta dirección aún no está habilitada para iniciar sesión.",
      errLink: "El enlace ha caducado o ya se usó. Solicita uno nuevo.", errNet: "Sin conexión. Inténtalo de nuevo en un momento.",
      errOff: "Este método de inicio de sesión aún no está activado.", errGeneric: "No ha funcionado: %s",
      signedIn: "Sesión iniciada como %s.", signedOut: "Sesión cerrada.",
      issueClip: "La propuesta es larga y está en el portapapeles: pégala en el formulario de GitHub que se acaba de abrir.",
      issueOpened: "Formulario de GitHub abierto. «Submit new issue» envía la propuesta a los curadores.",
      pasteHere: "<!-- Pega aquí el contenido del portapapeles -->",
      adm: "Administración",
      admAcc1: "Cuenta 1",
      admAcc12: "Cuenta 1 y, si hace falta, cuenta 2",
      admAcc2: "Cuenta 2",
      admBillHint: "Se aplica a partir de la siguiente solicitud (en un máximo de 30 segundos).",
      admBillVia: "El consumo de la cuota del proyecto se carga a",
      admBilling: "Facturación",
      admD1: "1 día",
      admD30: "30 días",
      admD7: "1 semana",
      admD90: "90 días",
      admDone: "Guardado.",
      admDuration: "Habilitar durante",
      admExpired: "caducó el %s",
      admGrant: "Habilitar",
      admGrants: "Acceso habilitado",
      admModel: "Modelo (opcional)",
      admName: "Nombre",
      admNone: "No hay solicitudes pendientes.",
      admNote: "Nota para la persona solicitante (opcional)",
      admOpenai: "Ofrecer modelos de OpenAI",
      admReject: "Rechazar",
      admRevoke: "Revocar",
      admRevokeHint: "Surte efecto de inmediato: el servicio comprueba el permiso en cada solicitud.",
      admSave: "Guardar",
      admTitle: "Solicitudes de cuota del proyecto",
      admUntil: "hasta el %s"
    },
    pt: {
      signIn: "Entrar", account: "Conta", close: "Fechar",
      heroTitle: "Discuta a especificação com IA",
      heroLead: "Pergunte sobre relações, verifique dependências e sugira melhorias, logo ao lado do texto.", reqView: "Ver status da solicitação", reqAgain: "Solicitar novamente", reqUpdate: "Salvar justificativa", reqUpdated: "Justificativa salva.", icoKeyOk: "A chave própria funciona", icoKeyBad: "Chave própria recusada", icoGiftOpen: "Cota do projeto aprovada", icoGiftPending: "Cota do projeto solicitada", icoGiftBad: "Cota do projeto recusada ou expirada", icoLocalOk: "IA local disponível", icoLocalBad: "Nenhuma IA local disponível", noAccessHint: "Sem acesso à IA. Configure aqui.", answeredBy: "Resposta de", icoKeyPart: "Algumas chaves próprias recusadas", localProbe: "Verificar localmente", localFoundAway: "Servidor local encontrado em %s.", localOpen: "Abrir a página lá", localNotFound: "Nenhum servidor local responde em %s.", secByok: "Chaves próprias (BYOK)", storeLocal: "salva no armazenamento do navegador deste site", storeSession: "salva apenas para esta sessão", stNoKeys: "Ainda sem chave própria.", secLocal: "CLIs de IA locais (localhost)", localNoServer: "Nenhum servidor local acessível. Inicie _src/serve.py.", localOnlyLocal: "Disponível só quando a página roda localmente via _src/serve.py.", back: "Voltar", tabStatus: "Status", tabAdd: "Adicionar BYOK", stSources: "Seus acessos de IA para discussões", stKeyFailed: "recusada da última vez", stWorks: "funciona", stSignedVia: "Conectado com %s", stNoSources: "Ainda sem acesso. Adicione sua própria chave ou solicite cota.", stLocalTitle: "IA local", stProjExpired: "A cota do projeto expirou em %s", hdrOk: "O acesso à IA funciona", hdrPartial: "Acesso à IA disponível em parte", hdrNone: "nenhum acesso à IA funcionando", appleSetup: "O login com a Apple ainda não está configurado.", stProjActive: "ativa até %s", stProjNone: "não solicitada", dlgTitle: "Seu acesso à IA", tabByok: "BYOK", tabQuota: "Solicitar cota", stDiscuss: "Discussões", stBackend: "Ações de backend", stBackendHint: "gerar comentários, executar prompts", stAccount: "Login", stGithub: "GitHub (curadoria, feedback)", stNone: "não conectado", stSignedOut: "não conectado", stViaAction: "pela GitHub Action do responsável", stGhOn: "token salvo", stGhLater: "conectado ao enviar o pacote de revisão", stProjUntil: "Cota do projeto até %s", stProjPending: "Cota do projeto solicitada", recheck: "Verificar", hdrKi: "IA", stViaMail: "link por e-mail", stLocal: "CLI local", apple: "Continuar com a Apple", projDenied: "Sem acesso válido à cota do projeto.", projLabel: "Cota do projeto · Nexos", reqExpired: "Seu acesso expirou em %s.", github: "Continuar com o GitHub", reqLink: "Sem chave própria? Solicitar cota do projeto", reqTitle: "Solicitar cota do projeto", reqLead: "Sem chave própria? Peça ao responsável para liberar a cota do projeto para você por um período. As solicitações passam pelo projeto; seu navegador nunca vê uma chave.", reqReason: "Para que você precisa?", reqReasonPh: "Por exemplo: estou revisando os requisitos de COM para a nossa ECU.", reqSend: "Enviar solicitação", reqPending: "Sua solicitação de %s aguarda aprovação.", reqWithdraw: "Retirar solicitação", reqRejected: "Sua solicitação foi recusada.", reqGranted: "Liberado até %s.", reqSignIn: "Entre para que a liberação possa ser atribuída a você.", reqDone: "Solicitação enviada.", grantedToast: "Cota do projeto liberada.", viaProject: "cota do projeto", provPick: "De qual provedor é a chave?", orSignIn: "Ou entre", signInRequired: "Entre também", optSignIn: "Opcional: entrar com uma conta", welcomeByok: "Em seguida você conecta sua própria chave de API de um provedor de IA.", headerConnect: "Conectar IA", geminiNote: "No nível gratuito, o Google pode usar suas entradas para melhorar os produtos dele. Para conteúdo confidencial, use uma chave com faturamento.", byokLead: "Para isso você traz sua própria chave de API de um provedor de IA. O provedor cobra o uso diretamente de você.",
      b1t: "Sua chave", b1: "Ela fica neste navegador e vai apenas diretamente ao provedor, nunca para nós.",
      b2t: "Seus custos", b2: "Você paga só o que usar no provedor. O Gemini oferece um nível gratuito limitado.",
      b3t: "Eficaz", b3: "Boas sugestões chegam aos curadores com um clique.",
      google: "Continuar com o Google", orMail: "ou com um link por e-mail",
      mailPh: "nome@exemplo.example", sendLink: "Enviar link",
      fine: "Sem senha. Para o login guardamos apenas seu endereço de e-mail.",
      localSkip: "Continuar sem login",
      sentTitle: "Confira sua caixa de entrada", sentLead: "Enviamos um link de acesso para %s. Clique nele e você voltará aqui já conectado.",
      otherDevice: "Abriu o e-mail em outro dispositivo?", pasteLead: "Copie o link do e-mail e cole aqui:", pastePh: "https://…", pasteGo: "Entrar",
      resend: "Enviar novamente", otherMail: "Usar outro endereço", noMail: "Nada chegou? Verifique também a pasta de spam.", resent: "Link enviado novamente.",
      confirmTitle: "Quase lá", confirmLead: "Confirme o endereço de e-mail para o qual o link foi enviado.", confirmGo: "Confirmar",
      welcome: "Boas-vindas, %s!", welcomeAnon: "Boas-vindas!",
      connectLead: "Só mais um passo: conecte um modelo de IA. Sua chave fica neste navegador.",
      recommended: "Recomendado", freeKey: "nível gratuito", keyLabel: "Chave de API", keyCreate: "Criar uma chave", show: "Mostrar", hide: "Ocultar",
      remember: "Lembrar neste dispositivo", connect: "Conectar", checking: "Verificando a chave…", keyOk: "Conectado – %n modelos disponíveis.",
      keyNoList: "Chave salva. Este provedor não lista seus modelos; informe o ID do modelo abaixo.",
      keyBad: "O provedor recusou a chave.", keyNet: "O provedor não está acessível no momento.",
      local: "CLIs de IA locais", localFound: "Encontradas nesta máquina:", useThis: "Usar",
      activeModel: "Modelo ativo", modelId: "ID do modelo", providers: "Provedores conectados", addProvider: "Conectar outro provedor",
      remove: "Remover", signOut: "Sair", session: "sessão",
      storeNote: "As chaves ficam no armazenamento do navegador deste site. Em computadores compartilhados, desmarque “lembrar”.",
      viaKey: "chave própria", viaLocal: "local",
      chipSignIn: "Entre para discutir com IA", chipConnect: "Conectar um modelo de IA",
      gateSignIn: "Entre para discutir com a IA – grátis, com Google ou com um link por e-mail.",
      gateKey: "A discussão com IA precisa da sua própria chave de API, por exemplo do Google AI Studio, da Anthropic ou da OpenAI.",
      gateBtnSignIn: "Entrar", gateBtnKey: "Conectar um modelo",
      errMail: "Informe um endereço de e-mail válido.", errDomain: "Este endereço ainda não está liberado para login.",
      errLink: "O link expirou ou já foi usado. Basta pedir um novo.", errNet: "Sem conexão. Tente de novo em instantes.",
      errOff: "Este método de login ainda não está ativado.", errGeneric: "Não funcionou: %s",
      signedIn: "Conectado como %s.", signedOut: "Você saiu.",
      issueClip: "A sugestão é longa e está na área de transferência – cole-a no formulário do GitHub que acabou de abrir.",
      issueOpened: "Formulário do GitHub aberto. “Submit new issue” envia a sugestão aos curadores.",
      pasteHere: "<!-- Cole aqui o conteúdo da área de transferência -->",
      adm: "Administração",
      admAcc1: "Conta 1",
      admAcc12: "Conta 1 e, se necessário, conta 2",
      admAcc2: "Conta 2",
      admBillHint: "Aplica-se a partir da próxima solicitação (em até 30 segundos).",
      admBillVia: "O uso da cota do projeto é cobrado na",
      admBilling: "Cobrança",
      admD1: "1 dia",
      admD30: "30 dias",
      admD7: "1 semana",
      admD90: "90 dias",
      admDone: "Salvo.",
      admDuration: "Conceder acesso por",
      admExpired: "expirou em %s",
      admGrant: "Conceder acesso",
      admGrants: "Acesso concedido",
      admModel: "Modelo (opcional)",
      admName: "Nome",
      admNone: "Não há solicitações pendentes.",
      admNote: "Nota para a pessoa solicitante (opcional)",
      admOpenai: "Oferecer modelos da OpenAI",
      admReject: "Recusar",
      admRevoke: "Revogar acesso",
      admRevokeHint: "Tem efeito imediato: o serviço verifica a permissão a cada solicitação.",
      admSave: "Salvar",
      admTitle: "Solicitações de cota do projeto",
      admUntil: "até %s"
    },
    fr: {
      signIn: "Se connecter", account: "Compte", close: "Fermer",
      heroTitle: "Discutez de la spécification avec l'IA",
      heroLead: "Interrogez les liens, vérifiez les dépendances et proposez des améliorations, juste à côté du texte.", reqView: "Voir l'état de la demande", reqAgain: "Demander à nouveau", reqUpdate: "Enregistrer la justification", reqUpdated: "Justification enregistrée.", icoKeyOk: "La clé personnelle fonctionne", icoKeyBad: "Clé personnelle refusée", icoGiftOpen: "Quota du projet accordé", icoGiftPending: "Quota du projet demandé", icoGiftBad: "Quota du projet refusé ou expiré", icoLocalOk: "IA locale disponible", icoLocalBad: "Aucune IA locale disponible", noAccessHint: "Pas d'accès à l'IA. Configurez-le ici.", answeredBy: "Réponse de", icoKeyPart: "Certaines clés personnelles refusées", localProbe: "Vérifier en local", localFoundAway: "Serveur local trouvé à %s.", localOpen: "Ouvrir la page là-bas", localNotFound: "Aucun serveur local ne répond à %s.", secByok: "Clés personnelles (BYOK)", storeLocal: "enregistrée dans le stockage du navigateur de ce site", storeSession: "enregistrée pour cette session uniquement", stNoKeys: "Pas encore de clé personnelle.", secLocal: "CLI d'IA locales (localhost)", localNoServer: "Aucun serveur local joignable. Lancez _src/serve.py.", localOnlyLocal: "Disponible uniquement si la page tourne en local via _src/serve.py.", back: "Retour", tabStatus: "Statut", tabAdd: "Ajouter BYOK", stSources: "Vos accès IA pour les discussions", stKeyFailed: "refusée la dernière fois", stWorks: "fonctionne", stSignedVia: "Connecté avec %s", stNoSources: "Pas encore d'accès. Ajoutez votre propre clé ou demandez un quota.", stLocalTitle: "IA locale", stProjExpired: "Quota du projet expiré le %s", hdrOk: "L'accès à l'IA fonctionne", hdrPartial: "Accès à l'IA partiellement disponible", hdrNone: "aucun accès à l'IA ne fonctionne", appleSetup: "La connexion avec Apple n'est pas encore configurée.", stProjActive: "actif jusqu'au %s", stProjNone: "non demandé", dlgTitle: "Votre accès à l'IA", tabByok: "BYOK", tabQuota: "Demander un quota", stDiscuss: "Discussions", stBackend: "Actions backend", stBackendHint: "générer des commentaires, exécuter des prompts", stAccount: "Connexion", stGithub: "GitHub (curation, retours)", stNone: "non connecté", stSignedOut: "non connecté", stViaAction: "via la GitHub Action du responsable", stGhOn: "jeton enregistré", stGhLater: "connecté lors de l'envoi du lot de revue", stProjUntil: "Quota du projet jusqu'au %s", stProjPending: "Quota du projet demandé", recheck: "Vérifier", hdrKi: "IA", stViaMail: "lien par e-mail", stLocal: "CLI locale", apple: "Continuer avec Apple", projDenied: "Aucun accès valide au quota du projet.", projLabel: "Quota du projet · Nexos", reqExpired: "Votre accès a expiré le %s.", github: "Continuer avec GitHub", reqLink: "Pas de clé personnelle ? Demander un quota du projet", reqTitle: "Demander un quota du projet", reqLead: "Pas de clé personnelle ? Demandez au responsable de vous ouvrir le quota du projet pour une durée limitée. Les requêtes passent alors par le projet ; votre navigateur ne voit jamais de clé.", reqReason: "Pour quoi en avez-vous besoin ?", reqReasonPh: "Par exemple : je vérifie les exigences COM pour notre calculateur.", reqSend: "Envoyer la demande", reqPending: "Votre demande du %s attend une validation.", reqWithdraw: "Retirer la demande", reqRejected: "Votre demande a été refusée.", reqGranted: "Activé jusqu'au %s.", reqSignIn: "Connectez-vous pour que l'autorisation puisse vous être attribuée.", reqDone: "Demande envoyée.", grantedToast: "Quota du projet activé.", viaProject: "quota du projet", provPick: "De quel fournisseur vient la clé ?", orSignIn: "Ou connectez-vous", signInRequired: "Connectez-vous aussi", optSignIn: "Facultatif : se connecter avec un compte", welcomeByok: "Ensuite, vous connectez votre propre clé d'API d'un fournisseur d'IA.", headerConnect: "Connecter l'IA", geminiNote: "Dans le niveau gratuit, Google peut utiliser vos saisies pour améliorer ses produits. Pour un contenu confidentiel, utilisez une clé avec facturation.", byokLead: "Pour cela, vous apportez votre propre clé d'API d'un fournisseur d'IA. Le fournisseur vous facture directement l'utilisation.",
      b1t: "Votre clé", b1: "Elle reste dans ce navigateur et va uniquement directement au fournisseur, jamais à nous.",
      b2t: "Vos coûts", b2: "Vous ne payez que ce que vous consommez chez le fournisseur. Gemini propose un niveau gratuit limité.",
      b3t: "Efficace", b3: "Les bonnes propositions parviennent aux curateurs en un clic.",
      google: "Continuer avec Google", orMail: "ou avec un lien par e-mail",
      mailPh: "nom@exemple.example", sendLink: "Envoyer le lien",
      fine: "Aucun mot de passe. Pour la connexion, nous n'enregistrons que votre adresse e-mail.",
      localSkip: "Continuer sans connexion",
      sentTitle: "Consultez votre boîte de réception", sentLead: "Nous avons envoyé un lien de connexion à %s. Cliquez dessus : vous reviendrez ici, connecté.",
      otherDevice: "E-mail ouvert sur un autre appareil ?", pasteLead: "Copiez le lien de l'e-mail et collez-le ici :", pastePh: "https://…", pasteGo: "Se connecter",
      resend: "Renvoyer", otherMail: "Utiliser une autre adresse", noMail: "Rien reçu ? Vérifiez aussi le dossier spam.", resent: "Lien renvoyé.",
      confirmTitle: "Presque terminé", confirmLead: "Confirmez l'adresse e-mail à laquelle le lien a été envoyé.", confirmGo: "Confirmer",
      welcome: "Bienvenue, %s !", welcomeAnon: "Bienvenue !",
      connectLead: "Encore une étape : connectez un modèle d'IA. Votre clé reste dans ce navigateur.",
      recommended: "Recommandé", freeKey: "niveau gratuit", keyLabel: "Clé d'API", keyCreate: "Créer une clé", show: "Afficher", hide: "Masquer",
      remember: "Mémoriser sur cet appareil", connect: "Connecter", checking: "Vérification de la clé…", keyOk: "Connecté – %n modèles disponibles.",
      keyNoList: "Clé enregistrée. Ce fournisseur ne liste pas ses modèles ; saisissez l'identifiant du modèle ci-dessous.",
      keyBad: "Le fournisseur a refusé la clé.", keyNet: "Le fournisseur est injoignable pour le moment.",
      local: "CLI d'IA locales", localFound: "Trouvées sur cette machine :", useThis: "Utiliser",
      activeModel: "Modèle actif", modelId: "Identifiant du modèle", providers: "Fournisseurs connectés", addProvider: "Connecter un autre fournisseur",
      remove: "Retirer", signOut: "Se déconnecter", session: "session",
      storeNote: "Les clés sont conservées dans le stockage du navigateur pour ce site. Sur un ordinateur partagé, décochez « mémoriser ».",
      viaKey: "clé personnelle", viaLocal: "local",
      chipSignIn: "Se connecter pour discuter avec l'IA", chipConnect: "Connecter un modèle d'IA",
      gateSignIn: "Connectez-vous pour discuter avec l'IA – gratuit, avec Google ou un lien par e-mail.",
      gateKey: "La discussion avec l'IA nécessite votre propre clé d'API, par exemple de Google AI Studio, Anthropic ou OpenAI.",
      gateBtnSignIn: "Se connecter", gateBtnKey: "Connecter un modèle",
      errMail: "Veuillez saisir une adresse e-mail valide.", errDomain: "Cette adresse n'est pas encore autorisée pour la connexion.",
      errLink: "Le lien a expiré ou a déjà été utilisé. Demandez-en simplement un nouveau.", errNet: "Pas de connexion. Réessayez dans un instant.",
      errOff: "Ce mode de connexion n'est pas encore activé.", errGeneric: "Cela n'a pas fonctionné : %s",
      signedIn: "Connecté en tant que %s.", signedOut: "Déconnecté.",
      issueClip: "La proposition est longue et se trouve dans le presse-papiers – collez-la dans le formulaire GitHub qui vient de s'ouvrir.",
      issueOpened: "Formulaire GitHub ouvert. « Submit new issue » transmet la proposition aux curateurs.",
      pasteHere: "<!-- Collez ici le contenu du presse-papiers -->",
      adm: "Administration",
      admAcc1: "Compte 1",
      admAcc12: "Compte 1, puis compte 2 si nécessaire",
      admAcc2: "Compte 2",
      admBillHint: "S’applique dès la prochaine requête (sous 30 secondes au maximum).",
      admBillVia: "L’utilisation du quota du projet est facturée sur",
      admBilling: "Facturation",
      admD1: "1 jour",
      admD30: "30 jours",
      admD7: "1 semaine",
      admD90: "90 jours",
      admDone: "Enregistré.",
      admDuration: "Autoriser pendant",
      admExpired: "expiré le %s",
      admGrant: "Autoriser",
      admGrants: "Accès autorisés",
      admModel: "Modèle (facultatif)",
      admName: "Nom",
      admNone: "Aucune demande en attente.",
      admNote: "Note à la personne qui a fait la demande (facultative)",
      admOpenai: "Proposer les modèles OpenAI",
      admReject: "Refuser",
      admRevoke: "Révoquer",
      admRevokeHint: "Prend effet immédiatement : le service vérifie l’autorisation à chaque requête.",
      admSave: "Enregistrer",
      admTitle: "Demandes de quota du projet",
      admUntil: "jusqu’au %s"
    },
    ru: {
      signIn: "Войти", account: "Аккаунт", close: "Закрыть",
      heroTitle: "Обсуждайте спецификацию с ИИ",
      heroLead: "Спрашивайте о связях, проверяйте зависимости и предлагайте улучшения прямо рядом с текстом.", reqView: "Статус запроса", reqAgain: "Запросить снова", reqUpdate: "Сохранить обоснование", reqUpdated: "Обоснование сохранено.", icoKeyOk: "Собственный ключ работает", icoKeyBad: "Собственный ключ отклонён", icoGiftOpen: "Квота проекта одобрена", icoGiftPending: "Квота проекта запрошена", icoGiftBad: "Квота проекта отклонена или истекла", icoLocalOk: "Локальный ИИ доступен", icoLocalBad: "Локальный ИИ недоступен", noAccessHint: "Нет доступа к ИИ. Настройте здесь.", answeredBy: "Ответ от", icoKeyPart: "Часть собственных ключей отклонена", localProbe: "Проверить локально", localFoundAway: "Локальный сервер найден: %s.", localOpen: "Открыть страницу там", localNotFound: "По адресу %s локальный сервер не отвечает.", secByok: "Собственные ключи (BYOK)", storeLocal: "хранится в хранилище браузера этого сайта", storeSession: "хранится только для этого сеанса", stNoKeys: "Собственного ключа пока нет.", secLocal: "Локальные CLI для ИИ (localhost)", localNoServer: "Локальный сервер недоступен. Запустите _src/serve.py.", localOnlyLocal: "Доступно, только если страница запущена локально через _src/serve.py.", back: "Назад", tabStatus: "Статус", tabAdd: "Добавить BYOK", stSources: "Ваши доступы к ИИ для обсуждений", stKeyFailed: "в последний раз отклонён", stWorks: "работает", stSignedVia: "Вход через %s", stNoSources: "Доступа пока нет. Добавьте свой ключ или запросите квоту.", stLocalTitle: "Локальный ИИ", stProjExpired: "Квота проекта истекла %s", hdrOk: "Доступ к ИИ работает", hdrPartial: "Доступ к ИИ частично доступен", hdrNone: "нет работающего доступа к ИИ", appleSetup: "Вход через Apple ещё не настроен.", stProjActive: "активна до %s", stProjNone: "не запрошена", dlgTitle: "Ваш доступ к ИИ", tabByok: "BYOK", tabQuota: "Запросить квоту", stDiscuss: "Обсуждения", stBackend: "Действия на сервере", stBackendHint: "генерация комментариев, запуск промптов", stAccount: "Вход", stGithub: "GitHub (курирование, отзывы)", stNone: "не подключено", stSignedOut: "вход не выполнен", stViaAction: "через GitHub Action владельца", stGhOn: "токен сохранён", stGhLater: "подключается при отправке пакета проверок", stProjUntil: "Квота проекта до %s", stProjPending: "Квота проекта запрошена", recheck: "Проверить", hdrKi: "ИИ", stViaMail: "ссылка по почте", stLocal: "локальный CLI", apple: "Продолжить с Apple", projDenied: "Нет действующего доступа к квоте проекта.", projLabel: "Квота проекта · Nexos", reqExpired: "Ваш доступ истёк %s.", github: "Продолжить с GitHub", reqLink: "Нет своего ключа? Запросить квоту проекта", reqTitle: "Запросить квоту проекта", reqLead: "Нет своего ключа? Попросите владельца открыть вам квоту проекта на определённое время. Запросы будут идти через проект; ваш браузер не увидит ключа.", reqReason: "Для чего он вам нужен?", reqReasonPh: "Например: я проверяю требования COM для нашего ЭБУ.", reqSend: "Отправить запрос", reqPending: "Ваш запрос от %s ожидает одобрения.", reqWithdraw: "Отозвать запрос", reqRejected: "Ваш запрос отклонён.", reqGranted: "Доступ открыт до %s.", reqSignIn: "Войдите, чтобы одобрение можно было закрепить за вами.", reqDone: "Запрос отправлен.", grantedToast: "Квота проекта включена.", viaProject: "квота проекта", provPick: "От какого провайдера ключ?", orSignIn: "Или войдите", signInRequired: "Также войдите", optSignIn: "Необязательно: войти с аккаунтом", welcomeByok: "Затем вы подключите собственный API-ключ провайдера ИИ.", headerConnect: "Подключить ИИ", geminiNote: "На бесплатном уровне Google может использовать ваши запросы для улучшения своих продуктов. Для конфиденциального содержимого используйте ключ с оплатой.", byokLead: "Для этого нужен собственный API-ключ провайдера ИИ. Провайдер выставляет счёт за использование напрямую вам.",
      b1t: "Ваш ключ", b1: "Он остаётся в этом браузере и отправляется только напрямую провайдеру, но никогда нам.",
      b2t: "Ваши расходы", b2: "Вы платите только за то, что используете у провайдера. У Gemini есть ограниченный бесплатный уровень.",
      b3t: "Результативно", b3: "Хорошие предложения попадают к кураторам одним щелчком.",
      google: "Продолжить с Google", orMail: "или по ссылке из письма",
      mailPh: "name@example.com", sendLink: "Отправить ссылку",
      fine: "Пароль не нужен. Для входа мы храним только ваш адрес электронной почты.",
      localSkip: "Продолжить без входа",
      sentTitle: "Проверьте почту", sentLead: "Мы отправили ссылку для входа на %s. Перейдите по ней — вы вернётесь сюда уже авторизованными.",
      otherDevice: "Открыли письмо на другом устройстве?", pasteLead: "Скопируйте ссылку из письма и вставьте её сюда:", pastePh: "https://…", pasteGo: "Войти",
      resend: "Отправить снова", otherMail: "Другой адрес", noMail: "Письмо не пришло? Проверьте папку «Спам».", resent: "Ссылка отправлена повторно.",
      confirmTitle: "Почти готово", confirmLead: "Подтвердите адрес, на который была отправлена ссылка.", confirmGo: "Подтвердить",
      welcome: "Добро пожаловать, %s!", welcomeAnon: "Добро пожаловать!",
      connectLead: "Ещё один шаг: подключите модель ИИ. Ключ остаётся в этом браузере.",
      recommended: "Рекомендуется", freeKey: "бесплатный уровень", keyLabel: "API-ключ", keyCreate: "Создать ключ", show: "Показать", hide: "Скрыть",
      remember: "Запомнить на этом устройстве", connect: "Подключить", checking: "Проверка ключа…", keyOk: "Подключено — доступно моделей: %n.",
      keyNoList: "Ключ сохранён. Этот провайдер не выдаёт список моделей; укажите ID модели ниже.",
      keyBad: "Провайдер отклонил ключ.", keyNet: "Провайдер сейчас недоступен.",
      local: "Локальные CLI для ИИ", localFound: "Найдено на этом компьютере:", useThis: "Использовать",
      activeModel: "Активная модель", modelId: "ID модели", providers: "Подключённые провайдеры", addProvider: "Подключить другого провайдера",
      remove: "Удалить", signOut: "Выйти", session: "сеанс",
      storeNote: "Ключи хранятся в хранилище браузера этого сайта. На общих компьютерах снимите отметку «запомнить».",
      viaKey: "свой ключ", viaLocal: "локально",
      chipSignIn: "Войдите для обсуждения с ИИ", chipConnect: "Подключить модель ИИ",
      gateSignIn: "Войдите, чтобы обсуждать с ИИ, — бесплатно, через Google или по ссылке из письма.",
      gateKey: "Для обсуждения с ИИ нужен собственный API-ключ, например от Google AI Studio, Anthropic или OpenAI.",
      gateBtnSignIn: "Войти", gateBtnKey: "Подключить модель",
      errMail: "Введите корректный адрес электронной почты.", errDomain: "Этот адрес пока не разрешён для входа.",
      errLink: "Ссылка устарела или уже использована. Просто запросите новую.", errNet: "Нет соединения. Попробуйте чуть позже.",
      errOff: "Этот способ входа ещё не включён.", errGeneric: "Не получилось: %s",
      signedIn: "Вы вошли как %s.", signedOut: "Вы вышли.",
      issueClip: "Предложение длинное и скопировано в буфер обмена — вставьте его в открывшуюся форму GitHub.",
      issueOpened: "Форма GitHub открыта. Кнопка «Submit new issue» отправит предложение кураторам.",
      pasteHere: "<!-- Вставьте сюда содержимое буфера обмена -->",
      adm: "Администрирование",
      admAcc1: "Аккаунт 1",
      admAcc12: "Аккаунт 1, при необходимости — аккаунт 2",
      admAcc2: "Аккаунт 2",
      admBillHint: "Применяется со следующего запроса (не позднее чем через 30 секунд).",
      admBillVia: "Использование квоты проекта оплачивается через",
      admBilling: "Оплата",
      admD1: "1 день",
      admD30: "30 дней",
      admD7: "1 неделя",
      admD90: "90 дней",
      admDone: "Сохранено.",
      admDuration: "Предоставить доступ на",
      admExpired: "истёк %s",
      admGrant: "Предоставить доступ",
      admGrants: "Доступ предоставлен",
      admModel: "Модель (необязательно)",
      admName: "Имя",
      admNone: "Нет заявок на рассмотрении.",
      admNote: "Примечание для заявителя (необязательно)",
      admOpenai: "Предлагать модели OpenAI",
      admReject: "Отклонить",
      admRevoke: "Отозвать доступ",
      admRevokeHint: "Вступает в силу сразу: сервис проверяет разрешение при каждом запросе.",
      admSave: "Сохранить",
      admTitle: "Заявки на квоту проекта",
      admUntil: "до %s"
    },
    ar: {
      signIn: "تسجيل الدخول", account: "الحساب", close: "إغلاق",
      heroTitle: "ناقش المواصفة مع الذكاء الاصطناعي",
      heroLead: "اسأل عن العلاقات، وتحقّق من التبعيات، واقترح تحسينات مباشرة بجوار النص.", reqView: "عرض حالة الطلب", reqAgain: "الطلب مجددًا", reqUpdate: "حفظ التبرير", reqUpdated: "حُفظ التبرير.", icoKeyOk: "المفتاح الخاص يعمل", icoKeyBad: "رُفض المفتاح الخاص", icoGiftOpen: "تمت الموافقة على حصة المشروع", icoGiftPending: "طُلبت حصة المشروع", icoGiftBad: "رُفضت حصة المشروع أو انتهت", icoLocalOk: "ذكاء اصطناعي محلي متاح", icoLocalBad: "لا يتوفر ذكاء اصطناعي محلي", noAccessHint: "لا يوجد وصول إلى الذكاء الاصطناعي. أعدّه هنا.", answeredBy: "إجابة من", icoKeyPart: "رُفض بعض المفاتيح الخاصة", localProbe: "تحقق محليًا", localFoundAway: "عُثر على خادم محلي في %s.", localOpen: "افتح الصفحة هناك", localNotFound: "لا يستجيب أي خادم محلي على %s.", secByok: "مفاتيح خاصة (BYOK)", storeLocal: "محفوظ في تخزين المتصفح لهذا الموقع", storeSession: "محفوظ لهذه الجلسة فقط", stNoKeys: "لا يوجد مفتاح خاص بعد.", secLocal: "أدوات CLI محلية للذكاء الاصطناعي (localhost)", localNoServer: "لا يوجد خادم محلي متاح. شغّل _src/serve.py.", localOnlyLocal: "متاح فقط عند تشغيل الصفحة محليًا عبر _src/serve.py.", back: "رجوع", tabStatus: "الحالة", tabAdd: "إضافة BYOK", stSources: "وصولك إلى الذكاء الاصطناعي للمناقشات", stKeyFailed: "رُفض آخر مرة", stWorks: "يعمل", stSignedVia: "تم تسجيل الدخول عبر %s", stNoSources: "لا يوجد وصول بعد. أضف مفتاحك الخاص أو اطلب حصة.", stLocalTitle: "ذكاء اصطناعي محلي", stProjExpired: "انتهت حصة المشروع في %s", hdrOk: "الوصول إلى الذكاء الاصطناعي يعمل", hdrPartial: "الوصول إلى الذكاء الاصطناعي متاح جزئيًا", hdrNone: "لا يوجد وصول عامل إلى الذكاء الاصطناعي", appleSetup: "تسجيل الدخول عبر Apple غير مُعدّ بعد.", stProjActive: "نشطة حتى %s", stProjNone: "لم تُطلب", dlgTitle: "وصولك إلى الذكاء الاصطناعي", tabByok: "BYOK", tabQuota: "طلب حصة", stDiscuss: "المناقشات", stBackend: "إجراءات الخادم", stBackendHint: "توليد التعليقات وتشغيل الأوامر", stAccount: "تسجيل الدخول", stGithub: "GitHub (التنسيق والملاحظات)", stNone: "غير متصل", stSignedOut: "لم يتم تسجيل الدخول", stViaAction: "عبر GitHub Action الخاص بالمسؤول", stGhOn: "الرمز محفوظ", stGhLater: "يُربط عند إرسال حزمة المراجعة", stProjUntil: "حصة المشروع حتى %s", stProjPending: "طُلبت حصة المشروع", recheck: "تحقق", hdrKi: "ذكاء اصطناعي", stViaMail: "رابط بالبريد", stLocal: "CLI محلي", apple: "المتابعة باستخدام Apple", projDenied: "لا يوجد وصول صالح إلى حصة المشروع.", projLabel: "حصة المشروع · Nexos", reqExpired: "انتهت صلاحية وصولك في %s.", github: "المتابعة باستخدام GitHub", reqLink: "ليس لديك مفتاح خاص؟ اطلب حصة من المشروع", reqTitle: "طلب حصة من المشروع", reqLead: "ليس لديك مفتاح خاص؟ اطلب من المسؤول تفعيل حصة المشروع لك لفترة محددة. تمر الطلبات عندها عبر المشروع، ولا يرى متصفحك أي مفتاح.", reqReason: "لماذا تحتاج إليها؟", reqReasonPh: "مثال: أراجع متطلبات COM لوحدة التحكم لدينا.", reqSend: "إرسال الطلب", reqPending: "طلبك بتاريخ %s بانتظار الموافقة.", reqWithdraw: "سحب الطلب", reqRejected: "رُفض طلبك.", reqGranted: "مفعّل حتى %s.", reqSignIn: "سجّل الدخول ليمكن ربط الموافقة بك.", reqDone: "أُرسل الطلب.", grantedToast: "فُعّلت حصة المشروع.", viaProject: "حصة المشروع", provPick: "من أي مزوّد هذا المفتاح؟", orSignIn: "أو سجّل الدخول", signInRequired: "سجّل الدخول أيضًا", optSignIn: "اختياري: تسجيل الدخول بحساب", welcomeByok: "بعد ذلك تربط مفتاح API الخاص بك من مزوّد ذكاء اصطناعي.", headerConnect: "ربط الذكاء الاصطناعي", geminiNote: "في المستوى المجاني يجوز لـ Google استخدام مدخلاتك لتحسين منتجاتها. للمحتوى السري استخدم مفتاحًا مع تفعيل الفوترة.", byokLead: "لذلك تحتاج إلى مفتاح API خاص بك من مزوّد ذكاء اصطناعي. يحاسبك المزوّد على الاستخدام مباشرة.",
      b1t: "مفتاحك", b1: "يبقى في هذا المتصفح ولا يُرسل إلا مباشرة إلى المزوّد، وليس إلينا أبدًا.",
      b2t: "تكاليفك", b2: "تدفع فقط مقابل ما تستخدمه لدى المزوّد. يوفّر Gemini مستوى مجانيًا محدودًا.",
      b3t: "فعّال", b3: "تصل الاقتراحات الجيدة إلى المنسقين بنقرة واحدة.",
      google: "المتابعة باستخدام Google", orMail: "أو برابط عبر البريد الإلكتروني",
      mailPh: "name@example.com", sendLink: "إرسال الرابط",
      fine: "لا حاجة لكلمة مرور. لتسجيل الدخول نحفظ عنوان بريدك الإلكتروني فقط.",
      localSkip: "المتابعة دون تسجيل الدخول",
      sentTitle: "تفقّد بريدك الوارد", sentLead: "أرسلنا رابط تسجيل الدخول إلى %s. انقر عليه لتعود إلى هنا وقد سجّلت الدخول.",
      otherDevice: "فتحت الرسالة على جهاز آخر؟", pasteLead: "انسخ الرابط من الرسالة والصقه هنا:", pastePh: "https://…", pasteGo: "تسجيل الدخول",
      resend: "إعادة الإرسال", otherMail: "استخدام عنوان آخر", noMail: "لم يصلك شيء؟ تحقّق أيضًا من مجلد الرسائل غير المرغوب فيها.", resent: "أُعيد إرسال الرابط.",
      confirmTitle: "أوشكت على الانتهاء", confirmLead: "يُرجى تأكيد عنوان البريد الذي أُرسل إليه الرابط.", confirmGo: "تأكيد",
      welcome: "مرحبًا، %s!", welcomeAnon: "مرحبًا!",
      connectLead: "خطوة أخيرة: اربط نموذج ذكاء اصطناعي. يبقى مفتاحك في هذا المتصفح.",
      recommended: "موصى به", freeKey: "مستوى مجاني", keyLabel: "مفتاح API", keyCreate: "إنشاء مفتاح", show: "إظهار", hide: "إخفاء",
      remember: "التذكّر على هذا الجهاز", connect: "ربط", checking: "جارٍ التحقق من المفتاح…", keyOk: "تم الربط – عدد النماذج المتاحة: %n.",
      keyNoList: "حُفظ المفتاح. هذا المزوّد لا يعرض قائمة نماذجه؛ أدخل معرّف النموذج أدناه.",
      keyBad: "رفض المزوّد المفتاح.", keyNet: "تعذّر الوصول إلى المزوّد حاليًا.",
      local: "أدوات CLI محلية للذكاء الاصطناعي", localFound: "وُجدت على هذا الجهاز:", useThis: "استخدام",
      activeModel: "النموذج النشط", modelId: "معرّف النموذج", providers: "المزوّدون المرتبطون", addProvider: "ربط مزوّد آخر",
      remove: "إزالة", signOut: "تسجيل الخروج", session: "الجلسة",
      storeNote: "تُحفظ المفاتيح في تخزين المتصفح لهذا الموقع. على الأجهزة المشتركة ألغِ تحديد «التذكّر».",
      viaKey: "مفتاح خاص", viaLocal: "محلي",
      chipSignIn: "سجّل الدخول لمناقشة الذكاء الاصطناعي", chipConnect: "ربط نموذج ذكاء اصطناعي",
      gateSignIn: "سجّل الدخول لتناقش مع الذكاء الاصطناعي – مجانًا، عبر Google أو برابط في البريد.",
      gateKey: "تحتاج مناقشة الذكاء الاصطناعي إلى مفتاح API خاص بك، مثلًا من Google AI Studio أو Anthropic أو OpenAI.",
      gateBtnSignIn: "تسجيل الدخول", gateBtnKey: "ربط نموذج",
      errMail: "يُرجى إدخال عنوان بريد إلكتروني صالح.", errDomain: "هذا العنوان غير مفعّل بعد لتسجيل الدخول.",
      errLink: "انتهت صلاحية الرابط أو استُخدم من قبل. اطلب رابطًا جديدًا.", errNet: "لا يوجد اتصال. حاول مرة أخرى بعد قليل.",
      errOff: "طريقة تسجيل الدخول هذه غير مفعّلة بعد.", errGeneric: "لم ينجح ذلك: %s",
      signedIn: "سجّلت الدخول باسم %s.", signedOut: "تم تسجيل الخروج.",
      issueClip: "الاقتراح طويل وهو في الحافظة – الصقه في نموذج GitHub الذي فُتح للتو.",
      issueOpened: "فُتح نموذج GitHub. زر «Submit new issue» يرسل الاقتراح إلى المنسقين.",
      pasteHere: "<!-- الصق محتوى الحافظة هنا -->",
      adm: "الإدارة",
      admAcc1: "الحساب 1",
      admAcc12: "الحساب 1، والحساب 2 عند الحاجة",
      admAcc2: "الحساب 2",
      admBillHint: "يسري من الطلب التالي (خلال 30 ثانية على الأكثر).",
      admBillVia: "تُحتسب حصة المشروع على",
      admBilling: "الفوترة",
      admD1: "يوم واحد",
      admD30: "30 يومًا",
      admD7: "أسبوع واحد",
      admD90: "90 يومًا",
      admDone: "تم الحفظ.",
      admDuration: "مدة منح الوصول",
      admExpired: "انتهى في %s",
      admGrant: "منح الوصول",
      admGrants: "الوصول ممنوح",
      admModel: "النموذج (اختياري)",
      admName: "الاسم",
      admNone: "لا توجد طلبات معلقة.",
      admNote: "ملاحظة لمقدم الطلب (اختيارية)",
      admOpenai: "إتاحة نماذج OpenAI",
      admReject: "رفض",
      admRevoke: "سحب الوصول",
      admRevokeHint: "يسري فورًا: تتحقق الخدمة من الإذن عند كل طلب.",
      admSave: "حفظ",
      admTitle: "طلبات حصة المشروع",
      admUntil: "حتى %s"
    },
    hi: {
      signIn: "साइन इन करें", account: "खाता", close: "बंद करें",
      heroTitle: "एआई के साथ स्पेसिफ़िकेशन पर चर्चा करें",
      heroLead: "संबंधों के बारे में पूछें, निर्भरताएँ जाँचें और सुधार सुझाएँ – सीधे टेक्स्ट के बगल में।", reqView: "अनुरोध स्थिति देखें", reqAgain: "फिर से अनुरोध करें", reqUpdate: "औचित्य सहेजें", reqUpdated: "औचित्य सहेजा गया।", icoKeyOk: "अपनी कुंजी काम करती है", icoKeyBad: "अपनी कुंजी अस्वीकृत", icoGiftOpen: "प्रोजेक्ट कोटा स्वीकृत", icoGiftPending: "प्रोजेक्ट कोटा माँगा गया", icoGiftBad: "प्रोजेक्ट कोटा अस्वीकृत या समाप्त", icoLocalOk: "स्थानीय एआई उपलब्ध", icoLocalBad: "कोई स्थानीय एआई उपलब्ध नहीं", noAccessHint: "कोई एआई पहुँच नहीं। यहाँ सेट करें।", answeredBy: "उत्तर स्रोत", icoKeyPart: "कुछ अपनी कुंजियाँ अस्वीकृत", localProbe: "स्थानीय रूप से जाँचें", localFoundAway: "%s पर स्थानीय सर्वर मिला।", localOpen: "पेज वहाँ खोलें", localNotFound: "%s पर कोई स्थानीय सर्वर जवाब नहीं देता।", secByok: "अपनी कुंजियाँ (BYOK)", storeLocal: "इस वेबसाइट के ब्राउज़र स्टोरेज में सहेजी गई", storeSession: "केवल इस सत्र के लिए सहेजी गई", stNoKeys: "अभी कोई अपनी कुंजी नहीं।", secLocal: "स्थानीय एआई CLI (localhost)", localNoServer: "कोई स्थानीय सर्वर उपलब्ध नहीं। _src/serve.py चलाएँ।", localOnlyLocal: "केवल तब उपलब्ध जब पेज _src/serve.py से स्थानीय रूप से चले।", back: "वापस", tabStatus: "स्थिति", tabAdd: "BYOK जोड़ें", stSources: "चर्चाओं के लिए आपकी एआई पहुँच", stKeyFailed: "पिछली बार अस्वीकृत", stWorks: "काम करता है", stSignedVia: "%s से साइन इन", stNoSources: "अभी कोई पहुँच नहीं। अपनी कुंजी जोड़ें या कोटा माँगें।", stLocalTitle: "स्थानीय एआई", stProjExpired: "प्रोजेक्ट कोटा %s को समाप्त हुआ", hdrOk: "एआई पहुँच काम कर रही है", hdrPartial: "एआई पहुँच आंशिक रूप से उपलब्ध", hdrNone: "कोई काम करती एआई पहुँच नहीं", appleSetup: "Apple से साइन-इन अभी सेट नहीं है।", stProjActive: "%s तक सक्रिय", stProjNone: "माँगा नहीं गया", dlgTitle: "आपकी एआई पहुँच", tabByok: "BYOK", tabQuota: "कोटा माँगें", stDiscuss: "चर्चाएँ", stBackend: "बैकएंड क्रियाएँ", stBackendHint: "टिप्पणियाँ बनाना, प्रॉम्प्ट चलाना", stAccount: "साइन-इन", stGithub: "GitHub (क्यूरेशन, फ़ीडबैक)", stNone: "जुड़ा नहीं", stSignedOut: "साइन इन नहीं", stViaAction: "संचालक के GitHub Action के ज़रिए", stGhOn: "टोकन सहेजा गया", stGhLater: "समीक्षा पैकेज भेजते समय जुड़ता है", stProjUntil: "%s तक प्रोजेक्ट कोटा", stProjPending: "प्रोजेक्ट कोटा माँगा गया", recheck: "जाँचें", hdrKi: "एआई", stViaMail: "ईमेल लिंक", stLocal: "स्थानीय CLI", apple: "Apple के साथ जारी रखें", projDenied: "प्रोजेक्ट कोटा की कोई मान्य पहुँच नहीं है।", projLabel: "प्रोजेक्ट कोटा · Nexos", reqExpired: "आपकी पहुँच %s को समाप्त हो गई।", github: "GitHub के साथ जारी रखें", reqLink: "अपनी कुंजी नहीं है? प्रोजेक्ट कोटा माँगें", reqTitle: "प्रोजेक्ट कोटा माँगें", reqLead: "अपनी कुंजी नहीं है? संचालक से कहें कि वे आपको कुछ समय के लिए प्रोजेक्ट कोटा दें। अनुरोध तब प्रोजेक्ट के ज़रिए चलते हैं; आपके ब्राउज़र को कोई कुंजी नहीं दिखती।", reqReason: "आपको इसकी ज़रूरत किसलिए है?", reqReasonPh: "उदाहरण: मैं हमारे ECU के लिए COM आवश्यकताएँ जाँच रहा/रही हूँ।", reqSend: "अनुरोध भेजें", reqPending: "%s का आपका अनुरोध मंज़ूरी की प्रतीक्षा में है।", reqWithdraw: "अनुरोध वापस लें", reqRejected: "आपका अनुरोध अस्वीकार कर दिया गया।", reqGranted: "%s तक सक्रिय।", reqSignIn: "साइन इन करें ताकि मंज़ूरी आपसे जोड़ी जा सके।", reqDone: "अनुरोध भेजा गया।", grantedToast: "प्रोजेक्ट कोटा सक्रिय हुआ।", viaProject: "प्रोजेक्ट कोटा", provPick: "यह कुंजी किस प्रदाता की है?", orSignIn: "या साइन इन करें", signInRequired: "साथ में साइन इन भी करें", optSignIn: "वैकल्पिक: खाते से साइन इन करें", welcomeByok: "इसके बाद आप किसी एआई प्रदाता की अपनी API कुंजी जोड़ते हैं।", headerConnect: "एआई जोड़ें", geminiNote: "मुफ़्त स्तर में Google आपके इनपुट का उपयोग अपने उत्पाद सुधारने के लिए कर सकता है। गोपनीय सामग्री के लिए बिलिंग वाली कुंजी इस्तेमाल करें।", byokLead: "इसके लिए आप किसी एआई प्रदाता की अपनी API कुंजी लाते हैं। प्रदाता उपयोग का बिल सीधे आपको देता है।",
      b1t: "आपकी कुंजी", b1: "यह इसी ब्राउज़र में रहती है और केवल सीधे प्रदाता तक जाती है, हम तक कभी नहीं।",
      b2t: "आपकी लागत", b2: "आप केवल उतना भुगतान करते हैं जितना प्रदाता के पास उपयोग करते हैं। Gemini सीमित मुफ़्त स्तर देता है।",
      b3t: "असरदार", b3: "अच्छे सुझाव एक क्लिक में क्यूरेटरों तक पहुँचते हैं।",
      google: "Google के साथ जारी रखें", orMail: "या ईमेल लिंक से",
      mailPh: "name@example.com", sendLink: "लिंक भेजें",
      fine: "पासवर्ड की ज़रूरत नहीं। साइन-इन के लिए हम केवल आपका ईमेल पता सहेजते हैं।",
      localSkip: "बिना साइन इन किए जारी रखें",
      sentTitle: "अपना इनबॉक्स देखें", sentLead: "हमने %s पर साइन-इन लिंक भेजा है। उस पर क्लिक करें – आप साइन इन होकर यहीं लौट आएँगे।",
      otherDevice: "ईमेल किसी दूसरे डिवाइस पर खोला?", pasteLead: "ईमेल से लिंक कॉपी करके यहाँ पेस्ट करें:", pastePh: "https://…", pasteGo: "साइन इन करें",
      resend: "फिर से भेजें", otherMail: "दूसरा पता इस्तेमाल करें", noMail: "कुछ नहीं आया? स्पैम फ़ोल्डर भी देखें।", resent: "लिंक फिर से भेजा गया।",
      confirmTitle: "बस हो गया", confirmLead: "कृपया वह ईमेल पता पुष्टि करें जिस पर लिंक भेजा गया था।", confirmGo: "पुष्टि करें",
      welcome: "स्वागत है, %s!", welcomeAnon: "स्वागत है!",
      connectLead: "एक और क़दम: कोई एआई मॉडल जोड़ें। आपकी कुंजी इसी ब्राउज़र में रहती है।",
      recommended: "अनुशंसित", freeKey: "मुफ़्त स्तर", keyLabel: "API कुंजी", keyCreate: "कुंजी बनाएँ", show: "दिखाएँ", hide: "छिपाएँ",
      remember: "इस डिवाइस पर याद रखें", connect: "जोड़ें", checking: "कुंजी जाँची जा रही है…", keyOk: "जुड़ गया – %n मॉडल उपलब्ध।",
      keyNoList: "कुंजी सहेजी गई। यह प्रदाता अपने मॉडलों की सूची नहीं देता; नीचे मॉडल ID डालें।",
      keyBad: "प्रदाता ने कुंजी अस्वीकार कर दी।", keyNet: "प्रदाता अभी उपलब्ध नहीं है।",
      local: "स्थानीय एआई CLI", localFound: "इस मशीन पर मिले:", useThis: "इस्तेमाल करें",
      activeModel: "सक्रिय मॉडल", modelId: "मॉडल ID", providers: "जुड़े प्रदाता", addProvider: "दूसरा प्रदाता जोड़ें",
      remove: "हटाएँ", signOut: "साइन आउट करें", session: "सत्र",
      storeNote: "कुंजियाँ इस वेबसाइट के ब्राउज़र स्टोरेज में रहती हैं। साझा कंप्यूटरों पर “याद रखें” हटा दें।",
      viaKey: "अपनी कुंजी", viaLocal: "स्थानीय",
      chipSignIn: "एआई चर्चा के लिए साइन इन करें", chipConnect: "एआई मॉडल जोड़ें",
      gateSignIn: "एआई से चर्चा करने के लिए साइन इन करें – मुफ़्त, Google या ईमेल लिंक से।",
      gateKey: "एआई चर्चा के लिए आपकी अपनी API कुंजी चाहिए, जैसे Google AI Studio, Anthropic या OpenAI से।",
      gateBtnSignIn: "साइन इन करें", gateBtnKey: "मॉडल जोड़ें",
      errMail: "कृपया एक मान्य ईमेल पता दर्ज करें।", errDomain: "यह पता अभी साइन-इन के लिए सक्षम नहीं है।",
      errLink: "लिंक की अवधि समाप्त हो गई या वह पहले ही इस्तेमाल हो चुका है। बस नया लिंक माँगें।", errNet: "कनेक्शन नहीं है। थोड़ी देर में फिर कोशिश करें।",
      errOff: "यह साइन-इन तरीका अभी सक्रिय नहीं है।", errGeneric: "यह नहीं हो पाया: %s",
      signedIn: "%s के रूप में साइन इन।", signedOut: "साइन आउट हो गए।",
      issueClip: "सुझाव लंबा है और क्लिपबोर्ड में है – इसे अभी खुले GitHub फ़ॉर्म में पेस्ट करें।",
      issueOpened: "GitHub फ़ॉर्म खुल गया। “Submit new issue” सुझाव क्यूरेटरों को भेजता है।",
      pasteHere: "<!-- क्लिपबोर्ड की सामग्री यहाँ पेस्ट करें -->",
      adm: "प्रशासन",
      admAcc1: "खाता 1",
      admAcc12: "खाता 1, ज़रूरत पड़ने पर खाता 2",
      admAcc2: "खाता 2",
      admBillHint: "अगले अनुरोध से लागू होगा (अधिकतम 30 सेकंड में)।",
      admBillVia: "प्रोजेक्ट कोटे का खर्च इस खाते से लिया जाता है",
      admBilling: "बिलिंग",
      admD1: "1 दिन",
      admD30: "30 दिन",
      admD7: "1 सप्ताह",
      admD90: "90 दिन",
      admDone: "सहेज लिया गया।",
      admDuration: "इस अवधि के लिए पहुँच दें",
      admExpired: "%s को समाप्त",
      admGrant: "पहुँच दें",
      admGrants: "पहुँच दी गई",
      admModel: "मॉडल (वैकल्पिक)",
      admName: "नाम",
      admNone: "कोई अनुरोध लंबित नहीं है।",
      admNote: "अनुरोधकर्ता के लिए टिप्पणी (वैकल्पिक)",
      admOpenai: "OpenAI के मॉडल उपलब्ध कराएँ",
      admReject: "अस्वीकार करें",
      admRevoke: "पहुँच वापस लें",
      admRevokeHint: "तुरंत लागू होता है: सेवा हर अनुरोध पर अनुमति जाँचती है।",
      admSave: "सहेजें",
      admTitle: "प्रोजेक्ट कोटे के अनुरोध",
      admUntil: "%s तक"
    },
    ko: {
      signIn: "로그인", account: "계정", close: "닫기",
      heroTitle: "AI와 함께 사양을 토론하세요",
      heroLead: "관계를 묻고, 의존성을 확인하고, 개선안을 제안하세요. 텍스트 바로 옆에서 할 수 있습니다.", reqView: "요청 상태 보기", reqAgain: "다시 요청", reqUpdate: "사유 저장", reqUpdated: "사유를 저장했습니다.", icoKeyOk: "본인 키 작동", icoKeyBad: "본인 키 거부됨", icoGiftOpen: "프로젝트 할당량 승인됨", icoGiftPending: "프로젝트 할당량 요청됨", icoGiftBad: "프로젝트 할당량 거절 또는 만료", icoLocalOk: "로컬 AI 사용 가능", icoLocalBad: "사용 가능한 로컬 AI 없음", noAccessHint: "AI 접근이 없습니다. 여기서 설정하세요.", answeredBy: "응답 출처", icoKeyPart: "일부 본인 키 거부됨", localProbe: "로컬 확인", localFoundAway: "%s에서 로컬 서버를 찾았습니다.", localOpen: "그곳에서 페이지 열기", localNotFound: "%s에서 응답하는 로컬 서버가 없습니다.", secByok: "본인 키 (BYOK)", storeLocal: "이 웹사이트의 브라우저 저장소에 저장됨", storeSession: "이 세션에만 저장됨", stNoKeys: "아직 본인 키가 없습니다.", secLocal: "로컬 AI CLI (localhost)", localNoServer: "로컬 서버에 연결할 수 없습니다. _src/serve.py를 실행하세요.", localOnlyLocal: "페이지를 _src/serve.py로 로컬 실행할 때만 사용할 수 있습니다.", back: "뒤로", tabStatus: "상태", tabAdd: "BYOK 추가", stSources: "토론용 AI 접근", stKeyFailed: "최근 거부됨", stWorks: "작동함", stSignedVia: "%s(으)로 로그인됨", stNoSources: "아직 접근 권한이 없습니다. 본인 키를 추가하거나 할당량을 요청하세요.", stLocalTitle: "로컬 AI", stProjExpired: "프로젝트 할당량이 %s에 만료됨", hdrOk: "AI 접근이 작동합니다", hdrPartial: "AI 접근이 일부만 가능합니다", hdrNone: "작동하는 AI 접근이 없습니다", appleSetup: "Apple 로그인이 아직 설정되지 않았습니다.", stProjActive: "%s까지 활성", stProjNone: "요청 안 함", dlgTitle: "내 AI 접근", tabByok: "BYOK", tabQuota: "할당량 요청", stDiscuss: "토론", stBackend: "백엔드 작업", stBackendHint: "주석 생성, 프롬프트 실행", stAccount: "로그인", stGithub: "GitHub (큐레이션, 피드백)", stNone: "연결 안 됨", stSignedOut: "로그인 안 됨", stViaAction: "운영자의 GitHub Action을 통해", stGhOn: "토큰 저장됨", stGhLater: "검토 패키지를 제출할 때 연결됨", stProjUntil: "%s까지 프로젝트 할당량", stProjPending: "프로젝트 할당량 요청됨", recheck: "확인", hdrKi: "AI", stViaMail: "이메일 링크", stLocal: "로컬 CLI", apple: "Apple로 계속하기", projDenied: "프로젝트 할당량에 대한 유효한 권한이 없습니다.", projLabel: "프로젝트 할당량 · Nexos", reqExpired: "접근 권한이 %s에 만료되었습니다.", github: "GitHub 계정으로 계속하기", reqLink: "본인 키가 없나요? 프로젝트 할당량 요청", reqTitle: "프로젝트 할당량 요청", reqLead: "본인 키가 없나요? 운영자에게 일정 기간 프로젝트 할당량을 열어 달라고 요청하세요. 요청은 프로젝트를 통해 처리되며 브라우저에는 키가 전달되지 않습니다.", reqReason: "어디에 필요하신가요?", reqReasonPh: "예: 저희 ECU의 COM 요구사항을 검토하고 있습니다.", reqSend: "요청 보내기", reqPending: "%s에 보낸 요청이 승인을 기다리고 있습니다.", reqWithdraw: "요청 취소", reqRejected: "요청이 거절되었습니다.", reqGranted: "%s까지 활성화됨.", reqSignIn: "승인을 본인에게 연결할 수 있도록 로그인하세요.", reqDone: "요청을 보냈습니다.", grantedToast: "프로젝트 할당량이 활성화되었습니다.", viaProject: "프로젝트 할당량", provPick: "어느 제공업체의 키인가요?", orSignIn: "또는 로그인", signInRequired: "로그인도 해 주세요", optSignIn: "선택 사항: 계정으로 로그인", welcomeByok: "그다음 AI 제공업체의 본인 API 키를 연결합니다.", headerConnect: "AI 연결", geminiNote: "무료 등급에서는 Google이 입력 내용을 제품 개선에 사용할 수 있습니다. 기밀 내용에는 결제가 설정된 키를 사용하세요.", byokLead: "이를 위해 AI 제공업체의 본인 API 키가 필요합니다. 사용 요금은 제공업체가 직접 청구합니다.",
      b1t: "본인 키", b1: "키는 이 브라우저에만 남고 제공업체로만 직접 전송되며, 저희에게는 절대 전송되지 않습니다.",
      b2t: "본인 비용", b2: "제공업체에서 사용한 만큼만 지불합니다. Gemini는 제한된 무료 등급을 제공합니다.",
      b3t: "효과적", b3: "좋은 제안은 클릭 한 번으로 큐레이터에게 전달됩니다.",
      google: "Google 계정으로 계속하기", orMail: "또는 이메일 링크로",
      mailPh: "name@example.com", sendLink: "링크 보내기",
      fine: "비밀번호가 필요 없습니다. 로그인을 위해 이메일 주소만 저장합니다.",
      localSkip: "로그인 없이 계속하기",
      sentTitle: "받은편지함을 확인하세요", sentLead: "%s(으)로 로그인 링크를 보냈습니다. 링크를 클릭하면 로그인된 상태로 이곳에 돌아옵니다.",
      otherDevice: "다른 기기에서 메일을 열었나요?", pasteLead: "메일의 링크를 복사해 여기에 붙여넣으세요:", pastePh: "https://…", pasteGo: "로그인",
      resend: "다시 보내기", otherMail: "다른 주소 사용", noMail: "메일이 오지 않았나요? 스팸 폴더도 확인하세요.", resent: "링크를 다시 보냈습니다.",
      confirmTitle: "거의 다 됐습니다", confirmLead: "링크를 받은 이메일 주소를 확인해 주세요.", confirmGo: "확인",
      welcome: "%s님, 환영합니다!", welcomeAnon: "환영합니다!",
      connectLead: "한 단계만 더: AI 모델을 연결하세요. 키는 이 브라우저에 남습니다.",
      recommended: "추천", freeKey: "무료 등급", keyLabel: "API 키", keyCreate: "키 만들기", show: "표시", hide: "숨기기",
      remember: "이 기기에서 기억하기", connect: "연결", checking: "키 확인 중…", keyOk: "연결됨 – 사용 가능한 모델 %n개.",
      keyNoList: "키를 저장했습니다. 이 제공업체는 모델 목록을 제공하지 않으므로 아래에 모델 ID를 입력하세요.",
      keyBad: "제공업체가 키를 거부했습니다.", keyNet: "지금은 제공업체에 연결할 수 없습니다.",
      local: "로컬 AI CLI", localFound: "이 컴퓨터에서 찾음:", useThis: "사용",
      activeModel: "활성 모델", modelId: "모델 ID", providers: "연결된 제공업체", addProvider: "다른 제공업체 연결",
      remove: "제거", signOut: "로그아웃", session: "세션",
      storeNote: "키는 이 웹사이트의 브라우저 저장소에 보관됩니다. 공용 컴퓨터에서는 ‘기억하기’를 해제하세요.",
      viaKey: "개인 키", viaLocal: "로컬",
      chipSignIn: "AI 토론을 위해 로그인", chipConnect: "AI 모델 연결",
      gateSignIn: "AI와 토론하려면 로그인하세요. Google 또는 이메일 링크로 무료로 이용할 수 있습니다.",
      gateKey: "AI 토론에는 Google AI Studio, Anthropic, OpenAI 등에서 받은 본인 API 키가 필요합니다.",
      gateBtnSignIn: "로그인", gateBtnKey: "모델 연결",
      errMail: "올바른 이메일 주소를 입력하세요.", errDomain: "이 주소는 아직 로그인이 허용되지 않았습니다.",
      errLink: "링크가 만료되었거나 이미 사용되었습니다. 새 링크를 요청하세요.", errNet: "연결이 없습니다. 잠시 후 다시 시도하세요.",
      errOff: "이 로그인 방식은 아직 활성화되지 않았습니다.", errGeneric: "실패했습니다: %s",
      signedIn: "%s(으)로 로그인했습니다.", signedOut: "로그아웃했습니다.",
      issueClip: "제안이 길어서 클립보드에 복사했습니다. 방금 열린 GitHub 양식에 붙여넣으세요.",
      issueOpened: "GitHub 양식이 열렸습니다. “Submit new issue”를 누르면 제안이 큐레이터에게 전달됩니다.",
      pasteHere: "<!-- 클립보드 내용을 여기에 붙여넣으세요 -->",
      adm: "관리",
      admAcc1: "계정 1",
      admAcc12: "계정 1, 필요하면 계정 2",
      admAcc2: "계정 2",
      admBillHint: "다음 요청부터 적용됩니다(최대 30초 이내).",
      admBillVia: "프로젝트 할당량 청구 계정",
      admBilling: "청구",
      admD1: "1일",
      admD30: "30일",
      admD7: "1주",
      admD90: "90일",
      admDone: "저장되었습니다.",
      admDuration: "허용 기간",
      admExpired: "%s에 만료됨",
      admGrant: "접근 허용",
      admGrants: "허용된 접근",
      admModel: "모델(선택 사항)",
      admName: "이름",
      admNone: "대기 중인 요청이 없습니다.",
      admNote: "요청자에게 보낼 메모(선택 사항)",
      admOpenai: "OpenAI 모델 제공",
      admReject: "거절",
      admRevoke: "접근 권한 회수",
      admRevokeHint: "즉시 적용됩니다. 서비스가 요청마다 접근 권한을 확인합니다.",
      admSave: "저장",
      admTitle: "프로젝트 할당량 요청",
      admUntil: "%s까지"
    },
    zh: {
      signIn: "登录", account: "账号", close: "关闭",
      heroTitle: "与 AI 一起讨论规范",
      heroLead: "就在正文旁边询问关联、检查依赖并提出改进建议。", reqView: "查看申请状态", reqAgain: "重新申请", reqUpdate: "保存理由", reqUpdated: "理由已保存。", icoKeyOk: "自有密钥可用", icoKeyBad: "自有密钥被拒绝", icoGiftOpen: "项目额度已批准", icoGiftPending: "项目额度已申请", icoGiftBad: "项目额度被拒绝或已过期", icoLocalOk: "本地 AI 可用", icoLocalBad: "没有可用的本地 AI", noAccessHint: "没有 AI 访问。在此设置。", answeredBy: "回答来自", icoKeyPart: "部分自有密钥被拒绝", localProbe: "本地检查", localFoundAway: "在 %s 找到本地服务器。", localOpen: "在那里打开页面", localNotFound: "%s 上没有本地服务器响应。", secByok: "自有密钥 (BYOK)", storeLocal: "保存在本网站的浏览器存储中", storeSession: "仅为本次会话保存", stNoKeys: "还没有自己的密钥。", secLocal: "本地 AI 命令行工具 (localhost)", localNoServer: "无法连接本地服务器。请启动 _src/serve.py。", localOnlyLocal: "仅当页面通过 _src/serve.py 在本地运行时可用。", back: "返回", tabStatus: "状态", tabAdd: "添加 BYOK", stSources: "你用于讨论的 AI 访问", stKeyFailed: "上次被拒绝", stWorks: "正常", stSignedVia: "已通过 %s 登录", stNoSources: "暂无访问。请添加自己的密钥或申请额度。", stLocalTitle: "本地 AI", stProjExpired: "项目额度已于 %s 过期", hdrOk: "AI 访问正常", hdrPartial: "AI 访问部分可用", hdrNone: "没有可用的 AI 访问", appleSetup: "使用 Apple 登录尚未配置。", stProjActive: "有效期至 %s", stProjNone: "未申请", dlgTitle: "你的 AI 访问", tabByok: "BYOK", tabQuota: "申请额度", stDiscuss: "讨论", stBackend: "后端操作", stBackendHint: "生成评注、运行提示词", stAccount: "登录", stGithub: "GitHub（审校、反馈）", stNone: "未连接", stSignedOut: "未登录", stViaAction: "通过运营者的 GitHub Action", stGhOn: "已保存令牌", stGhLater: "提交评审包时连接", stProjUntil: "项目额度有效期至 %s", stProjPending: "已申请项目额度", recheck: "检查", hdrKi: "AI", stViaMail: "邮件链接", stLocal: "本地 CLI", apple: "通过 Apple 继续", projDenied: "没有有效的项目额度权限。", projLabel: "项目额度 · Nexos", reqExpired: "你的权限已于 %s 过期。", github: "使用 GitHub 账号继续", reqLink: "没有自己的密钥？申请项目额度", reqTitle: "申请项目额度", reqLead: "没有自己的密钥？请运营者在一段时间内为你开通项目额度。请求将通过项目处理，你的浏览器不会接触任何密钥。", reqReason: "你需要它做什么？", reqReasonPh: "例如：我正在审查我们 ECU 的 COM 需求。", reqSend: "发送申请", reqPending: "你于 %s 提交的申请正在等待批准。", reqWithdraw: "撤回申请", reqRejected: "你的申请已被拒绝。", reqGranted: "已开通，有效期至 %s。", reqSignIn: "请登录，以便将批准分配给你。", reqDone: "申请已发送。", grantedToast: "项目额度已开通。", viaProject: "项目额度", provPick: "这个密钥来自哪个服务商？", orSignIn: "或者登录", signInRequired: "还需要登录", optSignIn: "可选：使用账号登录", welcomeByok: "接下来连接你自己的 AI 服务商 API 密钥。", headerConnect: "连接 AI", geminiNote: "在免费层级中，Google 可能会使用你的输入来改进其产品。处理机密内容时，请使用已开通计费的密钥。", byokLead: "为此你需要自备一个 AI 服务商的 API 密钥。用量费用由服务商直接向你收取。",
      b1t: "你的密钥", b1: "密钥只保存在此浏览器中，只直接发送给服务商，绝不会发给我们。",
      b2t: "你的费用", b2: "你只需为在服务商处的实际用量付费。Gemini 提供有限的免费层级。",
      b3t: "有效", b3: "好的建议一键即可送达审校人员。",
      google: "使用 Google 账号继续", orMail: "或使用邮件链接",
      mailPh: "name@example.com", sendLink: "发送链接",
      fine: "无需密码。登录时我们只保存你的电子邮件地址。",
      localSkip: "不登录继续",
      sentTitle: "请查看你的收件箱", sentLead: "我们已向 %s 发送登录链接。点击链接后会回到此处并已登录。",
      otherDevice: "在其他设备上打开了邮件？", pasteLead: "复制邮件中的链接并粘贴到这里：", pastePh: "https://…", pasteGo: "登录",
      resend: "重新发送", otherMail: "使用其他地址", noMail: "没有收到？也请查看垃圾邮件文件夹。", resent: "已重新发送链接。",
      confirmTitle: "马上就好", confirmLead: "请确认接收链接的电子邮件地址。", confirmGo: "确认",
      welcome: "欢迎，%s！", welcomeAnon: "欢迎！",
      connectLead: "还差一步：连接一个 AI 模型。你的密钥只保存在此浏览器中。",
      recommended: "推荐", freeKey: "免费层级", keyLabel: "API 密钥", keyCreate: "创建密钥", show: "显示", hide: "隐藏",
      remember: "在此设备上记住", connect: "连接", checking: "正在检查密钥…", keyOk: "已连接 – 可用模型 %n 个。",
      keyNoList: "密钥已保存。此服务商不提供模型列表，请在下方输入模型 ID。",
      keyBad: "服务商拒绝了该密钥。", keyNet: "暂时无法连接服务商。",
      local: "本地 AI 命令行工具", localFound: "在本机找到：", useThis: "使用",
      activeModel: "当前模型", modelId: "模型 ID", providers: "已连接的服务商", addProvider: "连接其他服务商",
      remove: "移除", signOut: "退出登录", session: "会话",
      storeNote: "密钥保存在本网站的浏览器存储中。在共用电脑上请取消勾选“记住”。",
      viaKey: "自有密钥", viaLocal: "本地",
      chipSignIn: "登录后可与 AI 讨论", chipConnect: "连接 AI 模型",
      gateSignIn: "登录后即可与 AI 讨论——免费，可用 Google 或邮件链接登录。",
      gateKey: "AI 讨论需要你自己的 API 密钥，例如来自 Google AI Studio、Anthropic 或 OpenAI。",
      gateBtnSignIn: "登录", gateBtnKey: "连接模型",
      errMail: "请输入有效的电子邮件地址。", errDomain: "此地址尚未开通登录。",
      errLink: "链接已过期或已被使用，请重新获取。", errNet: "没有网络连接，请稍后再试。",
      errOff: "此登录方式尚未启用。", errGeneric: "操作未成功：%s",
      signedIn: "已以 %s 登录。", signedOut: "已退出登录。",
      issueClip: "建议内容较长，已复制到剪贴板——请粘贴到刚打开的 GitHub 表单中。",
      issueOpened: "已打开 GitHub 表单。点击“Submit new issue”即可将建议发送给审校人员。",
      pasteHere: "<!-- 在此粘贴剪贴板内容 -->",
      adm: "管理",
      admAcc1: "账号 1",
      admAcc12: "账号 1，必要时使用账号 2",
      admAcc2: "账号 2",
      admBillHint: "从下一次请求起生效（最长不超过 30 秒）。",
      admBillVia: "项目额度的用量计入",
      admBilling: "计费",
      admD1: "1 天",
      admD30: "30 天",
      admD7: "1 周",
      admD90: "90 天",
      admDone: "已保存。",
      admDuration: "授权时长",
      admExpired: "已于 %s 到期",
      admGrant: "授予权限",
      admGrants: "已授权",
      admModel: "模型（可选）",
      admName: "姓名",
      admNone: "没有待处理的申请。",
      admNote: "给申请人的备注（可选）",
      admOpenai: "提供 OpenAI 模型",
      admReject: "拒绝",
      admRevoke: "撤销权限",
      admRevokeHint: "立即生效：服务会在每次请求时检查权限。",
      admSave: "保存",
      admTitle: "项目额度申请",
      admUntil: "截至 %s"
    },
    nl: {
      signIn: "Inloggen", account: "Account", close: "Sluiten",
      heroTitle: "Bespreek de specificatie met AI",
      heroLead: "Vraag naar samenhang, controleer afhankelijkheden en stel verbeteringen voor – direct naast de tekst.", reqView: "Aanvraagstatus bekijken", reqAgain: "Opnieuw aanvragen", reqUpdate: "Motivering opslaan", reqUpdated: "Motivering opgeslagen.", icoKeyOk: "Eigen sleutel werkt", icoKeyBad: "Eigen sleutel geweigerd", icoGiftOpen: "Projectquotum goedgekeurd", icoGiftPending: "Projectquotum aangevraagd", icoGiftBad: "Projectquotum afgewezen of verlopen", icoLocalOk: "Lokale AI beschikbaar", icoLocalBad: "Geen lokale AI beschikbaar", noAccessHint: "Geen AI-toegang. Hier instellen.", answeredBy: "Antwoord van", icoKeyPart: "Sommige eigen sleutels geweigerd", localProbe: "Lokaal controleren", localFoundAway: "Lokale server gevonden op %s.", localOpen: "Pagina daar openen", localNotFound: "Op %s antwoordt geen lokale server.", secByok: "Eigen sleutels (BYOK)", storeLocal: "opgeslagen in de browseropslag van deze website", storeSession: "alleen voor deze sessie opgeslagen", stNoKeys: "Nog geen eigen sleutel.", secLocal: "Lokale AI-CLI's (localhost)", localNoServer: "Geen lokale server bereikbaar. Start _src/serve.py.", localOnlyLocal: "Alleen beschikbaar als de pagina lokaal via _src/serve.py draait.", back: "Terug", tabStatus: "Status", tabAdd: "BYOK toevoegen", stSources: "Jouw AI-toegang voor discussies", stKeyFailed: "laatst geweigerd", stWorks: "werkt", stSignedVia: "Ingelogd met %s", stNoSources: "Nog geen toegang. Voeg je eigen sleutel toe of vraag quotum aan.", stLocalTitle: "Lokale AI", stProjExpired: "Projectquotum verlopen op %s", hdrOk: "AI-toegang werkt", hdrPartial: "AI-toegang deels beschikbaar", hdrNone: "geen werkende AI-toegang", appleSetup: "Inloggen met Apple is nog niet ingericht.", stProjActive: "actief tot %s", stProjNone: "niet aangevraagd", dlgTitle: "Jouw AI-toegang", tabByok: "BYOK", tabQuota: "Quotum aanvragen", stDiscuss: "Discussies", stBackend: "Backend-acties", stBackendHint: "commentaar genereren, prompts uitvoeren", stAccount: "Inloggen", stGithub: "GitHub (curatie, feedback)", stNone: "niet verbonden", stSignedOut: "niet ingelogd", stViaAction: "via de GitHub Action van de beheerder", stGhOn: "token opgeslagen", stGhLater: "wordt verbonden bij het versturen van het reviewpakket", stProjUntil: "Projectquotum tot %s", stProjPending: "Projectquotum aangevraagd", recheck: "Controleren", hdrKi: "AI", stViaMail: "e-maillink", stLocal: "lokale CLI", apple: "Doorgaan met Apple", projDenied: "Geen geldige toegang tot het projectquotum.", projLabel: "Projectquotum · Nexos", reqExpired: "Je toegang is verlopen op %s.", github: "Doorgaan met GitHub", reqLink: "Geen eigen sleutel? Projectquotum aanvragen", reqTitle: "Projectquotum aanvragen", reqLead: "Geen eigen sleutel? Vraag de beheerder je voor een bepaalde tijd vrij te geven voor het projectquotum. Verzoeken lopen dan via het project; je browser ziet nooit een sleutel.", reqReason: "Waarvoor heb je het nodig?", reqReasonPh: "Bijvoorbeeld: ik controleer de COM-eisen voor onze ECU.", reqSend: "Aanvraag versturen", reqPending: "Je aanvraag van %s wacht op goedkeuring.", reqWithdraw: "Aanvraag intrekken", reqRejected: "Je aanvraag is afgewezen.", reqGranted: "Vrijgegeven tot %s.", reqSignIn: "Log in zodat de vrijgave aan jou gekoppeld kan worden.", reqDone: "Aanvraag verstuurd.", grantedToast: "Projectquotum vrijgegeven.", viaProject: "projectquotum", provPick: "Van welke aanbieder is de sleutel?", orSignIn: "Of log in", signInRequired: "Log ook in", optSignIn: "Optioneel: inloggen met een account", welcomeByok: "Daarna koppel je je eigen API-sleutel van een AI-aanbieder.", headerConnect: "AI koppelen", geminiNote: "In het gratis niveau mag Google je invoer gebruiken om zijn producten te verbeteren. Gebruik voor vertrouwelijke inhoud een sleutel met facturering.", byokLead: "Daarvoor neem je je eigen API-sleutel van een AI-aanbieder mee. De aanbieder rekent het gebruik rechtstreeks met je af.",
      b1t: "Jouw sleutel", b1: "Hij blijft in deze browser en gaat alleen rechtstreeks naar de aanbieder, nooit naar ons.",
      b2t: "Jouw kosten", b2: "Je betaalt alleen wat je bij de aanbieder gebruikt. Gemini heeft een beperkt gratis niveau.",
      b3t: "Effectief", b3: "Goede voorstellen bereiken de curatoren met één klik.",
      google: "Doorgaan met Google", orMail: "of met een e-maillink",
      mailPh: "naam@voorbeeld.example", sendLink: "Link versturen",
      fine: "Geen wachtwoord nodig. Voor het inloggen bewaren we alleen je e-mailadres.",
      localSkip: "Doorgaan zonder in te loggen",
      sentTitle: "Kijk in je inbox", sentLead: "We hebben een inloglink naar %s gestuurd. Klik erop – je komt hier terug en bent ingelogd.",
      otherDevice: "Mail op een ander apparaat geopend?", pasteLead: "Kopieer de link uit de mail en plak hem hier:", pastePh: "https://…", pasteGo: "Inloggen",
      resend: "Opnieuw versturen", otherMail: "Ander adres gebruiken", noMail: "Niets ontvangen? Kijk ook in je spammap.", resent: "Link opnieuw verstuurd.",
      confirmTitle: "Bijna klaar", confirmLead: "Bevestig het e-mailadres waar de link naartoe ging.", confirmGo: "Bevestigen",
      welcome: "Welkom, %s!", welcomeAnon: "Welkom!",
      connectLead: "Nog één stap: koppel een AI-model. Je sleutel blijft in deze browser.",
      recommended: "Aanbevolen", freeKey: "gratis niveau", keyLabel: "API-sleutel", keyCreate: "Sleutel aanmaken", show: "Tonen", hide: "Verbergen",
      remember: "Onthouden op dit apparaat", connect: "Koppelen", checking: "Sleutel wordt gecontroleerd…", keyOk: "Gekoppeld – %n modellen beschikbaar.",
      keyNoList: "Sleutel opgeslagen. Deze aanbieder geeft geen modellenlijst; vul hieronder de model-ID in.",
      keyBad: "De aanbieder heeft de sleutel geweigerd.", keyNet: "De aanbieder is nu niet bereikbaar.",
      local: "Lokale AI-CLI's", localFound: "Gevonden op deze computer:", useThis: "Gebruiken",
      activeModel: "Actief model", modelId: "Model-ID", providers: "Gekoppelde aanbieders", addProvider: "Andere aanbieder koppelen",
      remove: "Verwijderen", signOut: "Uitloggen", session: "sessie",
      storeNote: "Sleutels staan in de browseropslag van deze website. Vink op gedeelde computers ‘onthouden’ uit.",
      viaKey: "eigen sleutel", viaLocal: "lokaal",
      chipSignIn: "Log in voor de AI-discussie", chipConnect: "AI-model koppelen",
      gateSignIn: "Log in om met de AI te discussiëren – gratis, met Google of een e-maillink.",
      gateKey: "De AI-discussie heeft je eigen API-sleutel nodig, bijvoorbeeld van Google AI Studio, Anthropic of OpenAI.",
      gateBtnSignIn: "Inloggen", gateBtnKey: "Model koppelen",
      errMail: "Vul een geldig e-mailadres in.", errDomain: "Dit adres is nog niet vrijgegeven om in te loggen.",
      errLink: "De link is verlopen of al gebruikt. Vraag gewoon een nieuwe aan.", errNet: "Geen verbinding. Probeer het zo meteen opnieuw.",
      errOff: "Deze manier van inloggen is nog niet ingeschakeld.", errGeneric: "Dat is niet gelukt: %s",
      signedIn: "Ingelogd als %s.", signedOut: "Uitgelogd.",
      issueClip: "Het voorstel is lang en staat op je klembord – plak het in het GitHub-formulier dat net is geopend.",
      issueOpened: "GitHub-formulier geopend. ‘Submit new issue’ stuurt het voorstel naar de curatoren.",
      pasteHere: "<!-- Plak hier de inhoud van je klembord -->",
      adm: "Beheer",
      admAcc1: "Account 1",
      admAcc12: "Account 1, zo nodig account 2",
      admAcc2: "Account 2",
      admBillHint: "Geldt vanaf het volgende verzoek (binnen maximaal 30 seconden).",
      admBillVia: "Het projectquotum wordt verrekend via",
      admBilling: "Facturering",
      admD1: "1 dag",
      admD30: "30 dagen",
      admD7: "1 week",
      admD90: "90 dagen",
      admDone: "Opgeslagen.",
      admDuration: "Toegang verlenen voor",
      admExpired: "verlopen op %s",
      admGrant: "Toegang verlenen",
      admGrants: "Verleende toegang",
      admModel: "Model (optioneel)",
      admName: "Naam",
      admNone: "Geen openstaande aanvragen.",
      admNote: "Notitie voor de aanvrager (optioneel)",
      admOpenai: "OpenAI-modellen aanbieden",
      admReject: "Afwijzen",
      admRevoke: "Toegang intrekken",
      admRevokeHint: "Gaat onmiddellijk in: de dienst controleert bij elk verzoek de toegang.",
      admSave: "Opslaan",
      admTitle: "Aanvragen voor projectquotum",
      admUntil: "tot %s"
    },
    bn: { signIn: "সাইন ইন", account: "অ্যাকাউন্ট", close: "বন্ধ করুন", heroTitle: "AI-এর সাথে স্পেসিফিকেশন নিয়ে আলোচনা করুন", heroLead: "সম্পর্ক নিয়ে প্রশ্ন করুন, নির্ভরতা যাচাই করুন এবং উন্নতির প্রস্তাব দিন – সরাসরি পাঠ্যের পাশে।", reqView: "অনুরোধের অবস্থা দেখুন", reqAgain: "আবার অনুরোধ করুন", reqUpdate: "কারণ সংরক্ষণ করুন", reqUpdated: "কারণ সংরক্ষিত হয়েছে।", icoKeyOk: "নিজস্ব কী কাজ করছে", icoKeyBad: "নিজস্ব কী প্রত্যাখ্যাত", icoGiftOpen: "প্রকল্প কোটা অনুমোদিত", icoGiftPending: "প্রকল্প কোটা অনুরোধকৃত", icoGiftBad: "প্রকল্প কোটা প্রত্যাখ্যাত বা মেয়াদোত্তীর্ণ", icoLocalOk: "স্থানীয় AI উপলব্ধ", icoLocalBad: "কোনো স্থানীয় AI উপলব্ধ নয়", noAccessHint: "কোনো AI অ্যাক্সেস নেই। এখানে সেট আপ করুন।", answeredBy: "উত্তর দিয়েছে", icoKeyPart: "কিছু নিজস্ব কী প্রত্যাখ্যাত", localProbe: "স্থানীয়ভাবে যাচাই করুন", localFoundAway: "%s-এ স্থানীয় সার্ভার পাওয়া গেছে।", localOpen: "সেখানে পৃষ্ঠা খুলুন", localNotFound: "%s-এ কোনো স্থানীয় সার্ভার সাড়া দিচ্ছে না।", secByok: "নিজস্ব কী (BYOK)", storeLocal: "এই ওয়েবসাইটের ব্রাউজার স্টোরেজে সংরক্ষিত", storeSession: "শুধুমাত্র এই সেশনের জন্য সংরক্ষিত", stNoKeys: "এখনো কোনো নিজস্ব কী নেই।", secLocal: "স্থানীয় AI CLI (localhost)", localNoServer: "কোনো স্থানীয় সার্ভারে পৌঁছানো যাচ্ছে না। _src/serve.py চালু করুন।", localOnlyLocal: "শুধুমাত্র _src/serve.py-এর মাধ্যমে স্থানীয়ভাবে পৃষ্ঠা চললে উপলব্ধ।", back: "পিছনে", tabStatus: "অবস্থা", tabAdd: "BYOK যোগ করুন", stSources: "আলোচনার জন্য আপনার AI অ্যাক্সেস", stKeyFailed: "সর্বশেষ প্রত্যাখ্যাত", stWorks: "কাজ করছে", stSignedVia: "%s দিয়ে সাইন ইন করা", stNoSources: "এখনো কোনো অ্যাক্সেস নেই। নিজস্ব কী যোগ করুন বা কোটার অনুরোধ করুন।", stLocalTitle: "স্থানীয় AI", stProjExpired: "প্রকল্প কোটার মেয়াদ শেষ হয়েছে %s-এ", hdrOk: "AI অ্যাক্সেস কাজ করছে", hdrPartial: "AI অ্যাক্সেস আংশিকভাবে উপলব্ধ", hdrNone: "কোনো কার্যকর AI অ্যাক্সেস নেই", appleSetup: "Apple দিয়ে সাইন ইন এখনো সেট আপ করা হয়নি।", stProjActive: "%s পর্যন্ত সক্রিয়", stProjNone: "অনুরোধ করা হয়নি", dlgTitle: "আপনার AI অ্যাক্সেস", tabByok: "BYOK", tabQuota: "কোটার অনুরোধ", stDiscuss: "আলোচনা", stBackend: "ব্যাকএন্ড কার্যক্রম", stBackendHint: "মন্তব্য তৈরি করুন, প্রম্পট চালান", stAccount: "সাইন ইন", stGithub: "GitHub (কিউরেশন, প্রতিক্রিয়া)", stNone: "সংযুক্ত নয়", stSignedOut: "সাইন ইন করা নেই", stViaAction: "অপারেটরের GitHub Action-এর মাধ্যমে", stGhOn: "টোকেন সংরক্ষিত", stGhLater: "রিভিউ প্যাকেজ জমা দেওয়ার সময় সংযুক্ত হবে", stProjUntil: "%s পর্যন্ত প্রকল্প কোটা", stProjPending: "প্রকল্প কোটা অনুরোধকৃত", recheck: "যাচাই করুন", hdrKi: "AI", stViaMail: "ইমেইল লিঙ্ক", stLocal: "স্থানীয় CLI", apple: "Apple দিয়ে চালিয়ে যান", admBilling: "বিলিং", admBillVia: "প্রকল্প কোটা চলে যার মাধ্যমে", admAcc1: "অ্যাকাউন্ট ১", admAcc2: "অ্যাকাউন্ট ২", admAcc12: "অ্যাকাউন্ট ১, প্রয়োজনে অ্যাকাউন্ট ২", admOpenai: "OpenAI মডেল প্রদান করুন", admName: "নাম", admSave: "সংরক্ষণ করুন", admBillHint: "পরবর্তী অনুরোধ থেকে কার্যকর হবে (সর্বোচ্চ ৩০ সেকেন্ডের মধ্যে)।", projDenied: "প্রকল্প কোটার কোনো বৈধ অনুমোদন নেই।", admD90: "৯০ দিন", admD30: "৩০ দিন", admD7: "১ সপ্তাহ", admD1: "১ দিন", admExpired: "মেয়াদোত্তীর্ণ %s", admUntil: "%s পর্যন্ত", admDuration: "সক্রিয় করার মেয়াদ", projLabel: "প্রকল্প কোটা · Nexos", reqExpired: "আপনার অনুমোদনের মেয়াদ %s-এ শেষ হয়েছে।", github: "GitHub দিয়ে চালিয়ে যান", reqLink: "নিজস্ব কী নেই? প্রকল্প কোটার অনুরোধ করুন", reqTitle: "প্রকল্প কোটার অনুরোধ", reqLead: "নিজস্ব কী নেই? সীমিত সময়ের জন্য প্রকল্প কোটা সক্রিয় করতে অপারেটরকে অনুরোধ করুন। অনুরোধগুলো প্রকল্পের মাধ্যমে চলবে; আপনার ব্রাউজার কখনো কী দেখবে না।", reqReason: "কী কাজে এটি প্রয়োজন?", reqReasonPh: "উদাহরণস্বরূপ: আমি আমাদের ECU-এর জন্য COM প্রয়োজনীয়তা পর্যালোচনা করছি।", reqSend: "অনুরোধ পাঠান", reqPending: "%s তারিখের আপনার অনুরোধ অনুমোদনের অপেক্ষায় আছে।", reqWithdraw: "অনুরোধ প্রত্যাহার করুন", reqRejected: "আপনার অনুরোধ প্রত্যাখ্যাত হয়েছে।", reqGranted: "%s পর্যন্ত সক্রিয়।", reqSignIn: "অনুমোদন আপনার অ্যাকাউন্টে যুক্ত করতে সাইন ইন করুন।", reqDone: "অনুরোধ পাঠানো হয়েছে।", grantedToast: "প্রকল্প কোটা সক্রিয় হয়েছে।", viaProject: "প্রকল্প কোটা", adm: "প্রশাসন", admTitle: "প্রকল্প কোটার অনুরোধসমূহ", admNone: "কোনো খোলা অনুরোধ নেই।", admModel: "মডেল (ঐচ্ছিক)", admNote: "ব্যক্তির জন্য নোট (ঐচ্ছিক)", admGrant: "সক্রিয় করুন", admReject: "প্রত্যাখ্যান করুন", admGrants: "সক্রিয়", admRevoke: "বাতিল করুন", admRevokeHint: "তাৎক্ষণিকভাবে কার্যকর হয়: প্রতিটি অনুরোধে পরিষেবা অনুমোদন যাচাই করে।", admDone: "সংরক্ষিত।", provPick: "কীটি কোন সরবরাহকারীর?", orSignIn: "অথবা সাইন ইন করুন", signInRequired: "অতিরিক্ত সাইন ইন", optSignIn: "ঐচ্ছিক: অ্যাকাউন্ট দিয়ে সাইন ইন", welcomeByok: "এরপর আপনি কোনো AI সরবরাহকারীর নিজস্ব API কী সংযুক্ত করবেন।", headerConnect: "AI সংযুক্ত করুন", geminiNote: "বিনামূল্যের স্তরে Google তার পণ্য উন্নতির জন্য আপনার ইনপুট ব্যবহার করতে পারে। গোপনীয় বিষয়বস্তুর জন্য বিলিং চালু থাকা কী ব্যবহার করুন।", byokLead: "এর জন্য আপনি কোনো AI সরবরাহকারীর নিজস্ব API কী ব্যবহার করবেন। সরবরাহকারী সরাসরি আপনার ব্যবহারের বিল করবে।", b1t: "আপনার কী", b1: "এটি এই ব্রাউজারেই থাকে এবং সরাসরি সরবরাহকারীর কাছে যায়, কখনো আমাদের কাছে নয়।", b2t: "আপনার খরচ", b2: "সরবরাহকারীর কাছে যতটুকু ব্যবহার করবেন ততটুকুই দেবেন। Gemini সীমিত বিনামূল্যের স্তর দেয়।", b3t: "কার্যকর", b3: "ভালো প্রস্তাবগুলো এক ক্লিকেই কিউরেটরদের কাছে পৌঁছায়।", google: "Google দিয়ে চালিয়ে যান", orMail: "অথবা ইমেইল লিঙ্ক দিয়ে", mailPh: "name@example.com", sendLink: "লিঙ্ক পাঠান", fine: "পাসওয়ার্ডের প্রয়োজন নেই। সাইন ইনের জন্য আমরা কেবল আপনার ইমেইল ঠিকানা সংরক্ষণ করি।", localSkip: "সাইন ইন ছাড়াই চালিয়ে যান", sentTitle: "আপনার ইনবক্স দেখুন", sentLead: "আমরা %s ঠিকানায় একটি সাইন-ইন লিঙ্ক পাঠিয়েছি। তাতে ক্লিক করুন – আপনি সাইন ইন অবস্থায় এখানে ফিরে আসবেন।", otherDevice: "অন্য ডিভাইসে ইমেইল খুলেছেন?", pasteLead: "ইমেইল থেকে লিঙ্কটি কপি করে এখানে পেস্ট করুন:", pastePh: "https://…", pasteGo: "সাইন ইন", resend: "আবার পাঠান", otherMail: "অন্য ঠিকানা", noMail: "কিছু আসেনি? স্প্যাম ফোল্ডারও দেখুন।", resent: "লিঙ্ক আবার পাঠানো হয়েছে।", confirmTitle: "প্রায় শেষ", confirmLead: "যে ইমেইল ঠিকানায় লিঙ্ক পাঠানো হয়েছিল তা নিশ্চিত করুন।", confirmGo: "নিশ্চিত করুন", welcome: "স্বাগতম, %s!", welcomeAnon: "স্বাগতম!", connectLead: "আর একটি ধাপ: একটি AI মডেল সংযুক্ত করুন। আপনার কী এই ব্রাউজারেই থাকবে।", recommended: "প্রস্তাবিত", freeKey: "বিনামূল্যের স্তর", keyLabel: "API কী", keyCreate: "কী তৈরি করুন", show: "দেখান", hide: "লুকান", remember: "এই ডিভাইসে মনে রাখুন", connect: "সংযুক্ত করুন", checking: "কী যাচাই করা হচ্ছে…", keyOk: "সংযুক্ত – %nটি মডেল উপলব্ধ।", keyNoList: "কী সংরক্ষিত হয়েছে। এই সরবরাহকারী মডেলের তালিকা দেয় না; নিচে মডেল ID লিখুন।", keyBad: "সরবরাহকারী কীটি প্রত্যাখ্যান করেছে।", keyNet: "সরবরাহকারীর সাথে এই মুহূর্তে যোগাযোগ করা যাচ্ছে না।", local: "স্থানীয় AI CLI", localFound: "এই কম্পিউটারে পাওয়া গেছে:", useThis: "ব্যবহার করুন", activeModel: "সক্রিয় মডেল", modelId: "মডেল ID", providers: "সংযুক্ত সরবরাহকারী", addProvider: "আরেকটি সরবরাহকারী সংযুক্ত করুন", remove: "সরান", signOut: "সাইন আউট", session: "সেশন", storeNote: "কীগুলো এই ওয়েবসাইটের ব্রাউজার স্টোরেজে থাকে। যৌথ কম্পিউটারে “মনে রাখুন” বন্ধ রাখুন।", viaKey: "নিজস্ব কী", viaLocal: "স্থানীয়", chipSignIn: "AI আলোচনার জন্য সাইন ইন", chipConnect: "AI মডেল সংযুক্ত করুন", gateSignIn: "AI-এর সাথে আলোচনা করতে সংক্ষেপে সাইন ইন করুন – বিনামূল্যে, Google বা ইমেইল লিঙ্ক দিয়ে।", gateKey: "AI আলোচনার জন্য আপনার নিজস্ব API কী প্রয়োজন, যেমন Google AI Studio, Anthropic বা OpenAI থেকে।", gateBtnSignIn: "সাইন ইন", gateBtnKey: "মডেল সংযুক্ত করুন", errMail: "দয়া করে একটি বৈধ ইমেইল ঠিকানা লিখুন।", errDomain: "এই ঠিকানাটি এখনো সাইন ইনের জন্য সক্রিয় নয়।", errLink: "লিঙ্কটির মেয়াদ শেষ হয়ে গেছে বা এটি ইতিমধ্যেই ব্যবহৃত হয়েছে। নতুন লিঙ্কের অনুরোধ করুন।", errNet: "সংযোগ নেই। অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।", errOff: "এই সাইন-ইন পদ্ধতি এখনো সক্রিয় নয়।", errGeneric: "কাজটি সফল হয়নি: %s", signedIn: "%s হিসেবে সাইন ইন করা হয়েছে।", signedOut: "সাইন আউট করা হয়েছে।", issueClip: "প্রস্তাবটি দীর্ঘ এবং ক্লিপবোর্ডে রয়েছে – খোলা GitHub ফর্মে এটি পেস্ট করুন।", issueOpened: "GitHub ফর্ম খোলা হয়েছে। “Submit new issue”-এ ক্লিক করলে প্রস্তাবটি কিউরেটরদের কাছে যাবে।", pasteHere: "<!-- ক্লিপবোর্ডের বিষয়বস্তু এখানে পেস্ট করুন -->" },
    he: { signIn: "התחברות", account: "חשבון", close: "סגירה", heroTitle: "דיון במפרט עם בינה מלאכותית", heroLead: "שאלו על קשרים, בדקו תלויות והציעו שיפורים – ממש לצד הטקסט.", reqView: "צפייה במצב הבקשה", reqAgain: "בקשה חוזרת", reqUpdate: "שמירת הנימוק", reqUpdated: "הנימוק נשמר.", icoKeyOk: "המפתח האישי פעיל", icoKeyBad: "המפתח האישי נדחה", icoGiftOpen: "מכסת הפרויקט אושרה", icoGiftPending: "מכסת הפרויקט התבקשה", icoGiftBad: "מכסת הפרויקט נדחתה או פגה", icoLocalOk: "בינה מלאכותית מקומית זמינה", icoLocalBad: "אין בינה מלאכותית מקומית זמינה", noAccessHint: "אין גישה לבינה מלאכותית. להגדיר כאן.", answeredBy: "תשובה מאת", icoKeyPart: "חלק מהמפתחות האישיים נדחו", localProbe: "בדיקה מקומית", localFoundAway: "נמצא שרת מקומי בכתובת %s.", localOpen: "פתיחת הדף שם", localNotFound: "אין שרת מקומי שמגיב בכתובת %s.", secByok: "מפתחות אישיים (BYOK)", storeLocal: "נשמר באחסון הדפדפן של אתר זה", storeSession: "נשמר להפעלה זו בלבד", stNoKeys: "עדיין אין מפתח אישי.", secLocal: "כלי CLI מקומיים (localhost)", localNoServer: "לא ניתן להגיע לשרת מקומי. הפעילו את _src/serve.py.", localOnlyLocal: "זמין רק כשהדף פועל מקומית דרך _src/serve.py.", back: "חזרה", tabStatus: "מצב", tabAdd: "הוספת BYOK", stSources: "הגישה שלך לבינה מלאכותית לדיונים", stKeyFailed: "נדחה לאחרונה", stWorks: "פעיל", stSignedVia: "מחובר באמצעות %s", stNoSources: "עדיין אין גישה. הוסיפו מפתח אישי או בקשו מכסה.", stLocalTitle: "בינה מלאכותית מקומית", stProjExpired: "מכסת הפרויקט פגה בתאריך %s", hdrOk: "גישת AI פעילה", hdrPartial: "גישת AI זמינה חלקית", hdrNone: "אין גישת AI פעילה", appleSetup: "התחברות עם Apple טרם הוגדרה.", stProjActive: "פעיל עד %s", stProjNone: "לא התבקשה", dlgTitle: "גישת ה-AI שלך", tabByok: "BYOK", tabQuota: "בקשת מכסה", stDiscuss: "דיונים", stBackend: "פעולות שרת", stBackendHint: "יצירת פרשנות, הרצת פרומפטים", stAccount: "התחברות", stGithub: "GitHub (אוצרות, משוב)", stNone: "לא מחובר", stSignedOut: "לא מחובר", stViaAction: "באמצעות GitHub Action של המפעיל", stGhOn: "האסימון שמור", stGhLater: "יתחבר בעת שליחת חבילת הסקירה", stProjUntil: "מכסת פרויקט עד %s", stProjPending: "מכסת פרויקט התבקשה", recheck: "בדיקה", hdrKi: "AI", stViaMail: "קישור בדוא״ל", stLocal: "CLI מקומי", apple: "המשך עם Apple", admBilling: "חיוב", admBillVia: "מכסת הפרויקט פועלת דרך", admAcc1: "חשבון 1", admAcc2: "חשבון 2", admAcc12: "חשבון 1, חשבון 2 בעת הצורך", admOpenai: "הצעת מודלים של OpenAI", admName: "שם", admSave: "שמירה", admBillHint: "תקף מהבקשה הבאה (תוך 30 שניות לכל היותר).", projDenied: "אין הרשאה תקפה למכסת הפרויקט.", admD90: "90 ימים", admD30: "30 ימים", admD7: "שבוע אחד", admD1: "יום אחד", admExpired: "פג %s", admUntil: "עד %s", admDuration: "הפעלה למשך", projLabel: "מכסת פרויקט · Nexos", reqExpired: "ההרשאה שלך פגה בתאריך %s.", github: "המשך עם GitHub", reqLink: "אין מפתח אישי? בקשת מכסת פרויקט", reqTitle: "בקשת מכסת פרויקט", reqLead: "אין לך מפתח אישי? ניתן לבקש מהמפעיל להפעיל עבורך מכסת פרויקט לתקופה מוגבלת. הבקשות יעברו דרך הפרויקט; הדפדפן שלך לעולם אינו רואה מפתח.", reqReason: "למה זה נדרש לך?", reqReasonPh: "לדוגמה: אני סוקר את דרישות ה-COM עבור בקר ה-ECU שלנו.", reqSend: "שליחת בקשה", reqPending: "הבקשה שלך מתאריך %s ממתינה לאישור.", reqWithdraw: "משיכת הבקשה", reqRejected: "הבקשה שלך נדחתה.", reqGranted: "פעיל עד %s.", reqSignIn: "יש להתחבר כדי שניתן יהיה לשייך אליך את האישור.", reqDone: "הבקשה נשלחה.", grantedToast: "מכסת הפרויקט הופעלה.", viaProject: "מכסת פרויקט", adm: "ניהול", admTitle: "בקשות למכסת פרויקט", admNone: "אין בקשות פתוחות.", admModel: "מודל (אופציונלי)", admNote: "הערה למבקש (אופציונלי)", admGrant: "הפעלה", admReject: "דחייה", admGrants: "מופעל", admRevoke: "שלילה", admRevokeHint: "תקף מיד: השירות בודק את ההרשאה בכל בקשה.", admDone: "נשמר.", provPick: "מאיזה ספק המפתח?", orSignIn: "או התחברות", signInRequired: "התחברות נוספת", optSignIn: "אופציונלי: התחברות עם חשבון", welcomeByok: "לאחר מכן תחבר את מפתח ה-API האישי שלך מספק AI.", headerConnect: "חיבור AI", geminiNote: "במסלול החינמי Google עשויה להשתמש בקלט שלך לשיפור מוצריה. לתוכן חסוי השתמשו במפתח עם חיוב פעיל.", byokLead: "לשם כך יש להשתמש במפתח API אישי מספק AI. הספק מחייב אותך ישירות על השימוש.", b1t: "המפתח שלך", b1: "הוא נשאר בדפדפן הזה ונשלח רק ישירות לספק, לעולם לא אלינו.", b2t: "העלויות שלך", b2: "משלמים רק על מה שצורכים אצל הספק. ל-Gemini יש מסלול חינמי מוגבל.", b3t: "יעיל", b3: "הצעות טובות מגיעות לאוצרים בלחיצה אחת.", google: "המשך עם Google", orMail: "או עם קישור בדוא״ל", mailPh: "name@example.com", sendLink: "שליחת קישור", fine: "אין צורך בסיסמה. להתחברות אנו שומרים רק את כתובת הדוא״ל שלך.", localSkip: "המשך ללא התחברות", sentTitle: "בדקו את תיבת הדואר", sentLead: "שלחנו קישור התחברות אל %s. לחצו עליו – תחזרו לכאן מחוברים.", otherDevice: "פתחתם את הדוא״ל במכשיר אחר?", pasteLead: "העתיקו את הקישור מהדוא״ל והדביקו כאן:", pastePh: "https://…", pasteGo: "התחברות", resend: "שליחה מחדש", otherMail: "כתובת אחרת", noMail: "לא הגיע דבר? בדקו גם בתיקיית הספאם.", resent: "הקישור נשלח מחדש.", confirmTitle: "כמעט סיימנו", confirmLead: "אנא אשרו את כתובת הדוא״ל שאליה נשלח הקישור.", confirmGo: "אישור", welcome: "ברוך הבא, %s!", welcomeAnon: "ברוך הבא!", connectLead: "עוד צעד אחד: חברו מודל AI. המפתח שלך נשאר בדפדפן זה.", recommended: "מומלץ", freeKey: "מסלול חינמי", keyLabel: "מפתח API", keyCreate: "יצירת מפתח", show: "הצגה", hide: "הסתרה", remember: "זכור במכשיר זה", connect: "חיבור", checking: "בודק מפתח…", keyOk: "מחובר – %n מודלים זמינים.", keyNoList: "המפתח נשמר. ספק זה אינו מציג רשימת מודלים; הזינו את מזהה המודל למטה.", keyBad: "הספק דחה את המפתח.", keyNet: "הספק אינו זמין כרגע.", local: "כלי CLI מקומיים", localFound: "נמצא במחשב זה:", useThis: "שימוש", activeModel: "מודל פעיל", modelId: "מזהה מודל", providers: "ספקים מחוברים", addProvider: "חיבור ספק נוסף", remove: "הסרה", signOut: "התנתקות", session: "הפעלה", storeNote: "המפתחות נשמרים באחסון הדפדפן של אתר זה. במחשבים משותפים בטלו את הסימון „זכור“.", viaKey: "מפתח אישי", viaLocal: "מקומי", chipSignIn: "התחברות לדיון AI", chipConnect: "חיבור מודל AI", gateSignIn: "התחברו בקצרה כדי לדון עם ה-AI – בחינם, עם Google או בקישור בדוא״ל.", gateKey: "לדיון עם ה-AI נדרש מפתח API אישי, למשל מ-Google AI Studio, Anthropic או OpenAI.", gateBtnSignIn: "התחברות", gateBtnKey: "חיבור מודל", errMail: "אנא הזינו כתובת דוא״ל תקינה.", errDomain: "כתובת זו טרם אושרה להתחברות.", errLink: "פג תוקף הקישור או שהוא כבר נוצל. פשוט בקשו קישור חדש.", errNet: "אין חיבור. אנא נסו שוב בעוד רגע.", errOff: "שיטת התחברות זו טרם הופעלה.", errGeneric: "הפעולה נכשלה: %s", signedIn: "מחובר בתור %s.", signedOut: "התנתקת.", issueClip: "ההצעה ארוכה והועתקה ללוח – הדביקו אותה בטופס GitHub שנפתח.", issueOpened: "טופס GitHub נפתח. לחיצה על „Submit new issue“ תשלח את ההצעה לאוצרים.", pasteHere: "<!-- הדביקו כאן את התוכן מהלוח -->" },
    id: { signIn: "Masuk", account: "Akun", close: "Tutup", heroTitle: "Diskusikan spesifikasi dengan AI", heroLead: "Tanyakan keterkaitan, periksa dependensi, dan usulkan perbaikan – langsung di samping teks.", reqView: "Lihat status permintaan", reqAgain: "Ajukan lagi", reqUpdate: "Simpan alasan", reqUpdated: "Alasan disimpan.", icoKeyOk: "Kunci sendiri berfungsi", icoKeyBad: "Kunci sendiri ditolak", icoGiftOpen: "Kuota proyek disetujui", icoGiftPending: "Kuota proyek diminta", icoGiftBad: "Kuota proyek ditolak atau kedaluwarsa", icoLocalOk: "AI lokal tersedia", icoLocalBad: "AI lokal tidak tersedia", noAccessHint: "Belum ada akses AI. Atur di sini.", answeredBy: "Dijawab oleh", icoKeyPart: "Sebagian kunci sendiri ditolak", localProbe: "Periksa lokal", localFoundAway: "Server lokal ditemukan di %s.", localOpen: "Buka halaman di sana", localNotFound: "Tidak ada server lokal yang merespons di %s.", secByok: "Kunci sendiri (BYOK)", storeLocal: "disimpan di penyimpanan browser situs ini", storeSession: "hanya disimpan untuk sesi ini", stNoKeys: "Belum ada kunci sendiri.", secLocal: "CLI AI lokal (localhost)", localNoServer: "Server lokal tidak dapat dijangkau. Jalankan _src/serve.py.", localOnlyLocal: "Hanya tersedia bila halaman dijalankan secara lokal melalui _src/serve.py.", back: "Kembali", tabStatus: "Status", tabAdd: "Tambah BYOK", stSources: "Akses AI Anda untuk diskusi", stKeyFailed: "terakhir ditolak", stWorks: "berfungsi", stSignedVia: "Masuk dengan %s", stNoSources: "Belum ada akses. Tambahkan kunci sendiri atau minta kuota.", stLocalTitle: "AI lokal", stProjExpired: "Kuota proyek kedaluwarsa pada %s", hdrOk: "Akses AI berfungsi", hdrPartial: "Akses AI sebagian tersedia", hdrNone: "tidak ada akses AI yang berfungsi", appleSetup: "Masuk dengan Apple belum disiapkan.", stProjActive: "aktif hingga %s", stProjNone: "belum diminta", dlgTitle: "Akses AI Anda", tabByok: "BYOK", tabQuota: "Minta kuota", stDiscuss: "Diskusi", stBackend: "Aksi backend", stBackendHint: "buat komentar, jalankan prompt", stAccount: "Masuk", stGithub: "GitHub (kurasi, masukan)", stNone: "tidak terhubung", stSignedOut: "belum masuk", stViaAction: "melalui GitHub Action operator", stGhOn: "token tersimpan", stGhLater: "terhubung saat Anda mengirim paket tinjauan", stProjUntil: "Kuota proyek hingga %s", stProjPending: "Kuota proyek diminta", recheck: "Periksa", hdrKi: "AI", stViaMail: "tautan email", stLocal: "CLI lokal", apple: "Lanjutkan dengan Apple", admBilling: "Penagihan", admBillVia: "Kuota proyek berjalan melalui", admAcc1: "Akun 1", admAcc2: "Akun 2", admAcc12: "Akun 1, Akun 2 bila diperlukan", admOpenai: "Tawarkan model OpenAI", admName: "Nama", admSave: "Simpan", admBillHint: "Berlaku mulai permintaan berikutnya (paling lama 30 detik).", projDenied: "Tidak ada akses yang sah untuk kuota proyek.", admD90: "90 hari", admD30: "30 hari", admD7: "1 minggu", admD1: "1 hari", admExpired: "kedaluwarsa %s", admUntil: "hingga %s", admDuration: "Aktifkan selama", projLabel: "Kuota proyek · Nexos", reqExpired: "Akses Anda kedaluwarsa pada %s.", github: "Lanjutkan dengan GitHub", reqLink: "Tidak punya kunci sendiri? Minta kuota proyek", reqTitle: "Minta kuota proyek", reqLead: "Tidak punya kunci sendiri? Minta operator mengaktifkan kuota proyek untuk Anda dalam jangka waktu terbatas. Permintaan berjalan melalui proyek; browser Anda tidak pernah melihat kunci.", reqReason: "Untuk apa Anda membutuhkannya?", reqReasonPh: "Misalnya: Saya meninjau kebutuhan COM untuk ECU kami.", reqSend: "Kirim permintaan", reqPending: "Permintaan Anda dari %s menunggu persetujuan.", reqWithdraw: "Tarik permintaan", reqRejected: "Permintaan Anda ditolak.", reqGranted: "Aktif hingga %s.", reqSignIn: "Masuk agar persetujuan dapat ditetapkan ke akun Anda.", reqDone: "Permintaan terkirim.", grantedToast: "Kuota proyek diaktifkan.", viaProject: "kuota proyek", adm: "Admin", admTitle: "Permintaan kuota proyek", admNone: "Tidak ada permintaan terbuka.", admModel: "Model (opsional)", admNote: "Catatan untuk pemohon (opsional)", admGrant: "Aktifkan", admReject: "Tolak", admGrants: "Aktif", admRevoke: "Cabut", admRevokeHint: "Berlaku segera: layanan memeriksa izin pada setiap permintaan.", admDone: "Disimpan.", provPick: "Dari penyedia mana kunci ini berasal?", orSignIn: "Atau masuk", signInRequired: "Masuk juga", optSignIn: "Opsional: masuk dengan akun", welcomeByok: "Selanjutnya Anda menghubungkan kunci API Anda sendiri dari penyedia AI.", headerConnect: "Hubungkan AI", geminiNote: "Pada tingkat gratis, Google dapat menggunakan masukan Anda untuk meningkatkan produknya. Untuk konten rahasia, gunakan kunci dengan penagihan aktif.", byokLead: "Untuk ini Anda membawa kunci API sendiri dari penyedia AI. Penyedia menagih penggunaan langsung kepada Anda.", b1t: "Kunci Anda", b1: "Tetap di browser ini dan hanya dikirim langsung ke penyedia, tidak pernah ke kami.", b2t: "Biaya Anda", b2: "Anda hanya membayar sesuai pemakaian di penyedia. Gemini menyediakan tingkat gratis terbatas.", b3t: "Efektif", b3: "Usulan yang baik sampai ke kurator dengan satu klik.", google: "Lanjutkan dengan Google", orMail: "atau dengan tautan email", mailPh: "nama@contoh.example", sendLink: "Kirim tautan", fine: "Tanpa kata sandi. Untuk masuk kami hanya menyimpan alamat email Anda.", localSkip: "Lanjutkan tanpa masuk", sentTitle: "Periksa kotak masuk Anda", sentLead: "Kami telah mengirim tautan masuk ke %s. Klik tautan itu – Anda akan kembali ke sini dalam keadaan masuk.", otherDevice: "Email dibuka di perangkat lain?", pasteLead: "Salin tautan dari email dan tempelkan di sini:", pastePh: "https://…", pasteGo: "Masuk", resend: "Kirim ulang", otherMail: "Alamat lain", noMail: "Belum diterima? Periksa juga folder spam.", resent: "Tautan dikirim ulang.", confirmTitle: "Hampir selesai", confirmLead: "Harap konfirmasi alamat email tujuan tautan tadi.", confirmGo: "Konfirmasi", welcome: "Selamat datang, %s!", welcomeAnon: "Selamat datang!", connectLead: "Satu langkah lagi: hubungkan model AI. Kunci Anda tetap di browser ini.", recommended: "Disarankan", freeKey: "tingkat gratis", keyLabel: "Kunci API", keyCreate: "Buat kunci", show: "Tampilkan", hide: "Sembunyikan", remember: "Ingat di perangkat ini", connect: "Hubungkan", checking: "Memeriksa kunci…", keyOk: "Terhubung – %n model tersedia.", keyNoList: "Kunci disimpan. Penyedia ini tidak menyediakan daftar model; masukkan ID model di bawah.", keyBad: "Penyedia menolak kunci tersebut.", keyNet: "Penyedia sedang tidak dapat dijangkau.", local: "CLI AI lokal", localFound: "Ditemukan di komputer ini:", useThis: "Gunakan", activeModel: "Model aktif", modelId: "ID model", providers: "Penyedia terhubung", addProvider: "Hubungkan penyedia lain", remove: "Hapus", signOut: "Keluar", session: "sesi", storeNote: "Kunci disimpan di penyimpanan browser situs ini. Di komputer bersama, hapus centang “ingat”.", viaKey: "kunci sendiri", viaLocal: "lokal", chipSignIn: "Masuk untuk diskusi AI", chipConnect: "Hubungkan model AI", gateSignIn: "Masuk sebentar untuk berdiskusi dengan AI – gratis, dengan Google atau tautan email.", gateKey: "Untuk diskusi AI Anda memerlukan kunci API sendiri, misalnya dari Google AI Studio, Anthropic, atau OpenAI.", gateBtnSignIn: "Masuk", gateBtnKey: "Hubungkan model", errMail: "Harap masukkan alamat email yang valid.", errDomain: "Alamat ini belum diaktifkan untuk masuk.", errLink: "Tautan sudah kedaluwarsa atau telah digunakan. Minta saja tautan baru.", errNet: "Tidak ada koneksi. Silakan coba lagi sebentar lagi.", errOff: "Metode masuk ini belum diaktifkan.", errGeneric: "Gagal: %s", signedIn: "Masuk sebagai %s.", signedOut: "Telah keluar.", issueClip: "Usulan terlalu panjang dan sudah disalin ke papan klip – tempelkan di formulir GitHub yang terbuka.", issueOpened: "Formulir GitHub dibuka. Klik “Submit new issue” untuk mengirim usulan ke kurator.", pasteHere: "<!-- Tempelkan isi dari papan klip di sini -->" },
    ja: { signIn: "ログイン", account: "アカウント", close: "閉じる", heroTitle: "AI と仕様を議論する", heroLead: "関連性を質問し、依存関係を確認し、改善案を提案できます — テキストのすぐ隣で。", reqView: "申請状況を見る", reqAgain: "再申請する", reqUpdate: "理由を保存", reqUpdated: "理由を保存しました。", icoKeyOk: "自分のキーは正常です", icoKeyBad: "自分のキーが拒否されました", icoGiftOpen: "プロジェクト枠が承認されました", icoGiftPending: "プロジェクト枠を申請中です", icoGiftBad: "プロジェクト枠が却下または期限切れです", icoLocalOk: "ローカル AI が利用可能です", icoLocalBad: "ローカル AI は利用できません", noAccessHint: "AI アクセスがありません。ここで設定できます。", answeredBy: "回答元", icoKeyPart: "一部の自分のキーが拒否されました", localProbe: "ローカルを確認", localFoundAway: "%s にローカルサーバーが見つかりました。", localOpen: "そちらでページを開く", localNotFound: "%s で応答するローカルサーバーがありません。", secByok: "自分のキー（BYOK）", storeLocal: "このサイトのブラウザーストレージに保存", storeSession: "このセッションのみ保存", stNoKeys: "自分のキーはまだありません。", secLocal: "ローカル AI CLI（localhost）", localNoServer: "ローカルサーバーに接続できません。_src/serve.py を起動してください。", localOnlyLocal: "_src/serve.py 経由でローカル実行している場合のみ利用できます。", back: "戻る", tabStatus: "状態", tabAdd: "BYOK を追加", stSources: "議論に使う AI アクセス", stKeyFailed: "直近で拒否", stWorks: "正常", stSignedVia: "%s でログイン中", stNoSources: "アクセスがまだありません。自分のキーを追加するか、プロジェクト枠を申請してください。", stLocalTitle: "ローカル AI", stProjExpired: "プロジェクト枠は %s に期限切れになりました", hdrOk: "AI アクセスは正常です", hdrPartial: "AI アクセスは一部利用可能です", hdrNone: "利用可能な AI アクセスがありません", appleSetup: "Apple でのログインはまだ設定されていません。", stProjActive: "%s まで有効", stProjNone: "未申請", dlgTitle: "AI アクセス", tabByok: "BYOK", tabQuota: "枠を申請", stDiscuss: "議論", stBackend: "バックエンド操作", stBackendHint: "解説の生成、プロンプト実行", stAccount: "ログイン", stGithub: "GitHub（キュレーション、フィードバック）", stNone: "未接続", stSignedOut: "未ログイン", stViaAction: "運営者の GitHub Action 経由", stGhOn: "トークン保存済み", stGhLater: "レビューパッケージ送信時に接続されます", stProjUntil: "%s までのプロジェクト枠", stProjPending: "プロジェクト枠を申請中", recheck: "確認", hdrKi: "AI", stViaMail: "メールリンク", stLocal: "ローカル CLI", apple: "Apple で続行", admBilling: "課金", admBillVia: "プロジェクト枠の経路", admAcc1: "アカウント 1", admAcc2: "アカウント 2", admAcc12: "アカウント 1、必要に応じアカウント 2", admOpenai: "OpenAI モデルを提供", admName: "名前", admSave: "保存", admBillHint: "次のリクエストから適用されます（最大 30 秒以内）。", projDenied: "プロジェクト枠の有効な承認がありません。", admD90: "90 日", admD30: "30 日", admD7: "1 週間", admD1: "1 日", admExpired: "期限切れ %s", admUntil: "%s まで", admDuration: "有効期間", projLabel: "プロジェクト枠 · Nexos", reqExpired: "承認は %s に期限切れになりました。", github: "GitHub で続行", reqLink: "自分のキーがありませんか？ プロジェクト枠を申請", reqTitle: "プロジェクト枠を申請", reqLead: "自分のキーがない場合は、一定期間のプロジェクト枠の有効化を運営者に申請できます。リクエストはプロジェクト経由で処理され、ブラウザーにキーは渡りません。", reqReason: "利用目的", reqReasonPh: "例：ECU の COM 要件をレビューしています。", reqSend: "申請を送信", reqPending: "%s の申請は承認待ちです。", reqWithdraw: "申請を取り下げる", reqRejected: "申請は却下されました。", reqGranted: "%s まで有効です。", reqSignIn: "承認を紐づけるためにログインしてください。", reqDone: "申請を送信しました。", grantedToast: "プロジェクト枠が有効になりました。", viaProject: "プロジェクト枠", adm: "管理", admTitle: "プロジェクト枠の申請", admNone: "未処理の申請はありません。", admModel: "モデル（任意）", admNote: "申請者へのメモ（任意）", admGrant: "承認", admReject: "却下", admGrants: "有効化済み", admRevoke: "取り消す", admRevokeHint: "即時反映：サービスはリクエストごとに承認を確認します。", admDone: "保存しました。", provPick: "どのプロバイダーのキーですか？", orSignIn: "またはログイン", signInRequired: "追加でログイン", optSignIn: "任意：アカウントでログイン", welcomeByok: "次に、AI プロバイダーの自分の API キーを接続します。", headerConnect: "AI を接続", geminiNote: "無料枠では、Google が製品改善のために入力を使用する場合があります。機密内容には課金有効なキーを使用してください。", byokLead: "AI プロバイダーの自分の API キーを使用します。利用料金はプロバイダーから直接請求されます。", b1t: "自分のキー", b1: "キーはこのブラウザー内に留まり、プロバイダーに直接送信されます。当サイトには送られません。", b2t: "自分のコスト", b2: "プロバイダーでの利用分のみ支払います。Gemini には制限付きの無料枠があります。", b3t: "効果的", b3: "良い提案はワンクリックでキュレーターに届きます。", google: "Google で続行", orMail: "またはメールリンクで", mailPh: "name@example.com", sendLink: "リンクを送信", fine: "パスワード不要です。ログインのためにメールアドレスのみ保存します。", localSkip: "ログインせずに続行", sentTitle: "受信トレイを確認してください", sentLead: "%s にログインリンクを送信しました。クリックするとログイン状態でこのページに戻ります。", otherDevice: "別の端末でメールを開きましたか？", pasteLead: "メールのリンクをコピーしてここに貼り付けてください：", pastePh: "https://…", pasteGo: "ログイン", resend: "再送信", otherMail: "別のアドレスを使う", noMail: "届きませんか？ 迷惑メールフォルダーも確認してください。", resent: "リンクを再送信しました。", confirmTitle: "あと少しです", confirmLead: "リンクの送信先メールアドレスを確認してください。", confirmGo: "確認", welcome: "ようこそ、%s さん！", welcomeAnon: "ようこそ！", connectLead: "あと 1 ステップ：AI モデルを接続します。キーはこのブラウザー内に留まります。", recommended: "推奨", freeKey: "無料枠", keyLabel: "API キー", keyCreate: "キーを作成", show: "表示", hide: "非表示", remember: "この端末に記憶する", connect: "接続", checking: "キーを確認中…", keyOk: "接続完了 – %n 個のモデルが利用可能です。", keyNoList: "キーを保存しました。このプロバイダーはモデル一覧を提供していないため、下にモデル ID を入力してください。", keyBad: "プロバイダーがキーを拒否しました。", keyNet: "現在プロバイダーに接続できません。", local: "ローカル AI CLI", localFound: "このコンピューターで見つかりました：", useThis: "使用", activeModel: "使用中のモデル", modelId: "モデル ID", providers: "接続済みプロバイダー", addProvider: "別のプロバイダーを接続", remove: "削除", signOut: "ログアウト", session: "セッション", storeNote: "キーはこのサイトのブラウザーストレージに保存されます。共有コンピューターでは「記憶する」のチェックを外してください。", viaKey: "自分のキー", viaLocal: "ローカル", chipSignIn: "ログインして AI と議論", chipConnect: "AI モデルを接続", gateSignIn: "AI と議論するにはログインしてください — 無料、Google またはメールリンク対応。", gateKey: "AI との議論には、Google AI Studio、Anthropic、OpenAI などの自分の API キーが必要です。", gateBtnSignIn: "ログイン", gateBtnKey: "モデルを接続", errMail: "有効なメールアドレスを入力してください。", errDomain: "このアドレスはログインが許可されていません。", errLink: "リンクの期限が切れているか、すでに使用されています。新しいリンクを送信してください。", errNet: "接続できません。しばらくしてからもう一度お試しください。", errOff: "このログイン方法はまだ有効になっていません。", errGeneric: "エラーが発生しました：%s", signedIn: "%s としてログインしました。", signedOut: "ログアウトしました。", issueClip: "提案が長いためクリップボードにコピーしました — 開いた GitHub フォームに貼り付けてください。", issueOpened: "GitHub フォームを開きました。「Submit new issue」でキュレーターに送信されます。", pasteHere: "<!-- クリップボードの内容をここに貼り付けてください -->" }
  },
  L6: {
    de: { prioHint: "Reihenfolge = Priorität: Es antwortet der oberste nutzbare Zugang. Am Griff ziehen oder mit den Pfeiltasten verschieben.",
          gripLabel: "%s verschieben, Rang %n",
          prioMoved: "%s jetzt an Rang %n von %t.", answersNow: "antwortet", secModel: "Modell",
          srcLocal: "Lokale KI-CLIs", srcProject: "Projektkontingent", srcByok: "Eigene Schlüssel",
          prioTop: "%s steht jetzt an Rang 1 und antwortet.", prioTopWait: "%s steht jetzt an Rang 1.",
          prioAlready: "%s steht schon an Rang 1.",
          prioUnhealthy: "%s ist gerade nicht nutzbar (%r). Die Reihenfolge bleibt; hier lässt es sich prüfen oder einrichten.",
          icoPromote: "Klick: an Rang 1 setzen",
          cliActive: "Aktive CLI", cliFallback: "Ausweichen, wenn das Kontingent erschöpft oder die CLI nicht erreichbar ist",
          cliFallbackNone: "– kein Ausweichen –", cliFallbackN: "Ausweich-CLI %s", cliFbShort: "Ausweich %s", cliDefaultModel: "Standardmodell",
          cliChecking: "Prüfe alle CLIs …", cliFoundN: "%n CLIs gefunden.", cliFound1: "1 CLI gefunden.",
          st_healthy: "bereit", st_unauthenticated: "nicht angemeldet", st_error: "Fehler", st_quota: "Kontingent erschöpft",
          st_unreachable: "nicht installiert", st_untested: "ungeprüft",
          kind_quota: "Kontingent erschöpft", kind_auth: "nicht angemeldet", kind_unavailable: "nicht erreichbar",
          kind_timeout: "Zeitüberschreitung", kind_error: "Fehler",
          answeredInstead: "statt %s: %r", fallbackNow: "%s: %r – %t antwortet …" },
    en: { prioHint: "Order = priority: the topmost usable access answers. Drag by the handle or move with the arrow keys.",
          gripLabel: "Move %s, rank %n",
          prioMoved: "%s is now rank %n of %t.", answersNow: "answers", secModel: "Model",
          srcLocal: "Local AI CLIs", srcProject: "Project quota", srcByok: "Own keys",
          prioTop: "%s is now rank 1 and answers.", prioTopWait: "%s is now rank 1.",
          prioAlready: "%s is already rank 1.",
          prioUnhealthy: "%s is not usable right now (%r). The order stays; you can check or set it up here.",
          icoPromote: "Click: make rank 1",
          cliActive: "Active CLI", cliFallback: "Fall back when the quota is used up or the CLI cannot be reached",
          cliFallbackNone: "– no fallback –", cliFallbackN: "Fallback CLI %s", cliFbShort: "fallback %s", cliDefaultModel: "default model",
          cliChecking: "Checking all CLIs …", cliFoundN: "%n CLIs found.", cliFound1: "1 CLI found.",
          st_healthy: "ready", st_unauthenticated: "not signed in", st_error: "error", st_quota: "quota used up",
          st_unreachable: "not installed", st_untested: "not checked",
          kind_quota: "quota used up", kind_auth: "not signed in", kind_unavailable: "not reachable",
          kind_timeout: "timed out", kind_error: "error",
          answeredInstead: "instead of %s: %r", fallbackNow: "%s: %r – %t answers …" },
    es: { prioHint: "Orden = prioridad: responde el primer acceso utilizable. Arrastra por el asa o muévelo con las flechas.",
          answersNow: "responde", secModel: "Modelo", cliActive: "CLI activa", icoPromote: "Clic: poner en el puesto 1",
          answeredInstead: "en lugar de %s: %r",
          cliChecking: "Comprobando todas las CLI…",
          cliDefaultModel: "modelo predeterminado",
          cliFallback: "Usar una alternativa si se agota la cuota o no se puede acceder a la CLI",
          cliFallbackN: "CLI alternativa %s",
          cliFallbackNone: "– sin alternativa –",
          cliFbShort: "alternativa %s",
          cliFound1: "Se encontró 1 CLI.",
          cliFoundN: "Se encontraron %n CLI.",
          fallbackNow: "%s: %r; responde %t…",
          gripLabel: "Mover %s, puesto %n",
          kind_auth: "sesión sin iniciar",
          kind_error: "error",
          kind_quota: "cuota agotada",
          kind_timeout: "tiempo de espera agotado",
          kind_unavailable: "no accesible",
          prioAlready: "%s ya está en el primer puesto.",
          prioMoved: "%s está ahora en el puesto %n de %t.",
          prioTop: "%s está ahora en el primer puesto y responde.",
          prioTopWait: "%s está ahora en el primer puesto.",
          prioUnhealthy: "%s no se puede usar ahora (%r). Se conserva el orden. Puedes comprobar o configurar el acceso aquí.",
          srcByok: "Claves propias",
          srcLocal: "CLI locales de IA",
          srcProject: "Cuota del proyecto",
          st_error: "error",
          st_healthy: "lista",
          st_quota: "cuota agotada",
          st_unauthenticated: "sesión sin iniciar",
          st_unreachable: "no instalada",
          st_untested: "sin comprobar" },
    pt: { prioHint: "Ordem = prioridade: responde o primeiro acesso utilizável. Arraste pela alça ou mova com as setas.",
          answersNow: "responde", secModel: "Modelo", cliActive: "CLI ativa", icoPromote: "Clique: colocar em 1º",
          answeredInstead: "em vez de %s: %r",
          cliChecking: "Verificando todas as CLIs…",
          cliDefaultModel: "modelo padrão",
          cliFallback: "Usar uma alternativa se a cota acabar ou se a CLI estiver inacessível",
          cliFallbackN: "CLI alternativa %s",
          cliFallbackNone: "– sem alternativa –",
          cliFbShort: "alternativa %s",
          cliFound1: "1 CLI encontrada.",
          cliFoundN: "%n CLIs encontradas.",
          fallbackNow: "%s: %r – %t está respondendo…",
          gripLabel: "Mover %s, posição %n",
          kind_auth: "sem sessão iniciada",
          kind_error: "erro",
          kind_quota: "cota esgotada",
          kind_timeout: "tempo limite excedido",
          kind_unavailable: "inacessível",
          prioAlready: "%s já está em primeiro lugar.",
          prioMoved: "%s agora ocupa a posição %n de %t.",
          prioTop: "%s agora está em primeiro lugar e responde.",
          prioTopWait: "%s agora está em primeiro lugar.",
          prioUnhealthy: "%s está indisponível no momento (%r). A ordem é mantida. Você pode verificar ou configurar esse acesso aqui.",
          srcByok: "Chaves próprias",
          srcLocal: "CLIs locais de IA",
          srcProject: "Cota do projeto",
          st_error: "erro",
          st_healthy: "pronta",
          st_quota: "cota esgotada",
          st_unauthenticated: "sem sessão iniciada",
          st_unreachable: "não instalada",
          st_untested: "não verificada" },
    fr: { prioHint: "Ordre = priorité : le premier accès utilisable répond. Glisser par la poignée ou déplacer avec les flèches.",
          answersNow: "répond", secModel: "Modèle", cliActive: "CLI active", icoPromote: "Clic : mettre au rang 1",
          answeredInstead: "à la place de %s : %r",
          cliChecking: "Vérification de toutes les CLI…",
          cliDefaultModel: "modèle par défaut",
          cliFallback: "Utiliser une solution de secours si le quota est épuisé ou si la CLI est inaccessible",
          cliFallbackN: "CLI de secours %s",
          cliFallbackNone: "– aucune solution de secours –",
          cliFbShort: "secours %s",
          cliFound1: "1 CLI trouvée.",
          cliFoundN: "%n CLI trouvées.",
          fallbackNow: "%s : %r – %t répond…",
          gripLabel: "Déplacer %s, rang %n",
          kind_auth: "session fermée",
          kind_error: "erreur",
          kind_quota: "quota épuisé",
          kind_timeout: "délai dépassé",
          kind_unavailable: "inaccessible",
          prioAlready: "%s occupe déjà le premier rang.",
          prioMoved: "%s occupe maintenant le rang %n sur %t.",
          prioTop: "%s occupe maintenant le premier rang et répond.",
          prioTopWait: "%s occupe maintenant le premier rang.",
          prioUnhealthy: "%s est inutilisable pour le moment (%r). L’ordre est conservé. Vous pouvez vérifier ou configurer cet accès ici.",
          srcByok: "Clés personnelles",
          srcLocal: "CLI d’IA locales",
          srcProject: "Quota du projet",
          st_error: "erreur",
          st_healthy: "prête",
          st_quota: "quota épuisé",
          st_unauthenticated: "session fermée",
          st_unreachable: "non installée",
          st_untested: "non vérifiée" },
    ru: { prioHint: "Порядок = приоритет: отвечает первый доступный вариант. Перетащите за ручку или используйте стрелки.",
          answersNow: "отвечает", secModel: "Модель", cliActive: "Активный CLI", icoPromote: "Щелчок: на первое место",
          answeredInstead: "вместо %s: %r",
          cliChecking: "Проверка всех CLI…",
          cliDefaultModel: "модель по умолчанию",
          cliFallback: "Использовать запасной вариант, если квота исчерпана или CLI недоступен",
          cliFallbackN: "Запасной CLI %s",
          cliFallbackNone: "– без запасного варианта –",
          cliFbShort: "запасной вариант %s",
          cliFound1: "Найден 1 CLI.",
          cliFoundN: "Найдено CLI: %n.",
          fallbackNow: "%s: %r — отвечает %t…",
          gripLabel: "Переместить %s, позиция %n",
          kind_auth: "вход не выполнен",
          kind_error: "ошибка",
          kind_quota: "квота исчерпана",
          kind_timeout: "время ожидания истекло",
          kind_unavailable: "нет связи",
          prioAlready: "%s уже на первом месте.",
          prioMoved: "%s теперь на позиции %n из %t.",
          prioTop: "%s теперь на первом месте и отвечает.",
          prioTopWait: "%s теперь на первом месте.",
          prioUnhealthy: "Сейчас %s использовать нельзя (%r). Порядок сохранён. Здесь можно проверить или настроить доступ.",
          srcByok: "Собственные ключи",
          srcLocal: "Локальные CLI для ИИ",
          srcProject: "Квота проекта",
          st_error: "ошибка",
          st_healthy: "готов к работе",
          st_quota: "квота исчерпана",
          st_unauthenticated: "вход не выполнен",
          st_unreachable: "не установлен",
          st_untested: "не проверен" },
    ar: { prioHint: "الترتيب = الأولوية: يجيب أول وصول قابل للاستخدام. اسحب من المقبض أو حرّك بمفاتيح الأسهم.",
          answersNow: "يجيب", secModel: "النموذج", cliActive: "واجهة CLI النشطة", icoPromote: "انقر: إلى المرتبة 1",
          answeredInstead: "بدلًا من %s: %r",
          cliChecking: "جارٍ فحص جميع واجهات CLI …",
          cliDefaultModel: "النموذج الافتراضي",
          cliFallback: "استخدم بديلًا عند نفاد الحصة أو تعذّر الوصول إلى واجهة CLI",
          cliFallbackN: "واجهة CLI البديلة %s",
          cliFallbackNone: "– لا بديل –",
          cliFbShort: "البديل %s",
          cliFound1: "عُثر على واجهة CLI واحدة.",
          cliFoundN: "عدد واجهات CLI التي عُثر عليها: %n.",
          fallbackNow: "%s: %r – يجيب %t …",
          gripLabel: "نقل %s، المرتبة %n",
          kind_auth: "لم يتم تسجيل الدخول",
          kind_error: "خطأ",
          kind_quota: "نفدت الحصة",
          kind_timeout: "انتهت مهلة الانتظار",
          kind_unavailable: "يتعذّر الوصول",
          prioAlready: "%s في المرتبة الأولى بالفعل.",
          prioMoved: "أصبح %s في المرتبة %n من %t.",
          prioTop: "أصبح %s في المرتبة الأولى وسيتولى الإجابة.",
          prioTopWait: "أصبح %s في المرتبة الأولى.",
          prioUnhealthy: "لا يمكن استخدام %s الآن (%r). يبقى الترتيب كما هو، ويمكنك فحصه أو إعداده هنا.",
          srcByok: "المفاتيح الخاصة",
          srcLocal: "واجهات CLI المحلية للذكاء الاصطناعي",
          srcProject: "حصة المشروع",
          st_error: "خطأ",
          st_healthy: "جاهز",
          st_quota: "نفدت الحصة",
          st_unauthenticated: "لم يتم تسجيل الدخول",
          st_unreachable: "غير مثبّت",
          st_untested: "لم يُفحص" },
    hi: { prioHint: "क्रम = प्राथमिकता: सबसे ऊपर का उपयोगी एक्सेस जवाब देता है। हैंडल से खींचें या तीर कुंजियों से खिसकाएँ।",
          answersNow: "जवाब देता है", secModel: "मॉडल", cliActive: "सक्रिय CLI", icoPromote: "क्लिक: पहले स्थान पर",
          answeredInstead: "%s की जगह: %r",
          cliChecking: "सभी CLI की जाँच हो रही है …",
          cliDefaultModel: "डिफ़ॉल्ट मॉडल",
          cliFallback: "कोटा समाप्त होने या CLI तक पहुँच न मिलने पर विकल्प इस्तेमाल करें",
          cliFallbackN: "वैकल्पिक CLI %s",
          cliFallbackNone: "– कोई विकल्प नहीं –",
          cliFbShort: "विकल्प %s",
          cliFound1: "1 CLI मिली।",
          cliFoundN: "%n CLI मिलीं।",
          fallbackNow: "%s: %r – %t जवाब दे रहा है …",
          gripLabel: "%s को खिसकाएँ, स्थान %n",
          kind_auth: "साइन इन नहीं है",
          kind_error: "त्रुटि",
          kind_quota: "कोटा समाप्त",
          kind_timeout: "समय-सीमा समाप्त",
          kind_unavailable: "पहुँच से बाहर",
          prioAlready: "%s पहले से पहले स्थान पर है।",
          prioMoved: "%s अब %t में से %nवें स्थान पर है।",
          prioTop: "%s अब पहले स्थान पर है और जवाब देता है।",
          prioTopWait: "%s अब पहले स्थान पर है।",
          prioUnhealthy: "अभी %s का उपयोग नहीं किया जा सकता (%r)। क्रम बरकरार है। आप यहाँ इसकी जाँच या सेटअप कर सकते हैं।",
          srcByok: "अपनी कुंजियाँ",
          srcLocal: "स्थानीय AI CLI",
          srcProject: "प्रोजेक्ट कोटा",
          st_error: "त्रुटि",
          st_healthy: "तैयार",
          st_quota: "कोटा समाप्त",
          st_unauthenticated: "साइन इन नहीं है",
          st_unreachable: "इंस्टॉल नहीं है",
          st_untested: "जाँच नहीं हुई" },
    ko: { prioHint: "순서 = 우선순위: 사용 가능한 맨 위 항목이 답합니다. 손잡이를 끌거나 화살표 키로 옮기세요.",
          answersNow: "응답", secModel: "모델", cliActive: "활성 CLI", icoPromote: "클릭: 1순위로",
          answeredInstead: "%s 대신: %r",
          cliChecking: "모든 CLI 확인 중…",
          cliDefaultModel: "기본 모델",
          cliFallback: "할당량을 모두 사용했거나 CLI에 연결할 수 없으면 대체 CLI 사용",
          cliFallbackN: "대체 CLI %s",
          cliFallbackNone: "– 대체 CLI 없음 –",
          cliFbShort: "대체 %s",
          cliFound1: "CLI 1개를 찾았습니다.",
          cliFoundN: "CLI %n개를 찾았습니다.",
          fallbackNow: "%s: %r – %t 응답 중…",
          gripLabel: "%s 이동, %n순위",
          kind_auth: "로그인하지 않음",
          kind_error: "오류",
          kind_quota: "할당량 소진",
          kind_timeout: "시간 초과",
          kind_unavailable: "연결할 수 없음",
          prioAlready: "%s이(가) 이미 1순위입니다.",
          prioMoved: "%s이(가) 이제 %t개 중 %n순위입니다.",
          prioTop: "%s이(가) 이제 1순위이며 응답합니다.",
          prioTopWait: "%s이(가) 이제 1순위입니다.",
          prioUnhealthy: "현재 %s을(를) 사용할 수 없습니다(%r). 순서는 유지됩니다. 여기서 확인하거나 설정할 수 있습니다.",
          srcByok: "개인 키",
          srcLocal: "로컬 AI CLI",
          srcProject: "프로젝트 할당량",
          st_error: "오류",
          st_healthy: "준비됨",
          st_quota: "할당량 소진",
          st_unauthenticated: "로그인하지 않음",
          st_unreachable: "설치되지 않음",
          st_untested: "확인하지 않음" },
    zh: { prioHint: "顺序即优先级：由最上方可用的访问方式回答。拖动手柄或用方向键移动。",
          answersNow: "回答", secModel: "模型", cliActive: "当前 CLI", icoPromote: "点击：设为第 1 位",
          answeredInstead: "代替 %s：%r",
          cliChecking: "正在检查所有 CLI…",
          cliDefaultModel: "默认模型",
          cliFallback: "额度用完或无法连接 CLI 时使用备选项",
          cliFallbackN: "备选 CLI %s",
          cliFallbackNone: "– 无备选项 –",
          cliFbShort: "备选项 %s",
          cliFound1: "找到 1 个 CLI。",
          cliFoundN: "找到 %n 个 CLI。",
          fallbackNow: "%s：%r — %t 正在回答…",
          gripLabel: "移动 %s，当前排第 %n 位",
          kind_auth: "未登录",
          kind_error: "错误",
          kind_quota: "额度已用完",
          kind_timeout: "超时",
          kind_unavailable: "无法连接",
          prioAlready: "%s 已排在第 1 位。",
          prioMoved: "%s 现排在第 %n 位，共 %t 项。",
          prioTop: "%s 现排在第 1 位，并将负责回答。",
          prioTopWait: "%s 现排在第 1 位。",
          prioUnhealthy: "%s 目前不可用（%r）。顺序保持不变，你可以在此检查或配置该访问方式。",
          srcByok: "自有密钥",
          srcLocal: "本地 AI CLI",
          srcProject: "项目额度",
          st_error: "错误",
          st_healthy: "就绪",
          st_quota: "额度已用完",
          st_unauthenticated: "未登录",
          st_unreachable: "未安装",
          st_untested: "未检查" },
    nl: { prioHint: "Volgorde = prioriteit: de bovenste bruikbare toegang antwoordt. Sleep aan de greep of verplaats met de pijltjestoetsen.",
          answersNow: "antwoordt", secModel: "Model", cliActive: "Actieve CLI", icoPromote: "Klik: naar plek 1",
          answeredInstead: "in plaats van %s: %r",
          cliChecking: "Alle CLI’s worden gecontroleerd …",
          cliDefaultModel: "standaardmodel",
          cliFallback: "Gebruik een alternatief als het quotum op is of de CLI onbereikbaar is",
          cliFallbackN: "Alternatieve CLI %s",
          cliFallbackNone: "– geen alternatief –",
          cliFbShort: "alternatief %s",
          cliFound1: "1 CLI gevonden.",
          cliFoundN: "%n CLI’s gevonden.",
          fallbackNow: "%s: %r – %t antwoordt …",
          gripLabel: "Verplaats %s, plaats %n",
          kind_auth: "niet aangemeld",
          kind_error: "fout",
          kind_quota: "quotum opgebruikt",
          kind_timeout: "wachttijd verstreken",
          kind_unavailable: "onbereikbaar",
          prioAlready: "%s staat al op de eerste plaats.",
          prioMoved: "%s staat nu op plaats %n van %t.",
          prioTop: "%s staat nu op de eerste plaats en antwoordt.",
          prioTopWait: "%s staat nu op de eerste plaats.",
          prioUnhealthy: "%s is op dit moment niet bruikbaar (%r). De volgorde blijft behouden. Je kunt deze toegang hier controleren of instellen.",
          srcByok: "Eigen sleutels",
          srcLocal: "Lokale AI-CLI’s",
          srcProject: "Projectquotum",
          st_error: "fout",
          st_healthy: "gereed",
          st_quota: "quotum opgebruikt",
          st_unauthenticated: "niet aangemeld",
          st_unreachable: "niet geïnstalleerd",
          st_untested: "niet gecontroleerd" },
    bn: { prioHint: "ক্রম = অগ্রাধিকার: শীর্ষে থাকা কার্যকর অ্যাক্সেসটি উত্তর দেবে। হ্যান্ডেল টেনে বা তীর কী দিয়ে সরান।", gripLabel: "%s সরান, ক্রম %n", prioMoved: "%s এখন %t-এর মধ্যে %n নম্বর অবস্থানে।", answersNow: "উত্তর দেয়", secModel: "মডেল", srcLocal: "স্থানীয় AI CLI", srcProject: "প্রকল্প কোটা", srcByok: "নিজস্ব কী", prioTop: "%s এখন ১ নম্বর অবস্থানে আছে এবং উত্তর দেবে।", prioTopWait: "%s এখন ১ নম্বর অবস্থানে আছে।", prioAlready: "%s ইতিমধ্যেই ১ নম্বর অবস্থানে আছে।", prioUnhealthy: "%s এখন ব্যবহারযোগ্য নয় (%r)। ক্রম অপরিবর্তিত থাকবে; এখানে তা যাচাই বা সেট আপ করা যাবে।", icoPromote: "ক্লিক: ১ নম্বরে নিন", cliActive: "সক্রিয় CLI", cliFallback: "কোটা শেষ হলে বা CLI-তে পৌঁছানো না গেলে বিকল্প ব্যবহার করুন", cliFallbackNone: "– বিকল্প নেই –", cliFallbackN: "বিকল্প CLI %s", cliFbShort: "বিকল্প %s", cliDefaultModel: "ডিফল্ট মডেল", cliChecking: "সব CLI যাচাই করা হচ্ছে …", cliFoundN: "%nটি CLI পাওয়া গেছে।", cliFound1: "১টি CLI পাওয়া গেছে।", st_healthy: "প্রস্তুত", st_unauthenticated: "সাইন ইন করা নেই", st_error: "ত্রুটি", st_quota: "কোটা শেষ", st_unreachable: "ইনস্টল করা নেই", st_untested: "যাচাই করা হয়নি", kind_quota: "কোটা শেষ", kind_auth: "সাইন ইন করা নেই", kind_unavailable: "পৌঁছানো যাচ্ছে না", kind_timeout: "সময় শেষ", kind_error: "ত্রুটি", answeredInstead: "%s-এর পরিবর্তে: %r", fallbackNow: "%s: %r – %t উত্তর দিচ্ছে …" },
    he: { prioHint: "סדר = עדיפות: הגישה העליונה הזמינה תשיב. גררו בידית או הזיזו עם מקשי החצים.", gripLabel: "הזזת %s, דירוג %n", prioMoved: "%s כעת בדירוג %n מתוך %t.", answersNow: "משיב", secModel: "מודל", srcLocal: "כלי CLI מקומיים", srcProject: "מכסת פרויקט", srcByok: "מפתחות אישיים", prioTop: "%s כעת בדירוג 1 ומשיב.", prioTopWait: "%s כעת בדירוג 1.", prioAlready: "%s כבר בדירוג 1.", prioUnhealthy: "%s אינו זמין כרגע (%r). הסדר נשמר; ניתן לבדוק או להגדיר כאן.", icoPromote: "לחיצה: קידום לדירוג 1", cliActive: "CLI פעיל", cliFallback: "מעבר לגיבוי כשהמכסה נגמרת או ה-CLI אינו זמין", cliFallbackNone: "– ללא גיבוי –", cliFallbackN: "CLI גיבוי %s", cliFbShort: "גיבוי %s", cliDefaultModel: "מודל ברירת מחדל", cliChecking: "בודק את כל כלי ה-CLI …", cliFoundN: "נמצאו %n כלי CLI.", cliFound1: "נמצא כלי CLI אחד.", st_healthy: "מוכן", st_unauthenticated: "לא מחובר", st_error: "שגיאה", st_quota: "המכסה נגמרה", st_unreachable: "לא מותקן", st_untested: "לא נבדק", kind_quota: "המכסה נגמרה", kind_auth: "לא מחובר", kind_unavailable: "אינו זמין", kind_timeout: "תם הזמן הקצוב", kind_error: "שגיאה", answeredInstead: "במקום %s: %r", fallbackNow: "%s: %r – %t משיב …" },
    id: { prioHint: "Urutan = prioritas: akses teratas yang dapat dipakai akan menjawab. Seret pegangan atau geser dengan tombol panah.", gripLabel: "Pindahkan %s, peringkat %n", prioMoved: "%s kini di peringkat %n dari %t.", answersNow: "menjawab", secModel: "Model", srcLocal: "CLI AI lokal", srcProject: "Kuota proyek", srcByok: "Kunci sendiri", prioTop: "%s kini di peringkat 1 dan menjawab.", prioTopWait: "%s kini di peringkat 1.", prioAlready: "%s sudah di peringkat 1.", prioUnhealthy: "%s sedang tidak dapat digunakan (%r). Urutan tetap; Anda dapat memeriksa atau mengaturnya di sini.", icoPromote: "Klik: jadikan peringkat 1", cliActive: "CLI aktif", cliFallback: "Beralih bila kuota habis atau CLI tidak dapat dijangkau", cliFallbackNone: "– tanpa cadangan –", cliFallbackN: "CLI cadangan %s", cliFbShort: "cadangan %s", cliDefaultModel: "model bawaan", cliChecking: "Memeriksa semua CLI …", cliFoundN: "%n CLI ditemukan.", cliFound1: "1 CLI ditemukan.", st_healthy: "siap", st_unauthenticated: "belum masuk", st_error: "galat", st_quota: "kuota habis", st_unreachable: "tidak terpasang", st_untested: "belum diperiksa", kind_quota: "kuota habis", kind_auth: "belum masuk", kind_unavailable: "tidak dapat dijangkau", kind_timeout: "habis waktu", kind_error: "galat", answeredInstead: "sebagai pengganti %s: %r", fallbackNow: "%s: %r – %t menjawab …" },
    ja: { prioHint: "順序＝優先度：利用可能な最上位のアクセスが回答します。ハンドルをドラッグするか矢印キーで移動してください。", gripLabel: "%s を移動、順位 %n", prioMoved: "%s は %t 件中 %n 位になりました。", answersNow: "回答中", secModel: "モデル", srcLocal: "ローカル AI CLI", srcProject: "プロジェクト枠", srcByok: "自分のキー", prioTop: "%s は 1 位になり回答します。", prioTopWait: "%s は 1 位になりました。", prioAlready: "%s はすでに 1 位です。", prioUnhealthy: "%s は現在利用できません（%r）。順序は維持されます。ここで確認または設定できます。", icoPromote: "クリック：1 位にする", cliActive: "使用する CLI", cliFallback: "上限到達または CLI 未接続時のフォールバック", cliFallbackNone: "– フォールバックなし –", cliFallbackN: "フォールバック CLI %s", cliFbShort: "フォールバック %s", cliDefaultModel: "既定モデル", cliChecking: "すべての CLI を確認中 …", cliFoundN: "%n 件の CLI が見つかりました。", cliFound1: "1 件の CLI が見つかりました。", st_healthy: "準備完了", st_unauthenticated: "未ログイン", st_error: "エラー", st_quota: "上限到達", st_unreachable: "未インストール", st_untested: "未確認", kind_quota: "上限到達", kind_auth: "未ログイン", kind_unavailable: "接続不可", kind_timeout: "タイムアウト", kind_error: "エラー", answeredInstead: "%s の代わり：%r", fallbackNow: "%s：%r – %t が回答中 …" }
  },
  L7: {
    de: { fbAdmTitle: "Eingegangenes Feedback", fbAdmLead: "Meldungen von Leserinnen und Lesern. Fehler und Hinweise prüft zusätzlich der Prüf-Agent als Befund; hier setzt du den Stand und kannst der meldenden Person antworten.", fbAdmNone: "Nichts Offenes.", fbAdmBtn: "Feedback sichten", fbAdmNew: "%s neu", fbAdmStatus: "Stand", fbAdmNote: "Antwort (sieht die meldende Person unter „Meine Meldungen“)", fbAdmDel: "Löschen", fbAdmShowOpen: "Offen", fbAdmShowAll: "Alle", fbAdmSwitch: "Melden über die Website", fbAdmOpen: "Melden erlaubt", fbAdmAnon: "auch ohne Anmeldung", fbAdmSwitchHint: "Gilt sofort für alle Besucher (Firestore-Regeln). Abschalten, wenn Spam eingeht.", fbAdmContact: "Antwort erwünscht an", fbAdmFinding: "Befund", fbAdmSaved: "Gespeichert.", fbKonto: "Konto", fbAnon: "ohne Anmeldung", fbSt_neu: "Neu", fbSt_in_pruefung: "In Prüfung", fbSt_erledigt: "Erledigt", fbSt_verworfen: "Verworfen", fbArt_hinweis: "Hinweis", fbArt_fehler: "Fehler", fbArt_wunsch: "Wunsch" },
    en: { fbAdmTitle: "Incoming feedback", fbAdmLead: "Reports from readers. The review agent also checks errors and notes as findings; here you set the state and can reply to the reporter.", fbAdmNone: "Nothing open.", fbAdmBtn: "Review feedback", fbAdmNew: "%s new", fbAdmStatus: "State", fbAdmNote: "Reply (the reporter sees it under “My reports”)", fbAdmDel: "Delete", fbAdmShowOpen: "Open", fbAdmShowAll: "All", fbAdmSwitch: "Reporting through the website", fbAdmOpen: "Reporting allowed", fbAdmAnon: "also without signing in", fbAdmSwitchHint: "Applies immediately to all visitors (Firestore rules). Switch off if spam arrives.", fbAdmContact: "Reply requested to", fbAdmFinding: "Finding", fbAdmSaved: "Saved.", fbKonto: "Account", fbAnon: "not signed in", fbSt_neu: "New", fbSt_in_pruefung: "Under review", fbSt_erledigt: "Done", fbSt_verworfen: "Dismissed", fbArt_hinweis: "Note", fbArt_fehler: "Error", fbArt_wunsch: "Suggestion" },
    es: { fbAdmTitle: "Comentarios recibidos", fbAdmLead: "Avisos de lectores. El agente revisor también comprueba errores y observaciones como hallazgos; aquí fijas el estado y puedes responder a quien informó.", fbAdmNone: "Nada pendiente.", fbAdmBtn: "Revisar comentarios", fbAdmNew: "%s nuevos", fbAdmStatus: "Estado", fbAdmNote: "Respuesta (la persona la ve en «Mis avisos»)", fbAdmDel: "Eliminar", fbAdmShowOpen: "Abiertos", fbAdmShowAll: "Todos", fbAdmSwitch: "Avisos a través del sitio web", fbAdmOpen: "Avisos permitidos", fbAdmAnon: "también sin iniciar sesión", fbAdmSwitchHint: "Se aplica de inmediato a todos los visitantes (reglas de Firestore). Desactívalo si llega spam.", fbAdmContact: "Respuesta solicitada a", fbAdmFinding: "Hallazgo", fbAdmSaved: "Guardado.", fbKonto: "Cuenta", fbAnon: "sin iniciar sesión", fbSt_neu: "Nuevo", fbSt_in_pruefung: "En revisión", fbSt_erledigt: "Resuelto", fbSt_verworfen: "Descartado", fbArt_hinweis: "Observación", fbArt_fehler: "Error", fbArt_wunsch: "Sugerencia" },
    pt: { fbAdmTitle: "Feedback recebido", fbAdmLead: "Relatos de leitores. O agente revisor também verifica erros e observações como achados; aqui você define o estado e pode responder a quem relatou.", fbAdmNone: "Nada em aberto.", fbAdmBtn: "Revisar feedback", fbAdmNew: "%s novos", fbAdmStatus: "Estado", fbAdmNote: "Resposta (a pessoa vê em “Meus relatos”)", fbAdmDel: "Excluir", fbAdmShowOpen: "Abertos", fbAdmShowAll: "Todos", fbAdmSwitch: "Relatos pelo site", fbAdmOpen: "Relatos permitidos", fbAdmAnon: "também sem login", fbAdmSwitchHint: "Vale imediatamente para todos os visitantes (regras do Firestore). Desative se chegar spam.", fbAdmContact: "Resposta desejada para", fbAdmFinding: "Achado", fbAdmSaved: "Salvo.", fbKonto: "Conta", fbAnon: "sem login", fbSt_neu: "Novo", fbSt_in_pruefung: "Em análise", fbSt_erledigt: "Concluído", fbSt_verworfen: "Descartado", fbArt_hinweis: "Observação", fbArt_fehler: "Erro", fbArt_wunsch: "Sugestão" },
    fr: { fbAdmTitle: "Retours reçus", fbAdmLead: "Signalements des lecteurs. L'agent de contrôle vérifie aussi les erreurs et remarques comme constats ; ici vous fixez l'état et pouvez répondre à la personne.", fbAdmNone: "Rien en attente.", fbAdmBtn: "Examiner les retours", fbAdmNew: "%s nouveaux", fbAdmStatus: "État", fbAdmNote: "Réponse (visible par la personne sous « Mes signalements »)", fbAdmDel: "Supprimer", fbAdmShowOpen: "Ouverts", fbAdmShowAll: "Tous", fbAdmSwitch: "Signalement via le site", fbAdmOpen: "Signalement autorisé", fbAdmAnon: "aussi sans connexion", fbAdmSwitchHint: "S'applique immédiatement à tous les visiteurs (règles Firestore). À désactiver en cas de spam.", fbAdmContact: "Réponse souhaitée à", fbAdmFinding: "Constat", fbAdmSaved: "Enregistré.", fbKonto: "Compte", fbAnon: "sans connexion", fbSt_neu: "Nouveau", fbSt_in_pruefung: "En examen", fbSt_erledigt: "Traité", fbSt_verworfen: "Écarté", fbArt_hinweis: "Remarque", fbArt_fehler: "Erreur", fbArt_wunsch: "Souhait" },
    ru: { fbAdmTitle: "Поступившие отзывы", fbAdmLead: "Сообщения читателей. Агент проверки также проверяет ошибки и замечания как находки; здесь вы задаёте статус и можете ответить автору.", fbAdmNone: "Открытых нет.", fbAdmBtn: "Разобрать отзывы", fbAdmNew: "новых: %s", fbAdmStatus: "Статус", fbAdmNote: "Ответ (автор увидит его в «Мои сообщения»)", fbAdmDel: "Удалить", fbAdmShowOpen: "Открытые", fbAdmShowAll: "Все", fbAdmSwitch: "Сообщения через сайт", fbAdmOpen: "Сообщения разрешены", fbAdmAnon: "в том числе без входа", fbAdmSwitchHint: "Действует сразу для всех посетителей (правила Firestore). Отключите при спаме.", fbAdmContact: "Ответ нужен по адресу", fbAdmFinding: "Находка", fbAdmSaved: "Сохранено.", fbKonto: "Аккаунт", fbAnon: "без входа", fbSt_neu: "Новое", fbSt_in_pruefung: "На проверке", fbSt_erledigt: "Решено", fbSt_verworfen: "Отклонено", fbArt_hinweis: "Замечание", fbArt_fehler: "Ошибка", fbArt_wunsch: "Пожелание" },
    ar: { fbAdmTitle: "الملاحظات الواردة", fbAdmLead: "بلاغات من القرّاء. يفحص وكيل المراجعة أيضًا الأخطاء والملاحظات كنتائج؛ هنا تحدد الحالة ويمكنك الرد على المُبلِّغ.", fbAdmNone: "لا شيء مفتوح.", fbAdmBtn: "مراجعة الملاحظات", fbAdmNew: "%s جديدة", fbAdmStatus: "الحالة", fbAdmNote: "الرد (يراه المُبلِّغ في «بلاغاتي»)", fbAdmDel: "حذف", fbAdmShowOpen: "مفتوحة", fbAdmShowAll: "الكل", fbAdmSwitch: "الإبلاغ عبر الموقع", fbAdmOpen: "الإبلاغ مسموح", fbAdmAnon: "حتى بدون تسجيل الدخول", fbAdmSwitchHint: "يسري فورًا على جميع الزوار (قواعد Firestore). أوقفه عند وصول رسائل مزعجة.", fbAdmContact: "الرد مطلوب إلى", fbAdmFinding: "نتيجة", fbAdmSaved: "تم الحفظ.", fbKonto: "حساب", fbAnon: "بدون تسجيل دخول", fbSt_neu: "جديد", fbSt_in_pruefung: "قيد المراجعة", fbSt_erledigt: "مُنجَز", fbSt_verworfen: "مرفوض", fbArt_hinweis: "ملاحظة", fbArt_fehler: "خطأ", fbArt_wunsch: "اقتراح" },
    hi: { fbAdmTitle: "प्राप्त फ़ीडबैक", fbAdmLead: "पाठकों की रिपोर्टें। समीक्षा एजेंट गलतियों और टिप्पणियों को निष्कर्ष के रूप में भी जाँचता है; यहाँ आप स्थिति तय करते हैं और रिपोर्ट करने वाले को उत्तर दे सकते हैं।", fbAdmNone: "कुछ भी लंबित नहीं।", fbAdmBtn: "फ़ीडबैक देखें", fbAdmNew: "%s नए", fbAdmStatus: "स्थिति", fbAdmNote: "उत्तर (रिपोर्ट करने वाला इसे “मेरी रिपोर्टें” में देखता है)", fbAdmDel: "हटाएँ", fbAdmShowOpen: "खुले", fbAdmShowAll: "सभी", fbAdmSwitch: "वेबसाइट से रिपोर्ट करना", fbAdmOpen: "रिपोर्ट करने की अनुमति", fbAdmAnon: "बिना साइन इन के भी", fbAdmSwitchHint: "सभी आगंतुकों पर तुरंत लागू (Firestore नियम)। स्पैम आने पर बंद करें।", fbAdmContact: "उत्तर यहाँ चाहिए", fbAdmFinding: "निष्कर्ष", fbAdmSaved: "सहेजा गया।", fbKonto: "खाता", fbAnon: "बिना साइन इन", fbSt_neu: "नया", fbSt_in_pruefung: "समीक्षा में", fbSt_erledigt: "पूर्ण", fbSt_verworfen: "अस्वीकृत", fbArt_hinweis: "टिप्पणी", fbArt_fehler: "त्रुटि", fbArt_wunsch: "सुझाव" },
    ko: { fbAdmTitle: "받은 피드백", fbAdmLead: "독자의 신고입니다. 검토 에이전트도 오류와 의견을 발견 사항으로 확인합니다. 여기서 상태를 정하고 신고자에게 답할 수 있습니다.", fbAdmNone: "열린 항목이 없습니다.", fbAdmBtn: "피드백 검토", fbAdmNew: "새 항목 %s개", fbAdmStatus: "상태", fbAdmNote: "답변(신고자가 ‘내 신고’에서 봅니다)", fbAdmDel: "삭제", fbAdmShowOpen: "열림", fbAdmShowAll: "전체", fbAdmSwitch: "웹사이트를 통한 신고", fbAdmOpen: "신고 허용", fbAdmAnon: "로그인 없이도", fbAdmSwitchHint: "모든 방문자에게 즉시 적용됩니다(Firestore 규칙). 스팸이 오면 끄세요.", fbAdmContact: "답변 받을 곳", fbAdmFinding: "발견 사항", fbAdmSaved: "저장했습니다.", fbKonto: "계정", fbAnon: "로그인 안 함", fbSt_neu: "새 항목", fbSt_in_pruefung: "검토 중", fbSt_erledigt: "완료", fbSt_verworfen: "기각", fbArt_hinweis: "의견", fbArt_fehler: "오류", fbArt_wunsch: "제안" },
    zh: { fbAdmTitle: "收到的反馈", fbAdmLead: "读者的报告。审查代理也会把错误和意见作为发现进行核查；你在这里设置状态，并可以回复报告者。", fbAdmNone: "没有待处理项。", fbAdmBtn: "查看反馈", fbAdmNew: "%s 条新反馈", fbAdmStatus: "状态", fbAdmNote: "回复（报告者可在“我的报告”中看到）", fbAdmDel: "删除", fbAdmShowOpen: "未处理", fbAdmShowAll: "全部", fbAdmSwitch: "通过网站报告", fbAdmOpen: "允许报告", fbAdmAnon: "未登录也可以", fbAdmSwitchHint: "立即对所有访客生效（Firestore 规则）。收到垃圾信息时请关闭。", fbAdmContact: "希望回复至", fbAdmFinding: "发现", fbAdmSaved: "已保存。", fbKonto: "账号", fbAnon: "未登录", fbSt_neu: "新", fbSt_in_pruefung: "审查中", fbSt_erledigt: "已完成", fbSt_verworfen: "已驳回", fbArt_hinweis: "意见", fbArt_fehler: "错误", fbArt_wunsch: "建议" },
    nl: { fbAdmTitle: "Ontvangen feedback", fbAdmLead: "Meldingen van lezers. De controle-agent controleert fouten en opmerkingen ook als bevinding; hier stel je de status in en kun je de melder antwoorden.", fbAdmNone: "Niets open.", fbAdmBtn: "Feedback bekijken", fbAdmNew: "%s nieuw", fbAdmStatus: "Status", fbAdmNote: "Antwoord (de melder ziet het onder ‘Mijn meldingen’)", fbAdmDel: "Verwijderen", fbAdmShowOpen: "Open", fbAdmShowAll: "Alle", fbAdmSwitch: "Melden via de website", fbAdmOpen: "Melden toegestaan", fbAdmAnon: "ook zonder aanmelden", fbAdmSwitchHint: "Geldt meteen voor alle bezoekers (Firestore-regels). Uitzetten bij spam.", fbAdmContact: "Antwoord gewenst aan", fbAdmFinding: "Bevinding", fbAdmSaved: "Opgeslagen.", fbKonto: "Account", fbAnon: "niet aangemeld", fbSt_neu: "Nieuw", fbSt_in_pruefung: "In behandeling", fbSt_erledigt: "Afgehandeld", fbSt_verworfen: "Verworpen", fbArt_hinweis: "Opmerking", fbArt_fehler: "Fout", fbArt_wunsch: "Wens" },
    bn: { fbAdmTitle: "প্রাপ্ত প্রতিক্রিয়া", fbAdmLead: "পাঠকদের প্রতিবেদন। পর্যালোচনা এজেন্ট ত্রুটি ও নোটগুলোকে পর্যবেক্ষণ হিসেবে যাচাই করে; এখানে আপনি অবস্থা নির্ধারণ করতে এবং প্রতিবেদককে উত্তর দিতে পারেন।", fbAdmNone: "কোনো খোলা আইটেম নেই।", fbAdmBtn: "প্রতিক্রিয়া পর্যালোচনা", fbAdmNew: "%s নতুন", fbAdmStatus: "অবস্থা", fbAdmNote: "উত্তর (প্রতিবেদক “আমার প্রতিবেদন”-এ দেখতে পাবেন)", fbAdmDel: "মুছুন", fbAdmShowOpen: "খোলা", fbAdmShowAll: "সব", fbAdmSwitch: "ওয়েবসাইটের মাধ্যমে প্রতিবেদন", fbAdmOpen: "প্রতিবেদন অনুমোদিত", fbAdmAnon: "সাইন ইন ছাড়াও", fbAdmSwitchHint: "সকল দর্শনার্থীর জন্য তাৎক্ষণিকভাবে কার্যকর (Firestore নিয়ম)। স্প্যাম এলে বন্ধ করুন।", fbAdmContact: "উত্তর চাওয়া হয়েছে যে ঠিকানায়", fbAdmFinding: "পর্যবেক্ষণ", fbAdmSaved: "সংরক্ষিত।", fbKonto: "অ্যাকাউন্ট", fbAnon: "সাইন ইন ছাড়া", fbSt_neu: "নতুন", fbSt_in_pruefung: "পর্যালোচনাধীন", fbSt_erledigt: "সম্পন্ন", fbSt_verworfen: "বাতিল", fbArt_hinweis: "নোট", fbArt_fehler: "ত্রুটি", fbArt_wunsch: "পরামর্শ" },
    he: { fbAdmTitle: "משוב שהתקבל", fbAdmLead: "דיווחים מקוראים. סוכן הבדיקה בוחן גם שגיאות והערות כממצאים; כאן קובעים את המצב וניתן להשיב למדווח.", fbAdmNone: "אין פריטים פתוחים.", fbAdmBtn: "סקירת משוב", fbAdmNew: "%s חדשים", fbAdmStatus: "מצב", fbAdmNote: "תשובה (המדווח רואה אותה תחת „הדיווחים שלי“)", fbAdmDel: "מחיקה", fbAdmShowOpen: "פתוח", fbAdmShowAll: "הכול", fbAdmSwitch: "דיווח דרך האתר", fbAdmOpen: "דיווח מותר", fbAdmAnon: "גם ללא התחברות", fbAdmSwitchHint: "תקף מיד לכל המבקרים (כללי Firestore). יש לכבות אם מגיע ספאם.", fbAdmContact: "התבקשה תשובה אל", fbAdmFinding: "ממצא", fbAdmSaved: "נשמר.", fbKonto: "חשבון", fbAnon: "ללא התחברות", fbSt_neu: "חדש", fbSt_in_pruefung: "בבדיקה", fbSt_erledigt: "הושלם", fbSt_verworfen: "נדחה", fbArt_hinweis: "הערה", fbArt_fehler: "שגיאה", fbArt_wunsch: "הצעה" },
    id: { fbAdmTitle: "Masukan masuk", fbAdmLead: "Laporan dari pembaca. Agen peninjau juga memeriksa galat dan catatan sebagai temuan; di sini Anda menetapkan status dan dapat membalas pelapor.", fbAdmNone: "Tidak ada yang terbuka.", fbAdmBtn: "Tinjau masukan", fbAdmNew: "%s baru", fbAdmStatus: "Status", fbAdmNote: "Balasan (dilihat pelapor di “Laporan saya”)", fbAdmDel: "Hapus", fbAdmShowOpen: "Terbuka", fbAdmShowAll: "Semua", fbAdmSwitch: "Pelaporan melalui situs web", fbAdmOpen: "Pelaporan diizinkan", fbAdmAnon: "juga tanpa masuk", fbAdmSwitchHint: "Berlaku segera untuk semua pengunjung (aturan Firestore). Matikan bila terjadi spam.", fbAdmContact: "Balasan diminta ke", fbAdmFinding: "Temuan", fbAdmSaved: "Disimpan.", fbKonto: "Akun", fbAnon: "tanpa masuk", fbSt_neu: "Baru", fbSt_in_pruefung: "Ditinjau", fbSt_erledigt: "Selesai", fbSt_verworfen: "Ditolak", fbArt_hinweis: "Catatan", fbArt_fehler: "Galat", fbArt_wunsch: "Saran" },
    ja: { fbAdmTitle: "受信フィードバック", fbAdmLead: "読者からの報告です。エラーやメモはレビューエージェントも所見として確認します。ここで状態を設定し、報告者へ返信できます。", fbAdmNone: "未処理はありません。", fbAdmBtn: "フィードバックを確認", fbAdmNew: "%s 件の新規", fbAdmStatus: "状態", fbAdmNote: "返信（報告者は「自分の報告」で確認できます）", fbAdmDel: "削除", fbAdmShowOpen: "未処理", fbAdmShowAll: "すべて", fbAdmSwitch: "サイトからの報告", fbAdmOpen: "報告を許可", fbAdmAnon: "ログインなしでも許可", fbAdmSwitchHint: "すべての訪問者に即時反映されます（Firestore ルール）。スパムが来たらオフにしてください。", fbAdmContact: "返信希望先", fbAdmFinding: "所見", fbAdmSaved: "保存しました。", fbKonto: "アカウント", fbAnon: "未ログイン", fbSt_neu: "新規", fbSt_in_pruefung: "確認中", fbSt_erledigt: "完了", fbSt_verworfen: "却下", fbArt_hinweis: "メモ", fbArt_fehler: "エラー", fbArt_wunsch: "要望" }
  },
  L8: {
    de: { admAbos: "Gemini-Abos", admEndpoints: "API-Endpunkte", admEdit: "Bearbeiten", cancel: "Abbrechen",
          admErrNoSelection: "Mindestens ein Abo oder Endpunkt erforderlich.",
          admErrRules: "Freigabe nicht gespeichert: Firestore hat den Schreibvorgang abgelehnt (%s). Sind die Firestore-Regeln aus firestore.rules bereitgestellt?" },
    en: { admAbos: "Gemini subscriptions", admEndpoints: "API endpoints", admEdit: "Edit", cancel: "Cancel",
          admErrNoSelection: "At least one subscription or endpoint required.",
          admErrRules: "Grant not saved: Firestore rejected the write (%s). Are the Firestore rules from firestore.rules deployed?" },
    es: { admAbos: "Suscripciones Gemini", admEndpoints: "Puntos finales de API", admEdit: "Editar", cancel: "Cancelar",
          admErrNoSelection: "Se requiere al menos una suscripción o punto final.",
          admErrRules: "No se guardó el permiso: Firestore rechazó la escritura (%s). ¿Están implementadas las reglas de Firestore del archivo firestore.rules?" },
    pt: { admAbos: "Assinaturas Gemini", admEndpoints: "Pontos de extremidade de API", admEdit: "Editar", cancel: "Cancelar",
          admErrNoSelection: "Pelo menos uma assinatura ou endpoint é necessário.",
          admErrRules: "A autorização não foi salva: o Firestore recusou a gravação (%s). As regras do Firestore do arquivo firestore.rules foram implantadas?" },
    fr: { admAbos: "Abonnements Gemini", admEndpoints: "Points de terminaison d'API", admEdit: "Modifier", cancel: "Annuler",
          admErrNoSelection: "Au moins un abonnement ou un point de terminaison est requis.",
          admErrRules: "L’autorisation n’a pas été enregistrée : Firestore a refusé l’écriture (%s). Les règles Firestore du fichier firestore.rules sont-elles déployées ?" },
    ru: { admAbos: "Подписки Gemini", admEndpoints: "Конечные точки API", admEdit: "Редактировать", cancel: "Отмена",
          admErrNoSelection: "Требуется хотя бы одна подписка или конечная точка.",
          admErrRules: "Разрешение не сохранено: Firestore отклонил запись (%s). Правила Firestore из файла firestore.rules развёрнуты?" },
    ar: { admAbos: "اشتراكات Gemini", admEndpoints: "نقاط نهاية API", admEdit: "تعديل", cancel: "إلغاء",
          admErrNoSelection: "مطلوب اشتراك واحد أو نقطة نهاية واحدة على الأقل.",
          admErrRules: "لم يُحفظ الإذن: رفض Firestore عملية الكتابة (%s). هل نُشرت قواعد Firestore الواردة في firestore.rules؟" },
    hi: { admAbos: "Gemini सदस्यताएँ", admEndpoints: "API एंडपॉइंट्स", admEdit: "संपादित करें", cancel: "रद्द करें",
          admErrNoSelection: "कम से कम एक सदस्यता या एंडपॉइंट आवश्यक है।",
          admErrRules: "अनुमति सहेजी नहीं गई: Firestore ने लिखने का अनुरोध अस्वीकार किया (%s)। क्या firestore.rules फ़ाइल के Firestore नियम लागू हैं?" },
    ko: { admAbos: "Gemini 구독", admEndpoints: "API 엔드포인트", admEdit: "수정", cancel: "취소",
          admErrNoSelection: "최소 하나의 구독 또는 엔드포인트가 필요합니다.",
          admErrRules: "권한을 저장하지 못했습니다. Firestore가 쓰기 작업을 거부했습니다(%s). firestore.rules 파일의 Firestore 규칙이 배포되었나요?" },
    zh: { admAbos: "Gemini 订阅", admEndpoints: "API 端点", admEdit: "编辑", cancel: "取消",
          admErrNoSelection: "至少需要一个订阅或端点。",
          admErrRules: "授权未保存：Firestore 拒绝了写入操作（%s）。是否已部署 firestore.rules 文件中的 Firestore 规则？" },
    nl: { admAbos: "Gemini-abonnementen", admEndpoints: "API-eindpunten", admEdit: "Bewerken", cancel: "Annuleren",
          admErrNoSelection: "Minstens één abonnement of eindpunt vereist.",
          admErrRules: "Toegang niet opgeslagen: Firestore heeft de schrijfbewerking geweigerd (%s). Zijn de Firestore-regels uit firestore.rules uitgerold?" },
    bn: { admAbos: "Gemini সাবস্ক্রিপশন", admEndpoints: "API এন্ডপয়েন্ট", admEdit: "সম্পাদনা", cancel: "বাতিল", admErrNoSelection: "অন্তত একটি সাবস্ক্রিপশন বা এন্ডপয়েন্ট প্রয়োজন।", admErrRules: "অনুমোদন সংরক্ষিত হয়নি: Firestore লেখা প্রত্যাখ্যান করেছে (%s)। firestore.rules-এর নিয়মগুলো কি স্থাপন করা হয়েছে?" },
    he: { admAbos: "מנויי Gemini", admEndpoints: "נקודות קצה API", admEdit: "עריכה", cancel: "ביטול", admErrNoSelection: "נדרש לפחות מנוי אחד או נקודת קצה אחת.", admErrRules: "ההרשאה לא נשמרה: Firestore דחה את הכתיבה (%s). האם כללי Firestore מתוך firestore.rules פרוסים?" },
    id: { admAbos: "Langganan Gemini", admEndpoints: "Endpoint API", admEdit: "Ubah", cancel: "Batal", admErrNoSelection: "Minimal satu langganan atau endpoint diperlukan.", admErrRules: "Izin tidak tersimpan: Firestore menolak penulisan (%s). Apakah aturan Firestore dari firestore.rules sudah diterapkan?" },
    ja: { admAbos: "Gemini サブスクリプション", admEndpoints: "API エンドポイント", admEdit: "編集", cancel: "キャンセル", admErrNoSelection: "サブスクリプションまたはエンドポイントを 1 つ以上選択してください。", admErrRules: "承認を保存できませんでした：Firestore が書き込みを拒否しました（%s）。firestore.rules のルールはデプロイされていますか？" }
  },
  L9: {
    de: {
      authLoading: "Anmeldung wird vorbereitet …",
      authTimeout: "Die Anmeldung konnte nicht geladen werden (Zeitüberschreitung nach 15 s).",
      authRetry: "Erneut versuchen",
      errPopupBlocked: "Pop-up blockiert – bitte erlaube Pop-ups für diese Seite und versuche es erneut.",
      errAccountExistsProvider: "Diese E-Mail-Adresse ist bereits mit %p registriert. Melde dich zuerst mit %p an; %a wird danach automatisch verknüpft.",
      errAccountExistsAny: "Diese E-Mail-Adresse ist bereits mit dem zuvor genutzten Anbieter registriert. Melde dich zuerst mit dem Anbieter an, den du zuvor genutzt hast; %a wird danach automatisch verknüpft.",
      linkedToast: "%s wurde mit deinem Konto verknüpft."
    },
    en: {
      authLoading: "Preparing sign-in …",
      authTimeout: "Sign-in could not be loaded (timed out after 15 s).",
      authRetry: "Try again",
      errPopupBlocked: "Pop-up blocked – please allow pop-ups for this site and try again.",
      errAccountExistsProvider: "This e-mail is already registered with %p. Sign in with %p first; %a is then linked automatically.",
      errAccountExistsAny: "This e-mail is already registered with the provider you used before. Sign in with the provider you used before first; %a is then linked automatically.",
      linkedToast: "%s has been linked to your account."
    },
    es: {
      authLoading: "Preparando el inicio de sesión …",
      authTimeout: "No se pudo cargar el inicio de sesión (tiempo agotado tras 15 s).",
      authRetry: "Reintentar",
      errPopupBlocked: "Ventana emergente bloqueada: permite las ventanas emergentes para este sitio e inténtalo de nuevo.",
      errAccountExistsProvider: "Este correo ya está registrado con %p. Inicia sesión primero con %p; %a se vinculará automáticamente después.",
      errAccountExistsAny: "Este correo ya está registrado con el proveedor que usaste antes. Inicia sesión primero con el proveedor que usaste antes; %a se vinculará automáticamente después.",
      linkedToast: "Se ha vinculado %s con tu cuenta."
    },
    pt: {
      authLoading: "Preparando o login …",
      authTimeout: "Não foi possível carregar o login (tempo esgotado após 15 s).",
      authRetry: "Tentar novamente",
      errPopupBlocked: "Pop-up bloqueado – permita pop-ups para este site e tente novamente.",
      errAccountExistsProvider: "Este e-mail já está registrado com %p. Entre primeiro com %p; %a será vinculado automaticamente em seguida.",
      errAccountExistsAny: "Este e-mail já está registrado com o provedor que você usou antes. Entre primeiro com o provedor usado anteriormente; %a será vinculado automaticamente em seguida.",
      linkedToast: "%s foi vinculado à sua conta."
    },
    fr: {
      authLoading: "Préparation de la connexion …",
      authTimeout: "Impossible de charger la connexion (délai dépassé après 15 s).",
      authRetry: "Réessayer",
      errPopupBlocked: "Fenêtre surgissante bloquée – veuillez autoriser les pop-ups pour ce site et réessayer.",
      errAccountExistsProvider: "Cet e-mail est déjà enregistré avec %p. Connectez-vous d'abord avec %p ; %a sera ensuite lié automatiquement.",
      errAccountExistsAny: "Cet e-mail est déjà enregistré avec le fournisseur utilisé précédemment. Connectez-vous d'abord avec le fournisseur que vous avez utilisé auparavant ; %a sera ensuite lié automatiquement.",
      linkedToast: "%s a été lié à votre compte."
    },
    ru: {
      authLoading: "Подготовка входа …",
      authTimeout: "Не удалось загрузить вход (превышено время ожидания 15 с).",
      authRetry: "Повторить попытку",
      errPopupBlocked: "Всплывающее окно заблокировано — разрешите всплывающие окна для этого сайта и повторите попытку.",
      errAccountExistsProvider: "Этот адрес эл. почты уже зарегистрирован через %p. Сначала войдите через %p; затем %a будет привязан автоматически.",
      errAccountExistsAny: "Этот адрес эл. почты уже зарегистрирован через ранее использованный способ входа. Сначала войдите через провайдера, которого вы использовали ранее; затем %a будет привязан автоматически.",
      linkedToast: "%s привязан к вашему аккаунту."
    },
    ar: {
      authLoading: "جارٍ تحضير تسجيل الدخول …",
      authTimeout: "تعذّر تحميل تسجيل الدخول (انتهت المهلة بعد 15 ثانية).",
      authRetry: "إعادة المحاولة",
      errPopupBlocked: "تم حظر النافذة المنبثقة – يُرجى السماح بالنوافذ المنبثقة لهذا الموقع والمحاولة مرة أخرى.",
      errAccountExistsProvider: "هذا البريد الإلكتروني مسجّل بالفعل عبر %p. سجّل الدخول عبر %p أولًا؛ وسيتم ربط %a تلقائيًا بعد ذلك.",
      errAccountExistsAny: "هذا البريد الإلكتروني مسجّل بالفعل لدى المزوّد الذي استخدمته من قبل. سجّل الدخول أولًا بالمزوّد الذي استخدمته سابقًا؛ وسيتم ربط %a تلقائيًا بعد ذلك.",
      linkedToast: "تم ربط %s بحسابك."
    },
    hi: {
      authLoading: "साइन-इन तैयार किया जा रहा है …",
      authTimeout: "साइन-इन लोड नहीं हो सका (15 सेकंड बाद समय समाप्त)।",
      authRetry: "पुनः प्रयास करें",
      errPopupBlocked: "पॉप-अप अवरुद्ध – कृपया इस साइट के लिए पॉप-अप की अनुमति दें और पुनः प्रयास करें।",
      errAccountExistsProvider: "यह ई-मेल पहले से %p के साथ पंजीकृत है। पहले %p से साइन इन करें; उसके बाद %a अपने आप जुड़ जाएगा।",
      errAccountExistsAny: "यह ई-मेल पहले उपयोग किए गए प्रदाता के साथ पंजीकृत है। पहले उस प्रदाता से साइन इन करें जिसका आपने पहले उपयोग किया था; उसके बाद %a अपने आप जुड़ जाएगा।",
      linkedToast: "%s को आपके खाते से जोड़ दिया गया है।"
    },
    ko: {
      authLoading: "로그인 준비 중 …",
      authTimeout: "로그인을 불러오지 못했습니다(15초 시간 초과).",
      authRetry: "다시 시도",
      errPopupBlocked: "팝업이 차단되었습니다 – 이 사이트의 팝업을 허용한 뒤 다시 시도하세요.",
      errAccountExistsProvider: "이 이메일은 이미 %p(으)로 등록되어 있습니다. 먼저 %p(으)로 로그인하면 %a 계정이 자동으로 연결됩니다.",
      errAccountExistsAny: "이 이메일은 이전에 사용한 로그인 제공자에 이미 등록되어 있습니다. 이전에 사용한 제공자로 먼저 로그인하면 %a 계정이 자동으로 연결됩니다.",
      linkedToast: "%s 계정이 내 계정에 연결되었습니다."
    },
    zh: {
      authLoading: "正在准备登录…",
      authTimeout: "无法加载登录（15 秒后超时）。",
      authRetry: "重试",
      errPopupBlocked: "弹出窗口已被拦截——请允许本网站的弹出窗口后重试。",
      errAccountExistsProvider: "此电子邮件已通过 %p 注册。请先使用 %p 登录，之后会自动关联 %a。",
      errAccountExistsAny: "此电子邮件已通过你之前使用的提供商注册。请先使用你之前用过的提供商登录，之后会自动关联 %a。",
      linkedToast: "已将 %s 关联到你的账号。"
    },
    nl: {
      authLoading: "Aanmelden wordt voorbereid …",
      authTimeout: "Aanmelden kon niet worden geladen (time-out na 15 s).",
      authRetry: "Opnieuw proberen",
      errPopupBlocked: "Pop-up geblokkeerd – sta pop-ups toe voor deze site en probeer het opnieuw.",
      errAccountExistsProvider: "Dit e-mailadres is al geregistreerd bij %p. Meld je eerst aan met %p; %a wordt daarna automatisch gekoppeld.",
      errAccountExistsAny: "Dit e-mailadres is al geregistreerd bij de aanbieder die je eerder hebt gebruikt. Meld je eerst aan met de aanbieder die je eerder gebruikte; %a wordt daarna automatisch gekoppeld.",
      linkedToast: "%s is aan je account gekoppeld."
    },
    bn: { authLoading: "সাইন ইন প্রস্তুত করা হচ্ছে …", authTimeout: "সাইন ইন লোড করা যায়নি (১৫ সেকেন্ড পর সময় শেষ)।", authRetry: "আবার চেষ্টা করুন", errPopupBlocked: "পপ-আপ অবরুদ্ধ – এই সাইটের জন্য পপ-আপ অনুমোদন করে আবার চেষ্টা করুন।", errAccountExistsProvider: "এই ইমেইল ঠিকানাটি ইতিমধ্যেই %p-এর সাথে নিবন্ধিত। প্রথমে %p দিয়ে সাইন ইন করুন; এরপর %a স্বয়ংক্রিয়ভাবে যুক্ত হবে।", errAccountExistsAny: "এই ইমেইল ঠিকানাটি ইতিমধ্যেই আপনার পূর্বে ব্যবহৃত সরবরাহকারীর সাথে নিবন্ধিত। প্রথমে সেই সরবরাহকারী দিয়ে সাইন ইন করুন; এরপর %a স্বয়ংক্রিয়ভাবে যুক্ত হবে।", linkedToast: "%s আপনার অ্যাকাউন্টের সাথে যুক্ত হয়েছে।" },
    he: { authLoading: "מכין התחברות …", authTimeout: "לא ניתן היה לטעון את ההתחברות (תם הזמן לאחר 15 שניות).", authRetry: "ניסיון חוזר", errPopupBlocked: "חלון קופץ נחסם – אנא אפשרו חלונות קופצים לאתר זה ונסו שוב.", errAccountExistsProvider: "כתובת דוא״ל זו כבר רשומה עם %p. התחברו תחילה עם %p; לאחר מכן %a יקושר אוטומטית.", errAccountExistsAny: "כתובת דוא״ל זו כבר רשומה עם הספק שבו השתמשתם קודם. התחברו תחילה עם אותו ספק; לאחר מכן %a יקושר אוטומטית.", linkedToast: "%s קושר לחשבונך." },
    id: { authLoading: "Menyiapkan proses masuk …", authTimeout: "Proses masuk tidak dapat dimuat (habis waktu setelah 15 dtk).", authRetry: "Coba lagi", errPopupBlocked: "Pop-up diblokir – izinkan pop-up untuk situs ini lalu coba lagi.", errAccountExistsProvider: "Alamat email ini sudah terdaftar dengan %p. Masuk dengan %p terlebih dahulu; %a akan ditautkan otomatis setelahnya.", errAccountExistsAny: "Alamat email ini sudah terdaftar dengan penyedia yang Anda gunakan sebelumnya. Masuk dengan penyedia tersebut terlebih dahulu; %a akan ditautkan otomatis setelahnya.", linkedToast: "%s telah ditautkan ke akun Anda." },
    ja: { authLoading: "ログインを準備中 …", authTimeout: "ログインを読み込めませんでした（15 秒でタイムアウト）。", authRetry: "再試行", errPopupBlocked: "ポップアップがブロックされました — このサイトのポップアップを許可して再試行してください。", errAccountExistsProvider: "このメールアドレスはすでに %p で登録されています。先に %p でログインすると、%a が自動的に連携されます。", errAccountExistsAny: "このメールアドレスは以前に使用したプロバイダーで登録されています。先にそのプロバイダーでログインすると、%a が自動的に連携されます。", linkedToast: "%s をアカウントに連携しました。" }
  }
});

// Kontext-Einträge nach außen (F-9): Abzeichen zeigen, was eingeschlossen, gekürzt oder ausgelassen ist.
var AI_CTX_API = { planContextItems: aiCtxPlan, contextLanguage: aiCtxLanguage, contextKindOrder: AI_CTX_KIND_ORDER,
  contextBudgetMax: AI_CTX_BUDGET_MAX };
if (typeof globalThis !== "undefined" && globalThis.AiAccess) Object.assign(globalThis.AiAccess, AI_CTX_API);
if (typeof module === "object" && module.exports) Object.assign(module.exports, AI_CTX_API);
