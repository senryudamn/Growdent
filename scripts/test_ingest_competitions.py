from scripts.ingest_competitions import (
    build_canonical_key,
    detect_media_source,
    is_specific_event_url,
    merge_media_sources,
    normalize_url,
    parse_safe_deadline,
)


def test_filter_rejects_social_profiles_and_keeps_posts():
    # Halaman profil akun (seperti @lomba_mahasiswa & @infolomba) harus ditolak
    assert is_specific_event_url("https://www.instagram.com/infolomba/") is False
    assert is_specific_event_url("https://www.instagram.com/lomba_mahasiswa/") is False
    assert is_specific_event_url("https://event.ruangmahasiswa.com/") is False
    assert is_specific_event_url("https://www.tiktok.com/@infolomba") is False

    # Postingan acara spesifik harus lolos
    assert is_specific_event_url("https://www.instagram.com/p/C9abc123XYZ/?igsh=abc") is True
    assert is_specific_event_url("https://www.instagram.com/reel/D1xyz987/") is True
    assert is_specific_event_url("https://www.tiktok.com/@infolomba/video/741234567890") is True
    assert is_specific_event_url("https://event.ruangmahasiswa.com/lkti-nasional-uny-2026/") is True
    assert is_specific_event_url("https://simbelmawa.kemdikbud.go.id/portal/pkm-2026/") is True


def test_detect_media_source_platforms_and_handles():
    ig = detect_media_source(
        "https://www.instagram.com/p/ABC123/?utm_source=ig_web",
        "Info Lomba Indonesia (@infolomba) • Instagram photo",
    )
    assert ig["platform"] == "Instagram"
    assert ig["label"] == "Instagram @infolomba"
    assert "?" not in ig["url"]

    tt = detect_media_source("https://www.tiktok.com/@kampusinfo/video/7400001")
    assert tt["platform"] == "TikTok"
    assert tt["label"] == "TikTok @kampusinfo"

    official = detect_media_source("https://simbelmawa.kemdikbud.go.id/pkm")
    assert official["platform"] == "Web Resmi"

    portal = detect_media_source("https://event.ruangmahasiswa.com/gemastik-2026")
    assert portal["platform"] == "Portal Lomba"


def test_canonical_key_normalizes_title_variations():
    k1 = build_canonical_key("Info Lomba GEMASTIK 2026", "Puspresnas")
    k2 = build_canonical_key("GEMASTIK Nasional Mahasiswa Tahun 2026", "Puspresnas")
    assert k1 == k2


def test_merge_media_sources_deduplicates_and_prioritizes_official():
    existing = [
        {"platform": "Instagram", "label": "Instagram @infolomba", "url": "https://www.instagram.com/p/ABC123/"}
    ]
    # URL sama dengan query tracking berbeda tidak boleh jadi ganda
    after_dup = merge_media_sources(
        existing,
        {"platform": "Instagram", "label": "Instagram @infolomba", "url": "https://www.instagram.com/p/ABC123/?igsh=xyz"},
    )
    assert len(after_dup) == 1

    # Sumber Web Resmi masuk dan otomatis ditaruh di urutan pertama
    after_official = merge_media_sources(
        after_dup,
        {"platform": "Web Resmi", "label": "pusatprestasinasional.kemdikbud.go.id", "url": "https://pusatprestasinasional.kemdikbud.go.id/gemastik"},
    )
    assert len(after_official) == 2
    assert after_official[0]["platform"] == "Web Resmi"
    assert after_official[1]["platform"] == "Instagram"


def test_parse_safe_deadline_never_fabricates_dates():
    iso_none, label_none = parse_safe_deadline(None)
    assert iso_none is None
    assert "poster" in label_none.lower()

    iso_bad, _ = parse_safe_deadline("Segera hadir")
    assert iso_bad is None

    iso_ok, label_ok = parse_safe_deadline("2027-03-15")
    assert iso_ok == "2027-03-15T23:59:00+07:00"
    assert label_ok == "15 Mar 2027"
    assert normalize_url("https://Example.com/lomba/?utm=1") == "https://example.com/lomba"