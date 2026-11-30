/**
 * Built-in authentic editorial datasets for the Single-Column Article & AdSense Slot Studio.
 */
(function (root) {
  'use strict';

  var SAMPLES = [
    {
      id: 'domain-authority-guide',
      sectionLabel: 'Artikel & Panduan',
      lang: 'id',
      liveUrl: '/id/guides/domain-authority-guide/',
      h1: 'Domain Authority: Apa Itu, Cara Cek & Meningkatkannya untuk SEO (2027)',
      excerpt: 'Panduan lengkap memahami Domain Authority (DA) dari Moz: makna skala 1–100, beda DA vs PA vs Domain Rating (DR), cara mengecek skor gratis, faktor penentu, dan empat strategi aman membangun otoritas website.',
      author: 'Domain Name Editorial',
      datePublished: '2026-11-29',
      dateModified: '2026-11-29',
      readingTimeMinutes: 14,
      datasetMeta: '',
      keyTakeaways: [
        'Domain Authority (DA) adalah skor prediksi berskala 1–100 buatan Moz untuk memperkirakan kekuatan kompetitif suatu domain di SERP berdasarkan profil backlink.',
        'DA bukan faktor ranking resmi Google—website ber-DA lebih rendah tetap bisa mengungguli domain ber-DA tinggi jika kontennya lebih relevan, mendalam, dan sesuai search intent.',
        'Berbeda dari Page Authority (kekuatan satu halaman) dan Domain Rating Ahrefs (berbasis indeks tautan Ahrefs), nilai DA tidak boleh dibandingkan lintas alat secara mentah.',
        'Kenaikan DA yang berkelanjutan bertumpu pada empat pilar: backlink editorial yang relevan, struktur internal linking (topical cluster), konten orisinal layak kutip, dan kesehatan teknis website.'
      ],
      sections: [
        {
          anchor: 'pendahuluan-domain-authority',
          heading: '1. Pendahuluan: Mengapa Domain Authority Penting Dipahami di SEO?',
          paragraphs: [
            'Saat mempelajari SEO, kamu hampir pasti pernah mendengar istilah **Domain Authority (DA)**. Metrik ini populer dipakai praktisi digital marketing dan pemilik website untuk menilai seberapa kuat profil tautan sebuah domain dibanding pesaingnya.',
            'Banyak pemilik situs pemula menganggap skor DA tinggi otomatis menjamin posisi puncak di halaman pertama Google. Faktanya, **Domain Authority bukan sinyal peringkat resmi milik Google**, melainkan metrik pihak ketiga untuk menganalisis daya saing relatif suatu domain.'
          ],
          callout: {
            tone: 'info',
            title: 'DA Adalah Alat Pembanding, Bukan Target Tunggal SEO',
            body: 'Gunakan Domain Authority sebagai kompas kompetitif antar-website dalam niche yang sama. Keberhasilan SEO nyata tetap diukur dari pertumbuhan trafik organik, konversi bisnis, dan kepuasan pembaca.'
          }
        },
        {
          anchor: 'apa-itu-domain-authority',
          heading: '2. Apa Itu Domain Authority? Definisi & Skala Skor 1–100',
          paragraphs: [
            'Untuk memanfaatkan metrik ini secara tepat, pahami lebih dulu cara Moz merancang perhitungan skor serta mengapa kenaikan di angka tinggi jauh lebih berat daripada di angka awal.'
          ],
          subsections: [
            {
              heading: '2.1 Pengertian Domain Authority Menurut Moz',
              paragraphs: [
                'Domain Authority (DA) adalah metrik prediksi peringkat mesin pencari yang dikembangkan oleh **Moz** untuk memperkirakan kemampuan sebuah domain bersaing di hasil pencarian (*SERP*). Penilaiannya berpusat pada kualitas dan keragaman profil backlink yang mengarah ke domain tersebut.'
              ]
            },
            {
              heading: '2.2 Skala Logaritmik Domain Authority (1–100)',
              paragraphs: [
                'Domain Authority berjalan pada **skala logaritmik 1 hingga 100**. Artinya, tingkat kesulitan kenaikan tidak bersifat linear: menaikkan DA dari 10 ke 20 jauh lebih cepat dicapai dibandingkan mendongkrak skor dari 70 menuju 80, karena poin tinggi menuntut tautan editorial dari situs-situs berotoritas besar.'
              ]
            }
          ],
          table: {
            caption: 'Panduan Ilustratif Membaca Rentang Skor Domain Authority (1–100)',
            headers: ['Skor DA', 'Interpretasi Umum', 'Konteks Praktis di Niche Lokal'],
            rows: [
              ['1–10', 'Domain baru atau profil backlink masih sangat minim', 'Wajar untuk proyek baru diluncurkan; fokus pada fondasi konten'],
              ['11–20', 'Website mulai mengumpulkan tautan dan pengenalan awal', 'Sudah cukup kompetitif untuk kata kunci spesifik/long-tail'],
              ['21–30', 'Profil backlink bertumbuh sehat', 'Umum dimiliki blog niche dan bisnis UMKM yang konsisten'],
              ['31–40', 'Otoritas relatif menengah', 'Punya rekam jejak kutipan editorial di industrinya'],
              ['41–60', 'Otoritas kuat dibanding mayoritas website biasa', 'Media niche mapan, startup berkembang, dan brand nasional'],
              ['61–80', 'Otoritas relatif tinggi', 'Portal berita besar, universitas, dan merek lintas negara'],
              ['81–100', 'Otoritas sangat tinggi (elite web)', 'Platform teknologi raksasa dan institusi global']
            ]
          },
          paragraphsAfterTable: [
            'Rentang di atas bersifat panduan ilustratif—bukan kategori kaku dari Moz. Situs dengan DA 20 di topik yang terfokus sering lebih mudah memuncaki kata kunci komersial daripada situs umum ber-DA 55 yang pembahasannya melebar.'
          ]
        },
        {
          anchor: 'perbedaan-da-pa-dr-as',
          heading: '3. Perbedaan Domain Authority (DA) vs PA vs Domain Rating (DR)',
          paragraphs: [
            'Dalam analisis SEO sehari-hari, banyak pemula mencampuradukkan istilah **Domain Authority (DA)**, **Page Authority (PA)**, **Domain Rating (DR)**, dan **Authority Score (AS)**. Meski sama-sama berskala 1–100, cakupan objek dan rumus tiap penyedia berbeda.'
          ],
          table: {
            caption: 'Perbandingan Metrik Otoritas SEO Populer Lintas Penyedia',
            headers: ['Metrik', 'Penyedia Tools', 'Fokus Penilaian & Sinyal Utama'],
            rows: [
              ['Domain Authority (DA)', 'Moz', 'Kekuatan relatif seluruh domain berdasarkan kualitas & jumlah tautan di indeks Moz'],
              ['Page Authority (PA)', 'Moz', 'Potensi daya saing satu URL halaman spesifik di hasil pencarian'],
              ['Domain Rating (DR)', 'Ahrefs', 'Kekuatan profil backlink domain dibanding semua domain di basis data Ahrefs'],
              ['Authority Score (AS)', 'Semrush', 'Skor komposit gabungan kekuatan backlink, estimasi trafik organik, dan sinyal spam']
            ]
          }
        },
        {
          anchor: 'cara-cek-domain-authority',
          heading: '4. Cara Cek Domain Authority & Membaca Data Kompetitor',
          paragraphs: [
            'Pemeriksaan skor otoritas domain bisa dilakukan secara gratis (dengan kuota harian) maupun berbayar melalui beberapa platform riset SEO tepercaya. Gunakan minimal satu alat secara konsisten agar progres antarbulan terukur adil.'
          ],
          subsections: [
            {
              heading: '4.1 Pilihan Tools Gratis & Berbayar untuk Mengecek DA',
              paragraphs: [
                'Berikut empat alat yang paling lazim dipakai praktisi SEO untuk mengecek skor otoritas dan membedah profil tautan:'
              ],
              bullets: [
                {
                  label: 'Moz Link Explorer',
                  text: 'Sumber resmi untuk melihat skor DA dan PA secara langsung, lengkap dengan jumlah *referring domains*, *inbound links*, serta *spam score*.'
                },
                {
                  label: 'Ahrefs Website Authority Checker',
                  text: 'Menampilkan metrik pembanding Domain Rating (DR), total backlink, serta jumlah domain perujuk unik secara cepat tanpa perlu memasang perangkat lunak tambahan.'
                },
                {
                  label: 'Semrush Authority Score',
                  text: 'Membantu menilai kesehatan otoritas domain sekaligus memantau tren pertumbuhan backlink dan potensi tautan berisiko saat meneliti pesaing.'
                },
                {
                  label: 'Ekstensi Browser MozBar',
                  text: 'Menampilkan ringkasan DA dan PA langsung di halaman hasil pencarian atau saat membuka website kompetitor sehingga riset awal terasa jauh lebih ringkas.'
                }
              ]
            }
          ]
        },
        {
          anchor: 'faktor-penentu-domain-authority',
          heading: '5. Enam Faktor Utama yang Memengaruhi Domain Authority',
          paragraphs: [
            'Moz melatih model *machine learning* untuk memperhitungkan sinyal profil tautan saat menentukan DA. Memahami faktor pembentuknya membantu kamu memprioritaskan usaha optimasi di tempat yang berdampak:'
          ],
          bullets: [
            {
              label: '1. Kualitas dan Relevansi Backlink',
              text: 'Satu tautan editorial dari media teknologi atau blog industri kredibel yang relevan jauh lebih bermakna daripada puluhan tautan acak dari situs direktori tak bertopik.'
            },
            {
              label: '2. Jumlah Referring Domains Unik',
              text: 'Mendapat 25 tautan dari 25 domain berbeda jauh lebih bernilai bagi keragaman otoritas daripada 25 tautan yang seluruhnya berasal dari satu situs yang sama.'
            },
            {
              label: '3. Kekuatan Domain Pemberi Tautan',
              text: 'Tautan masuk dari situs mapan yang juga memiliki profil tautan sehat mengirim sinyal bobot lebih kuat, asalkan konteks halamannya tetap alami.'
            }
          ]
        },
        {
          anchor: 'durasi-kesalahan-dan-kesimpulan',
          heading: '6. Berapa Lama DA Naik, Kesalahan Umum & Checklist Aksi',
          paragraphs: [
            'Pertumbuhan Domain Authority membutuhkan waktu dan konsistensi, sehingga pemantauan yang sehat lebih berfokus pada progres trafik dan tautan nyata daripada mengecek skor setiap hari.'
          ],
          callout: {
            tone: 'warning',
            title: 'Fokus pada Otoritas Nyata, Bukan Sekadar Angka',
            body: 'Google menegaskan bahwa konten yang andal, orisinal, dan bermanfaat bagi manusia adalah fondasi peringkat jangka panjang. Bangun kepercayaan merek lewat kualitas isi dan nama domain yang kredibel terlebih dahulu.'
          }
        }
      ],
      methodologyNote: 'Domain Authority (DA) dan Page Authority (PA) merupakan metrik proprietary milik Moz, Domain Rating (DR) milik Ahrefs, dan Authority Score milik Semrush. Penjelasan cara kerja metrik pihak ketiga serta prinsip konten mengutamakan pengguna (people-first content) disusun dan diverifikasi per November 2026.',
      faqs: [
        {
          q: 'Apa itu Domain Authority?',
          a: 'Domain Authority (DA) adalah metrik buatan Moz berskala 1–100 untuk memprediksi potensi kemampuan sebuah domain bersaing di hasil pencarian (SERP), yang terutama dinilai berdasarkan jumlah dan kualitas profil backlink domain.'
        },
        {
          q: 'Apakah Domain Authority memengaruhi ranking Google secara langsung?',
          a: 'Tidak secara langsung. Domain Authority bukan faktor ranking resmi Google. Skor ini merupakan metrik pihak ketiga untuk membantu analisis dan perbandingan kekuatan domain relatif terhadap kompetitor.'
        },
        {
          q: 'Apa perbedaan DA dan DR?',
          a: 'DA (Domain Authority) dikembangkan oleh Moz sedangkan DR (Domain Rating) dikembangkan oleh Ahrefs. Keduanya memakai basis data backlink dan model penghitungan berbeda, sehingga angkanya tidak bisa dibandingkan secara langsung.'
        }
      ],
      relatedCards: [
        {
          sectionLabel: 'Artikel & Panduan',
          title: 'Cara Memilih Nama Domain yang Bagus & Brandable untuk Website (2027)',
          desc: 'Panduan lengkap memilih nama domain dari nol agar mudah diingat, sesuai merek, dan siap untuk SEO.'
        },
        {
          sectionLabel: 'Artikel & Panduan',
          title: 'Cara Beli Domain Name Step-by-Step untuk Pemula (2027)',
          desc: 'Panduan membeli nama domain sendiri dari riset kandidat, memilih registrar, pengaturan DNS, hingga aktivasi SSL.'
        }
      ]
    },
    {
      id: '40-domain-toko-shop-terkurasi-untuk-toko-shop-kios-online-analisis-skor-ekstensi',
      sectionLabel: 'Artikel & Panduan',
      lang: 'id',
      liveUrl: '/id/guides/pola-nama-domain-toko-shop-paling-mudah-diingat-studi-data-nama-domain-yang-masih-tersedia/',
      h1: 'Pola Nama Domain Toko / Shop Paling Mudah Diingat: Studi Data Dari 41 Nama Domain Yang Masih Tersedia',
      excerpt: 'Bagaimana membedakan nama domain toko yang enak disebut dan mudah diingat dari variasi yang kaku? Pelajari temuan data RDAP untuk .id, .my.id, .web.id, .biz.id, dan .net beserta checklist verifikasi sebelum membeli.',
      author: 'Roy Wikan - Domain Name Specialist',
      datePublished: '2026-11-25',
      dateModified: '2026-11-25',
      readingTimeMinutes: 5,
      datasetMeta: 'available_domains · N=41 · 25 November 2026',
      keyTakeaways: [
        '97,6% sampel (40 dari 41 domain) pada shop-domain.csv lolos ambang kualitas (overall_heuristic_score >= 80, pronunciation_comfort_score >= 75, character_cleanliness_score = 100) dengan skor gabungan 93–95 dan pola np (natural PMD).',
        'Ekstensi .id unggul di skor gabungan (94,71) pada data berlabel id berkat extension_lang_fit_score 98 dan panjang total 9 karakter, sedangkan .my.id (12 karakter), .web.id (13 karakter), dan .biz.id (13 karakter) konsisten di 93.',
        'Ekstensi .net (10 karakter) mencatat rata-rata skor keseluruhan 92,67 (dan 93,86 tanpa shopaj.net), relevan untuk toko dengan audiens berbahasa Inggris atau lintas negara.',
        'Satu anomali (shopaj.net, skor 76, pelafalan 62) membuktikan bahwa akhiran huruf yang kurang lazim secara fonetik tetap menurunkan kenyamanan ucap meski memakai awalan shop.'
      ],
      sections: [
        {
          anchor: 'mengapa-nama-toko-gagal-diingat',
          heading: '1. Mengapa Banyak Nama Toko Online Gagal Diingat Meski Pakai Kata "Shop"',
          paragraphs: [
            'Menambahkan kata shop di depan nama usaha sering dianggap cara paling instan agar orang langsung tahu bahwa alamat web tersebut adalah toko atau kios jualan. Namun dalam praktiknya, banyak pemilik toko online, reseller, maupun pengelola kios digital yang menemui kendala saat nama domain tersebut diucapkan lewat telepon, obrolan suara, atau rekomendasi dari mulut ke mulut.',
            'Ketika seseorang harus mengeja huruf demi huruf atau ragu apakah sebuah nama berakhiran vokal atau konsonan yang janggal, gesekan kecil (friction) langsung muncul. Bagi pembaca di niche e-commerce, digital marketing, maupun web developer yang membantu UMKM merintis toko, memahami pola struktur nama domain jauh lebih bernilai daripada sekadar menyalin daftar nama acak.'
          ],
          callout: {
            tone: 'info',
            title: 'Kenapa Artikel Ini Layak Dijadikan Rujukan?',
            body: 'Pembahasan di bawah menggabungkan **data empiris 41 domain berlabel ecommerce** yang dicek via **RDAP** pada **25 November 2026** dengan kriteria seleksi ketat (`character_cleanliness_score = 100`, `pronunciation_comfort_score >= 75`, dan `overall_heuristic_score >= 80`).'
          }
        },
        {
          anchor: 'perbandingan-ekstensi-dan-skor-data',
          heading: '2. Perbandingan Ekstensi & Skor Kualitas dari Data shop-domain.csv',
          paragraphs: [
            'Dari total 41 domain unik pada dataset shop-domain.csv (terdiri dari 26 entri berlabel bahasa id dan 15 entri berlabel en), seluruhnya diperiksa menggunakan metode RDAP (19 auto dan 22 manual) pada rentang waktu yang sama di 25 November 2026. Rata-rata keseluruhan metrik pada sampel ini menunjukkan tingkat keterbacaan yang tinggi: rata-rata pronunciation_comfort_score 98,83, rata-rata brandability_score 97,76, dan rata-rata overall_heuristic_score 93,46.'
          ],
          bullets: [
            'Fokus .id (9 karakter, skor rata-rata 94,71): Mencatat extension_lang_fit_score tertinggi (98) pada sampel bahasa id dan panjang paling ringkas di antara ekstensi pada dataset ini.',
            'Alternatif .my.id, .web.id & .biz.id (12–13 karakter, skor rata-rata 93,00): Mempertahankan pronunciation_comfort_score 100 dan brandability_score 100 pada seluruh 12 barisnya, cocok untuk toko rintisan, katalog web, atau kios usaha yang mengutamakan efisiensi biaya.',
            'Opsi .net (10 karakter, skor rata-rata 92,67): Memiliki extension_lang_fit_score 91 pada konteks en; 14 dari 15 domain .net meraih skor 93–94, sementara 1 domain (shopaj.net) turun ke 76.'
          ],
          table: {
            caption: 'Ringkasan Metrik per Ekstensi pada Dataset shop-domain.csv (N = 41)',
            headers: ['Ekstensi', 'Jumlah', 'Panjang Rata-rata', 'Pelafalan', 'Brandability', 'Skor Total'],
            rows: [
              ['.id', '14', '9.0', '100.0', '98.86', '94.71'],
              ['.net', '15', '10.0', '96.80', '94.93', '92.67'],
              ['.my.id', '4', '12.0', '100.0', '100.00', '93.00'],
              ['.web.id', '4', '13.0', '100.0', '100.00', '93.00'],
              ['.biz.id', '4', '13.0', '100.0', '100.00', '93.00']
            ]
          }
        },
        {
          anchor: 'kurasi-domain-berdasarkan-pola-penggunaan',
          heading: '3. Kurasi 40 Domain Terpilih: Mana yang Cocok untuk Model Toko Anda?',
          paragraphs: [
            'Alih-alih memilih nama berdasarkan urutan abjad semata, cara paling efektif untuk pencari nama toko atau kios adalah mencocokkan karakter nama dengan jenis barang dan cara berjualan. Domain dengan akhiran vokal + konsonan yang mengalir seperti shopal, shopar, shopel, shopem, shopen, dan shopor terasa lebih luwes saat dipadukan dengan nama lini produk atau kampanye promosi.',
            'Di bawah ini adalah kurasi domain dari shop-domain.csv yang lolos kriteria kualitas tinggi, dibagi ke dalam kelompok agar mudah dibandingkan.'
          ],
          table: {
            caption: 'Kelompok A — Kandidat Skor Tertinggi .id (9 Karakter, Skor Total 95)',
            headers: ['Domain', 'Pelafalan', 'Brandability', 'Kecocokan Ekstensi', 'Skor Total', 'Ilustrasi Kecocokan Toko'],
            rows: [
              ['shopal.id', '100', '100', '98', '95', 'Toko lifestyle, perlengkapan rumah, atau produk harian'],
              ['shopam.id', '100', '100', '98', '95', 'Kios kebutuhan cepat, camilan, atau promo harian'],
              ['shopar.id', '100', '100', '98', '95', 'Toko kerajinan, art, atau produk kurasi kreatif'],
              ['shopel.id', '100', '100', '98', '95', 'Toko elektronik ringan, aksesori gawai, atau perlengkapan digital'],
              ['shopem.id', '100', '100', '98', '95', 'Online shop fesyen kasual atau kebutuhan sehari-hari'],
              ['shopen.id', '100', '100', '98', '95', 'Toko perlengkapan kerja, alat tulis, atau kebutuhan kantor'],
              ['shopil.id', '100', '100', '98', '95', 'Toko produk anak, hobi, atau perlengkapan keluarga'],
              ['shopir.id', '100', '100', '98', '95', 'Toko perlengkapan otomotif ringan atau perawatan kendaraan'],
              ['shopor.id', '100', '100', '98', '95', 'Kios serba ada atau toko ritel umum skala lokal'],
              ['shopur.id', '100', '100', '98', '95', 'Toko produk natural, perawatan diri, atau kebutuhan rumah']
            ]
          }
        },
        {
          anchor: 'kelompok-b-kandidat-net-skor-tinggi-10-karakter-skor-total-93-94',
          heading: 'Kelompok B — Kandidat .net Skor Tinggi (10 Karakter, Skor Total 93–94)',
          paragraphs: [],
          table: {
            caption: 'Kelompok B — Kandidat .net Skor Tinggi (10 Karakter, Skor Total 93–94)',
            headers: ['Domain', 'Pelafalan', 'Brandability', 'Kecocokan Ekstensi', 'Skor Total', 'Ilustrasi Kecocokan Toko'],
            rows: [
              ['shopem.net', '100', '100', '91', '94', 'Toko digital, apparel kasual, atau katalog produk modern'],
              ['shopab.net', '100', '96', '91', '94', 'Toko khusus satu niche dengan target audiens berbahasa Inggris'],
              ['shopag.net', '100', '96', '91', '94', 'Toko perlengkapan outdoor, hobi, atau gaya hidup'],
              ['shopeb.net', '100', '96', '91', '94', 'Online shop produk pilihan dengan pelafalan lugas'],
              ['shoped.net', '100', '96', '91', '94', 'Toko buku, sumber belajar, atau perlengkapan edukasi'],
              ['shopef.net', '100', '96', '91', '94', 'Toko produk fungsional atau peralatan praktis'],
              ['shopeg.net', '100', '96', '91', '94', 'Toko aksesori, gadget, atau perlengkapan teknis'],
              ['shopeh.net', '100', '96', '91', '94', 'Toko kebutuhan rumah tangga, kesehatan, atau kebugaran'],
              ['shopep.net', '100', '96', '91', '94', 'Toko kado, produk personal, atau pesanan kustom'],
              ['shopew.net', '100', '96', '91', '94', 'Toko berbasis web atau etalase katalog daring'],
              ['shopib.net', '100', '96', '91', '94', 'Toko ritel digital dengan identitas nama ringkas'],
              ['shopod.net', '100', '96', '91', '94', 'Toko print-on-demand, edisi terbatas, atau mini-shop'],
              ['shopey.net', '95', '96', '91', '93', 'Toko daring bernuansa ramah dan mudah diingat'],
              ['shopoy.net', '95', '96', '91', '93', 'Toko kasual atau niche store dengan akhiran vokal y']
            ]
          }
        },
        {
          anchor: 'kelompok-c-id-skor-94-serta-web-id-my-id-biz-id-skor-total-93-94',
          heading: 'Kelompok C — .id Skor 94 serta .web.id, .my.id & .biz.id (Skor Total 93–94)',
          paragraphs: [],
          table: {
            caption: 'Kelompok C — .id Skor 94 serta .web.id, .my.id & .biz.id (Skor Total 93–94)',
            headers: ['Domain', 'Ekstensi', 'Pjg', 'Pelafalan', 'Brandability', 'Skor Total', 'Ilustrasi Kecocokan Toko'],
            rows: [
              ['shopas.id', '.id', '9', '100', '96', '94', 'Toko ritel lokal atau kios kebutuhan sehari-hari'],
              ['shopeb.id', '.id', '9', '100', '96', '94', 'Toko produk pilihan dengan penekanan nama yang tegas'],
              ['shoped.id', '.id', '9', '100', '96', '94', 'Toko perlengkapan edukasi atau produk lokal'],
              ['shopes.id', '.id', '9', '100', '96', '94', 'Toko daring UMKM dengan identitas lokal yang jelas'],
              ['shopal.web.id', '.web.id', '13', '100', '100', '93', 'Etalase katalog web atau toko online berbasis situs'],
              ['shopel.web.id', '.web.id', '13', '100', '100', '93', 'Toko web perlengkapan elektronik atau aksesori digital'],
              ['shopal.my.id', '.my.id', '12', '100', '100', '93', 'Toko mandiri, katalog jualan cepat, atau kios personal'],
              ['shopal.biz.id', '.biz.id', '13', '100', '100', '93', 'Usaha dagang atau toko yang menonjolkan identitas bisnis']
            ]
          }
        },
        {
          anchor: 'checklist-sebelum-beli-domain-toko',
          heading: '4. Checklist 4 Langkah Sebelum Mendaftarkan Domain Toko Anda',
          paragraphs: [
            'Menemukan nama domain yang enak dibaca dan mendapat skor tinggi hanyalah langkah awal. Untuk toko atau kios yang akan dipakai bertahun-tahun, pastikan nama tersebut tidak menyimpan masalah historis maupun sengketa nama yang bisa menghambat pertumbuhan brand.',
            'Anda juga dapat menguji variasi kata kunci lain—seperti toko, kios, store, atau nama kategori produk Anda—langsung di Domain Name untuk membandingkan kombinasi kata dan ekstensi sebelum memutuskan.'
          ],
          bullets: [
            {
              label: 'Verifikasi status live terbaru',
              text: 'Ketersediaan domain di registri dapat berubah kapan saja setelah waktu pengecekan data; selalu cek ulang secara langsung sebelum pembayaran.'
            },
            {
              label: 'Periksa jejak masa lalu domain',
              text: 'Tinjau arsip lama dan riwayat tautan untuk memastikan domain tidak pernah dipakai situs spam atau konten yang merugikan reputasi toko.'
            },
            {
              label: 'Cek potensi merek dagang',
              text: 'Pastikan nama yang dipilih tidak melanggar atau berbenturan dengan merek terdaftar di kelas barang/jasa yang relevan.'
            },
            {
              label: 'Lakukan tes ucap dan dengar',
              text: 'Sebutkan nama domain lengkap dengan ekstensinya kepada orang lain tanpa memperlihatkan tulisan, lalu perhatikan apakah mereka bisa menuliskannya dengan tepat.'
            }
          ],
          callout: {
            tone: 'info',
            title: 'Catatan Keterbatasan Data & Tanggung Jawab Registrasi',
            body: 'Angka pada artikel ini bersumber dari **41 entri** pada `shop-domain.csv` yang dicatat via RDAP pada 25 November 2026. Skor heuristik bersifat panduan struktur dan pelafalan, bukan jaminan peringkat mesin pencari, ketersediaan permanen, maupun kepastian hukum merek dagang.'
          }
        }
      ],
      methodologyNote: 'Data diolah dari file `shop-domain.csv` (`N = 41` domain berlabel `ecommerce`, metode `RDAP`, waktu pencatatan `25 November 2026`). Tabel kurasi menyaring `character_cleanliness_score = 100`, `pronunciation_comfort_score >= 75`, dan `overall_heuristic_score >= 80` (menghasilkan 40 domain; `shopaj.net` dengan skor `76` dibahas sebagai pembanding). Seluruh nilai tetap memerlukan pengecekan live dan audit merek dagang sebelum didaftarkan.',
      faqs: [
        {
          q: 'Mengapa artikel ini membedakan .id, .my.id, .web.id, .biz.id, dan .net untuk nama toko?',
          a: 'Karena tiap ekstensi punya karakter panjang dan kecocokan konteks berbeda—**.id** unggul dengan panjang 9 karakter dan skor kecocokan bahasa tinggi untuk pasar Indonesia, **.my.id**, **.web.id**, dan **.biz.id** menawarkan alternatif yang sering dipilih untuk efisiensi atau identitas usaha/web, sedangkan **.net** lebih relevan untuk toko berbahasa Inggris atau lintas negara.'
        },
        {
          q: 'Apa alasan 1 domain (shopaj.net) tidak masuk dalam daftar 40 domain terkurasi?',
          a: 'Pada dataset `shop-domain.csv`, `shopaj.net` memiliki `overall_heuristic_score` 76 dan `pronunciation_comfort_score` 62 (di bawah ambang seleksi `>= 80` dan `>= 75`), sehingga lebih tepat dijadikan contoh pembanding risiko pelafalan.'
        },
        {
          q: 'Bagaimana cara memakai artikel ini jika toko saya tidak memakai awalan "shop"?',
          a: 'Gunakan pola evaluasi di artikel ini (kebersihan karakter, kenyamanan ucap, kecocokan ekstensi, serta 4 langkah due diligence) sebagai acuan, lalu masukkan kata kunci toko Anda sendiri ke [Domain Name](https://domainname.web.id/) untuk mengecek kandidat yang sesuai.'
        }
      ]
    },
    {
      id: 'rfc-1035-domain-compliance',
      sectionLabel: 'Artikel & Panduan',
      lang: 'id',
      liveUrl: '/id/guides/rfc-1035-domain-compliance/',
      h1: 'Cara Kerja Validasi Kepatuhan Standar DNS RFC 1035',
      excerpt: 'Bedah teknis filter karakter a-z0-9-, batas 63 karakter per label, aturan tanda hubung, dan batas panjang total 253 karakter di generator kami.',
      author: 'Domain Name Engineering',
      datePublished: '2026-11-25',
      dateModified: '2026-11-25',
      readingTimeMinutes: 4,
      datasetMeta: 'RFC 1035 Spec',
      keyTakeaways: [
        'Setiap label nama domain hanya mengizinkan huruf ASCII a-z, angka 0-9, dan tanda hubung di tengah (aturan LDH).',
        'Panjang tiap label dibatasi maksimal 63 karakter dan panjang total hostname maksimal 253 karakter.',
        'Tanda hubung di awal atau akhir label otomatis dibersihkan sebelum dikirim ke pengecekan RDAP/DNS.'
      ],
      sections: [
        {
          anchor: 'aturan-karakter-ldh',
          heading: '1. Aturan Karakter Letters-Digits-Hyphen (LDH)',
          paragraphs: [
            'Standar DNS RFC 1035 menetapkan bahwa label domain konvensional hanya dapat memuat huruf kecil a hingga z, angka 0 hingga 9, serta tanda hubung (-). Karakter spasi maupun simbol khusus otomatis disanitasi agar kandidat domain valid saat didaftarkan.'
          ],
          callout: {
            tone: 'info',
            title: 'Mengapa Sanitasi Penting Sebelum Cek Ketersediaan?',
            body: 'Mengirim label invalid ke resolver DNS atau server RDAP akan menghasilkan error sintaks dan memboroskan kuota lookup.'
          }
        },
        {
          anchor: 'batas-panjang-label-dan-fqdn',
          heading: '2. Batas Panjang Label (63) dan Hostname Total (253)',
          paragraphs: [
            'Setiap segmen di antara titik disebut label dan tidak boleh melebihi 63 oktet. Panjang gabungan seluruh label beserta ekstensi juga tidak boleh melewati 253 karakter.'
          ],
          bullets: [
            'Label tunggal: maksimal 63 karakter ASCII.',
            'Tanda hubung beruntun di pinggir label dibersihkan otomatis.',
            'Total hostname lengkap (termasuk titik dan TLD): maksimal 253 karakter.'
          ],
          table: {
            caption: 'Ringkasan Parameter Validasi RFC 1035',
            headers: ['Parameter', 'Batas Standar', 'Perilaku Generator'],
            rows: [
              ['Karakter Valid', 'a-z, 0-9, -', 'Hapus karakter non-LDH'],
              ['Panjang Label', '1–63 karakter', 'Tolak atau potong > 63 karakter'],
              ['Posisi Tanda Hubung', 'Hanya di tengah', 'Strip tanda hubung awal/akhir']
            ]
          }
        },
        {
          anchor: 'checklist-implementasi-validasi',
          heading: '3. Alur Validasi Sebelum Ekspor',
          paragraphs: [
            'Setiap kandidat yang lolos penyaringan langsung masuk ke daftar ekspor tanpa karakter tersembunyi.'
          ]
        }
      ],
      methodologyNote: 'Mengacu pada dokumen spesifikasi Internet Engineering Task Force (IETF) RFC 1035 dan RFC 1123.',
      faqs: [
        {
          q: 'Apakah domain dengan tanda hubung di tengah valid menurut RFC 1035?',
          a: 'Ya, tanda hubung valid selama berada di antara huruf/angka dan bukan di karakter pertama atau terakhir label.'
        },
        {
          q: 'Apakah generator ini mengirim kata kunci saya ke server luar saat validasi sintaks?',
          a: 'Tidak. Seluruh filter RFC 1035 berjalan 100% lokal di JavaScript browser tanpa mengirim data kata kunci.'
        }
      ]
    }
  ];

  root.__ADSENSE_STUDIO_SAMPLES__ = SAMPLES;
})(typeof globalThis !== 'undefined' ? globalThis : window);
