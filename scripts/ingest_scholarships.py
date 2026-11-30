import json
import os
import re
import time
from datetime import datetime, timezone
from urllib.parse import urlparse

import requests

SERPER_URL = "https://google.serper.dev/search"
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

SCHOLARSHIP_QUERIES = [
    "pendaftaran beasiswa mahasiswa S1 Indonesia 2026 2027 syarat semester",
    'site:instagram.com "beasiswa mahasiswa" 2026 2027 pendaftaran',
    "beasiswa kuliah bantuan UKT prestasi kepemimpinan mahasiswa aktif Indonesia",
]

EXCLUDED_MODEL_KEYWORDS = (
    "1.0",
    "1.5",
    "2.0",
    "2.5",
    "image",
    "tts",
    "audio",
    "live",
    "native",
    "robotics",
    "computer-use",
    "embedding",
    "aqa",
    "veo",
    "imagen",
)


def is_deprecated_gemini_model(model_name: str) -> bool:
    lower = model_name.lower()
    return any(
        tag in lower for tag in ("gemini-1.0", "gemini-1.5", "gemini-2.0", "gemini-2.5")
    )


def discover_active_gemini_models(api_key: str, already_tried: set[str]) -> list[str]:
    try:
        resp = requests.get(
            GEMINI_BASE_URL,
            headers={"x-goog-api-key": api_key},
            timeout=20,
        )
        if not resp.ok:
            return []
        models = resp.json().get("models", [])
    except requests.RequestException:
        return []

    eligible: list[str] = []
    for item in models:
        name = str(item.get("name") or "")
        if not name:
            continue
        lower = name.lower()
        clean_name = re.sub(r"^models/", "", name)
        methods = item.get("supportedGenerationMethods") or []
        if (
            "generateContent" in methods
            and "gemini" in lower
            and clean_name not in already_tried
            and not any(kw in lower for kw in EXCLUDED_MODEL_KEYWORDS)
        ):
            eligible.append(clean_name)

    flash_models = sorted(
        [m for m in eligible if "flash" in m.lower()], reverse=True
    )
    other_models = sorted(
        [m for m in eligible if "flash" not in m.lower()], reverse=True
    )
    return (flash_models + other_models)[:4]


def detect_platform(url: str) -> str:
    host = urlparse(url).netloc.lower()
    if "instagram.com" in host:
        return "Instagram"
    if "tiktok.com" in host:
        return "TikTok"
    if host.endswith(".go.id") or host.endswith(".ac.id") or host.endswith(".or.id"):
        return "Web Resmi"
    return "Portal Beasiswa"


def make_canonical_key(title: str) -> str:
    clean = re.sub(r"[^a-z0-9\s]", " ", title.lower())
    tokens = [
        t for t in clean.split() if len(t) >= 2 and t not in {"beasiswa", "2026", "2027"}
    ]
    return "-".join(tokens[:6]) or "beasiswa-umum"


def fetch_serper_results(api_key: str) -> list[dict]:
    collected = []
    seen_links = set()
    for q in SCHOLARSHIP_QUERIES:
        resp = requests.post(
            SERPER_URL,
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            json={"q": q, "gl": "id", "hl": "id", "num": 8},
            timeout=20,
        )
        if not resp.ok:
            continue
        for item in resp.json().get("organic", []):
            link = (item.get("link") or "").strip()
            if not link or link in seen_links:
                continue
            seen_links.add(link)
            collected.append(
                {
                    "title": item.get("title", ""),
                    "snippet": item.get("snippet", ""),
                    "link": link,
                    "platform": detect_platform(link),
                }
            )
    return collected


def extract_scholarships_with_gemini(
    api_key: str, preferred_model: str, candidates: list[dict]
) -> list[dict]:
    if not candidates:
        return []

    prompt = f"""Dari daftar hasil pencarian berikut, ekstrak maksimal 8 program beasiswa mahasiswa S1/D4 Indonesia yang nyata dan masih relevan (bukan artikel daftar umum/clickbait).
ATURAN KETAT:
- Jangan mengarang tanggal tenggat jika tidak tertulis jelas pada snippet; isi registration_deadline = null dan beri deadline_label ringkas.
- Pilih category dari: PRESTASI_AKADEMIK, KEPEMIMPINAN_ORGANISASI, BANTUAN_EKONOMI, RISET_KARYA, PERTUKARAN_GLOBAL.
- Pilih funding_type dari: PENUH, PARSIAL, TUNJANGAN.
- Tentukan min_semester dan max_semester (1-8) sesuai kriteria pada teks.

DATA PENCARIAN:
{json.dumps(candidates[:18], ensure_ascii=False)}

Kembalikan HANYA JSON array valid:
[
  {{
    "title": "Nama Program Beasiswa",
    "provider": "Penyelenggara",
    "category": "PRESTASI_AKADEMIK",
    "funding_type": "PENUH",
    "min_semester": 1,
    "max_semester": 4,
    "min_ipk": 3.0,
    "target_audience_label": "Ringkasan sasaran semester & jenjang",
    "benefits_summary": "Ringkasan manfaat bantuan",
    "requirements_summary": "Ringkasan syarat inti",
    "registration_deadline": null,
    "deadline_label": "Cek jadwal pada sumber resmi",
    "official_url": "https://...",
    "media_sources": [{{"platform": "Web Resmi", "label": "Sumber", "url": "https://..."}}]
  }}
]"""

    normalized_pref = re.sub(r"^models/", "", (preferred_model or "").strip())
    valid_pref = (
        normalized_pref
        if normalized_pref and not is_deprecated_gemini_model(normalized_pref)
        else ""
    )

    static_models = [
        m
        for m in [
            valid_pref,
            "gemini-3.8-flash",
            "gemini-3.5-flash-lite",
            "gemini-flash-lite-latest",
            "gemini-flash-latest",
        ]
        if m
    ]
    # Hapus duplikasi sambil mempertahankan urutan
    models_to_try = list(dict.fromkeys(static_models))
    tried_set: set[str] = set()
    attempt_errors: list[str] = []

    def try_model(model: str, allow_retry_503: bool = True) -> list[dict] | None:
        tried_set.add(model)
        try:
            resp = requests.post(
                f"{GEMINI_BASE_URL}/{model}:generateContent",
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                json={
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.1,
                        "maxOutputTokens": 4096,
                        "responseMimeType": "application/json",
                    },
                },
                timeout=45,
            )

            if resp.status_code == 503 and allow_retry_503:
                time.sleep(1.0)
                return try_model(model, allow_retry_503=False)

            if not resp.ok:
                short_msg = resp.text[:140]
                try:
                    err_msg = resp.json().get("error", {}).get("message")
                    if err_msg:
                        short_msg = err_msg
                except ValueError:
                    pass
                attempt_errors.append(f"{model} (HTTP {resp.status_code}): {short_msg}")
                return None

            parts = (
                resp.json()
                .get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [])
            )
            raw = "".join(
                p.get("text", "") for p in parts if not p.get("thought")
            ).strip()
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw)
            data = json.loads(raw)
            if isinstance(data, list):
                print(f"[Gemini] Berhasil mengekstrak beasiswa menggunakan model: {model}")
                return data
            attempt_errors.append(f"{model}: hasil bukan JSON array")
            return None
        except Exception as exc:
            attempt_errors.append(f"{model}: {exc}")
            return None

    for model in models_to_try:
        result = try_model(model)
        if result is not None:
            return result

    for discovered in discover_active_gemini_models(api_key, tried_set):
        result = try_model(discovered)
        if result is not None:
            return result

    raise RuntimeError(
        "Seluruh model Gemini gagal mengekstrak beasiswa: " + " | ".join(attempt_errors)
    )


def upsert_to_supabase(items: list[dict]) -> int:
    supa_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    supa_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not supa_url or not supa_key or not items:
        return 0

    now_iso = datetime.now(timezone.utc).isoformat()
    rows = []
    for item in items:
        title = str(item.get("title", "")).strip()
        url = str(item.get("official_url", "")).strip()
        if not title or not url.startswith("http"):
            continue
        ckey = make_canonical_key(title)
        rows.append(
            {
                "id": f"sch-{ckey}",
                "canonical_key": ckey,
                "title": title,
                "provider": str(item.get("provider") or "Penyelenggara Beasiswa").strip(),
                "category": item.get("category", "PRESTASI_AKADEMIK"),
                "funding_type": item.get("funding_type", "PARSIAL"),
                "min_semester": max(1, min(8, int(item.get("min_semester") or 1))),
                "max_semester": max(1, min(8, int(item.get("max_semester") or 8))),
                "min_ipk": float(item.get("min_ipk") or 0.0),
                "allowed_clusters": [],
                "target_audience_label": str(
                    item.get("target_audience_label") or "Mahasiswa aktif S1/D4"
                ),
                "benefits_summary": str(
                    item.get("benefits_summary") or "Lihat sumber resmi."
                ),
                "requirements_summary": str(
                    item.get("requirements_summary") or "Lihat sumber resmi."
                ),
                "registration_deadline": item.get("registration_deadline"),
                "deadline_label": item.get("deadline_label")
                or "Cek jadwal pada sumber resmi",
                "official_url": url,
                "media_sources": item.get("media_sources")
                or [
                    {
                        "platform": detect_platform(url),
                        "label": "Sumber Utama",
                        "url": url,
                    }
                ],
                "is_active": True,
                "last_synced_at": now_iso,
            }
        )

    if not rows:
        return 0

    resp = requests.post(
        f"{supa_url}/rest/v1/scholarships?on_conflict=canonical_key",
        headers={
            "apikey": supa_key,
            "Authorization": f"Bearer {supa_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates",
        },
        json=rows,
        timeout=30,
    )
    resp.raise_for_status()
    return len(rows)


if __name__ == "__main__":
    serper_key = os.environ.get("SERPER_API_KEY", "").strip()
    gemini_key = (
        os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
    ).strip()
    gemini_model = os.environ.get("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite").strip()

    if not serper_key or not gemini_key:
        raise SystemExit("SERPER_API_KEY dan GEMINI_API_KEY wajib diset.")

    raw_results = fetch_serper_results(serper_key)
    extracted = extract_scholarships_with_gemini(gemini_key, gemini_model, raw_results)
    saved = upsert_to_supabase(extracted)
    print(
        f"Selesai sinkronisasi beasiswa: {len(raw_results)} kandidat -> {saved} tersimpan."
    )