#!/usr/bin/env python3
"""
Growdent Automated Competition Ingestion (Serper.dev + Gemini 3.5 Flash-Lite + Supabase pgvector).
Mencari informasi lomba mahasiswa lintas media (Web Resmi, Instagram, TikTok, Portal Lomba)
melalui hasil Google Search tanpa scraping langsung, lalu menggabungkan duplikat ke media_sources.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse, urlunparse

import requests

SERPER_ENDPOINT = "https://google.serper.dev/search"
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
EMBEDDING_DIM = 768
DUPLICATE_SIMILARITY_THRESHOLD = 0.86

# Kueri terarah (6 kueri/hari = ~180 kueri/bulan, hemat kuota gratis 2.500 Serper.dev)
SEARCH_QUERIES: list[dict[str, Any]] = [
    {
        "label": "Resmi Belmawa & Puspresnas",
        "q": '("PKM 2026" OR "GEMASTIK 2026" OR "LIDM 2026" OR "P2MW 2026") ("pendaftaran" OR "pedoman" OR "panduan") mahasiswa',
        "tbs": "",
        "num": 6,
    },
    {
        "label": "Instagram Post Lomba Mahasiswa",
        "q": 'site:instagram.com/p/ "lomba mahasiswa" ("pendaftaran" OR "deadline" OR "open registration") (2026 OR 2027)',
        "tbs": "qdr:m",
        "num": 8,
    },
    {
        "label": "Instagram Post LKTI / Esai / Hackathon",
        "q": 'site:instagram.com/p/ ("LKTI mahasiswa" OR "hackathon mahasiswa" OR "business case mahasiswa") (2026 OR 2027)',
        "tbs": "qdr:m",
        "num": 6,
    },
    {
        "label": "TikTok Info Lomba Mahasiswa",
        "q": 'site:tiktok.com "lomba mahasiswa" ("pendaftaran" OR "deadline" OR "hadiah") (2026 OR 2027)',
        "tbs": "qdr:m",
        "num": 6,
    },
    {
        "label": "Portal Event & Lomba Indonesia",
        "q": '(site:event.ruangmahasiswa.com OR site:infolomba.id OR site:informasilomba.com) "mahasiswa" (2026 OR 2027)',
        "tbs": "qdr:m",
        "num": 8,
    },
    {
        "label": "Kompetisi Internasional & Teknologi",
        "q": '("Google Solution Challenge" OR "IEEE student competition" OR "international student competition") ("register" OR "registration" OR "pendaftaran") (2026 OR 2027)',
        "tbs": "qdr:y",
        "num": 5,
    },
]

STOPWORDS_CANONICAL = {
    "info", "lomba", "kompetisi", "nasional", "internasional", "mahasiswa",
    "tahun", "open", "registration", "pendaftaran", "tingkat", "official",
    "event", "indonesia", "ke", "di", "dan", "untuk",
}

BLOCKED_HOSTS = (
    "google.com",
    "google.co.id",
    "webcache.googleusercontent.com",
    "translate.google.com",
)

NEWS_WINNER_SLUG_HINTS = (
    "raih-medali",
    "raih-juara",
    "meraih-juara",
    "meraih-medali",
    "sabet-juara",
    "borong-juara",
    "berhasil-meraih",
    "dinobatkan-sebagai",
)

OFFICIAL_HOST_HINTS = (
    ".ac.id",
    ".go.id",
    ".edu",
    "kemdikbud.go.id",
    "kemdiktisaintek.go.id",
    "developers.google.com",
    "gdg.community.dev",
    "ieee.org",
)

PORTAL_HOST_HINTS = (
    "ruangmahasiswa.com",
    "infolomba.id",
    "informasilomba.com",
    "eventkampus.com",
    "lombamahasiswa.com",
    "sejutacita.id",
    "dealls.com",
)

VALID_ROLES = {"HACKER", "RESEARCHER", "DESIGNER", "HUSTLER"}
VALID_STYLES = {"VISUAL", "AUDITORI", "KINESTETIK", "READING"}


def load_local_env() -> None:
    """Muat .dev.vars atau .env secara lokal tanpa menimpa env yang sudah ada."""
    for filename in (".dev.vars", ".env"):
        path = Path(filename)
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8").splitlines():
            clean = line.strip()
            if not clean or clean.startswith("#") or "=" not in clean:
                continue
            key, val = clean.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


def normalize_url(url: str) -> str:
    """Bersihkan query tracking (?utm_..., ?igsh=...) agar deduplikasi tautan akurat."""
    parsed = urlparse(url.strip())
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc.lower()
    path = parsed.path.rstrip("/") or "/"
    return urlunparse((scheme, netloc, path, "", "", ""))


def is_specific_event_url(url: str) -> bool:
    """Tolak halaman profil akun medsos, redirect Google, berita pemenang, dan beranda portal."""
    parsed = urlparse(url.strip())
    host = parsed.netloc.lower().removeprefix("www.")
    path = parsed.path.strip("/").lower()

    if not host:
        return False

    if any(host == b or host.endswith(f".{b}") for b in BLOCKED_HOSTS):
        return False

    if any(hint in path for hint in NEWS_WINNER_SLUG_HINTS):
        return False

    if "instagram.com" in host:
        return path.startswith("p/") or path.startswith("reel/")

    if "tiktok.com" in host:
        return "/video/" in f"/{path}" or "/photo/" in f"/{path}"

    if any(p in host for p in PORTAL_HOST_HINTS):
        return len(path) >= 4 and path not in {"lomba", "event", "kategori", "category"}

    return True


def detect_media_source(url: str, page_title: str = "") -> dict[str, str]:
    """Klasifikasikan platform media sumber dari URL untuk ditampilkan sebagai lencana UI."""
    clean_url = normalize_url(url)
    parsed = urlparse(clean_url)
    host = parsed.netloc.lower().removeprefix("www.")
    path = parsed.path.strip("/")

    if "instagram.com" in host:
        handle_match = re.search(r"@([a-zA-Z0-9._]+)", page_title)
        label = f"Instagram @{handle_match.group(1)}" if handle_match else "Instagram"
        return {"platform": "Instagram", "label": label, "url": clean_url}

    if "tiktok.com" in host:
        parts = path.split("/")
        handle = parts[0] if parts and parts[0].startswith("@") else ""
        label = f"TikTok {handle}" if handle else "TikTok"
        return {"platform": "TikTok", "label": label, "url": clean_url}

    if any(p in host for p in PORTAL_HOST_HINTS):
        return {"platform": "Portal Lomba", "label": host, "url": clean_url}

    if any(host.endswith(hint) or hint in host for hint in OFFICIAL_HOST_HINTS):
        return {"platform": "Web Resmi", "label": host, "url": clean_url}

    return {"platform": "Web", "label": host, "url": clean_url}


def build_canonical_key(title: str, organizer: str = "", year_hint: str = "") -> str:
    """Buat kunci kanonis stabil untuk mencegah duplikat akibat variasi judul medsos."""
    text = f"{title} {organizer}".lower()
    year_match = re.search(r"(202[5-9]|2030)", f"{title} {year_hint}")
    year = year_match.group(1) if year_match else str(datetime.now(timezone.utc).year)

    tokens = re.findall(r"[a-z0-9]+", text)
    filtered = [
        tok for tok in tokens
        if len(tok) >= 2 and tok not in STOPWORDS_CANONICAL and not re.fullmatch(r"202[5-9]", tok)
    ]
    unique_tokens: list[str] = []
    for tok in filtered:
        if tok not in unique_tokens:
            unique_tokens.append(tok)

    core = "-".join(unique_tokens[:6]) or "lomba-mahasiswa"
    return f"{core}-{year}"


def parse_safe_deadline(raw_deadline: Any) -> tuple[str | None, str]:
    """
    Validasi tanggal tenggat ISO. Jika tidak valid/kosong, kembalikan None
    agar sistem tidak pernah mengarang deadline yang hanya ada di poster gambar.
    """
    if not isinstance(raw_deadline, str):
        return None, "Cek tenggat pada poster sumber"

    cleaned = raw_deadline.strip()
    if not cleaned or cleaned.lower() in {"null", "none", "unknown", "tba", "n/a"}:
        return None, "Cek tenggat pada poster sumber"

    match = re.match(r"^(\d{4})-(\d{2})-(\d{2})", cleaned)
    if not match:
        return None, "Cek tenggat pada poster sumber"

    y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
    try:
        dt = datetime(y, m, d, 23, 59, 0, tzinfo=timezone.utc)
    except ValueError:
        return None, "Cek tenggat pada poster sumber"

    iso_str = f"{y:04d}-{m:02d}-{d:02d}T23:59:00+07:00"
    months_id = [
        "", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
        "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
    ]
    return iso_str, f"{dt.day} {months_id[dt.month]} {dt.year}"


def merge_media_sources(
    existing_sources: list[dict[str, Any]] | None,
    new_source: dict[str, str],
) -> list[dict[str, str]]:
    """Gabungkan sumber media baru ke array JSONB tanpa menggandakan URL."""
    merged: list[dict[str, str]] = []
    seen_urls: set[str] = set()

    for item in existing_sources or []:
        url = normalize_url(str(item.get("url", "")))
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        merged.append({
            "platform": str(item.get("platform", "Web")),
            "label": str(item.get("label", urlparse(url).netloc)),
            "url": url,
        })

    new_url = normalize_url(new_source["url"])
    if new_url not in seen_urls:
        merged.append({
            "platform": new_source["platform"],
            "label": new_source["label"],
            "url": new_url,
        })

    priority = {"Web Resmi": 0, "Portal Lomba": 1, "Instagram": 2, "TikTok": 3, "Web": 4}
    merged.sort(key=lambda s: priority.get(s["platform"], 9))
    return merged


def search_serper(serper_key: str, query: str, tbs: str, num: int) -> list[dict[str, Any]]:
    """Ambil hasil pencarian Google organik via Serper.dev."""
    payload: dict[str, Any] = {"q": query, "gl": "id", "hl": "id", "num": num}
    if tbs:
        payload["tbs"] = tbs

    resp = requests.post(
        SERPER_ENDPOINT,
        headers={"X-API-KEY": serper_key.strip(), "Content-Type": "application/json"},
        json=payload,
        timeout=20,
    )
    resp.raise_for_status()
    data = resp.json()
    return data.get("organic", [])


def extract_competition_with_gemini(
    api_key: str,
    title: str,
    snippet: str,
    url: str,
    date_hint: str,
    model: str = "gemini-3.5-flash-lite",
) -> dict[str, Any] | None:
    """Gunakan Gemini 3.5 Flash-Lite untuk menilai kelayakan dan mengekstrak JSON lomba."""
    prompt = f"""Analisis hasil pencarian Google berikut apakah merujuk ke SATU pengumuman pendaftaran/panduan lomba spesifik untuk mahasiswa (2026 atau 2027).

TOLAK (is_valid_competition = false) jika:
- Hanya profil akun info lomba, webinar tanpa kompetisi, atau lowongan magang.
- Hanya berita liputan mahasiswa yang SUDAH menang/meraih medali di masa lalu (bukan pengumuman pendaftaran lomba).

JUDUL: {title}
URL: {url}
TANGGAL TERBIT: {date_hint or "tidak diketahui"}
SNIPPET: {snippet}

Kembalikan HANYA JSON valid dengan skema berikut:
{{
  "is_valid_competition": true atau false,
  "title": "Nama lomba bersih tanpa emoji dan tanpa kata 'Info Lomba'",
  "organizer": "Nama penyelenggara/instansi (atau 'Penyelenggara Terlampir' jika tidak disebut)",
  "tier": 1 | 2 | 3,
  "min_semester": 1,
  "max_semester": 8,
  "requires_cross_major": true atau false,
  "locked_majors": [],
  "required_roles": ["HACKER", "RESEARCHER", "DESIGNER", "HUSTLER"],
  "relevant_tags": ["maksimal 6 kata kunci huruf kecil tanpa spasi/pakai strip"],
  "preferred_styles": ["KINESTETIK", "VISUAL", "READING"],
  "registration_deadline": "YYYY-MM-DD HANYA JIKA tertulis eksplisit di teks di atas, jika tidak ada WAJIB null",
  "guidebook_summary": {{
    "tema": "Ringkasan tema lomba maksimal 1 kalimat",
    "luaran_wajib": "Luaran/karya yang dikumpulkan (atau 'Lihat panduan resmi di tautan sumber')",
    "komposisi_tim": "Aturan anggota tim bila disebut (atau 'Cek syarat tim di sumber')",
    "konversi_sks": "Catatan potensi rekognisi prestasi sesuai klasemen"
  }}
}}

Aturan klasemen (tier):
- 1 = Resmi Belmawa / Puspresnas / Kemdiktisaintek (PKM, GEMASTIK, LIDM, KRI, KMHE, Satria Data, Pilmapres, P2MW, ONMIPA)
- 2 = Internasional (Google Solution Challenge, IEEE, ACM, kompetisi global/ASEAN)
- 3 = Nasional universitas, himpunan, kementerian lain, atau komunitas."""

    payload_base: dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 900,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingLevel": "minimal"},
        },
    }

    url_endpoint = f"{GEMINI_BASE_URL}/{model}:generateContent"
    headers = {"x-goog-api-key": api_key.strip(), "Content-Type": "application/json"}

    resp = requests.post(url_endpoint, headers=headers, json=payload_base, timeout=25)
    if resp.status_code == 400:
        payload_base["generationConfig"].pop("thinkingConfig", None)
        resp = requests.post(url_endpoint, headers=headers, json=payload_base, timeout=25)

    if resp.status_code == 429:
        time.sleep(4)
        resp = requests.post(url_endpoint, headers=headers, json=payload_base, timeout=25)

    resp.raise_for_status()
    data = resp.json()
    parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    raw_text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
    if not raw_text:
        return None

    raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.DOTALL).strip()
    parsed = json.loads(raw_text)
    if not isinstance(parsed, dict) or not parsed.get("is_valid_competition"):
        return None
    return parsed


def embed_text_768(api_key: str, text: str, model: str = "gemini-embedding-001") -> list[float]:
    """Hasilkan vektor 768-dimensi untuk pencocokan duplikat semantik di Supabase pgvector."""
    resp = requests.post(
        f"{GEMINI_BASE_URL}/{model}:embedContent",
        headers={"x-goog-api-key": api_key.strip(), "Content-Type": "application/json"},
        json={
            "model": f"models/{model}",
            "content": {"parts": [{"text": text[:1500]}]},
            "taskType": "RETRIEVAL_DOCUMENT",
            "outputDimensionality": EMBEDDING_DIM,
        },
        timeout=20,
    )
    resp.raise_for_status()
    values = resp.json().get("embedding", {}).get("values", [])
    if len(values) != EMBEDDING_DIM:
        raise ValueError(f"Dimensi embedding tidak sesuai: {len(values)}")
    return values


def build_supabase_headers(service_key: str) -> dict[str, str]:
    clean = service_key.strip()
    headers = {"apikey": clean, "Content-Type": "application/json"}
    if clean.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {clean}"
    return headers


def assert_supabase_ok(resp: requests.Response, action: str) -> None:
    if not resp.ok:
        raise RuntimeError(f"Supabase {action} gagal ({resp.status_code}): {resp.text[:350]}")


def find_existing_competition(
    supabase_url: str,
    headers: dict[str, str],
    canonical_key: str,
    embedding: list[float],
) -> tuple[dict[str, Any] | None, str]:
    """Cek duplikat lapis 1 (canonical_key eksak) lalu lapis 2 (pgvector cosine >= 0.86)."""
    base = supabase_url.rstrip("/")

    r_exact = requests.get(
        f"{base}/rest/v1/competitions",
        headers=headers,
        params={
            "canonical_key": f"eq.{canonical_key}",
            "select": "id,canonical_key,title,organizer,registration_deadline,deadline_label,guidebook_url,media_sources",
            "limit": "1",
        },
        timeout=15,
    )
    assert_supabase_ok(r_exact, "GET canonical_key")
    rows = r_exact.json()
    if rows:
        return rows[0], "canonical_key"

    r_vec = requests.post(
        f"{base}/rest/v1/rpc/match_duplicate_competition",
        headers=headers,
        json={
            "query_embedding": embedding,
            "similarity_threshold": DUPLICATE_SIMILARITY_THRESHOLD,
        },
        timeout=15,
    )
    assert_supabase_ok(r_vec, "RPC match_duplicate_competition")
    matches = r_vec.json()
    if matches:
        return matches[0], f"pgvector({matches[0].get('similarity')})"

    return None, "new"


def sanitize_record(
    extracted: dict[str, Any],
    media_source: dict[str, str],
    embedding: list[float],
    date_hint: str,
) -> dict[str, Any]:
    title = str(extracted.get("title", "")).strip()[:160]
    organizer = str(extracted.get("organizer", "Penyelenggara Terlampir")).strip()[:120]
    tier = extracted.get("tier", 3)
    if tier not in (1, 2, 3):
        tier = 3
    tier_weight = {1: 1.3, 2: 1.2, 3: 1.0}[tier]

    min_sem = max(1, min(8, int(extracted.get("min_semester") or 1)))
    max_sem = max(min_sem, min(8, int(extracted.get("max_semester") or 8)))

    raw_roles = [str(r).upper() for r in (extracted.get("required_roles") or []) if str(r).upper() in VALID_ROLES]
    roles = raw_roles or ["HACKER", "RESEARCHER", "DESIGNER", "HUSTLER"]

    raw_styles = [str(s).upper() for s in (extracted.get("preferred_styles") or []) if str(s).upper() in VALID_STYLES]
    styles = raw_styles or ["KINESTETIK", "VISUAL", "READING"]

    tags = [
        re.sub(r"[^a-z0-9-]", "", str(t).lower().replace(" ", "-"))
        for t in (extracted.get("relevant_tags") or [])
    ]
    tags = [t for t in tags if t][:8] or ["lomba", "inovasi", "mahasiswa"]

    locked_majors = [str(m).strip() for m in (extracted.get("locked_majors") or []) if str(m).strip()][:5]
    deadline_iso, deadline_label = parse_safe_deadline(extracted.get("registration_deadline"))

    summary_raw = extracted.get("guidebook_summary") or {}
    summary = {
        "tema": str(summary_raw.get("tema") or "Kompetisi mahasiswa tingkat nasional/internasional."),
        "luaran_wajib": str(summary_raw.get("luaran_wajib") or "Lihat panduan resmi pada tautan sumber."),
        "komposisi_tim": str(summary_raw.get("komposisi_tim") or "Cek syarat tim pada tautan sumber."),
        "konversi_sks": str(
            summary_raw.get("konversi_sks")
            or ("Prioritas rekognisi prestasi kampus (Klasemen 1)." if tier == 1 else "Mendukung portofolio dan SKPI.")
        ),
    }

    canonical_key = build_canonical_key(title, organizer, date_hint)
    # UUID v5 deterministik: kompatibel dengan primary key bertipe UUID maupun TEXT
    comp_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"growdent:competition:{canonical_key}"))

    return {
        "id": comp_id,
        "canonical_key": canonical_key,
        "title": title,
        "organizer": organizer,
        "tier": tier,
        "tier_weight": tier_weight,
        "min_semester": min_sem,
        "max_semester": max_sem,
        "requires_cross_major": bool(extracted.get("requires_cross_major", False)),
        "locked_majors": locked_majors,
        "required_roles": roles,
        "relevant_tags": tags,
        "preferred_styles": styles,
        "registration_deadline": deadline_iso,
        "deadline_label": deadline_label,
        "guidebook_summary": summary,
        "guidebook_url": media_source["url"],
        "media_sources": [media_source],
        "embedding": embedding,
        "is_active": True,
        "last_synced_at": datetime.now(timezone.utc).isoformat(),
    }


def upsert_or_merge_competition(
    supabase_url: str,
    headers: dict[str, str],
    record: dict[str, Any],
    dry_run: bool,
) -> str:
    existing, match_reason = find_existing_competition(
        supabase_url=supabase_url,
        headers=headers,
        canonical_key=record["canonical_key"],
        embedding=record["embedding"],
    )

    if existing:
        merged_sources = merge_media_sources(existing.get("media_sources"), record["media_sources"][0])
        patch_payload: dict[str, Any] = {
            "media_sources": merged_sources,
            "last_synced_at": record["last_synced_at"],
        }

        if not existing.get("registration_deadline") and record["registration_deadline"]:
            patch_payload["registration_deadline"] = record["registration_deadline"]
            patch_payload["deadline_label"] = record["deadline_label"]

        old_url = str(existing.get("guidebook_url", "")).lower()
        new_source = record["media_sources"][0]
        if new_source["platform"] == "Web Resmi" and ("instagram.com" in old_url or "tiktok.com" in old_url):
            patch_payload["guidebook_url"] = new_source["url"]

        if dry_run:
            return f"[DRY-RUN MERGE via {match_reason}] {existing['title']} -> total {len(merged_sources)} media"

        resp = requests.patch(
            f"{supabase_url.rstrip('/')}/rest/v1/competitions",
            headers={**headers, "Prefer": "return=minimal"},
            params={"id": f"eq.{existing['id']}"},
            json=patch_payload,
            timeout=15,
        )
        assert_supabase_ok(resp, "PATCH competitions")
        return f"[MERGED via {match_reason}] {existing['title']} -> total {len(merged_sources)} media"

    if dry_run:
        return f"[DRY-RUN INSERT] {record['title']} ({record['media_sources'][0]['platform']})"

    resp = requests.post(
        f"{supabase_url.rstrip('/')}/rest/v1/competitions",
        headers={**headers, "Prefer": "return=minimal"},
        json=record,
        timeout=15,
    )
    assert_supabase_ok(resp, "POST competitions")
    return f"[INSERTED] {record['title']} ({record['media_sources'][0]['platform']})"


def run_ingestion(dry_run: bool, max_items_per_query: int) -> None:
    load_local_env()

    serper_key = os.getenv("SERPER_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    chat_model = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite").strip()

    missing = [
        name for name, val in [
            ("SERPER_API_KEY", serper_key),
            ("GEMINI_API_KEY", gemini_key),
            ("SUPABASE_URL", supabase_url),
            ("SUPABASE_SERVICE_ROLE_KEY", supabase_key),
        ]
        if not val
    ]
    if missing:
        raise RuntimeError(f"Environment variable wajib belum diisi: {', '.join(missing)}")

    sb_headers = build_supabase_headers(supabase_key)
    seen_urls: set[str] = set()
    stats = {"candidates": 0, "skipped_url": 0, "rejected_ai": 0, "saved_or_merged": 0, "errors": 0}

    print(f"=== Growdent Competition Ingestion (Serper.dev) | dry_run={dry_run} ===")

    for cfg in SEARCH_QUERIES:
        print(f"\n[QUERY] {cfg['label']}")
        try:
            organic = search_serper(serper_key, cfg["q"], cfg["tbs"], min(cfg["num"], max_items_per_query))
        except Exception as exc:
            print(f"  ! Serper gagal: {exc}")
            stats["errors"] += 1
            continue

        for item in organic:
            raw_url = str(item.get("link", "")).strip()
            if not raw_url:
                continue
            norm_url = normalize_url(raw_url)
            if norm_url in seen_urls:
                continue
            seen_urls.add(norm_url)

            if not is_specific_event_url(norm_url):
                stats["skipped_url"] += 1
                continue

            stats["candidates"] += 1
            page_title = str(item.get("title", "")).strip()
            snippet = str(item.get("snippet", "")).strip()
            date_hint = str(item.get("date", "")).strip()

            try:
                extracted = extract_competition_with_gemini(
                    api_key=gemini_key,
                    title=page_title,
                    snippet=snippet,
                    url=norm_url,
                    date_hint=date_hint,
                    model=chat_model,
                )
                if not extracted or not str(extracted.get("title", "")).strip():
                    stats["rejected_ai"] += 1
                    continue

                media_source = detect_media_source(norm_url, page_title)
                embed_input = (
                    f"{extracted.get('title', '')} | {extracted.get('organizer', '')} | "
                    f"{(extracted.get('guidebook_summary') or {}).get('tema', '')}"
                )
                embedding = embed_text_768(gemini_key, embed_input)
                record = sanitize_record(extracted, media_source, embedding, date_hint)

                outcome = upsert_or_merge_competition(supabase_url, sb_headers, record, dry_run=dry_run)
                print(f"  + {outcome}")
                stats["saved_or_merged"] += 1
                time.sleep(0.5)
            except Exception as exc:
                print(f"  ! Gagal memproses {norm_url}: {exc}")
                stats["errors"] += 1

    print("\n=== RINGKASAN INGESTION ===")
    print(json.dumps(stats, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Growdent Automated Competition Ingestion via Serper.dev")
    parser.add_argument("--dry-run", action="store_true", help="Uji ekstraksi & deteksi duplikat tanpa menulis ke DB")
    parser.add_argument("--max-per-query", type=int, default=8, help="Batas maksimal hasil organik per kueri")
    args = parser.parse_args()
    run_ingestion(dry_run=args.dry_run, max_items_per_query=args.max_per_query)


if __name__ == "__main__":
    main()