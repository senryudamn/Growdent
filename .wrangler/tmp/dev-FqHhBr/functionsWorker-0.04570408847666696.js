var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/pages-DqacYw/functionsWorker-0.04570408847666696.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var MODE_LABELS = {
  STUDI_KARIER: "Studi & Karier",
  PELUANG_TIM: "Peluang & Tim",
  BANTUAN_KAMPUS: "Bantuan Kampus",
  PANDUAN_GROWDENT: "Panduan Growdent"
};
var CORS_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS });
}
__name(jsonResponse, "jsonResponse");
__name2(jsonResponse, "jsonResponse");
function isUnyName(university) {
  const norm = (university ?? "").toLowerCase().trim();
  if (!norm) return false;
  return norm.includes("universitas negeri yogyakarta") || /\buny\b/.test(norm);
}
__name(isUnyName, "isUnyName");
__name2(isUnyName, "isUnyName");
function mentionsUnyExplicitly(text) {
  const lower = text.toLowerCase();
  return /\buny\b/.test(lower) || lower.includes("universitas negeri yogyakarta");
}
__name(mentionsUnyExplicitly, "mentionsUnyExplicitly");
__name2(mentionsUnyExplicitly, "mentionsUnyExplicitly");
function expandShortAcademicQuery(rawQuestion) {
  const q = rawQuestion.trim();
  const lower = q.toLowerCase();
  const expansions = [];
  if (/\buas\b/.test(lower) && !lower.includes("ujian akhir semester")) {
    expansions.push("Ujian Akhir Semester jadwal kalender akademik");
  }
  if (/\buts\b/.test(lower) && !lower.includes("ujian tengah semester")) {
    expansions.push("Ujian Tengah Semester jadwal kalender akademik");
  }
  if (/\bkrs\b/.test(lower) && !lower.includes("kartu rencana studi")) {
    expansions.push("Kartu Rencana Studi perwalian");
  }
  if (/\bsks\b/.test(lower) && !lower.includes("satuan kredit semester")) {
    expansions.push("Satuan Kredit Semester beban studi");
  }
  if (/\bdpa\b/.test(lower) && !lower.includes("dosen pembimbing akademik")) {
    expansions.push("Dosen Pembimbing Akademik");
  }
  if (/\bkkn\b/.test(lower) && !lower.includes("kuliah kerja nyata")) {
    expansions.push("Kuliah Kerja Nyata");
  }
  if (expansions.length === 0) return q;
  return `${q} (${expansions.join(", ")})`;
}
__name(expandShortAcademicQuery, "expandShortAcademicQuery");
__name2(expandShortAcademicQuery, "expandShortAcademicQuery");
function detectMode(question, requested) {
  if (requested && requested !== "AUTO") return requested;
  const lower = question.toLowerCase();
  if (/(cara\s+(pakai|menggunakan|impor|upload|simpan|daftar|edit)|fitur\s+growdent|byoc|bukti\s+karya|tes\s+pemetaan|growdent\s+(bisa|itu|apa))/.test(
    lower
  )) {
    return "PANDUAN_GROWDENT";
  }
  if (/(lomba|kompetisi|gemastik|pkm|p2mw|lidm|beasiswa|djarum|tanoto|kse|genbi|baznas|iisma|rekan\s+tim|cari\s+tim|linjur|lintas\s+jurusan|pitching|proposal\s+lomba)/.test(
    lower
  )) {
    return "PELUANG_TIM";
  }
  if (/(aturan|peraturan|pedoman|kalender\s+akademik|kapan\s+(uas|uts|krs|libur|wisuda|kuliah)|ujian\s+akhir|ujian\s+tengah|konversi\s+sks|rekognisi|cuti\s+kuliah|drop\s+out|maksimal\s+sks|batas\s+sks|perwalian|baak|rektor|skpi)/.test(
    lower
  )) {
    return "BANTUAN_KAMPUS";
  }
  return "STUDI_KARIER";
}
__name(detectMode, "detectMode");
__name2(detectMode, "detectMode");
function getSuggestedRoutes(mode) {
  if (mode === "STUDI_KARIER") {
    return [
      { label: "Buka Rencana KRS", path: "/app/krs" },
      { label: "Lihat Peta Jalan & Misi", path: "/app/roadmap" }
    ];
  }
  if (mode === "PELUANG_TIM") {
    return [
      { label: "Jelajahi Info Lomba", path: "/app/lomba" },
      { label: "Cek Info Beasiswa", path: "/app/beasiswa" },
      { label: "Cari Rekan Tim", path: "/app/tim" }
    ];
  }
  if (mode === "PANDUAN_GROWDENT") {
    return [
      { label: "Buka Panduan Penggunaan", path: "/panduan" },
      { label: "Impor Matkul di Rencana KRS", path: "/app/krs" }
    ];
  }
  return [
    { label: "Susun Draf KRS", path: "/app/krs" },
    { label: "Ringkasan Saya", path: "/app" }
  ];
}
__name(getSuggestedRoutes, "getSuggestedRoutes");
__name2(getSuggestedRoutes, "getSuggestedRoutes");
function normalizeStudentContext(body) {
  const sc = body.studentContext ?? {};
  const p = body.profile ?? {};
  return {
    fullName: sc.fullName || p.full_name || "Mahasiswa",
    university: sc.university?.trim() || p.university?.trim() || "Perguruan Tinggi Indonesia",
    studyProgram: sc.studyProgram?.trim() || p.study_program?.trim() || "Program Studi Umum",
    activeSemester: Number(sc.activeSemester ?? p.active_semester ?? 1) || 1,
    targetCareer: sc.targetCareer?.trim() || p.target_output_role || "Pengembangan Karier Terarah",
    learningStyle: sc.learningStyle?.trim() || p.learning_style || "VISUAL",
    weakestArea: sc.weakestArea?.trim() || "Belum dipetakan",
    krsPlannedCourses: Array.isArray(sc.krsPlannedCourses) ? sc.krsPlannedCourses.slice(0, 6) : [],
    krsPassedCount: Number(sc.krsPassedCount ?? 0) || 0
  };
}
__name(normalizeStudentContext, "normalizeStudentContext");
__name2(normalizeStudentContext, "normalizeStudentContext");
function buildDpaDraft(params) {
  return [
    `Yth. Bapak/Ibu Dosen Pembimbing Akademik (DPA)`,
    `Program Studi ${params.studyProgram}, ${params.university}`,
    "",
    `Dengan hormat,`,
    `Saya mahasiswa Semester ${params.semester} izin berkonsultasi mengenai hal berikut:`,
    `"${params.question}"`,
    "",
    `Catatan tambahan: ${params.reasonNote}`,
    `Mohon arahan sesuai ketentuan resmi yang berlaku di ${params.university}. Terima kasih.`
  ].join("\n");
}
__name(buildDpaDraft, "buildDpaDraft");
__name2(buildDpaDraft, "buildDpaDraft");
function sanitizeConversationHistory(history) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const cleaned = [];
  for (const msg of history.slice(-6)) {
    const text = (msg.content ?? "").trim();
    if (!text) continue;
    const role = msg.role === "assistant" ? "model" : "user";
    if (cleaned.length === 0 && role === "model") continue;
    if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === role) {
      cleaned[cleaned.length - 1].parts[0].text += `
${text.slice(0, 600)}`;
      continue;
    }
    cleaned.push({ role, parts: [{ text: text.slice(0, 1200) }] });
  }
  if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === "user") {
    cleaned.pop();
  }
  return cleaned;
}
__name(sanitizeConversationHistory, "sanitizeConversationHistory");
__name2(sanitizeConversationHistory, "sanitizeConversationHistory");
function isDeprecatedGeminiModel(modelName) {
  const lower = modelName.toLowerCase();
  return lower.includes("gemini-1.0") || lower.includes("gemini-1.5") || lower.includes("gemini-2.0") || lower.includes("gemini-2.5");
}
__name(isDeprecatedGeminiModel, "isDeprecatedGeminiModel");
__name2(isDeprecatedGeminiModel, "isDeprecatedGeminiModel");
async function discoverActiveGeminiModels(apiKey, alreadyTried) {
  try {
    const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const excludedKeywords = [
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
      "imagen"
    ];
    const eligible = (data.models ?? []).filter((m) => {
      if (!m.name) return false;
      const lower = m.name.toLowerCase();
      const cleanName = m.name.replace(/^models\//, "");
      const supportsChat = (m.supportedGenerationMethods ?? []).includes("generateContent");
      return supportsChat && lower.includes("gemini") && !alreadyTried.has(cleanName) && !excludedKeywords.some((kw) => lower.includes(kw));
    }).map((m) => m.name.replace(/^models\//, ""));
    const flashModels = eligible.filter((name) => name.toLowerCase().includes("flash")).sort((a, b) => b.localeCompare(a));
    const otherModels = eligible.filter((name) => !name.toLowerCase().includes("flash")).sort((a, b) => b.localeCompare(a));
    return [...flashModels, ...otherModels].slice(0, 4);
  } catch {
    return [];
  }
}
__name(discoverActiveGeminiModels, "discoverActiveGeminiModels");
__name2(discoverActiveGeminiModels, "discoverActiveGeminiModels");
async function callGeminiChat(params) {
  const normalizedPreferred = params.preferredModel?.trim().replace(/^models\//, "");
  const validPreferred = normalizedPreferred && !isDeprecatedGeminiModel(normalizedPreferred) ? normalizedPreferred : void 0;
  const candidates = [
    validPreferred,
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-flash-latest"
  ].filter((m, i, arr) => Boolean(m) && arr.indexOf(m) === i);
  const contents = [
    ...sanitizeConversationHistory(params.history),
    { role: "user", parts: [{ text: params.userPrompt }] }
  ];
  const attemptErrors = [];
  const triedSet = /* @__PURE__ */ new Set();
  const tryModel = /* @__PURE__ */ __name2(async (model, allowRetry503 = true) => {
    triedSet.add(model);
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": params.apiKey
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: params.systemInstruction }] },
            contents,
            generationConfig: {
              temperature: params.temperature ?? 0.45,
              maxOutputTokens: 2048
            }
          })
        }
      );
      if (resp.status === 503 && allowRetry503) {
        await new Promise((r) => setTimeout(r, 800));
        return tryModel(model, false);
      }
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        let shortMsg = errText.slice(0, 140);
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error?.message) shortMsg = parsed.error.message;
        } catch {
        }
        attemptErrors.push(`${model} (HTTP ${resp.status}): ${shortMsg}`);
        return null;
      }
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const answer = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("").trim();
      if (answer) return answer;
      attemptErrors.push(`${model}: mengembalikan jawaban kosong`);
      return null;
    } catch (err) {
      attemptErrors.push(
        `${model}: ${err instanceof Error ? err.message : "gagal terhubung ke Gemini"}`
      );
      return null;
    }
  }, "tryModel");
  for (const model of candidates) {
    const answer = await tryModel(model);
    if (answer) return { answer, modelUsed: model };
  }
  const discoveredModels = await discoverActiveGeminiModels(params.apiKey, triedSet);
  for (const model of discoveredModels) {
    const answer = await tryModel(model);
    if (answer) return { answer, modelUsed: model };
  }
  throw new Error(attemptErrors.join(" | ") || "Tidak ada model Gemini yang merespons.");
}
__name(callGeminiChat, "callGeminiChat");
__name2(callGeminiChat, "callGeminiChat");
async function generateQueryEmbedding(apiKey, text, preferredModel) {
  const modelsToTry = [
    preferredModel?.trim().replace(/^models\//, "") || "gemini-embedding-001",
    "text-embedding-004"
  ];
  for (const model of modelsToTry) {
    try {
      const payload = {
        content: { parts: [{ text }] }
      };
      if (model.includes("gemini-embedding")) {
        payload.outputDimensionality = 768;
      }
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify(payload)
        }
      );
      if (!resp.ok) continue;
      const json = await resp.json();
      if (Array.isArray(json.embedding?.values) && json.embedding.values.length > 0) {
        return json.embedding.values;
      }
    } catch {
      continue;
    }
  }
  return null;
}
__name(generateQueryEmbedding, "generateQueryEmbedding");
__name2(generateQueryEmbedding, "generateQueryEmbedding");
async function retrieveUnyCitations(params) {
  const supaUrl = (params.env.SUPABASE_URL || params.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
  const supaKey = params.env.SUPABASE_SERVICE_ROLE_KEY || params.env.SUPABASE_ANON_KEY || params.env.VITE_SUPABASE_ANON_KEY || "";
  const geminiKey = (params.env.GEMINI_API_KEY || params.env.GOOGLE_API_KEY || "").trim();
  if (!supaUrl || !supaKey) return [];
  const embedding = geminiKey ? await generateQueryEmbedding(geminiKey, params.expandedQuery, params.env.GEMINI_EMBEDDING_MODEL) : null;
  const headers = {
    apikey: supaKey,
    Authorization: `Bearer ${supaKey}`,
    "Content-Type": "application/json"
  };
  if (embedding) {
    for (const rpcName of ["match_academic_docs_hybrid", "match_academic_docs"]) {
      try {
        const rpcBody = rpcName === "match_academic_docs_hybrid" ? {
          query_embedding: embedding,
          query_text: params.expandedQuery,
          match_count: 5
        } : {
          query_embedding: embedding,
          match_threshold: 0.4,
          match_count: 5
        };
        const resp = await fetch(`${supaUrl}/rest/v1/rpc/${rpcName}`, {
          method: "POST",
          headers,
          body: JSON.stringify(rpcBody)
        });
        if (!resp.ok) continue;
        const rows = await resp.json();
        if (!Array.isArray(rows) || rows.length === 0) continue;
        return rows.map((row, idx) => {
          const dense = Number(row.dense_score ?? row.similarity ?? 0);
          const lexical = Number(row.lexical_score ?? row.fts_rank ?? 0);
          const relevance = row.relevance_score !== void 0 ? Number(row.relevance_score) : Math.min(1, 0.75 * dense + 0.25 * Math.max(dense, lexical));
          return {
            id: String(row.id ?? `chunk-${idx}`),
            doc_title: String(row.doc_title ?? "Pedoman Akademik UNY"),
            doc_category: String(row.doc_category ?? "PEDOMAN_AKADEMIK"),
            source_url: String(
              row.source_url ?? "https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
            ),
            page_number: Number(row.page_number ?? 1) || 1,
            content: String(row.content ?? ""),
            dense_score: Number(dense.toFixed(4)),
            lexical_score: Number(lexical.toFixed(4)),
            relevance_score: Number(relevance.toFixed(4))
          };
        });
      } catch {
        continue;
      }
    }
  }
  const keywords = params.expandedQuery.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 3).slice(0, 3);
  if (keywords.length === 0) return [];
  try {
    const orFilter = keywords.map((k) => `content.ilike.*${k}*`).join(",");
    const resp = await fetch(
      `${supaUrl}/rest/v1/academic_docs_chunks?select=id,doc_title,doc_category,source_url,page_number,content&or=(${encodeURIComponent(orFilter)})&limit=5`,
      { headers }
    );
    if (!resp.ok) return [];
    const rows = await resp.json();
    return rows.map((row, idx) => ({
      id: String(row.id ?? `lex-${idx}`),
      doc_title: String(row.doc_title ?? "Pedoman Akademik UNY"),
      doc_category: String(row.doc_category ?? "PEDOMAN_AKADEMIK"),
      source_url: String(
        row.source_url ?? "https://akademik.uny.ac.id/id/pembelajaran-dan-kurikulum"
      ),
      page_number: Number(row.page_number ?? 1) || 1,
      content: String(row.content ?? ""),
      dense_score: 0.65,
      lexical_score: 0.72,
      relevance_score: 0.67
    }));
  } catch {
    return [];
  }
}
__name(retrieveUnyCitations, "retrieveUnyCitations");
__name2(retrieveUnyCitations, "retrieveUnyCitations");
function buildFallbackOfflineAnswer(mode, ctx) {
  if (mode === "PANDUAN_GROWDENT") {
    return [
      `Panduan singkat fitur Growdent untuk mahasiswa ${ctx.studyProgram} (${ctx.university}):`,
      `1. **Rencana KRS:** Klik "Impor Daftar Matkul Prodi" untuk menyalin daftar mata kuliah dari SIAKAD ${ctx.university}.`,
      `2. **Peta Jalan & Misi:** Selesaikan misi belajar mingguan dan simpan bukti karya lewat Google Drive, portofolio web, atau GitHub.`,
      `3. **Peluang & Tim:** Pantau Info Lomba, Info Beasiswa sesuai Semester ${ctx.activeSemester}, dan papan Cari Rekan Tim.`
    ].join("\n");
  }
  return `Layanan AI Gemini sedang tidak aktif pada server ini, sehingga saya belum bisa menjawab pertanyaan bebasmu secara penuh. Pastikan variabel GEMINI_API_KEY aktif dan kuota tersedia di .dev.vars (lokal) atau Environment Variables Cloudflare Pages.`;
}
__name(buildFallbackOfflineAnswer, "buildFallbackOfflineAnswer");
__name2(buildFallbackOfflineAnswer, "buildFallbackOfflineAnswer");
async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
__name(onRequestOptions, "onRequestOptions");
__name2(onRequestOptions, "onRequestOptions");
async function onRequestPost(context) {
  const startedAt = Date.now();
  let body;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: "Body permintaan harus berupa JSON valid." }, 400);
  }
  const rawQuestion = (body.question ?? body.query ?? "").trim();
  if (rawQuestion.length < 2) {
    return jsonResponse({ error: "Tuliskan pertanyaan minimal 2 karakter." }, 400);
  }
  const ctx = normalizeStudentContext(body);
  const resolvedMode = detectMode(rawQuestion, body.mode);
  const modeLabel = MODE_LABELS[resolvedMode];
  const suggestedRoutes = getSuggestedRoutes(resolvedMode);
  const customRuleText = (body.customRuleText ?? "").trim();
  const geminiKey = (context.env.GEMINI_API_KEY || context.env.GOOGLE_API_KEY || "").trim();
  const geminiModel = context.env.GEMINI_CHAT_MODEL?.trim();
  const profileSummaryBlock = [
    `Nama: ${ctx.fullName}`,
    `Asal Kampus: ${ctx.university}`,
    `Program Studi: ${ctx.studyProgram}`,
    `Semester Aktif: ${ctx.activeSemester}`,
    `Target Karier: ${ctx.targetCareer}`,
    `Gaya Belajar: ${ctx.learningStyle}`,
    `Area Fokus Terlemah: ${ctx.weakestArea}`,
    ctx.krsPlannedCourses.length > 0 ? `Rencana Mata Kuliah KRS: ${ctx.krsPlannedCourses.join(", ")}` : "Rencana Mata Kuliah KRS: belum dipilih"
  ].join("\n");
  const growdentKnowledgeBlock = [
    "Menu Growdent yang bisa disarankan secara natural bila relevan:",
    "- Studi & Karier: Ringkasan Saya (/app), Rencana KRS (/app/krs), Peta Jalan & Misi (/app/roadmap).",
    "- Peluang & Tim: Info Lomba (/app/lomba), Info Beasiswa (/app/beasiswa), Cari Rekan Tim (/app/tim).",
    "- Bantuan & AI: Asisten AI Growdent (/app/copilot), Panduan Penggunaan (/panduan)."
  ].join("\n");
  if (resolvedMode !== "BANTUAN_KAMPUS") {
    const modeDirectives = {
      STUDI_KARIER: "Jawab langsung pertanyaan spesifik mahasiswa secara menyeluruh, konkret, dan relevan (misalnya daftar prospek kerja, perbandingan peran karier, skill teknis/non-teknis, tips belajar, ide proyek/skripsi, atau strategi KRS). Jangan memaksa jawaban menjadi template generik. Setelah menjawab inti pertanyaan dengan tuntas, boleh tambahkan 1 kalimat singkat cara memanfaatkannya di Growdent jika memang nyambung.",
      PELUANG_TIM: "Jawab langsung pertanyaan mahasiswa mengenai lomba, beasiswa, penyusunan proposal/pitching, atau pembentukan tim lintas jurusan secara konkret dan aplikatif.",
      PANDUAN_GROWDENT: "Jelaskan langkah penggunaan fitur Growdent dengan bahasa sehari-hari yang ramah mahasiswa awam (tanpa jargon teknis internal)."
    };
    const systemInstruction = [
      "Kamu adalah Asisten AI Growdent, teman diskusi studi dan karier untuk mahasiswa dari SELURUH kampus di Indonesia.",
      "ATURAN UTAMA:",
      "- Prioritas #1: Jawab langsung apa yang benar-benar ditanyakan pengguna secara bebas, informatif, dan spesifik.",
      "- Gunakan konteks profil mahasiswa hanya untuk memperkaya jawaban, bukan untuk membatasi topik pertanyaan.",
      "- Jangan mengasumsikan pengguna berasal dari UNY jika Asal Kampus di profil bukan UNY.",
      "- Gunakan Bahasa Indonesia yang natural, jelas, dan rapi (gunakan poin bernomor atau bullet singkat).",
      modeDirectives[resolvedMode],
      "",
      growdentKnowledgeBlock,
      "",
      "Konteks Profil Mahasiswa Saat Ini:",
      profileSummaryBlock
    ].join("\n");
    let answer = "";
    let modelUsed2 = null;
    let usedFallback2 = false;
    let fallbackReason2 = null;
    if (!geminiKey) {
      usedFallback2 = true;
      fallbackReason2 = "GEMINI_API_KEY belum terbaca di server. Jika menjalankan lokal lewat Wrangler, tambahkan GEMINI_API_KEY di file .dev.vars lalu restart Wrangler.";
      answer = buildFallbackOfflineAnswer(resolvedMode, ctx);
    } else {
      try {
        const res = await callGeminiChat({
          apiKey: geminiKey,
          preferredModel: geminiModel,
          systemInstruction,
          userPrompt: rawQuestion,
          history: body.history,
          temperature: 0.45
        });
        answer = res.answer;
        modelUsed2 = res.modelUsed;
      } catch (err) {
        usedFallback2 = true;
        fallbackReason2 = err instanceof Error ? err.message : "Gagal menghubungi Gemini API dari server.";
        answer = buildFallbackOfflineAnswer(resolvedMode, ctx);
      }
    }
    return jsonResponse({
      answer,
      modelUsed: modelUsed2,
      escalated: false,
      escalationReason: null,
      relevanceScore: 1,
      citations: [],
      dpaDraft: null,
      resolvedMode,
      modeLabel,
      groundingSource: "GROWDENT_COACH",
      campusScope: ctx.university,
      suggestedRoutes,
      usedFallback: usedFallback2,
      fallbackReason: fallbackReason2,
      latencyMs: Date.now() - startedAt
    });
  }
  if (customRuleText.length >= 30) {
    const excerpt = customRuleText.slice(0, 6e3);
    const userCitation = {
      id: "user-campus-excerpt",
      doc_title: `Potongan Pedoman Kampus (${ctx.university})`,
      doc_category: "TEKS_PENGGUNA",
      source_url: "",
      page_number: 1,
      content: excerpt.slice(0, 400),
      dense_score: 1,
      lexical_score: 1,
      relevance_score: 1
    };
    if (!geminiKey) {
      return jsonResponse({
        answer: buildFallbackOfflineAnswer("BANTUAN_KAMPUS", ctx),
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: 1,
        citations: [userCitation],
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: "USER_CAMPUS_EXCERPT",
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: "GEMINI_API_KEY belum terbaca di server (.dev.vars / Cloudflare Secrets).",
        latencyMs: Date.now() - startedAt
      });
    }
    const systemInstruction = [
      `Kamu adalah Asisten AI Growdent yang membedah potongan pedoman akademik yang ditempel mahasiswa (${ctx.university}, ${ctx.studyProgram}).`,
      "- Jawab HANYA berdasarkan teks pedoman yang ditempel mahasiswa di bawah.",
      "- Jika teks tersebut tidak memuat angka, tanggal, atau syarat yang ditanyakan, awali jawaban persis dengan token [INSUFFICIENT_SOURCE] lalu jelaskan bagian apa yang belum tercantum."
    ].join("\n");
    try {
      const { answer: rawAnswer, modelUsed: modelUsed2 } = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction,
        userPrompt: `POTONGAN PEDOMAN KAMPUS:
"""
${excerpt}
"""

PERTANYAAN MAHASISWA:
${rawQuestion}`,
        temperature: 0.1
      });
      const insufficient = rawAnswer.includes("[INSUFFICIENT_SOURCE]");
      const cleanAnswer = rawAnswer.replace(/\[INSUFFICIENT_SOURCE\]/g, "").trim();
      return jsonResponse({
        answer: cleanAnswer,
        modelUsed: modelUsed2,
        escalated: insufficient,
        escalationReason: insufficient ? "GROUNDEDNESS_GAP" : null,
        relevanceScore: 1,
        citations: [userCitation],
        dpaDraft: insufficient ? buildDpaDraft({
          university: ctx.university,
          studyProgram: ctx.studyProgram,
          semester: ctx.activeSemester,
          question: rawQuestion,
          reasonNote: "Potongan pedoman yang saya baca belum mencantumkan rincian spesifik atas pertanyaan ini."
        }) : null,
        resolvedMode,
        modeLabel,
        groundingSource: "USER_CAMPUS_EXCERPT",
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt
      });
    } catch (err) {
      return jsonResponse({
        answer: buildFallbackOfflineAnswer("BANTUAN_KAMPUS", ctx),
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: 0.8,
        citations: [userCitation],
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: "USER_CAMPUS_EXCERPT",
        campusScope: ctx.university,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : "Gagal menghubungi Gemini API.",
        latencyMs: Date.now() - startedAt
      });
    }
  }
  const useUnyRag = isUnyName(ctx.university) || mentionsUnyExplicitly(rawQuestion);
  if (useUnyRag) {
    const expandedQuery = expandShortAcademicQuery(rawQuestion);
    const citations = await retrieveUnyCitations({ env: context.env, expandedQuery });
    const topScore = citations[0]?.relevance_score ?? 0;
    const isShortExpanded = expandedQuery !== rawQuestion;
    const effectiveThreshold = isShortExpanded ? 0.62 : 0.7;
    if (citations.length === 0 || topScore < effectiveThreshold) {
      const dpaDraft = buildDpaDraft({
        university: "Universitas Negeri Yogyakarta",
        studyProgram: ctx.studyProgram,
        semester: ctx.activeSemester,
        question: rawQuestion,
        reasonNote: "Topik ini belum tercakup secara rinci pada dokumen pedoman UNY yang saat ini terindeks di Growdent."
      });
      return jsonResponse({
        answer: [
          `Pertanyaanmu belum ditemukan secara pasti pada arsip pedoman akademik UNY yang saat ini terindeks (skor kecocokan tertinggi ${topScore.toFixed(2)}).`,
          `Silakan gunakan draf pesan konsultasi DPA di bawah, atau tempelkan potongan edaran/pedoman resmi fakultasmu di panel "Bedah Aturan Kampus" agar bisa langsung saya bantu rangkum.`
        ].join("\n\n"),
        modelUsed: null,
        escalated: true,
        escalationReason: "LOW_RELEVANCE",
        relevanceScore: topScore,
        citations: citations.slice(0, 3),
        dpaDraft,
        resolvedMode,
        modeLabel,
        groundingSource: "UNY_OFFICIAL_RAG",
        campusScope: "Universitas Negeri Yogyakarta",
        expandedQuery,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt
      });
    }
    const contextChunks = citations.slice(0, 4).map(
      (c, idx) => `[Sumber ${idx + 1}: ${c.doc_title}, Halaman ${c.page_number}]
${c.content.slice(0, 900)}`
    ).join("\n\n");
    if (!geminiKey) {
      return jsonResponse({
        answer: `Ditemukan rujukan terkait di ${citations[0].doc_title} (Halaman ${citations[0].page_number}):

"${citations[0].content.slice(0, 360)}..."`,
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: "UNY_OFFICIAL_RAG",
        campusScope: "Universitas Negeri Yogyakarta",
        expandedQuery,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: "GEMINI_API_KEY belum terbaca di server.",
        latencyMs: Date.now() - startedAt
      });
    }
    const systemInstruction = [
      "Kamu adalah Asisten AI Growdent untuk pertanyaan aturan akademik Universitas Negeri Yogyakarta (UNY).",
      "- Jawab HANYA berdasarkan potongan dokumen resmi UNY yang diberikan.",
      "- Cantumkan rujukan nama dokumen dan nomor halaman secara ringkas.",
      "- Jika potongan dokumen TIDAK memuat jawaban spesifik atau angka/tanggal yang ditanyakan, awali jawaban persis dengan token [INSUFFICIENT_SOURCE] lalu jelaskan informasi apa yang belum tertulis."
    ].join("\n");
    try {
      const { answer: rawAnswer, modelUsed: modelUsed2 } = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction,
        userPrompt: `POTONGAN DOKUMEN RESMI UNY:
${contextChunks}

PERTANYAAN MAHASISWA:
${rawQuestion}`,
        temperature: 0.1
      });
      const isGap = rawAnswer.includes("[INSUFFICIENT_SOURCE]");
      const cleanAnswer = rawAnswer.replace(/\[INSUFFICIENT_SOURCE\]/g, "").trim();
      return jsonResponse({
        answer: cleanAnswer,
        modelUsed: modelUsed2,
        escalated: isGap,
        escalationReason: isGap ? "GROUNDEDNESS_GAP" : null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: isGap ? buildDpaDraft({
          university: "Universitas Negeri Yogyakarta",
          studyProgram: ctx.studyProgram,
          semester: ctx.activeSemester,
          question: rawQuestion,
          reasonNote: "Arsip pedoman yang terindeks belum mencantumkan rincian teknis/angka spesifik untuk pertanyaan ini."
        }) : null,
        resolvedMode,
        modeLabel,
        groundingSource: "UNY_OFFICIAL_RAG",
        campusScope: "Universitas Negeri Yogyakarta",
        expandedQuery,
        suggestedRoutes,
        usedFallback: false,
        fallbackReason: null,
        latencyMs: Date.now() - startedAt
      });
    } catch (err) {
      return jsonResponse({
        answer: `Berikut kutipan paling relevan dari ${citations[0].doc_title} (Halaman ${citations[0].page_number}):

"${citations[0].content.slice(0, 400)}..."`,
        modelUsed: null,
        escalated: false,
        escalationReason: null,
        relevanceScore: topScore,
        citations: citations.slice(0, 4),
        dpaDraft: null,
        resolvedMode,
        modeLabel,
        groundingSource: "UNY_OFFICIAL_RAG",
        campusScope: "Universitas Negeri Yogyakarta",
        expandedQuery,
        suggestedRoutes,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : "Gagal menghubungi Gemini API.",
        latencyMs: Date.now() - startedAt
      });
    }
  }
  const universalSystemInstruction = [
    `Kamu adalah Asisten AI Growdent yang membantu mahasiswa dari ${ctx.university} (${ctx.studyProgram}, Semester ${ctx.activeSemester}).`,
    `- Jangan menyebut atau memaksakan aturan UNY karena mahasiswa ini berasal dari ${ctx.university}.`,
    "- Jawab pertanyaan dengan jelas berdasarkan acuan umum perguruan tinggi di Indonesia (SN-Dikti dan praktik umum KRS/perwalian/SKS).",
    `- Ingatkan secara ringkas bahwa tanggal pasti atau angka spesifik tetap diverifikasi di SIAKAD/DPA ${ctx.university}, atau tempelkan potongannya di fitur "Bedah Aturan Kampus".`
  ].join("\n");
  let universalAnswer = "";
  let modelUsed = null;
  let usedFallback = false;
  let fallbackReason = null;
  if (!geminiKey) {
    usedFallback = true;
    fallbackReason = "GEMINI_API_KEY belum terbaca di server (.dev.vars / Cloudflare Secrets).";
    universalAnswer = buildFallbackOfflineAnswer("BANTUAN_KAMPUS", ctx);
  } else {
    try {
      const res = await callGeminiChat({
        apiKey: geminiKey,
        preferredModel: geminiModel,
        systemInstruction: universalSystemInstruction,
        userPrompt: rawQuestion,
        history: body.history,
        temperature: 0.25
      });
      universalAnswer = res.answer;
      modelUsed = res.modelUsed;
    } catch (err) {
      usedFallback = true;
      fallbackReason = err instanceof Error ? err.message : "Gagal menghubungi Gemini API.";
      universalAnswer = buildFallbackOfflineAnswer("BANTUAN_KAMPUS", ctx);
    }
  }
  const universalDpaDraft = buildDpaDraft({
    university: ctx.university,
    studyProgram: ctx.studyProgram,
    semester: ctx.activeSemester,
    question: rawQuestion,
    reasonNote: `Saya ingin memastikan ketentuan resmi terbaru yang berlaku di ${ctx.university}.`
  });
  return jsonResponse({
    answer: universalAnswer,
    modelUsed,
    escalated: false,
    escalationReason: null,
    relevanceScore: 0.85,
    citations: [],
    dpaDraft: universalDpaDraft,
    resolvedMode,
    modeLabel,
    groundingSource: "UNIVERSAL_CAMPUS_GUIDE",
    campusScope: ctx.university,
    suggestedRoutes,
    usedFallback,
    fallbackReason,
    latencyMs: Date.now() - startedAt
  });
}
__name(onRequestPost, "onRequestPost");
__name2(onRequestPost, "onRequestPost");
var GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
var RESPONSE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function jsonResponse2(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: RESPONSE_HEADERS
  });
}
__name(jsonResponse2, "jsonResponse2");
__name2(jsonResponse2, "jsonResponse");
function isDeprecatedGeminiModel2(modelName) {
  const lower = modelName.toLowerCase();
  return lower.includes("gemini-1.0") || lower.includes("gemini-1.5") || lower.includes("gemini-2.0") || lower.includes("gemini-2.5");
}
__name(isDeprecatedGeminiModel2, "isDeprecatedGeminiModel2");
__name2(isDeprecatedGeminiModel2, "isDeprecatedGeminiModel");
async function discoverActiveGeminiModels2(apiKey, alreadyTried) {
  try {
    const resp = await fetch(GEMINI_BASE_URL, {
      headers: { "x-goog-api-key": apiKey }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const excludedKeywords = [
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
      "imagen"
    ];
    const eligible = (data.models ?? []).filter((m) => {
      if (!m.name) return false;
      const lower = m.name.toLowerCase();
      const cleanName = m.name.replace(/^models\//, "");
      const supportsChat = (m.supportedGenerationMethods ?? []).includes("generateContent");
      return supportsChat && lower.includes("gemini") && !alreadyTried.has(cleanName) && !excludedKeywords.some((kw) => lower.includes(kw));
    }).map((m) => m.name.replace(/^models\//, ""));
    const flashModels = eligible.filter((name) => name.toLowerCase().includes("flash")).sort((a, b) => b.localeCompare(a));
    const otherModels = eligible.filter((name) => !name.toLowerCase().includes("flash")).sort((a, b) => b.localeCompare(a));
    return [...flashModels, ...otherModels].slice(0, 4);
  } catch {
    return [];
  }
}
__name(discoverActiveGeminiModels2, "discoverActiveGeminiModels2");
__name2(discoverActiveGeminiModels2, "discoverActiveGeminiModels");
async function callGeminiStructuredJson(params) {
  const normalizedPreferred = params.preferredModel?.trim().replace(/^models\//, "");
  const validPreferred = normalizedPreferred && !isDeprecatedGeminiModel2(normalizedPreferred) ? normalizedPreferred : void 0;
  const candidates = [
    validPreferred,
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-flash-latest"
  ].filter((m, i, arr) => Boolean(m) && arr.indexOf(m) === i);
  const attemptErrors = [];
  const triedSet = /* @__PURE__ */ new Set();
  const tryModel = /* @__PURE__ */ __name2(async (model, allowRetry503 = true) => {
    triedSet.add(model);
    const endpoint = `${GEMINI_BASE_URL}/${model}:generateContent`;
    const payload = {
      contents: [{ role: "user", parts: [{ text: params.prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "minimal" }
      }
    };
    try {
      let resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey
        },
        body: JSON.stringify(payload)
      });
      if (resp.status === 400) {
        const genConfig = payload.generationConfig;
        delete genConfig.thinkingConfig;
        resp = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": params.apiKey
          },
          body: JSON.stringify(payload)
        });
      }
      if (resp.status === 503 && allowRetry503) {
        await new Promise((r) => setTimeout(r, 800));
        return tryModel(model, false);
      }
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        let shortMsg = errText.slice(0, 140);
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error?.message) shortMsg = parsed.error.message;
        } catch {
        }
        attemptErrors.push(`${model} (HTTP ${resp.status}): ${shortMsg}`);
        return null;
      }
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const rawJson = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text ?? "").join("").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      if (rawJson) return rawJson;
      attemptErrors.push(`${model}: mengembalikan JSON kosong`);
      return null;
    } catch (err) {
      attemptErrors.push(
        `${model}: ${err instanceof Error ? err.message : "gagal terhubung ke Gemini"}`
      );
      return null;
    }
  }, "tryModel");
  for (const model of candidates) {
    const rawJson = await tryModel(model);
    if (rawJson) return { rawJson, modelUsed: model };
  }
  const discoveredModels = await discoverActiveGeminiModels2(params.apiKey, triedSet);
  for (const model of discoveredModels) {
    const rawJson = await tryModel(model);
    if (rawJson) return { rawJson, modelUsed: model };
  }
  throw new Error(attemptErrors.join(" | ") || "Tidak ada model Gemini yang merespons.");
}
__name(callGeminiStructuredJson, "callGeminiStructuredJson");
__name2(callGeminiStructuredJson, "callGeminiStructuredJson");
async function onRequestOptions2() {
  return new Response(null, { status: 204, headers: RESPONSE_HEADERS });
}
__name(onRequestOptions2, "onRequestOptions2");
__name2(onRequestOptions2, "onRequestOptions");
async function onRequestPost2(context) {
  const apiKey = (context.env.GEMINI_API_KEY || context.env.GOOGLE_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse2(
      { error: "GEMINI_API_KEY belum terpasang di server. Gunakan parser lokal." },
      503
    );
  }
  let body;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse2({ error: "Format body JSON tidak valid." }, 400);
  }
  const rawText = String(body.rawText ?? "").trim();
  const studyProgram = String(body.studyProgram ?? "Program Studi Mahasiswa").trim();
  if (rawText.length < 20) {
    return jsonResponse2(
      { error: "Tempel minimal beberapa baris daftar mata kuliah (minimal 20 karakter)." },
      400
    );
  }
  if (rawText.length > 25e3) {
    return jsonResponse2(
      { error: "Teks terlalu panjang (maksimal 25.000 karakter per pemrosesan)." },
      400
    );
  }
  const prompt = `Ekstrak daftar mata kuliah dan relasi prasyarat dari teks kurikulum berikut untuk program studi "${studyProgram}".

ATURAN KETAT:
1. HANYA ekstrak mata kuliah yang benar-benar tertulis pada teks di bawah. Jangan mengarang mata kuliah baru.
2. Jika kode mata kuliah tidak tertulis, buat kode singkat konsisten seperti MK101, MK201 sesuai semesternya.
3. Pastikan setiap prasyarat menunjuk ke course_code yang ada di daftar courses dan TIDAK membentuk siklus.
4. Tetapkan practicum_sks dan lab_intensity (0=teori penuh, 1=ringan, 2=praktik/studio/coding, 3=lab/proyek berat) secara wajar sesuai nama mata kuliah.

TEKS KURIKULUM:
${rawText}

Kembalikan HANYA JSON valid dengan struktur persis berikut:
{
  "courses": [
    {
      "course_code": "KODE01",
      "course_name": "Nama Mata Kuliah",
      "sks": 3,
      "ideal_semester": 1,
      "theory_sks": 2,
      "practicum_sks": 1,
      "lab_intensity": 1,
      "is_mandatory": true,
      "is_critical_path": false,
      "competency_tags": ["tag1", "tag2"]
    }
  ],
  "prerequisites": [
    {
      "course_code": "KODE02",
      "prereq_code": "KODE01",
      "rule_type": "HARD",
      "min_grade": "C"
    }
  ]
}`;
  try {
    const { rawJson, modelUsed } = await callGeminiStructuredJson({
      apiKey,
      preferredModel: context.env.GEMINI_CHAT_MODEL,
      prompt
    });
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed.courses) || parsed.courses.length === 0) {
      return jsonResponse2(
        { error: "AI tidak menemukan daftar mata kuliah terstruktur dari teks tersebut." },
        422
      );
    }
    return jsonResponse2({
      source: "gemini_structured",
      model: modelUsed,
      courses: parsed.courses,
      prerequisites: Array.isArray(parsed.prerequisites) ? parsed.prerequisites : []
    });
  } catch (err) {
    return jsonResponse2(
      {
        error: err instanceof Error ? err.message : "Gagal memproses teks kurikulum dengan AI."
      },
      502
    );
  }
}
__name(onRequestPost2, "onRequestPost2");
__name2(onRequestPost2, "onRequestPost");
var PLACEHOLDER_PATTERNS = [
  /example\.com/i,
  /localhost/i,
  /127\.0\.0\.1/i,
  /\/d\/test[-_a-z0-9]{0,20}(?:\/|$)/i,
  /dummy/i,
  /placeholder/i,
  /asdf|qwerty|lorem/i
];
var GENERIC_ROOT_HOSTS = /* @__PURE__ */ new Set([
  "google.com",
  "www.google.com",
  "docs.google.com",
  "drive.google.com",
  "github.com",
  "www.github.com",
  "youtube.com",
  "www.youtube.com"
]);
function jsonResponse3(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
__name(jsonResponse3, "jsonResponse3");
__name2(jsonResponse3, "jsonResponse");
function validateReflectionText(reflection) {
  const clean = reflection.trim();
  if (clean.length < 40) {
    return "Ringkasan refleksi capaian minimal 40 karakter (jelaskan apa yang dibuat, diuji, atau dipelajari).";
  }
  const words = clean.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 2);
  const uniqueWords = new Set(words);
  if (uniqueWords.size < 6) {
    return "Ringkasan refleksi terlalu singkat atau berulang. Tulis minimal 6 kata bermakna.";
  }
  return null;
}
__name(validateReflectionText, "validateReflectionText");
__name2(validateReflectionText, "validateReflectionText");
function extractHtmlTitle(html) {
  const match2 = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
  if (!match2) return null;
  return match2[1].replace(/\s+/g, " ").trim();
}
__name(extractHtmlTitle, "extractHtmlTitle");
__name2(extractHtmlTitle, "extractHtmlTitle");
async function onRequestPost3(context) {
  let body;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse3({ verified: false, reason: "Payload JSON tidak valid." }, 400);
  }
  const rawUrl = String(body.proofUrl ?? "").trim();
  const proofType = body.proofType ?? "GDRIVE";
  const reflection = String(body.reflection ?? "").trim();
  const reflectionErr = validateReflectionText(reflection);
  if (reflectionErr) {
    return jsonResponse3({ verified: false, reason: reflectionErr }, 422);
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return jsonResponse3({ verified: false, reason: "Format URL tidak valid." }, 422);
  }
  if (parsedUrl.protocol !== "https:") {
    return jsonResponse3(
      { verified: false, reason: "Gunakan tautan aman berawalan https://." },
      422
    );
  }
  const host = parsedUrl.hostname.toLowerCase();
  const path = parsedUrl.pathname.replace(/\/+$/, "");
  if (PLACEHOLDER_PATTERNS.some((re) => re.test(rawUrl))) {
    return jsonResponse3(
      {
        verified: false,
        reason: "Tautan terdeteksi sebagai URL contoh/dummy. Unggah tautan karya asli Anda."
      },
      422
    );
  }
  if (GENERIC_ROOT_HOSTS.has(host) && (!path || path === "/")) {
    return jsonResponse3(
      {
        verified: false,
        reason: "Tautan hanya mengarah ke halaman beranda situs, bukan berkas atau repositori spesifik."
      },
      422
    );
  }
  if (proofType === "GITHUB" || host === "github.com" || host === "www.github.com") {
    const segments = path.split("/").filter(Boolean);
    if (segments.length < 2) {
      return jsonResponse3(
        {
          verified: false,
          reason: "Tautan GitHub wajib menyertakan pemilik dan nama repositori (https://github.com/user/repo)."
        },
        422
      );
    }
    const [owner, rawRepo] = segments;
    const repo = rawRepo.replace(/\.git$/i, "");
    try {
      const ghResp = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Growdent-Proof-Verifier/1.0"
        }
      });
      if (ghResp.status === 404) {
        return jsonResponse3(
          {
            verified: false,
            reason: `Repositori GitHub ${owner}/${repo} tidak ditemukan atau masih bersifat private.`
          },
          422
        );
      }
      if (ghResp.ok) {
        const repoData = await ghResp.json();
        return jsonResponse3({
          verified: true,
          mode: "server_github_api",
          httpStatus: 200,
          metadataTitle: repoData.full_name ? `GitHub Repo: ${repoData.full_name}${repoData.language ? ` (${repoData.language})` : ""}` : `GitHub Repo: ${owner}/${repo}`,
          note: repoData.description || "Repositori publik terverifikasi aktif di GitHub."
        });
      }
    } catch {
      return jsonResponse3(
        {
          verified: false,
          reason: "Gagal menghubungi GitHub API untuk memeriksa eksistensi repositori."
        },
        502
      );
    }
  }
  if (host === "docs.google.com" || host === "drive.google.com") {
    const idMatch = path.match(/\/d\/([a-zA-Z0-9_-]+)/);
    const queryId = parsedUrl.searchParams.get("id");
    const docId = idMatch?.[1] ?? queryId ?? "";
    if (docId.length < 22) {
      return jsonResponse3(
        {
          verified: false,
          reason: "ID berkas Google Docs/Drive tidak valid atau terlalu pendek (contoh ID asli panjangnya >= 25 karakter)."
        },
        422
      );
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const resp = await fetch(rawUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GrowdentVerifier/1.0)",
        Accept: "text/html,application/pdf,*/*;q=0.8"
      }
    });
    clearTimeout(timer);
    if (resp.status === 404 || resp.status === 410 || resp.status >= 500) {
      return jsonResponse3(
        {
          verified: false,
          reason: `Tautan mengembalikan HTTP ${resp.status} (dokumen tidak ditemukan atau tidak dapat diakses).`
        },
        422
      );
    }
    const contentType = resp.headers.get("content-type") ?? "";
    let title = null;
    if (contentType.includes("text/html")) {
      const htmlSnippet = (await resp.text()).slice(0, 12e3);
      title = extractHtmlTitle(htmlSnippet);
      const lowerBody = htmlSnippet.toLowerCase();
      if (lowerBody.includes("sorry, the file you have requested does not exist") || lowerBody.includes("file yang anda minta tidak ada") || title && /\b(404|not found|tidak ditemukan)\b/i.test(title)) {
        return jsonResponse3(
          {
            verified: false,
            reason: "Halaman tujuan menyatakan berkas tidak ditemukan (404). Pastikan tautan publik dan benar."
          },
          422
        );
      }
      if ((host === "docs.google.com" || host === "drive.google.com") && resp.url.includes("accounts.google.com")) {
        return jsonResponse3(
          {
            verified: false,
            reason: 'Berkas Google Drive/Docs masih terkunci privat. Ubah akses berbagi menjadi "Siapa saja yang memiliki link (Pelihat)".'
          },
          422
        );
      }
    }
    return jsonResponse3({
      verified: true,
      mode: "server_http_verified",
      httpStatus: resp.status,
      metadataTitle: title || `Dokumen aktif (${host})`,
      note: `Tautan merespons HTTP ${resp.status} dan refleksi capaian memenuhi standar verifikasi.`
    });
  } catch (err) {
    clearTimeout(timer);
    return jsonResponse3(
      {
        verified: false,
        reason: err instanceof Error && err.name === "AbortError" ? "Pemeriksaan tautan melebihi batas waktu (timeout). Pastikan server tujuan aktif." : "Tautan tidak dapat dijangkau dari server. Periksa kembali domain dan akses publik URL."
      },
      422
    );
  }
}
__name(onRequestPost3, "onRequestPost3");
__name2(onRequestPost3, "onRequestPost");
var NOISE_TITLE_HINTS = [
  "webinar",
  "pembukaan",
  "sambutan",
  "kuliah umum",
  "rapat kerja",
  "sosialisasi",
  "pembangunan daerah",
  "sidang skripsi",
  "dies natalis",
  "wisuda",
  "pelantikan"
];
var INDONESIAN_MARKERS = [
  "kajian",
  "dasar",
  "pengantar",
  "bahasa",
  "wacana",
  "teks",
  "dan",
  "untuk",
  "cara",
  "membuat",
  "analisis",
  "manajemen",
  "keuangan",
  "pemasaran",
  "akuntansi",
  "penelitian",
  "struktur",
  "statis",
  "mekanika",
  "tanah",
  "beton",
  "sistem",
  "rangkaian",
  "listrik",
  "perancangan",
  "pemodelan",
  "jaringan",
  "basis",
  "kecerdasan",
  "buatan",
  "pendidikan",
  "kebudayaan",
  "sastra",
  "penulisan",
  "ilmiah"
];
var ACADEMIC_PHRASE_MAP = [
  [/\bkajian teks\b/gi, "text analysis"],
  [/\bwacana kritis\b/gi, "critical discourse analysis"],
  [/\bwacana\b/gi, "discourse analysis"],
  [/\bbahasa\b/gi, "linguistics"],
  [/\bsastra\b/gi, "literature"],
  [/\bpenulisan akademik\b/gi, "academic writing"],
  [/\bpenulisan esai ilmiah\b/gi, "academic essay writing"],
  [/\bliterasi kritis\b/gi, "critical literacy"],
  [/\bmetodologi penelitian\b/gi, "research methodology"],
  [/\bstatis tak tentu\b/gi, "statically indeterminate"],
  [/\banalisis struktur\b/gi, "structural analysis"],
  [/\bmekanika tanah\b/gi, "soil mechanics"],
  [/\bmekanika bahan\b/gi, "mechanics of materials"],
  [/\bbeton bertulang\b/gi, "reinforced concrete design"],
  [/\bhidrolika\b/gi, "hydraulics engineering"],
  [/\bmanajemen keuangan\b/gi, "financial management"],
  [/\bmanajemen pemasaran\b/gi, "marketing management"],
  [/\bmanajemen operasional\b/gi, "operations management"],
  [/\bakuntansi biaya\b/gi, "cost accounting"],
  [/\bakuntansi\b/gi, "accounting"],
  [/\bstatistika bisnis\b/gi, "business statistics"],
  [/\bstatistika\b/gi, "statistics"],
  [/\briset pemasaran\b/gi, "marketing research"],
  [/\bperilaku konsumen\b/gi, "consumer behavior"],
  [/\bkewirausahaan\b/gi, "entrepreneurship"],
  [/\bbasis data\b/gi, "relational database sql"],
  [/\bstruktur data\b/gi, "data structures"],
  [/\balgoritma\b/gi, "algorithms"],
  [/\bpemrograman\b/gi, "programming"],
  [/\bkecerdasan buatan\b/gi, "artificial intelligence"],
  [/\brekayasa perangkat lunak\b/gi, "software engineering"],
  [/\bjaringan komputer\b/gi, "computer networks"],
  [/\brangkaian listrik\b/gi, "electric circuits"],
  [/\bsistem kendali\b/gi, "control systems"],
  [/\bmikrokontroler\b/gi, "microcontroller"],
  [/\botomasi industri\b/gi, "industrial automation plc"],
  [/\bpendidikan\b/gi, "education"],
  [/\bpsikologi sosial\b/gi, "social psychology"],
  [/\bsosiologi\b/gi, "sociology"],
  [/\bkomunikasi\b/gi, "communication"],
  [/\bpraktikum\b/gi, "lab"],
  [/\bpraktik\b/gi, "practical"],
  [/\bdasar\b/gi, "fundamentals"],
  [/\bpengantar\b/gi, "introduction"],
  [/\blanjutan\b/gi, "advanced"],
  [/\bdan\b/gi, ""],
  [/\buntuk\b/gi, ""]
];
function jsonResponse4(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
__name(jsonResponse4, "jsonResponse4");
__name2(jsonResponse4, "jsonResponse");
function decodeHtmlEntities(text) {
  return text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
__name(decodeHtmlEntities, "decodeHtmlEntities");
__name2(decodeHtmlEntities, "decodeHtmlEntities");
function looksIndonesian(text) {
  const lower = text.toLowerCase();
  return INDONESIAN_MARKERS.some((word) => new RegExp(`\\b${word}\\b`, "i").test(lower));
}
__name(looksIndonesian, "looksIndonesian");
__name2(looksIndonesian, "looksIndonesian");
function localTranslateToEnglishQuery(rawQuery) {
  let translated = rawQuery;
  for (const [pattern, replacement] of ACADEMIC_PHRASE_MAP) {
    translated = translated.replace(pattern, replacement);
  }
  const tokens = translated.replace(/[^a-zA-Z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
  const deduped = [];
  const seen = /* @__PURE__ */ new Set();
  for (const tok of tokens) {
    const key = tok.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(tok);
  }
  return deduped.slice(0, 7).join(" ");
}
__name(localTranslateToEnglishQuery, "localTranslateToEnglishQuery");
__name2(localTranslateToEnglishQuery, "localTranslateToEnglishQuery");
async function translateQueryToEnglishWithGemini(rawQuery, env) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = env.GEMINI_CHAT_MODEL?.trim() || "gemini-2.5-flash-lite";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Convert this Indonesian university study topic into a concise 3 to 6 word English YouTube tutorial search query. Return ONLY the plain English query text without quotes or explanation.
Topic: ${rawQuery}`
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 32
          }
        })
      }
    );
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = (data.candidates?.[0]?.content?.parts?.[0]?.text ?? "").replace(/["'`\r\n]+/g, " ").replace(/\s+/g, " ").trim();
    return text.length >= 3 ? text : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}
__name(translateQueryToEnglishWithGemini, "translateQueryToEnglishWithGemini");
__name2(translateQueryToEnglishWithGemini, "translateQueryToEnglishWithGemini");
function buildFinalSearchQuery(baseQuery, lang) {
  const clean = baseQuery.replace(/\s+/g, " ").trim();
  const lower = clean.toLowerCase();
  if (lang === "en") {
    if (lower.includes("tutorial") || lower.includes("guide") || lower.includes("lecture")) {
      return clean;
    }
    return `${clean} tutorial`;
  }
  if (lower.includes("tutorial") || lower.includes("cara") || lower.includes("belajar")) {
    return clean;
  }
  return `${clean} tutorial`;
}
__name(buildFinalSearchQuery, "buildFinalSearchQuery");
__name2(buildFinalSearchQuery, "buildFinalSearchQuery");
async function fetchYouTubeSearch(params) {
  const ytUrl = new URL("https://www.googleapis.com/youtube/v3/search");
  ytUrl.searchParams.set("part", "snippet");
  ytUrl.searchParams.set("type", "video");
  ytUrl.searchParams.set("videoEmbeddable", "true");
  if (params.enforceMediumDuration) {
    ytUrl.searchParams.set("videoDuration", "medium");
  }
  ytUrl.searchParams.set("safeSearch", "strict");
  if (params.lang) {
    ytUrl.searchParams.set("relevanceLanguage", params.lang);
  }
  ytUrl.searchParams.set("order", "relevance");
  ytUrl.searchParams.set("maxResults", "12");
  ytUrl.searchParams.set("q", params.query);
  ytUrl.searchParams.set("key", params.apiKey);
  const resp = await fetch(ytUrl.toString());
  if (!resp.ok) {
    const errText = await resp.text();
    return { ok: false, status: resp.status, items: [], errText };
  }
  const data = await resp.json();
  return { ok: true, status: 200, items: data.items ?? [] };
}
__name(fetchYouTubeSearch, "fetchYouTubeSearch");
__name2(fetchYouTubeSearch, "fetchYouTubeSearch");
function scoreVideoRelevance(title, description, queryTokens, rawQueryLower) {
  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  let score = 0;
  for (const tok of queryTokens) {
    if (titleLower.includes(tok)) score += 3;
    else if (descLower.includes(tok)) score += 1.2;
  }
  if (titleLower.includes("tutorial") || titleLower.includes("cara") || titleLower.includes("guide") || titleLower.includes("panduan") || titleLower.includes("belajar") || titleLower.includes("explained") || titleLower.includes("course")) {
    score += 1.5;
  }
  for (const noise of NOISE_TITLE_HINTS) {
    if (titleLower.includes(noise) && !rawQueryLower.includes(noise)) {
      score -= 6;
    }
  }
  return score;
}
__name(scoreVideoRelevance, "scoreVideoRelevance");
__name2(scoreVideoRelevance, "scoreVideoRelevance");
async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const rawQuery = (url.searchParams.get("q") ?? "").trim();
  const lang = url.searchParams.get("lang") === "en" ? "en" : "id";
  const excludeRaw = url.searchParams.get("exclude") ?? "";
  const excludeSet = new Set(
    excludeRaw.split(",").map((s) => s.trim()).filter(Boolean)
  );
  if (!rawQuery) {
    return jsonResponse4({ source: "error", items: [], message: "Parameter q wajib diisi." }, 400);
  }
  const apiKey = context.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse4(
      {
        source: "missing_key",
        items: [],
        message: "YOUTUBE_API_KEY belum terkonfigurasi. Gunakan tautan pencarian YouTube langsung."
      },
      200
    );
  }
  let preparedBase = rawQuery;
  if (lang === "en" && looksIndonesian(rawQuery)) {
    const localTranslated = localTranslateToEnglishQuery(rawQuery);
    if (looksIndonesian(localTranslated)) {
      const geminiTranslated = await translateQueryToEnglishWithGemini(rawQuery, context.env);
      preparedBase = geminiTranslated || localTranslated;
    } else {
      preparedBase = localTranslated;
    }
  }
  const primaryQuery = buildFinalSearchQuery(preparedBase, lang);
  try {
    let searchResult = await fetchYouTubeSearch({
      apiKey,
      query: primaryQuery,
      lang,
      enforceMediumDuration: true
    });
    if (!searchResult.ok) {
      return jsonResponse4(
        {
          source: "youtube_error",
          items: [],
          message: `YouTube Data API merespons HTTP ${searchResult.status}.`,
          detail: (searchResult.errText ?? "").slice(0, 200)
        },
        200
      );
    }
    let queryUsed = primaryQuery;
    let availableItems = searchResult.items.filter(
      (i) => i.id?.videoId && !excludeSet.has(i.id.videoId)
    );
    if (availableItems.length === 0) {
      const coreFallback = preparedBase.replace(/\b(practical|project|guide|tutorial|dasar|pengantar)\b/gi, "").replace(/\s+/g, " ").trim().split(" ").slice(0, 4).join(" ");
      const fallbackQuery = `${coreFallback || preparedBase} ${lang === "en" ? "explained" : "materi"}`.trim();
      const retry = await fetchYouTubeSearch({
        apiKey,
        query: fallbackQuery,
        lang,
        enforceMediumDuration: false
      });
      if (retry.ok && retry.items.length > 0) {
        queryUsed = fallbackQuery;
        availableItems = retry.items.filter(
          (i) => i.id?.videoId && !excludeSet.has(i.id.videoId)
        );
      }
    }
    const queryLower = queryUsed.toLowerCase();
    const queryTokens = [
      ...new Set(
        queryLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(
          (w) => w.length >= 3 && !["cara", "membuat", "mahasiswa", "untuk", "dan", "the", "and", "for"].includes(w)
        )
      )
    ];
    const ranked = availableItems.map((item) => {
      const videoId = item.id?.videoId;
      if (!videoId) return null;
      const title = decodeHtmlEntities(item.snippet?.title ?? "Video Pembelajaran");
      const description = decodeHtmlEntities(item.snippet?.description ?? "");
      const channelTitle = decodeHtmlEntities(item.snippet?.channelTitle ?? "YouTube");
      const thumbnailUrl = item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? "";
      const relevanceScore = scoreVideoRelevance(title, description, queryTokens, queryLower);
      return {
        videoId,
        title,
        channelTitle,
        thumbnailUrl,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        relevanceScore
      };
    }).filter((v) => v !== null).sort((a, b) => b.relevanceScore - a.relevanceScore);
    const topItems = ranked.slice(0, 3).map(({ relevanceScore: _score, ...rest }) => rest);
    const emptyMessage = excludeSet.size > 0 ? "Semua kandidat video untuk bahasa ini sudah diganti. Coba ganti bahasa tutorial (ID/EN) atau buka pencarian YouTube langsung." : `Belum ditemukan video tutorial (${lang.toUpperCase()}) yang cocok untuk kata kunci "${queryUsed}". Coba ganti bahasa atau buka pencarian YouTube langsung.`;
    return jsonResponse4({
      source: "youtube_api_v3_reranked",
      lang,
      queryUsed,
      totalCandidates: ranked.length,
      items: topItems,
      message: topItems.length === 0 ? emptyMessage : void 0
    });
  } catch (err) {
    return jsonResponse4(
      {
        source: "network_error",
        items: [],
        message: err instanceof Error ? err.message : "Gagal memuat kurasi YouTube API."
      },
      200
    );
  }
}
__name(onRequestGet, "onRequestGet");
__name2(onRequestGet, "onRequestGet");
var routes = [
  {
    routePath: "/api/copilot",
    mountPath: "/api",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions]
  },
  {
    routePath: "/api/copilot",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/parse-curriculum",
    mountPath: "/api",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions2]
  },
  {
    routePath: "/api/parse-curriculum",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/verify-proof",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/youtube",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError2(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-YYydRI/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../../AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-YYydRI/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.04570408847666696.js.map
