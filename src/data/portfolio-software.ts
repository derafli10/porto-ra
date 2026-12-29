import { same } from './localized'
import type { FeaturedProject } from './portfolio-types'

/**
 * Published software projects, as case studies. The catalog lists them too. Every claim comes
 * from the project's own repository, checked on 29 December 2026. Figures are measured;
 * update them when the projects move on.
 */

const HEXIS_REPO = 'https://github.com/derafli10/hexis-hermes'
const STOA_REPO = 'https://github.com/derafli10/stoa-academy'
const STOA_SITE = 'https://stoa-academy.vercel.app'
const STUDENTHUB_REPO = 'https://github.com/CODEV-TEKOM63/Studenthub-TEKOM-63'

const HEXIS_STACK = ['React Native', 'TypeScript', 'Kotlin', 'FastAPI', 'SQLite', 'MCP'] as const
const STOA_STACK = ['Next.js', 'TypeScript', 'Supabase', 'PostgreSQL', 'Tailwind CSS'] as const
const STUDENTHUB_STACK = ['Next.js', 'TypeScript', 'Supabase', 'Tailwind CSS', 'GitHub Actions'] as const

export const SOFTWARE_CASES: readonly FeaturedProject[] = [
  {
    id: 'hexis',
    title: same('Hexis'),
    tagline: {
      en: 'A day planner and focus timer for Android that starts sessions by itself and asks about them afterwards.',
      id: 'Perencana hari dan timer fokus di Android yang memulai sesi sendiri, lalu menanyakan hasilnya.',
      zh: '安卓日程与专注计时应用，会自动开始专注时段，并在结束后询问完成情况。',
    },
    year: '2026',
    category: 'software-fullstack',
    stack: HEXIS_STACK,
    repoUrl: HEXIS_REPO,
    caseStudy: {
      problem: {
        en: 'Planned work is easy to miss when nobody is watching the clock. A timer that has to be opened and started by hand does not fix that, and Android phones often freeze background apps to save power, so the alarm itself can arrive late.',
        id: 'Pekerjaan yang sudah direncanakan mudah terlewat saat tidak ada yang memperhatikan jam. Timer yang harus dibuka dan dimulai sendiri tidak menyelesaikannya. Ponsel Android juga sering membekukan aplikasi di latar belakang untuk menghemat daya, sehingga alarmnya pun bisa terlambat.',
        zh: '没有人盯着时间时，计划好的事情很容易错过。需要手动打开并启动的计时器解决不了这个问题；而且安卓手机常为省电冻结后台应用，连闹钟都可能迟到。',
      },
      constraints: [
        { en: 'Has to work while the app is closed and nobody touches the phone.', id: 'Harus tetap bekerja saat aplikasi tertutup dan ponsel tidak disentuh.', zh: '应用已关闭、手机无人操作时也必须正常工作。' },
        { en: 'A late start may shorten the focus time, never the break or the next block.', id: 'Mulai terlambat boleh memotong waktu fokus, tetapi tidak istirahat atau blok berikutnya.', zh: '开始得晚只能缩短专注时间，不能影响休息或下一个时段。' },
        { en: 'Nothing recorded may be lost while the laptop is out of reach.', id: 'Data yang tercatat tidak boleh hilang saat laptop tidak terjangkau.', zh: '无法连接笔记本电脑时，已记录的数据不能丢失。' },
      ],
      architecture: {
        lanes: [
          { en: 'Phone', id: 'Ponsel', zh: '手机' },
          { en: 'Laptop', id: 'Laptop', zh: '笔记本电脑' },
          { en: 'Conversation', id: 'Percakapan', zh: '对话' },
        ],
        nodes: [
          { id: 'planner', lane: 0, row: 0, title: { en: 'Day planner', id: 'Rencana hari', zh: '日程' }, detail: { en: '48 half-hour slots', id: '48 slot 30 menit', zh: '48 个半小时时段' } },
          { id: 'timer', lane: 0, row: 1, title: { en: 'Focus timer', id: 'Timer fokus', zh: '专注计时器' }, detail: { en: 'Kotlin alarms', id: 'Alarm Kotlin', zh: 'Kotlin 闹钟' } },
          { id: 'bridge', lane: 1, row: 1, title: { en: 'Bridge', id: 'Bridge', zh: '桥接服务' }, detail: 'FastAPI, SQLite' },
          { id: 'tools', lane: 1, row: 2, title: { en: 'Agent tools', id: 'Tool agent', zh: '智能体工具' }, detail: 'MCP server' },
          { id: 'telegram', lane: 2, row: 1, title: 'Telegram', detail: { en: 'Check-in chat', id: 'Chat check-in', zh: '签到聊天' } },
          { id: 'hermes', lane: 2, row: 2, title: { en: 'Hermes agent', id: 'Agent Hermes', zh: 'Hermes 智能体' }, detail: { en: 'Records answers', id: 'Mencatat jawaban', zh: '记录回答' } },
        ],
        links: [
          { from: 'planner', to: 'timer', label: { en: '7 days', id: '7 hari', zh: '7 天' } },
          { from: 'timer', to: 'bridge', label: { en: 'events', id: 'event', zh: '事件' } },
          { from: 'bridge', to: 'tools', label: 'API' },
          { from: 'bridge', to: 'telegram', label: { en: 'check-in', id: 'check-in', zh: '签到' } },
          { from: 'telegram', to: 'hermes', label: { en: 'reply', id: 'balasan', zh: '回复' } },
          { from: 'tools', to: 'hermes', label: 'MCP' },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Alarm-clock alarms instead of ordinary exact alarms', id: 'Alarm jenis jam weker, bukan alarm presisi biasa', zh: '使用闹钟类闹铃，而非普通的精确闹铃' },
          reason: {
            en: 'The test phone held back an ordinary alarm for 12 minutes until the app was opened, but wakes a frozen app for this type. It stays awake for only about five seconds, so the alarm code has to be short.',
            id: 'Ponsel uji menahan alarm biasa selama 12 menit sampai aplikasi dibuka, tetapi membangunkan aplikasi beku untuk jenis ini. Aplikasi hanya terjaga sekitar lima detik, jadi kode alarmnya harus singkat.',
            zh: '测试手机把普通闹铃推迟了 12 分钟，直到打开应用才响起；而这类闹铃会唤醒被冻结的应用。但应用只能保持唤醒约五秒，因此闹铃代码必须简短。',
          },
        },
        {
          choice: { en: 'Scheduled sessions start in Kotlin, not in JavaScript', id: 'Sesi terjadwal dimulai di Kotlin, bukan JavaScript', zh: '计划时段由 Kotlin 启动，而非 JavaScript' },
          reason: {
            en: 'JavaScript stops when the phone closes the app, while an Android alarm receiver still runs. The cost is that part of the starting rules exists twice.',
            id: 'JavaScript berhenti saat ponsel menutup aplikasi, sedangkan penerima alarm Android tetap berjalan. Konsekuensinya, sebagian aturan mulai ada di dua tempat.',
            zh: '手机关闭应用后 JavaScript 就会停止，而安卓的闹铃接收器仍会运行。代价是部分启动规则需要写两份。',
          },
        },
        {
          choice: { en: 'The rule against guessing is in code, not in the prompt', id: 'Larangan menebak ditulis di kode, bukan di prompt', zh: '“不得猜测”的规则写在代码里，而不是提示词里' },
          reason: {
            en: 'With several open check-ins, the language model picked one even when told to ask. Now the tool refuses the answer until the user names the session.',
            id: 'Saat ada beberapa check-in terbuka, model bahasa tetap memilih salah satu walaupun diminta bertanya. Sekarang tool menolak jawaban sampai pengguna menyebut sesinya.',
            zh: '有多个未完成的签到时，即使要求先询问，语言模型仍会自行选择一个。现在，在用户说明是哪个时段之前，工具会拒绝记录回答。',
          },
        },
      ],
      metrics: [
        { label: { en: 'Automatic start with the app closed', id: 'Mulai otomatis saat aplikasi tertutup', zh: '应用关闭时的自动启动' }, value: { en: 'Within 1 second of plan', id: 'Selisih di bawah 1 detik', zh: '与计划相差不到 1 秒' } },
        { label: { en: 'Alarm after the phone froze the app for 408 seconds', id: 'Alarm setelah aplikasi dibekukan ponsel 408 detik', zh: '应用被冻结 408 秒后的闹铃' }, value: { en: 'On time, was 12 min late', id: 'Tepat, dulu telat 12 menit', zh: '准时（此前迟到 12 分钟）' } },
        { label: { en: 'Automated tests passing in the Android app', id: 'Tes otomatis yang lolos di aplikasi Android', zh: '安卓应用中通过的自动化测试' }, value: '260' },
      ],
    },
  },
  {
    id: 'stoa-academy',
    title: same('Stoa Academy'),
    tagline: {
      en: 'English lessons towards IELTS Academic that remember which kind of mistake you make. Still being built.',
      id: 'Pelajaran bahasa Inggris menuju IELTS Academic yang mengingat jenis kesalahanmu. Masih dibangun.',
      zh: '面向雅思学术类的英语课程，会记住你犯的是哪一类错误。仍在开发中。',
    },
    year: '2026',
    category: 'software-fullstack',
    stack: STOA_STACK,
    inProgress: true,
    repoUrl: STOA_REPO,
    prototypeUrl: STOA_SITE,
    caseStudy: {
      problem: {
        en: 'Practice apps usually say that an answer is wrong and move on. A learner who keeps dropping the -s in "she studies" needs to know that it is the same mistake each time, and to meet it again before it is forgotten.',
        id: 'Aplikasi latihan biasanya hanya menyebut jawaban salah, lalu lanjut. Pelajar yang terus melupakan akhiran -s pada "she studies" perlu tahu bahwa itu kesalahan yang sama, dan bertemu lagi dengannya sebelum lupa.',
        zh: '练习类应用通常只告诉你答错了，然后继续下一题。总是漏掉 “she studies” 中 -s 的学习者，需要知道这每次都是同一个错误，并在遗忘之前再次练习。',
      },
      constraints: [
        { en: 'Runs on free hosting plans until the pilot is over.', id: 'Berjalan di paket hosting gratis sampai uji coba selesai.', zh: '试点结束前只使用免费托管方案。' },
        { en: 'The code is public, so answer keys can never be in it.', id: 'Kodenya publik, jadi kunci jawaban tidak boleh ada di dalamnya.', zh: '代码是公开的，因此绝不能包含答案。' },
        { en: 'Learners can read only their own data, enforced by the database.', id: 'Pelajar hanya bisa membaca datanya sendiri, dan database yang menegakkannya.', zh: '学习者只能读取自己的数据，由数据库强制执行。' },
        { en: 'Automated feedback may never decide whether someone has mastered a skill.', id: 'Umpan balik otomatis tidak boleh menentukan apakah seseorang sudah menguasai suatu keterampilan.', zh: '自动反馈不能用来判定学习者是否已掌握某项技能。' },
      ],
      architecture: {
        lanes: [
          { en: 'Input', id: 'Input', zh: '输入' },
          { en: 'Application', id: 'Aplikasi', zh: '应用' },
          { en: 'Database', id: 'Database', zh: '数据库' },
        ],
        nodes: [
          { id: 'content', lane: 0, row: 0, title: { en: 'Lesson content', id: 'Isi pelajaran', zh: '课程内容' }, detail: { en: 'Versioned bundle', id: 'Paket berversi', zh: '带版本的内容包' } },
          { id: 'learner', lane: 0, row: 1, title: { en: 'Learner', id: 'Pelajar', zh: '学习者' }, detail: { en: 'Google sign-in', id: 'Masuk dengan Google', zh: 'Google 登录' } },
          { id: 'publish', lane: 1, row: 0, title: { en: 'Publishing', id: 'Penerbitan', zh: '发布' }, detail: { en: 'Rejects leaked keys', id: 'Menolak kunci bocor', zh: '拒绝泄露的答案' } },
          { id: 'web', lane: 1, row: 1, title: { en: 'Web app', id: 'Aplikasi web', zh: '网页应用' }, detail: 'Next.js' },
          { id: 'keys', lane: 2, row: 0, title: { en: 'Answer keys', id: 'Kunci jawaban', zh: '答案' }, detail: { en: 'Hidden from learners', id: 'Tertutup bagi pelajar', zh: '对学习者不可见' } },
          { id: 'scoring', lane: 2, row: 1, title: { en: 'Scoring', id: 'Penilaian', zh: '评分' }, detail: { en: 'SQL functions', id: 'Fungsi SQL', zh: 'SQL 函数' } },
          { id: 'mistakes', lane: 2, row: 2, title: { en: 'Mistake log', id: 'Catatan salah', zh: '错误记录' }, detail: { en: 'Back in 1, 3, 7 days', id: 'Ulang hari 1, 3, 7', zh: '第 1、3、7 天复习' } },
        ],
        links: [
          { from: 'content', to: 'publish', label: { en: 'reviewed', id: 'ditinjau', zh: '已审核' } },
          { from: 'publish', to: 'keys', label: { en: 'version', id: 'versi', zh: '版本' } },
          { from: 'learner', to: 'web', label: { en: 'answer', id: 'jawaban', zh: '作答' } },
          { from: 'web', to: 'scoring', label: { en: 'submit', id: 'kirim', zh: '提交' } },
          { from: 'keys', to: 'scoring' },
          { from: 'scoring', to: 'mistakes' },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Answers are scored inside the database', id: 'Jawaban dinilai di dalam database', zh: '在数据库内部评分' },
          reason: {
            en: 'The browser sees the right answer only after the learner has answered, and nobody can send in their own score. The same rules also exist in TypeScript as a reference, so every change is made twice and both must pass the same test cases.',
            id: 'Browser baru menerima jawaban yang benar setelah pelajar menjawab, dan tidak ada yang bisa mengirim nilainya sendiri. Aturan yang sama juga ada di TypeScript sebagai acuan, jadi setiap perubahan dibuat dua kali dan keduanya harus lolos kasus uji yang sama.',
            zh: '浏览器只有在学习者作答之后才会收到正确答案，也没有人能自行提交分数。同样的规则另有一份 TypeScript 参考实现，因此每次修改都要做两遍，并且两者必须通过相同的测试用例。',
          },
        },
        {
          choice: { en: 'Each wrong option carries its own error type', id: 'Setiap pilihan salah punya jenis kesalahannya sendiri', zh: '每个错误选项都有各自的错误类型' },
          reason: {
            en: 'One label per question cannot tell a missing -s from an extra one. Options without a clear cause still count as wrong, but are not logged, so the review list holds only mistakes with a known pattern.',
            id: 'Satu label per soal tidak bisa membedakan -s yang hilang dari -s yang berlebih. Pilihan tanpa sebab yang jelas tetap dihitung salah, tetapi tidak dicatat, sehingga daftar ulang hanya berisi kesalahan yang polanya diketahui.',
            zh: '每题只有一个标签，就无法区分漏掉 -s 和多写 -s。原因不明的选项仍判为错误，但不会记录，因此复习列表中只有规律明确的错误。',
          },
        },
        {
          choice: { en: 'Sample lessons that work without an account', id: 'Pelajaran contoh yang bisa dipakai tanpa akun', zh: '无需账号即可体验的示例课程' },
          reason: {
            en: 'Visitors can try the whole flow with invented lessons, and nothing they do leaves their browser. Those answers are visible in the code, so the sample is never used for a real result.',
            id: 'Pengunjung bisa mencoba seluruh alur dengan pelajaran buatan, dan tidak ada yang keluar dari browsernya. Jawabannya terlihat di kode, jadi contoh ini tidak pernah dipakai untuk hasil sungguhan.',
            zh: '访客可以用虚构课程体验完整流程，所有数据都留在自己的浏览器中。这些答案在代码里可见，因此示例绝不会用于真实成绩。',
          },
        },
      ],
      metrics: [
        { label: { en: 'Automated tests passing on the main branch', id: 'Tes otomatis yang lolos di branch utama', zh: '主分支上通过的自动化测试' }, value: '560' },
        { label: { en: 'Sample sessions open to try', id: 'Sesi contoh yang bisa dicoba', zh: '可供体验的示例课' }, value: '5' },
        { label: { en: 'Learning results', id: 'Hasil belajar', zh: '学习效果' }, value: { en: 'Not measured, no pilot yet', id: 'Belum diukur, belum ada uji coba', zh: '尚未测量，试点未开始' } },
      ],
    },
  },
  {
    id: 'studenthub',
    title: same('StudentHub'),
    tagline: {
      en: 'One place for the tasks and deadlines of about 140 students. A team project I lead as product manager, in development.',
      id: 'Satu tempat untuk tugas dan deadline sekitar 140 mahasiswa. Proyek tim yang saya pimpin sebagai product manager, sedang dikembangkan.',
      zh: '为约 140 名学生集中管理作业与截止日期。由我担任产品经理的团队项目，正在开发中。',
    },
    year: '2026',
    category: 'software-fullstack',
    stack: STUDENTHUB_STACK,
    inProgress: true,
    repoUrl: STUDENTHUB_REPO,
    caseStudy: {
      problem: {
        en: 'Assignments for our cohort arrive through group chats, lecturers and shared files. Deadlines sink in the chat, and there is no single list to trust. How often that costs someone a deadline has not been measured yet.',
        id: 'Tugas untuk angkatan kami datang dari grup chat, dosen, dan dokumen bersama. Deadline tenggelam di chat, dan tidak ada satu daftar yang bisa dipercaya. Seberapa sering deadline terlewat karenanya belum diukur.',
        zh: '我们年级的作业来自群聊、教师和共享文档。截止日期淹没在聊天记录里，没有一份可信的统一清单。因此错过截止日期的频率尚未统计。',
      },
      constraints: [
        { en: 'No running costs, so everything has to fit in free plans.', id: 'Tanpa biaya operasional, jadi semuanya harus muat di paket gratis.', zh: '零运营成本，所有服务都必须在免费方案之内。' },
        { en: 'Only registered students of the cohort can get in.', id: 'Hanya mahasiswa angkatan yang terdaftar yang bisa masuk.', zh: '只有本年级已登记的学生可以进入。' },
        { en: 'Course representatives have to add a task from a phone in under 30 seconds.', id: 'Penanggung jawab mata kuliah harus bisa menambah tugas dari HP dalam waktu kurang dari 30 detik.', zh: '课程负责人必须能在 30 秒内用手机添加一项作业。' },
        { en: 'The next cohort has to be able to take the code over.', id: 'Angkatan berikutnya harus bisa melanjutkan kodenya.', zh: '下一届学生必须能够接手代码。' },
      ],
      architecture: {
        lanes: [
          { en: 'People', id: 'Pengguna', zh: '用户' },
          { en: 'Application (planned)', id: 'Aplikasi (rencana)', zh: '应用（规划）' },
          { en: 'Services', id: 'Layanan', zh: '服务' },
        ],
        nodes: [
          { id: 'rep', lane: 0, row: 0, title: { en: 'Course rep', id: 'PJ mata kuliah', zh: '课程负责人' }, detail: { en: 'Adds tasks', id: 'Menambah tugas', zh: '添加作业' } },
          { id: 'student', lane: 0, row: 1, title: { en: 'Student', id: 'Mahasiswa', zh: '学生' }, detail: { en: "Opens today's list", id: 'Membuka tugas hari ini', zh: '查看今日清单' } },
          { id: 'app', lane: 1, row: 0, title: { en: 'Web app', id: 'Aplikasi web', zh: '网页应用' }, detail: 'Next.js' },
          { id: 'cron', lane: 1, row: 2, title: { en: 'Daily reminder', id: 'Pengingat', zh: '每日提醒' }, detail: { en: 'Scheduled job', id: 'Tugas terjadwal', zh: '定时任务' } },
          { id: 'db', lane: 2, row: 0, title: 'Supabase', detail: { en: 'Access rules', id: 'Aturan akses', zh: '访问规则' } },
          { id: 'email', lane: 2, row: 1, title: { en: 'Email', id: 'Email', zh: '电子邮件' }, detail: { en: 'With a fallback', id: 'Dengan cadangan', zh: '含备用渠道' } },
          { id: 'telegram', lane: 2, row: 2, title: 'Telegram', detail: { en: 'Optional', id: 'Opsional', zh: '可选' } },
        ],
        links: [
          { from: 'rep', to: 'app', label: { en: 'task', id: 'tugas', zh: '作业' } },
          { from: 'student', to: 'app' },
          { from: 'app', to: 'db', label: 'RLS' },
          { from: 'cron', to: 'email' },
          { from: 'cron', to: 'telegram', label: { en: 'due', id: 'deadline', zh: '到期' } },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'One Next.js application, no separate services', id: 'Satu aplikasi Next.js, tanpa layanan terpisah', zh: '单一 Next.js 应用，不拆分服务' },
          reason: {
            en: 'There is no server to keep running, and a new team can read the whole thing. That matters more here than scaling, with about 140 users.',
            id: 'Tidak ada server yang harus dijaga, dan tim baru bisa membaca semuanya. Dengan sekitar 140 pengguna, itu lebih penting daripada skala besar.',
            zh: '无需维护常驻服务器，新团队也能读懂全部代码。面对约 140 名用户，这比扩展能力更重要。',
          },
        },
        {
          choice: { en: 'Reminders by email and Telegram, not a WhatsApp bot', id: 'Pengingat lewat email dan Telegram, bukan bot WhatsApp', zh: '通过邮件和 Telegram 提醒，而非 WhatsApp 机器人' },
          reason: {
            en: "The cohort uses WhatsApp most, so a link to today's tasks is posted there by hand. Whether people act on it is a risk we wrote down, not one we solved.",
            id: 'Angkatan paling aktif di WhatsApp, jadi tautan tugas hari ini dibagikan di sana secara manual. Apakah orang akan membukanya adalah risiko yang kami catat, belum kami selesaikan.',
            zh: '本年级最常用 WhatsApp，因此今日作业的链接由人工发到群里。大家是否会点开，是我们记录在案但尚未解决的风险。',
          },
        },
        {
          choice: { en: 'If the schedule slips, the release moves and no feature is cut', id: 'Bila jadwal meleset, rilis yang mundur, bukan fitur yang dipotong', zh: '进度延误时推迟发布，而不是删减功能' },
          reason: {
            en: 'The first release is already limited to five required features, and logins or reminders that only half work would lose trust. The delay is capped at two weeks.',
            id: 'Rilis pertama sudah dibatasi pada lima fitur wajib, dan login atau pengingat yang setengah jadi akan menghilangkan kepercayaan. Kemunduran dibatasi dua minggu.',
            zh: '首个版本已限定为五项必要功能，半成品的登录或提醒会失去用户信任。延期上限为两周。',
          },
        },
      ],
      metrics: [
        { label: { en: 'Requirements written and numbered', id: 'Requirement yang ditulis dan dinomori', zh: '已编写并编号的需求' }, value: '69' },
        { label: { en: 'Automated tests passing on the main branch', id: 'Tes otomatis yang lolos di branch utama', zh: '主分支上通过的自动化测试' }, value: '124' },
        { label: { en: 'Weekly active users', id: 'Pengguna aktif mingguan', zh: '每周活跃用户' }, value: { en: 'Not released yet', id: 'Belum dirilis', zh: '尚未发布' } },
      ],
    },
  },
]
