from bs4 import BeautifulSoup

from scripts.ingest_uny_docs import (
    build_supabase_headers,
    chunk_page_text,
    classify_category,
    extract_embedded_doc_links,
    is_relevant_document,
    is_relevant_subpage,
    to_direct_download_url,
)

INCLUDE = ["peraturan akademik", "kurikulum", "mbkm", "konversi", "sks", "kalender akademik"]
EXCLUDE = ["wisuda", "ukt", "struktur-organisasi"]


def test_filter_accepts_growdent_docs_and_rejects_unrelated():
    assert is_relevant_document(
        "Peraturan Akademik UNY 2025",
        "https://akademik.uny.ac.id/sites/default/files/peraturan-akademik.pdf",
        INCLUDE,
        EXCLUDE,
    )
    assert not is_relevant_document(
        "Pengumuman Jadwal Wisuda",
        "https://akademik.uny.ac.id/files/wisuda-2026.pdf",
        INCLUDE,
        EXCLUDE,
    )


def test_subpage_filter_matches_uny_articles():
    assert is_relevant_subpage(
        "Kurikulum UNY 2025",
        "https://akademik.uny.ac.id/id/kurikulum-uny-2025",
        ["akademik.uny.ac.id"],
        INCLUDE,
        EXCLUDE,
    )
    assert not is_relevant_subpage(
        "Struktur Organisasi",
        "https://akademik.uny.ac.id/id/struktur-organisasi-bidang-akademik",
        ["akademik.uny.ac.id"],
        INCLUDE,
        EXCLUDE,
    )


def test_extracts_iframe_and_generic_download_links():
    html = """
    <html><body>
      <a href="/sites/default/files/kurikulum-2025.pdf">Unduh</a>
      <iframe src="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview"></iframe>
    </body></html>
    """
    soup = BeautifulSoup(html, "html.parser")
    docs = extract_embedded_doc_links(soup, "https://akademik.uny.ac.id/id/kurikulum-uny-2025", "Kurikulum UNY 2025", EXCLUDE)
    assert len(docs) == 2
    assert docs[0].title == "Kurikulum UNY 2025"
    assert docs[0].url == "https://akademik.uny.ac.id/sites/default/files/kurikulum-2025.pdf"
    assert "drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview" in docs[1].url


def test_gdrive_link_converted_for_ram_streaming():
    assert to_direct_download_url("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview") == (
        "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOp"
    )
    assert to_direct_download_url("https://drive.google.com/open?id=9ZyXwVuTsR") == (
        "https://drive.google.com/uc?export=download&id=9ZyXwVuTsR"
    )


def test_supabase_headers_support_new_secret_and_legacy_jwt():
    secret_headers = build_supabase_headers("sb_secret_abc123")
    assert secret_headers["apikey"] == "sb_secret_abc123"
    assert "Authorization" not in secret_headers

    jwt_headers = build_supabase_headers("eyJhbGciOiJIUzI1NiJ9.payload.sig")
    assert jwt_headers["Authorization"] == "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"


def test_chunk_preserves_non_empty_rules_and_skips_blank_pages():
    assert chunk_page_text("   ") == []
    long_text = ("Pasal 12 batas maksimal pengambilan SKS adalah 24 SKS berdasarkan IPS semester sebelumnya. ") * 25
    chunks = chunk_page_text(long_text, max_chars=500, overlap=80)
    assert len(chunks) >= 3
    assert all(len(c) <= 500 for c in chunks)


def test_category_classification():
    assert classify_category("Pedoman Konversi SKS Lomba PKM", "https://uny.ac.id/a.pdf") == "KONVERSI_MBKM_LOMBA"
    assert classify_category("Kurikulum UNY 2025", "https://uny.ac.id/b.pdf") == "KURIKULUM"