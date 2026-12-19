-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('OGRENCI', 'DANISMAN', 'YONETICI');

-- CreateEnum
CREATE TYPE "DonemTipi" AS ENUM ('GUZ', 'BAHAR');

-- CreateEnum
CREATE TYPE "AcilmaDonemi" AS ENUM ('GUZ', 'BAHAR', 'HER_IKISI');

-- CreateEnum
CREATE TYPE "DersTuru" AS ENUM ('ZORUNLU', 'SECMELI');

-- CreateEnum
CREATE TYPE "Gun" AS ENUM ('PZT', 'SAL', 'CAR', 'PER', 'CUM', 'CMT', 'PAZ');

-- CreateEnum
CREATE TYPE "HarfNotu" AS ENUM ('AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF');

-- CreateEnum
CREATE TYPE "PlanDurumu" AS ENUM ('TASLAK', 'KESINLESTIRILDI');

-- CreateEnum
CREATE TYPE "OneriDurumu" AS ENUM ('BEKLIYOR', 'KABUL', 'RET', 'DUZENLENDI', 'BOS', 'HATA');

-- CreateEnum
CREATE TYPE "HataKodu" AS ENUM ('ZAMAN_ASIMI', 'AG_HATASI', 'KOTA', 'YETKI', 'SEMA');

-- CreateEnum
CREATE TYPE "Belirsizlik" AS ENUM ('DUSUK', 'ORTA', 'YUKSEK');

-- CreateEnum
CREATE TYPE "KuralDurumu" AS ENUM ('UYGUN', 'UYARI', 'ENGEL');

-- CreateEnum
CREATE TYPE "KullaniciKarari" AS ENUM ('KABUL', 'RET');

-- CreateTable
CREATE TABLE "Kullanici" (
    "id" SERIAL NOT NULL,
    "kullanici_adi" VARCHAR(50) NOT NULL,
    "parola_hash" VARCHAR(255) NOT NULL,
    "rol" "Rol" NOT NULL,
    "olusturma_zamani" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Kullanici_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Danisman" (
    "id" SERIAL NOT NULL,
    "kullanici_id" INTEGER NOT NULL,
    "takma_ad" VARCHAR(50) NOT NULL,

    CONSTRAINT "Danisman_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ogrenci" (
    "id" SERIAL NOT NULL,
    "kullanici_id" INTEGER NOT NULL,
    "danisman_id" INTEGER NOT NULL,
    "takma_ad" VARCHAR(50) NOT NULL,
    "sinif" SMALLINT NOT NULL,
    "hedef" VARCHAR(500) NOT NULL,
    "ilgi_alanlari" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "Ogrenci_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ders" (
    "id" SERIAL NOT NULL,
    "kod" VARCHAR(6) NOT NULL,
    "ad" VARCHAR(100) NOT NULL,
    "akts" SMALLINT NOT NULL,
    "sinif" SMALLINT NOT NULL,
    "acilma_donemi" "AcilmaDonemi" NOT NULL,
    "tur" "DersTuru" NOT NULL,
    "min_tamamlanan_akts" SMALLINT,
    "etiketler" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "Ders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DersOnkosul" (
    "ders_id" INTEGER NOT NULL,
    "onkosul_ders_id" INTEGER NOT NULL,

    CONSTRAINT "DersOnkosul_pkey" PRIMARY KEY ("ders_id","onkosul_ders_id")
);

-- CreateTable
CREATE TABLE "DersSaati" (
    "id" SERIAL NOT NULL,
    "ders_id" INTEGER NOT NULL,
    "gun" "Gun" NOT NULL,
    "baslangic" TIME(0) NOT NULL,
    "bitis" TIME(0) NOT NULL,

    CONSTRAINT "DersSaati_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Donem" (
    "id" SERIAL NOT NULL,
    "kod" VARCHAR(10) NOT NULL,
    "yil" SMALLINT NOT NULL,
    "tip" "DonemTipi" NOT NULL,
    "sira" SMALLINT NOT NULL,

    CONSTRAINT "Donem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DersKaydi" (
    "id" SERIAL NOT NULL,
    "ogrenci_id" INTEGER NOT NULL,
    "ders_id" INTEGER NOT NULL,
    "donem_id" INTEGER NOT NULL,
    "harf_notu" "HarfNotu" NOT NULL,

    CONSTRAINT "DersKaydi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonemPlani" (
    "id" SERIAL NOT NULL,
    "ogrenci_id" INTEGER NOT NULL,
    "donem_id" INTEGER NOT NULL,
    "durum" "PlanDurumu" NOT NULL DEFAULT 'TASLAK',
    "kaynak_oneri_id" INTEGER,
    "olusturma_zamani" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncelleme_zamani" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "DonemPlani_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonemPlaniDetay" (
    "id" SERIAL NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "ders_id" INTEGER NOT NULL,

    CONSTRAINT "DonemPlaniDetay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AI_Oneri" (
    "id" SERIAL NOT NULL,
    "ogrenci_id" INTEGER NOT NULL,
    "donem_id" INTEGER NOT NULL,
    "plan_id" INTEGER,
    "durum" "OneriDurumu" NOT NULL DEFAULT 'BEKLIYOR',
    "hata_kodu" "HataKodu",
    "genel_gerekce" VARCHAR(600),
    "belirsizlik" "Belirsizlik",
    "belirsizlik_nedeni" VARCHAR(300),
    "uyarilar" JSONB NOT NULL DEFAULT '[]',
    "ogrenme_onerileri" JSONB NOT NULL DEFAULT '[]',
    "girdi_ozeti" JSONB NOT NULL,
    "model_adi" VARCHAR(100) NOT NULL,
    "model_surumu" VARCHAR(100) NOT NULL,
    "prompt_surumu" VARCHAR(20) NOT NULL,
    "olusturma_zamani" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "karar_zamani" TIMESTAMPTZ,
    "geri_bildirim_puani" SMALLINT,
    "geri_bildirim_notu" VARCHAR(500),

    CONSTRAINT "AI_Oneri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AI_OneriDetay" (
    "id" SERIAL NOT NULL,
    "oneri_id" INTEGER NOT NULL,
    "ders_id" INTEGER,
    "onerilen_kod" VARCHAR(6) NOT NULL,
    "oncelik" SMALLINT NOT NULL,
    "gerekce" VARCHAR(400) NOT NULL,
    "kullanilan_girdiler" JSONB NOT NULL,
    "kural_durumu" "KuralDurumu" NOT NULL,
    "kural_ihlalleri" JSONB NOT NULL DEFAULT '[]',
    "kullanici_karari" "KullaniciKarari",

    CONSTRAINT "AI_OneriDetay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Kullanici_kullanici_adi_key" ON "Kullanici"("kullanici_adi");

-- CreateIndex
CREATE UNIQUE INDEX "Danisman_kullanici_id_key" ON "Danisman"("kullanici_id");

-- CreateIndex
CREATE UNIQUE INDEX "Ogrenci_kullanici_id_key" ON "Ogrenci"("kullanici_id");

-- CreateIndex
CREATE UNIQUE INDEX "Ders_kod_key" ON "Ders"("kod");

-- CreateIndex
CREATE UNIQUE INDEX "Donem_kod_key" ON "Donem"("kod");

-- CreateIndex
CREATE UNIQUE INDEX "Donem_sira_key" ON "Donem"("sira");

-- CreateIndex
CREATE UNIQUE INDEX "Donem_yil_tip_key" ON "Donem"("yil", "tip");

-- CreateIndex
CREATE UNIQUE INDEX "DersKaydi_ogrenci_id_ders_id_donem_id_key" ON "DersKaydi"("ogrenci_id", "ders_id", "donem_id");

-- CreateIndex
CREATE UNIQUE INDEX "DonemPlani_ogrenci_id_donem_id_key" ON "DonemPlani"("ogrenci_id", "donem_id");

-- CreateIndex
CREATE UNIQUE INDEX "DonemPlaniDetay_plan_id_ders_id_key" ON "DonemPlaniDetay"("plan_id", "ders_id");

-- CreateIndex
CREATE INDEX "AI_Oneri_ogrenci_id_olusturma_zamani_idx" ON "AI_Oneri"("ogrenci_id", "olusturma_zamani");

-- CreateIndex
CREATE UNIQUE INDEX "AI_OneriDetay_oneri_id_onerilen_kod_key" ON "AI_OneriDetay"("oneri_id", "onerilen_kod");

-- AddForeignKey
ALTER TABLE "Danisman" ADD CONSTRAINT "Danisman_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ogrenci" ADD CONSTRAINT "Ogrenci_kullanici_id_fkey" FOREIGN KEY ("kullanici_id") REFERENCES "Kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ogrenci" ADD CONSTRAINT "Ogrenci_danisman_id_fkey" FOREIGN KEY ("danisman_id") REFERENCES "Danisman"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersOnkosul" ADD CONSTRAINT "DersOnkosul_ders_id_fkey" FOREIGN KEY ("ders_id") REFERENCES "Ders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersOnkosul" ADD CONSTRAINT "DersOnkosul_onkosul_ders_id_fkey" FOREIGN KEY ("onkosul_ders_id") REFERENCES "Ders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersSaati" ADD CONSTRAINT "DersSaati_ders_id_fkey" FOREIGN KEY ("ders_id") REFERENCES "Ders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersKaydi" ADD CONSTRAINT "DersKaydi_ogrenci_id_fkey" FOREIGN KEY ("ogrenci_id") REFERENCES "Ogrenci"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersKaydi" ADD CONSTRAINT "DersKaydi_ders_id_fkey" FOREIGN KEY ("ders_id") REFERENCES "Ders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DersKaydi" ADD CONSTRAINT "DersKaydi_donem_id_fkey" FOREIGN KEY ("donem_id") REFERENCES "Donem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonemPlani" ADD CONSTRAINT "DonemPlani_ogrenci_id_fkey" FOREIGN KEY ("ogrenci_id") REFERENCES "Ogrenci"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonemPlani" ADD CONSTRAINT "DonemPlani_donem_id_fkey" FOREIGN KEY ("donem_id") REFERENCES "Donem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonemPlani" ADD CONSTRAINT "DonemPlani_kaynak_oneri_id_fkey" FOREIGN KEY ("kaynak_oneri_id") REFERENCES "AI_Oneri"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonemPlaniDetay" ADD CONSTRAINT "DonemPlaniDetay_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "DonemPlani"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonemPlaniDetay" ADD CONSTRAINT "DonemPlaniDetay_ders_id_fkey" FOREIGN KEY ("ders_id") REFERENCES "Ders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AI_Oneri" ADD CONSTRAINT "AI_Oneri_ogrenci_id_fkey" FOREIGN KEY ("ogrenci_id") REFERENCES "Ogrenci"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AI_Oneri" ADD CONSTRAINT "AI_Oneri_donem_id_fkey" FOREIGN KEY ("donem_id") REFERENCES "Donem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AI_Oneri" ADD CONSTRAINT "AI_Oneri_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "DonemPlani"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AI_OneriDetay" ADD CONSTRAINT "AI_OneriDetay_oneri_id_fkey" FOREIGN KEY ("oneri_id") REFERENCES "AI_Oneri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AI_OneriDetay" ADD CONSTRAINT "AI_OneriDetay_ders_id_fkey" FOREIGN KEY ("ders_id") REFERENCES "Ders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- ELLE EKLENEN KISITLAR (Prisma şeması CHECK ifade edemez)
-- Kaynak: docs/tasarim/er-diyagrami.md §4 (veri sözlüğü)
-- Her CHECK, kuralı uygulama katmanına güvenmeden veritabanında da zorlar.
-- ============================================================================

-- ER §4.2/4.3/4.4: text[] sütunları "Boş: —" (NOT NULL) ve varsayılan '{}' olmalı.
-- Prisma skaler listeler için NOT NULL üretmez; NULL dizi "bilinmiyor" anlamı
-- taşıyacağından (ve AI girdisine boş dizi yerine NULL gitmesini önlemek için) elle zorlanır.
ALTER TABLE "Ogrenci" ALTER COLUMN "ilgi_alanlari" SET NOT NULL;
ALTER TABLE "Ders"    ALTER COLUMN "etiketler"     SET NOT NULL;

-- ER §4.3 / FR-01.1: sınıf 1-4 arasındadır.
ALTER TABLE "Ogrenci" ADD CONSTRAINT "ogrenci_sinif_aralik_chk"
    CHECK ("sinif" BETWEEN 1 AND 4);

-- ER §4.3 / FR-01.2: akademik hedef serbest metindir, 10-500 karakter olmalıdır.
-- char_length kullanılır (bayt değil karakter sayar; Türkçe karakterler için doğru).
ALTER TABLE "Ogrenci" ADD CONSTRAINT "ogrenci_hedef_uzunluk_chk"
    CHECK (char_length("hedef") BETWEEN 10 AND 500);

-- ER §4.4 / FR-02.3: ders kodu 3 büyük harf + 3 rakam (ör. BIL101); AI şemalarındaki ders_kodu ile aynı biçim.
ALTER TABLE "Ders" ADD CONSTRAINT "ders_kod_bicim_chk"
    CHECK ("kod" ~ '^[A-Z]{3}[0-9]{3}$');

-- ER §4.4 / FR-02.3: AKTS 1-15 arasındadır.
ALTER TABLE "Ders" ADD CONSTRAINT "ders_akts_aralik_chk"
    CHECK ("akts" BETWEEN 1 AND 15);

-- ER §4.4: dersin müfredattaki sınıfı 1-4 arasındadır.
ALTER TABLE "Ders" ADD CONSTRAINT "ders_sinif_aralik_chk"
    CHECK ("sinif" BETWEEN 1 AND 4);

-- ER §4.4 / KR-09: AKTS eşiği pozitif olmalı; NULL (eşik yok) serbest.
-- CHECK'te NULL sonucu "bilinmiyor" sayılıp kabul edildiğinden ayrıca IS NULL yazmaya gerek yoktur.
ALTER TABLE "Ders" ADD CONSTRAINT "ders_min_tamamlanan_akts_pozitif_chk"
    CHECK ("min_tamamlanan_akts" > 0);

-- ER §4.5 / FR-02.3: bir ders kendi ön koşulu olamaz.
-- (Döngü A->B->A tek satırla ifade edilemez; uygulama katmanında denetlenir, FR-02.5.)
ALTER TABLE "DersOnkosul" ADD CONSTRAINT "dersonkosul_kendine_referans_chk"
    CHECK ("ders_id" <> "onkosul_ders_id");

-- ER §4.6 / KR-04: oturum süresi pozitif olmalı (başlangıç bitişten önce).
ALTER TABLE "DersSaati" ADD CONSTRAINT "derssaati_sure_chk"
    CHECK ("baslangic" < "bitis");

-- ER §4.7 / analiz §1 #8: dönem kodu (yil, tip) ile tutarlı olmalı (ör. 2027-BAHAR).
-- tip enum'u metne çevrilir; || operatörü smallint ile doğrudan çalışmadığı için yil de ::text.
ALTER TABLE "Donem" ADD CONSTRAINT "donem_kod_tutarlilik_chk"
    CHECK ("kod" = "yil"::text || '-' || "tip"::text);

-- ER §4.11 / FR-08.3: HATA kaydında hata_kodu zorunlu, diğer durumlarda boş olmalı.
ALTER TABLE "AI_Oneri" ADD CONSTRAINT "ai_oneri_hata_kodu_tutarlilik_chk"
    CHECK (("durum" = 'HATA') = ("hata_kodu" IS NOT NULL));

-- ER §4.11 / FR-07.4: geri bildirim puanı 1-5 (NULL = henüz verilmedi).
ALTER TABLE "AI_Oneri" ADD CONSTRAINT "ai_oneri_geri_bildirim_puani_chk"
    CHECK ("geri_bildirim_puani" BETWEEN 1 AND 5);

-- ER §4.12 / ai_cikti.schema.json: öneri önceliği 1-8 arasındadır.
ALTER TABLE "AI_OneriDetay" ADD CONSTRAINT "ai_oneridetay_oncelik_chk"
    CHECK ("oncelik" BETWEEN 1 AND 8);
