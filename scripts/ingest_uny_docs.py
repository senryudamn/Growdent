"""
Growdent Cloud-Side Selective PDF & Academic Rule Ingestion Pipeline (2-Hop)
Menelusuri hub akademik.uny.ac.id -> sub-halaman relevan -> stream PDF di RAM
(0 file lokal) atau fallback teks halaman HTML -> embedding 768-dim -> Supabase pgvector.
"""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urljoin, urlparse, urlunparse

import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader

REQUEST_TIMEOUT = 45
CHUNK_MAX_CHARS = 1100
CHUNK_OVERLAP = 150
EMBEDDING_DIM = 768
EMBED_BATCH_SIZE = 20
MAX_RETRIES = 5
EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001").strip()
USER_AGENT = "Mozilla/5.0 (compatible; Growdent-Academic-Indexer/1.0; STACK-2026)"


@dataclass(frozen=True)
class SourceDocument:
    title: str
    url: str
    category: str
    source_type: str = "pdf"  # "pdf" | "html"


def normalize_text(raw: str) -> str:
    text = raw.replace("\x00", " ").replace("\u2060", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def normalize_url(url: str) -> str:
    """Samakan encoding path URL agar hasil unwrap gview cocok 100% dengan link PDF langsung."""
    parsed = urlparse(url.strip())
    clean_path = quote(unquote(parsed.path), safe="/:-._~")
    return urlunparse((parsed.scheme, parsed.netloc, clean_path, parsed.params, parsed.query, ""))


def classify_category(title: str, url: str) -> str:
    combined = f"{title} {url}".lower()
    if any(k in combined for k in ("mbkm", "konversi", "rekognisi", "pkm", "lomba")):
        return "KONVERSI_MBKM_LOMBA"
    if any(k in combined for k in ("kurikulum", "rps", "silabus", "mekatronika")):
        return "KURIKULUM"
    if any(k in combined for k in ("kalender", "edaran", "perkuliahan")):
        return "KALENDER_AKADEMIK"
    return "PERATURAN_AKADEMIK"


def is_pdf_or_drive_url(url: str) -> bool:
    lower = url.lower()
    return (
        ".pdf" in lower
        or "/sites/default/files/" in lower
        or "drive.google.com/file/d/" in lower
        or "drive.google.com/open?id=" in lower
    )


def is_excluded(text: str, url: str, exclude_keywords: list[str]) -> bool:
    combined = f"{text} {url}".lower()
    return any(bad.lower() in combined for bad in exclude_keywords)


def is_relevant_document(
    title: str,
    url: str,
    include_keywords: list[str],
    exclude_keywords: list[str],
) -> bool:
    if not is_pdf_or_drive_url(url):
        return False
    if is_excluded(title, url, exclude_keywords):
        return False
    combined = f"{title} {url}".lower()
    return any(good.lower() in combined for good in include_keywords)


def is_relevant_subpage(
    title: str,
    url: str,
    allowed_hosts: list[str],
    include_keywords: list[str],
    exclude_keywords: list[str],
) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return False
    if parsed.netloc not in allowed_hosts:
        return False
    if is_pdf_or_drive_url(url):
        return False
    if is_excluded(title, url, exclude_keywords):
        return False
    combined = f"{title} {url}".lower()
    return any(good.lower() in combined for good in include_keywords)


def unwrap_viewer_url(url: str) -> str:
    """Keluarkan URL PDF asli dari iframe Google Docs Viewer/GView agar tidak duplikat."""
    parsed = urlparse(url)
    if "docs.google.com" in parsed.netloc and parsed.path in ("/gview", "/viewer"):
        inner = parse_qs(parsed.query).get("url")
        if inner:
            return inner[0]
    return url


def to_direct_download_url(url: str) -> str:
    """Konversi link Google Drive view/preview/open menjadi link direct download stream di RAM."""
    match = re.search(r"drive\.google\.com/file/d/([a-zA-Z0-9_-]+)", url)
    if match:
        return f"https://drive.google.com/uc?export=download&id={match.group(1)}"

    parsed = urlparse(url)
    if "drive.google.com" in parsed.netloc and parsed.path == "/open":
        file_ids = parse_qs(parsed.query).get("id")
        if file_ids:
            return f"https://drive.google.com/uc?export=download&id={file_ids[0]}"
    return url


def extract_embedded_doc_links(
    soup: BeautifulSoup,
    page_url: str,
    fallback_title: str,
    exclude_keywords: list[str],
) -> list[SourceDocument]:
    found: list[SourceDocument] = []
    seen: set[str] = set()

    candidates: list[tuple[str, str]] = []
    for anchor in soup.find_all("a", href=True):
        href = str(anchor["href"]).strip()
        label = normalize_text(anchor.get_text(" ", strip=True))
        candidates.append((label, urljoin(page_url, href)))

    for tag_name, attr in (("iframe", "src"), ("embed", "src"), ("object", "data")):
        for el in soup.find_all(tag_name):
            raw_src = el.get(attr)
            if raw_src:
                candidates.append((fallback_title, urljoin(page_url, str(raw_src).strip())))

    for label, raw_url in candidates:
        abs_url = normalize_url(unwrap_viewer_url(raw_url))
        if abs_url in seen or not is_pdf_or_drive_url(abs_url):
            continue
        if is_excluded(label, abs_url, exclude_keywords):
            continue

        generic_labels = {
            "",
            "unduh",
            "download",
            "lihat",
            "buka",
            "disini",
            "di sini",
            "klik disini",
            "pdf",
        }
        doc_title = fallback_title if label.lower() in generic_labels else label
        if not doc_title:
            doc_title = Path(unquote(urlparse(abs_url).path)).stem.replace("-", " ").replace("_", " ").strip()

        seen.add(abs_url)
        found.append(
            SourceDocument(
                title=doc_title,
                url=abs_url,
                category=classify_category(doc_title, abs_url),
                source_type="pdf",
            )
        )

    return found


def discover_uny_documents(config: dict) -> list[SourceDocument]:
    hub_urls: list[str] = config["hub_urls"]
    allowed_hosts: list[str] = config.get("allowed_hosts", ["akademik.uny.ac.id"])
    include_kw: list[str] = config["include_keywords"]
    exclude_kw: list[str] = config["exclude_keywords"]
    max_subpages: int = int(config.get("max_subpages", 25))

    headers = {"User-Agent": USER_AGENT}
    docs: list[SourceDocument] = []
    seen_doc_urls: set[str] = set()
    subpage_queue: list[tuple[str, str]] = []
    visited_pages: set[str] = {normalize_url(u) for u in hub_urls}

    # Tahap 1: Pindai halaman hub utama
    for hub_url in hub_urls:
        try:
            resp = requests.get(hub_url, headers=headers, timeout=REQUEST_TIMEOUT)
            resp.raise_for_status()
        except Exception as exc:
            print(f"[WARNING] Gagal membuka hub {hub_url}: {exc}")
            continue

        soup = BeautifulSoup(resp.text, "html.parser")
        hub_title = normalize_text(soup.title.get_text(" ", strip=True)) if soup.title else hub_url

        for doc in extract_embedded_doc_links(soup, hub_url, hub_title, exclude_kw):
            if doc.url not in seen_doc_urls and is_relevant_document(doc.title, doc.url, include_kw, exclude_kw):
                seen_doc_urls.add(doc.url)
                docs.append(doc)

        for anchor in soup.find_all("a", href=True):
            href = str(anchor["href"]).strip()
            abs_url = normalize_url(urljoin(hub_url, href))
            title = normalize_text(anchor.get_text(" ", strip=True))
            if abs_url in visited_pages:
                continue
            if is_relevant_subpage(title, abs_url, allowed_hosts, include_kw, exclude_kw):
                visited_pages.add(abs_url)
                subpage_queue.append((title or abs_url, abs_url))

    # Tahap 2: Telusuri sub-halaman artikel untuk mengambil PDF / Drive / teks aturan HTML
    for sub_title, sub_url in subpage_queue[:max_subpages]:
        time.sleep(0.2)
        try:
            resp = requests.get(sub_url, headers=headers, timeout=REQUEST_TIMEOUT)
            resp.raise_for_status()
        except Exception as exc:
            print(f"[WARNING] Gagal membuka sub-halaman {sub_url}: {exc}")
            continue

        soup = BeautifulSoup(resp.text, "html.parser")
        h1 = soup.find("h1")
        page_title = normalize_text(h1.get_text(" ", strip=True)) if h1 else sub_title

        embedded_pdfs = extract_embedded_doc_links(soup, sub_url, page_title, exclude_kw)
        for doc in embedded_pdfs:
            if doc.url not in seen_doc_urls:
                seen_doc_urls.add(doc.url)
                docs.append(doc)

        # Fallback HTML hanya dijalankan bila halaman memang tidak punya lampiran PDF sama sekali
        if not embedded_pdfs and sub_url not in seen_doc_urls:
            seen_doc_urls.add(sub_url)
            docs.append(
                SourceDocument(
                    title=page_title,
                    url=sub_url,
                    category=classify_category(page_title, sub_url),
                    source_type="html",
                )
            )

    # Tahap 3: Tambahan tautan manual bila ada
    for extra in config.get("extra_direct_pdf_urls", []):
        abs_url = normalize_url(str(extra["url"]))
        if abs_url and abs_url not in seen_doc_urls:
            seen_doc_urls.add(abs_url)
            title = str(extra["title"]).strip()
            docs.append(
                SourceDocument(
                    title=title,
                    url=abs_url,
                    category=str(extra.get("category") or classify_category(title, abs_url)),
                    source_type=str(extra.get("source_type", "pdf")),
                )
            )

    return docs


def chunk_page_text(text: str, max_chars: int = CHUNK_MAX_CHARS, overlap: int = CHUNK_OVERLAP) -> list[str]:
    cleaned = normalize_text(text)
    if len(cleaned) < 60:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + max_chars)
        if end < len(cleaned):
            cut = max(cleaned.rfind(". ", start, end), cleaned.rfind("\n", start, end))
            if cut > start + int(max_chars * 0.5):
                end = cut + 1
        piece = cleaned[start:end].strip()
        if len(piece) >= 60:
            chunks.append(piece)
        if end >= len(cleaned):
            break
        start = max(end - overlap, start + 1)
    return chunks


def extract_chunks_from_remote_pdf(doc: SourceDocument) -> list[dict]:
    fetch_url = to_direct_download_url(doc.url)
    resp = requests.get(fetch_url, headers={"User-Agent": USER_AGENT}, timeout=REQUEST_TIMEOUT)
    resp.raise_for_status()

    if not resp.content[:5].startswith(b"%PDF-"):
        print(f"[SKIP] Bukan stream PDF valid (mungkin perlu izin Drive / halaman login): {doc.title} ({doc.url})")
        return []

    reader = PdfReader(io.BytesIO(resp.content))
    records: list[dict] = []
    empty_pages = 0

    for page_idx, page in enumerate(reader.pages, start=1):
        raw_text = page.extract_text() or ""
        page_chunks = chunk_page_text(raw_text)
        if not page_chunks:
            empty_pages += 1
            continue
        for chunk_idx, chunk_text in enumerate(page_chunks):
            content_hash = hashlib.sha256(f"{doc.url}:{page_idx}:{chunk_text}".encode("utf-8")).hexdigest()
            records.append(
                {
                    "doc_title": doc.title,
                    "doc_category": doc.category,
                    "source_url": doc.url,
                    "page_number": page_idx,
                    "chunk_index": chunk_idx,
                    "content": chunk_text,
                    "content_hash": content_hash,
                }
            )

    # shortcut: PDF hasil scan gambar tanpa lapisan teks tidak di-OCR di sini agar tetap dalam kuota gratis;
    # upgrade ke Gemini File API multimodal jika dokumen pedoman utama UNY terdeteksi >70% halaman kosong.
    if len(reader.pages) > 0 and empty_pages / len(reader.pages) > 0.7:
        print(f"[WARNING] {doc.title} kemungkinan PDF scan ({empty_pages}/{len(reader.pages)} halaman tanpa teks).")

    return records


def extract_chunks_from_html_page(doc: SourceDocument) -> list[dict]:
    resp = requests.get(doc.url, headers={"User-Agent": USER_AGENT}, timeout=REQUEST_TIMEOUT)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    for tag in soup(["script", "style", "nav", "header", "footer"]):
        tag.decompose()

    container = soup.find("article") or soup.find("main") or soup.body
    if not container:
        return []

    raw_text = container.get_text("\n", strip=True)
    page_chunks = chunk_page_text(raw_text)
    records: list[dict] = []
    for chunk_idx, chunk_text in enumerate(page_chunks):
        content_hash = hashlib.sha256(f"{doc.url}:1:{chunk_text}".encode("utf-8")).hexdigest()
        records.append(
            {
                "doc_title": doc.title,
                "doc_category": doc.category,
                "source_url": doc.url,
                "page_number": 1,
                "chunk_index": chunk_idx,
                "content": chunk_text,
                "content_hash": content_hash,
            }
        )
    return records


def build_supabase_headers(service_role_key: str) -> dict[str, str]:
    clean_key = service_role_key.strip()
    headers = {
        "apikey": clean_key,
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }
    # Kunci format JWT lama (eyJ...) membutuhkan Authorization Bearer; kunci baru sb_secret_ cukup via apikey
    if clean_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {clean_key}"
    return headers


def post_gemini_with_retry(endpoint: str, payload: dict, gemini_api_key: str) -> dict:
    headers = {
        "x-goog-api-key": gemini_api_key.strip(),
        "Content-Type": "application/json",
    }
    last_error = ""
    for attempt in range(1, MAX_RETRIES + 1):
        resp = requests.post(endpoint, headers=headers, json=payload, timeout=REQUEST_TIMEOUT)
        if resp.ok:
            return resp.json()
        last_error = f"HTTP {resp.status_code}: {resp.text[:300]}"
        if resp.status_code in (429, 500, 503) and attempt < MAX_RETRIES:
            wait_sec = 20 * attempt
            print(f"[RETRY] Gemini {resp.status_code}, menunggu {wait_sec}s (percobaan {attempt}/{MAX_RETRIES})...")
            time.sleep(wait_sec)
            continue
        break
    raise RuntimeError(f"Gemini Embedding gagal: {last_error}")


def embed_text_768(text: str, gemini_api_key: str) -> list[float]:
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{EMBEDDING_MODEL}:embedContent"
    payload = {
        "model": f"models/{EMBEDDING_MODEL}",
        "content": {"parts": [{"text": text}]},
        "taskType": "RETRIEVAL_DOCUMENT",
        "outputDimensionality": EMBEDDING_DIM,
    }
    data = post_gemini_with_retry(endpoint, payload, gemini_api_key)
    values = data["embedding"]["values"]
    if len(values) != EMBEDDING_DIM:
        raise ValueError(f"Expected {EMBEDDING_DIM} dims, got {len(values)}")
    return values


def batch_embed_texts_768(texts: list[str], gemini_api_key: str) -> list[list[float]]:
    """Embedding massal 20 teks per request agar cepat dan hemat RPM; fallback ke single bila perlu."""
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{EMBEDDING_MODEL}:batchEmbedContents"
    payload = {
        "requests": [
            {
                "model": f"models/{EMBEDDING_MODEL}",
                "content": {"parts": [{"text": text}]},
                "taskType": "RETRIEVAL_DOCUMENT",
                "outputDimensionality": EMBEDDING_DIM,
            }
            for text in texts
        ]
    }
    try:
        data = post_gemini_with_retry(endpoint, payload, gemini_api_key)
        vectors = [item["values"] for item in data["embeddings"]]
        if len(vectors) != len(texts) or any(len(v) != EMBEDDING_DIM for v in vectors):
            raise ValueError("Jumlah atau dimensi vektor batch tidak sesuai.")
        return vectors
    except Exception as exc:
        print(f"[FALLBACK] batchEmbedContents gagal ({exc}), beralih ke embed satu per satu...")
        result: list[list[float]] = []
        for text in texts:
            result.append(embed_text_768(text, gemini_api_key))
            time.sleep(0.2)
        return result


def upsert_document_chunks(
    source_url: str,
    rows: list[dict],
    supabase_url: str,
    service_role_key: str,
) -> None:
    headers = build_supabase_headers(service_role_key)
    base = f"{supabase_url.strip().rstrip('/')}/rest/v1/academic_docs_chunks"

    del_resp = requests.delete(base, headers=headers, params={"source_url": f"eq.{source_url}"}, timeout=REQUEST_TIMEOUT)
    if not del_resp.ok:
        raise RuntimeError(f"Supabase DELETE gagal ({del_resp.status_code}): {del_resp.text[:300]}")

    batch_size = 25
    for i in range(0, len(rows), batch_size):
        batch = rows[i : i + batch_size]
        ins_resp = requests.post(base, headers=headers, json=batch, timeout=REQUEST_TIMEOUT)
        if not ins_resp.ok:
            raise RuntimeError(f"Supabase INSERT gagal ({ins_resp.status_code}): {ins_resp.text[:300]}")


def run_pipeline(config_path: Path, dry_run: bool = False) -> None:
    config = json.loads(config_path.read_text(encoding="utf-8"))
    docs = discover_uny_documents(config)
    print(f"Ditemukan {len(docs)} sumber dokumen relevan dari UNY:")
    for idx, d in enumerate(docs, start=1):
        print(f"  {idx}. [{d.source_type.upper()} | {d.category}] {d.title} -> {d.url}")

    if dry_run:
        print("\nDRY RUN selesai. Tidak ada file PDF yang diunduh dan tidak ada penulisan ke Supabase.")
        return

    gemini_key = os.environ["GEMINI_API_KEY"].strip()
    supabase_url = os.environ["SUPABASE_URL"].strip()
    service_key = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()

    total_chunks = 0
    for doc in docs:
        print(f"\nMemproses di RAM ({doc.source_type.upper()}): {doc.title} ...")
        try:
            if doc.source_type == "html":
                chunks = extract_chunks_from_html_page(doc)
            else:
                chunks = extract_chunks_from_remote_pdf(doc)
        except Exception as exc:
            print(f"[ERROR] Gagal mengekstrak {doc.url}: {exc}")
            continue

        if not chunks:
            continue

        try:
            for i in range(0, len(chunks), EMBED_BATCH_SIZE):
                batch_rows = chunks[i : i + EMBED_BATCH_SIZE]
                texts = [
                    f"{row['doc_title']} (Halaman {row['page_number']}): {row['content']}"
                    for row in batch_rows
                ]
                vectors = batch_embed_texts_768(texts, gemini_key)
                for row, vec in zip(batch_rows, vectors):
                    row["embedding"] = vec
                time.sleep(2.5)

            upsert_document_chunks(doc.url, chunks, supabase_url, service_key)
            total_chunks += len(chunks)
            print(f"[OK] Tersimpan {len(chunks)} chunks bersitasi halaman ke Supabase.")
        except Exception as exc:
            print(f"[ERROR] Gagal embedding/simpan untuk {doc.title}: {exc}")

    print(f"\nSelesai. Total chunks terindeks: {total_chunks}")


if __name__ == "__main__":
    dry = "--dry-run" in sys.argv
    run_pipeline(Path("scripts/uny_sources.json"), dry_run=dry)