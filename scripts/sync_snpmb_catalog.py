"""
Sinkronisasi katalog 146 PTN (Asal Kampus) dan Program Studi unik (terdeduplikasi lintas kampus)
dari https://snpmb.id/snbp/daya-tampung-snbp ke public/data/snpmb-catalog.json.

Jalur 1: Otomatis memindai HTML & bundle JS snpmb.id untuk menemukan endpoint API JSON.
Jalur 2: Fallback otomatis via Playwright (headless Chromium) untuk menyadap respon JSON SPA
         snpmb.id secara langsung lalu menarik prodi seluruh PTN dengan cepat.

Cara pakai:
  pip install requests beautifulsoup4 playwright
  playwright install chromium
  python scripts/sync_snpmb_catalog.py
"""

from __future__ import annotations

import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE_SNPMB_URL = "https://snpmb.id/snbp/daya-tampung-snbp"
OUTPUT_PATH = Path(__file__).resolve().parent.parent / "public" / "data" / "snpmb-catalog.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8",
    "Referer": BASE_SNPMB_URL,
}

UPPERCASE_TOKENS = {
    "S1",
    "D3",
    "D4",
    "D2",
    "UI",
    "UGM",
    "UNY",
    "ITB",
    "ITS",
    "IPB",
    "UPI",
    "UNAIR",
    "UNDIP",
    "UNPAD",
    "UNS",
    "UB",
    "UM",
    "UNESA",
    "USU",
    "UNAND",
    "UNHAS",
    "UPN",
    "UIN",
    "IAIN",
    "ISI",
    "ISBI",
    "PENS",
    "PPNS",
    "POLBAN",
    "PNJ",
    "TI",
    "IT",
    "IPA",
    "IPS",
    "PGSD",
    "PAUD",
    "PGPAUD",
    "BK",
    "DKV",
    "PLB",
    "PJKR",
    "PKO",
    "IKOR",
    "PPL",
    "AI",
    "K.H.",
    "DR.",
}

LOWERCASE_CONNECTORS = {"dan", "di", "ke", "dari", "pada", "untuk", "atau", "yang"}


def smart_title_case(text: str) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return ""
    words = clean.split(" ")
    formatted: list[str] = []
    for idx, word in enumerate(words):
        stripped = word.strip('()".,/')
        upper = stripped.upper()
        lower = stripped.lower()
        if upper in UPPERCASE_TOKENS:
            formatted.append(word.replace(stripped, upper))
        elif idx > 0 and lower in LOWERCASE_CONNECTORS:
            formatted.append(word.replace(stripped, lower))
        else:
            formatted.append(word.capitalize() if word.isupper() or word.islower() else word)
    return " ".join(formatted)


def normalize_degree_prefix(raw_degree: str) -> str:
    deg = re.sub(r"\s+", " ", raw_degree or "").strip().upper()
    if deg in {"SARJANA", "S1", "S-1"}:
        return "S1"
    if deg in {"SARJANA TERAPAN", "DIPLOMA EMPAT", "DIPLOMA 4", "D4", "D-4", "ST"}:
        return "D4"
    if deg in {"DIPLOMA TIGA", "DIPLOMA 3", "D3", "D-3"}:
        return "D3"
    if deg in {"DIPLOMA DUA", "DIPLOMA 2", "D2", "D-2"}:
        return "D2"
    return "S1"


def clean_major_name(raw_name: str, raw_degree: str = "") -> tuple[str, str]:
    """
    Membersihkan nama jurusan dan menghapus keterangan kampus cabang/PSDKU
    agar jurusan identik lintas universitas selalu tergabung jadi 1 entri unik.
    """
    name = re.sub(r"\s+", " ", raw_name or "").strip()
    if not name or len(name) < 2:
        return "", ""

    prefix_match = re.match(r"^(S1|D4|D3|D2)\s+(.+)$", name, flags=re.IGNORECASE)
    if prefix_match:
        degree = normalize_degree_prefix(prefix_match.group(1))
        name = prefix_match.group(2).strip()
    else:
        degree = normalize_degree_prefix(raw_degree)

    name = re.sub(
        r"\s*[-–(]?\s*(PSDKU|PDD|KAMPUS\s+[A-Z0-9\s]+|KELAS\s+INTERNASIONAL|K\.\s*[A-Z\s]+)\)?\s*$",
        "",
        name,
        flags=re.IGNORECASE,
    ).strip(" -–()")

    if not name:
        return "", ""

    pretty_name = smart_title_case(name)
    display = f"{degree} {pretty_name}".strip()
    dedupe_key = re.sub(r"[^a-z0-9]+", " ", display.lower()).strip()
    return dedupe_key, display


def collect_from_json_payload(
    node: Any,
    ptn_map: dict[str, str],
    majors_map: dict[str, str],
) -> None:
    """
    Menjelajahi struktur JSON bebas dari API SNPMB untuk mengekstrak kode/nama PTN dan Prodi.
    """
    if isinstance(node, dict):
        lower_keys = {k.lower(): v for k, v in node.items()}

        # 1. Coba deteksi entri PTN
        code_val = (
            lower_keys.get("kode_ptn")
            or lower_keys.get("ptn_code")
            or lower_keys.get("id_ptn")
            or lower_keys.get("kode")
            or lower_keys.get("code")
        )
        ptn_name = (
            lower_keys.get("nama_ptn")
            or lower_keys.get("ptn_name")
            or lower_keys.get("nama_universitas")
            or lower_keys.get("university_name")
            or (
                lower_keys.get("nama")
                if isinstance(lower_keys.get("nama"), str)
                and any(
                    kw in lower_keys["nama"].upper()
                    for kw in ("UNIVERSITAS", "INSTITUT", "POLITEKNIK", "UIN ", "UPN ", "ISI ", "ISBI ")
                )
                else None
            )
            or (
                lower_keys.get("name")
                if isinstance(lower_keys.get("name"), str)
                and any(
                    kw in lower_keys["name"].upper()
                    for kw in ("UNIVERSITAS", "INSTITUT", "POLITEKNIK", "UIN ", "UPN ", "ISI ", "ISBI ")
                )
                else None
            )
        )
        if isinstance(ptn_name, str) and len(ptn_name.strip()) >= 4:
            code_str = str(code_val).strip() if code_val is not None else ptn_name.strip()
            ptn_map[code_str] = smart_title_case(ptn_name)

        # 2. Coba deteksi entri Prodi
        prodi_name = (
            lower_keys.get("nama_prodi")
            or lower_keys.get("prodi_name")
            or lower_keys.get("nama_program_studi")
            or lower_keys.get("program_studi")
            or lower_keys.get("prodi")
            or (
                lower_keys.get("nama")
                if (
                    "jenjang" in lower_keys
                    or "strata" in lower_keys
                    or "daya_tampung" in lower_keys
                    or "kapasitas" in lower_keys
                    or "peminat" in lower_keys
                    or "kode_prodi" in lower_keys
                )
                and isinstance(lower_keys.get("nama"), str)
                else None
            )
            or (
                lower_keys.get("name")
                if (
                    "jenjang" in lower_keys
                    or "degree" in lower_keys
                    or "quota" in lower_keys
                    or "capacity" in lower_keys
                )
                and isinstance(lower_keys.get("name"), str)
                else None
            )
        )
        jenjang = (
            lower_keys.get("jenjang")
            or lower_keys.get("strata")
            or lower_keys.get("degree")
            or lower_keys.get("tingkat")
            or ""
        )
        if isinstance(prodi_name, str) and len(prodi_name.strip()) >= 2:
            # Pastikan bukan nama universitas yang nyasar
            upper_p = prodi_name.upper()
            if not upper_p.startswith(("UNIVERSITAS ", "INSTITUT ", "POLITEKNIK ", "UIN ")):
                key, display = clean_major_name(prodi_name, str(jenjang))
                if key and key not in majors_map:
                    majors_map[key] = display

        for value in node.values():
            collect_from_json_payload(value, ptn_map, majors_map)

    elif isinstance(node, list):
        for item in node:
            collect_from_json_payload(item, ptn_map, majors_map)


def discover_static_api_and_data(session: requests.Session) -> tuple[dict[str, str], dict[str, str], list[str]]:
    """
    Jalur 1: Memeriksa HTML snpmb.id + script JS untuk menemukan JSON/API langsung tanpa browser.
    """
    ptn_map: dict[str, str] = {}
    majors_map: dict[str, str] = {}
    discovered_endpoints: list[str] = []

    try:
        resp = session.get(BASE_SNPMB_URL, headers=HEADERS, timeout=20)
        print(f"[Jalur 1] HTTP {resp.status_code} ({len(resp.text)} karakter) dari {BASE_SNPMB_URL}")
        if not resp.ok:
            return ptn_map, majors_map, discovered_endpoints
    except requests.RequestException as exc:
        print(f"[Jalur 1] Gagal fetch halaman utama: {exc}")
        return ptn_map, majors_map, discovered_endpoints

    html = resp.text
    soup = BeautifulSoup(html, "html.parser")

    # Cek JSON tertanam (__NEXT_DATA__ atau script application/json)
    for script in soup.find_all("script"):
        text = script.string or ""
        if script.get("id") == "__NEXT_DATA__" or script.get("type") == "application/json":
            try:
                collect_from_json_payload(json.loads(text), ptn_map, majors_map)
            except json.JSONDecodeError:
                pass
        elif "__next_f.push" in text:
            for chunk in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', text, flags=re.DOTALL):
                try:
                    decoded = json.loads(f'"{chunk}"')
                    for arr in re.findall(r"(\[\{.*?\}\])", decoded):
                        try:
                            collect_from_json_payload(json.loads(arr), ptn_map, majors_map)
                        except json.JSONDecodeError:
                            continue
                except json.JSONDecodeError:
                    continue

    # Cari URL API di dalam bundel JS halaman
    script_srcs = [
        urljoin(BASE_SNPMB_URL, str(tag["src"]))
        for tag in soup.find_all("script", src=True)
        if any(k in str(tag["src"]) for k in ("_next", "assets", "chunk", "app", "snbp", "daya"))
    ]

    url_pattern = re.compile(r"https?://[a-zA-Z0-9._/-]*(?:snpmb|api)[a-zA-Z0-9._/?=&-]*")
    path_pattern = re.compile(r'["\'](/api/[a-zA-Z0-9._/?=&-]+|/data/[a-zA-Z0-9._/-]+\.json)["\']')

    for src in script_srcs[:12]:
        try:
            js_resp = session.get(src, headers=HEADERS, timeout=10)
            if not js_resp.ok:
                continue
            for found in url_pattern.findall(js_resp.text):
                if any(k in found.lower() for k in ("ptn", "prodi", "daya", "snbp", "tampung", "api", ".json")):
                    if found not in discovered_endpoints:
                        discovered_endpoints.append(found)
            for rel in path_pattern.findall(js_resp.text):
                full = urljoin("https://snpmb.id", rel)
                if full not in discovered_endpoints:
                    discovered_endpoints.append(full)
        except requests.RequestException:
            continue

    if discovered_endpoints:
        print(f"[Jalur 1] Kandidat API ditemukan di JS: {discovered_endpoints[:8]}")
        for ep in discovered_endpoints[:10]:
            try:
                api_resp = session.get(ep, headers=HEADERS, timeout=10)
                if api_resp.ok and "json" in (api_resp.headers.get("content-type") or "").lower():
                    collect_from_json_payload(api_resp.json(), ptn_map, majors_map)
            except Exception:
                continue

    return ptn_map, majors_map, discovered_endpoints


def sync_via_playwright(
    ptn_map: dict[str, str],
    majors_map: dict[str, str],
) -> tuple[dict[str, str], dict[str, str]]:
    """
    Jalur 2: Menggunakan Playwright Chromium headless untuk merender snpmb.id,
    menyadap API JSON asli dari network, lalu mengambil seluruh prodi dari semua PTN.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise RuntimeError(
            "Halaman snpmb.id membutuhkan render JavaScript (SPA), tetapi Playwright belum terpasang.\n"
            "Jalankan 2 perintah berikut di terminal VS Code lalu ulangi skrip ini:\n"
            "  pip install playwright\n"
            "  playwright install chromium"
        ) from exc

    print("[Jalur 2] Membuka https://snpmb.id/snbp/daya-tampung-snbp via Playwright Chromium...")
    captured_prodi_urls: list[str] = []
    captured_api_urls: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        context = browser.new_context(
            user_agent=HEADERS["User-Agent"],
            locale="id-ID",
        )
        page = context.new_page()

        def handle_response(response: Any) -> None:
            url = response.url
            ct = (response.headers.get("content-type") or "").lower()
            if "json" not in ct:
                return
            if response.status != 200:
                return
            try:
                data = response.json()
            except Exception:
                return
            before_ptn = len(ptn_map)
            before_maj = len(majors_map)
            collect_from_json_payload(data, ptn_map, majors_map)
            if len(ptn_map) > before_ptn or len(majors_map) > before_maj:
                captured_api_urls.append(url)
                print(
                    f"  [Network JSON] {url} -> +{len(ptn_map) - before_ptn} PTN, "
                    f"+{len(majors_map) - before_maj} Prodi"
                )
            if len(majors_map) > before_maj:
                captured_prodi_urls.append(url)

        page.on("response", handle_response)
        page.goto(BASE_SNPMB_URL, wait_until="networkidle", timeout=45000)
        page.wait_for_timeout(2000)

        # Jika PTN terender di DOM (bukan dari XHR JSON terpisah), baca langsung dari DOM
        if len(ptn_map) < 20:
            dom_ptns = page.evaluate(
                """() => {
                    const out = [];
                    const text = document.body.innerText || '';
                    const lines = text.split(/\\n+/).map(s => s.trim()).filter(Boolean);
                    for (let i = 0; i < lines.length; i++) {
                        if (/^\\d{3,4}$/.test(lines[i]) && i + 1 < lines.length) {
                            const next = lines[i + 1];
                            if (next.length >= 4 && !/^\\d+$/.test(next)) {
                                out.push([lines[i], next]);
                            }
                        }
                        const m = lines[i].match(/^(\\d{3,4})\\s+([A-Z"().\\-\\s]{5,})$/);
                        if (m) out.push([m[1], m[2]]);
                    }
                    return out;
                }"""
            )
            for code, name in dom_ptns:
                ptn_map.setdefault(str(code).strip(), smart_title_case(str(name)))

        print(f"[Jalur 2] Terdeteksi {len(ptn_map)} PTN, {len(majors_map)} prodi awal.")

        # Jika prodi belum otomatis terambil semua, klik PTN pertama ("Lihat Prodi" / kartu PTN) untuk menangkap pola API Prodi
        if len(majors_map) < 100 and ptn_map:
            sample_code = next(iter(ptn_map.keys()))
            clicked = False
            for selector in (
                'a:has-text("Lihat Prodi")',
                'button:has-text("Lihat Prodi")',
                'a[href*="daya-tampung-snbp/"]',
                'a[href*="ptn="]',
                f'text="{sample_code}"',
                'text="UNIVERSITAS"',
            ):
                loc = page.locator(selector).first
                if loc.count() > 0:
                    try:
                        loc.click(timeout=5000)
                        page.wait_for_load_state("networkidle", timeout=15000)
                        page.wait_for_timeout(1500)
                        clicked = True
                        break
                    except Exception:
                        continue

            # Cek pola URL prodi yang tertangkap (baik dari XHR JSON maupun URL halaman detail)
            prodi_template: str | None = None
            all_digit_codes = [c for c in ptn_map.keys() if re.fullmatch(r"\d{3,4}", c)]

            for url in captured_prodi_urls:
                for code in all_digit_codes:
                    if code in url:
                        prodi_template = url.replace(code, "{CODE}", 1)
                        break
                if prodi_template:
                    break

            if prodi_template:
                print(f"[Jalur 2] Pola API Prodi ditemukan: {prodi_template}")
                print(f"[Jalur 2] Mengambil prodi dari {len(all_digit_codes)} PTN secara paralel...")

                # Ambil cookie/header sesi dari browser agar request tetap diterima
                cookies = {c["name"]: c["value"] for c in context.cookies()}
                session = requests.Session()
                session.cookies.update(cookies)

                def fetch_one(code: str) -> Any:
                    target = prodi_template.replace("{CODE}", code)
                    try:
                        r = session.get(target, headers=HEADERS, timeout=15)
                        if r.ok:
                            return r.json()
                    except Exception:
                        return None
                    return None

                with ThreadPoolExecutor(max_workers=10) as pool:
                    futures = [pool.submit(fetch_one, c) for c in all_digit_codes]
                    done_count = 0
                    for fut in as_completed(futures):
                        payload = fut.result()
                        if payload is not None:
                            collect_from_json_payload(payload, ptn_map, majors_map)
                        done_count += 1
                        if done_count % 30 == 0 or done_count == len(all_digit_codes):
                            print(
                                f"  Progres: {done_count}/{len(all_digit_codes)} PTN "
                                f"({len(majors_map)} jurusan unik terkumpul)"
                            )
            elif clicked:
                # Fallback jika halaman detail PTN dirender langsung ke DOM tanpa JSON terpisah
                detail_url = page.url
                matched_code = next((c for c in all_digit_codes if c in detail_url), None)
                if matched_code:
                    page_template = detail_url.replace(matched_code, "{CODE}", 1)
                    print(f"[Jalur 2] Mengambil DOM prodi dari pola halaman: {page_template}")
                    for idx, code in enumerate(all_digit_codes, start=1):
                        try:
                            page.goto(page_template.replace("{CODE}", code), wait_until="networkidle", timeout=15000)
                            rows = page.evaluate(
                                """() => Array.from(document.querySelectorAll('tr')).map(tr =>
                                    Array.from(tr.querySelectorAll('td')).map(td => td.innerText.trim())
                                ).filter(cols => cols.length >= 3)"""
                            )
                            for cols in rows:
                                for col_idx, val in enumerate(cols[:2]):
                                    if re.fullmatch(r"\d{5,8}", val) and col_idx + 1 < len(cols):
                                        deg = cols[col_idx + 2] if col_idx + 2 < len(cols) else "S1"
                                        k, disp = clean_major_name(cols[col_idx + 1], deg)
                                        if k and k not in majors_map:
                                            majors_map[k] = disp
                                        break
                        except Exception:
                            continue
                        if idx % 20 == 0 or idx == len(all_digit_codes):
                            print(f"  Progres DOM: {idx}/{len(all_digit_codes)} PTN ({len(majors_map)} jurusan unik)")

        browser.close()

    return ptn_map, majors_map


def sync_catalog() -> dict[str, Any]:
    session = requests.Session()
    ptn_map, majors_map, _ = discover_static_api_and_data(session)

    if len(ptn_map) < 20 or len(majors_map) < 50:
        ptn_map, majors_map = sync_via_playwright(ptn_map, majors_map)

    universities = sorted(set(ptn_map.values()), key=lambda s: s.lower())
    majors = sorted(majors_map.values(), key=lambda s: s.lower())

    if len(universities) == 0 or len(majors) == 0:
        raise RuntimeError(
            f"Ekstraksi belum lengkap (PTN={len(universities)}, Prodi={len(majors)}). "
            "Kirimkan log terminal di atas agar pola API snpmb.id dapat disesuaikan."
        )

    payload = {
        "source": BASE_SNPMB_URL,
        "syncedAt": datetime.now(timezone.utc).isoformat(),
        "totalUniversities": len(universities),
        "totalUniqueMajors": len(majors),
        "universities": universities,
        "majors": majors,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"\nBERHASIL! Tersimpan {len(universities)} kampus PTN dan {len(majors)} jurusan unik "
        f"(bebas duplikat lintas kampus) di:\n  {OUTPUT_PATH}"
    )
    return payload


if __name__ == "__main__":
    sync_catalog()