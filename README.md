# NEXORA AI

Anthropic Claude ve Google Gemini modellerini tek bir akışlı (streaming) sohbet arayüzünde birleştiren, **Next.js** ve **TypeScript** tabanlı çok sağlayıcılı yapay zeka web uygulaması.

## Öne Çıkan Özellikler

- **Çoklu Sağlayıcı Desteği:** `TextProvider` arayüzü üzerinden Anthropic Claude ve Google Gemini desteği
- **Gerçek Zamanlı Akış (NDJSON / SSE):** Yanıtları parça parça aktarma ve anlık durdurma (`AbortController`)
- **Sohbet & Kod Modu:** Genel sohbet ve mühendislik odaklı kod modu sistem talimatları
- **Yerel Gizlilik:** API anahtarları yalnızca sunucu tarafında okunur; sohbet geçmişi tarayıcının `localStorage` alanında saklanır
- **Güvenlik Kontrolleri:** Origin kontrolü (`sameOrigin`), istek doğrulama ve bellek içi hız sınırlama (`rateLimited`)
- **Arayüz:** Koyu/açık tema, daraltılabilir ve aranabilir kenar çubuğu, mesaj düzenleme, yeniden üretme ve kod bloğu indirme

## Kullanılan Teknolojiler

- **Framework:** Next.js 16, React 19, TypeScript
- **API Entegrasyonları:** Anthropic Messages API, Google Gemini `streamGenerateContent` (SSE)
- **Test:** Node.js yerleşik test runner (`tsx --test`)

## Kurulum ve Çalıştırma

**Gereksinimler:** Node.js 22+

1. Bağımlılıkları yükleyin:

```bash
npm install
```

2. Ortam değişkenleri dosyasını oluşturun:

```bash
cp .env.example .env.local
# Windows PowerShell:
# Copy-Item .env.example .env.local
```

3. `.env.local` içine en az bir sağlayıcı API anahtarı ekleyin:

```env
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
```

4. Geliştirme sunucusunu başlatın:

```bash
npm run dev
```

Tarayıcıda `http://127.0.0.1:3000` adresini açın.

> **Güvenlik Notu:** Uygulama henüz kullanıcı kimlik doğrulaması içermez. Yalnızca yerel geliştirme ortamında kullanın; kimlik doğrulama eklemeden herkese açık internete açmayın.

## Test ve Tür Kontrolü

Testler ağ katmanını taklit eder; gerçek API anahtarı gerektirmez.

```bash
npm test
npm run typecheck
```

## Proje Yapısı

```text
app/          Next.js sayfaları, stiller ve API route'ları (/api/chat, /api/models)
components/   React arayüz bileşenleri
lib/ai/       Sağlayıcı arayüzü, Claude/Gemini adaptörleri ve SSE ayrıştırıcı
lib/server/   İstek doğrulama, hız sınırı ve sistem talimatları
lib/client/   Akış istemcisi ve tarayıcı depolama yardımcıları
tests/        Çekirdek birim ve API testleri
```
