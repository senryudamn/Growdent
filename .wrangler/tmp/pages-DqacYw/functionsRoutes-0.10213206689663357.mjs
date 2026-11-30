import { onRequestOptions as __api_copilot_ts_onRequestOptions } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\copilot.ts"
import { onRequestPost as __api_copilot_ts_onRequestPost } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\copilot.ts"
import { onRequestOptions as __api_parse_curriculum_ts_onRequestOptions } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\parse-curriculum.ts"
import { onRequestPost as __api_parse_curriculum_ts_onRequestPost } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\parse-curriculum.ts"
import { onRequestPost as __api_verify_proof_ts_onRequestPost } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\verify-proof.ts"
import { onRequestGet as __api_youtube_ts_onRequestGet } from "C:\\Users\\ADVAN\\Downloads\\growdent\\growdent\\functions\\api\\youtube.ts"

export const routes = [
    {
      routePath: "/api/copilot",
      mountPath: "/api",
      method: "OPTIONS",
      middlewares: [],
      modules: [__api_copilot_ts_onRequestOptions],
    },
  {
      routePath: "/api/copilot",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_copilot_ts_onRequestPost],
    },
  {
      routePath: "/api/parse-curriculum",
      mountPath: "/api",
      method: "OPTIONS",
      middlewares: [],
      modules: [__api_parse_curriculum_ts_onRequestOptions],
    },
  {
      routePath: "/api/parse-curriculum",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_parse_curriculum_ts_onRequestPost],
    },
  {
      routePath: "/api/verify-proof",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_verify_proof_ts_onRequestPost],
    },
  {
      routePath: "/api/youtube",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_youtube_ts_onRequestGet],
    },
  ]