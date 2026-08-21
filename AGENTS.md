<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## EcoVitals 2.0 — working notes

- Stack: TanStack Start (Vite 8 + nitro, cloudflare-module preset), React 19, shadcn/ui, Supabase, Groq AI via `ai` SDK.
- Verify with: `npx tsc --noEmit`, `npm run lint` (10 pre-existing react-refresh warnings are expected), `npm run build`. Dev: `npm run dev` (port 12000 here).
- Data flow: `DailyRecord` (src/lib/eco/types.ts) is the single source of truth → `provider.tsx` (Eco context) → `baseline.ts` (personal baseline vs recent window) → `patterns.ts` (change detection) → UI panels / `aiContext.ts` → assistant. `environment` field is reserved for future sensors.
- Emergency system: `emergency-provider.tsx` + `EmergencyOverlay` are mounted in `src/routes/__root.tsx` inside `EcoDataProvider`; `HandsFreeMic` is mounted inside `EmergencyProvider` (needs both contexts). Smart Aid page is the manual/voice-sentinels entry point; `watchBridge.ts` dispatches `ecovitals:watch-sos` for future watch hardware.
- Server functions (assistant, emergency, responder) require env: `GROQ_API_KEY` (model `openai/gpt-oss-120b`, server-side only), `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY` (client), `SUPABASE_SERVICE_ROLE_KEY` (server). Without them the app degrades gracefully by design — don't "fix" that by hardcoding values.
- `src/integrations/supabase/auth-attacher.ts` is a global function middleware: it must stay resilient (try/catch) or every server function fails when Supabase env is missing.
- Production build targets Cloudflare (`cloudflare-module`); `npx vite preview` does NOT work — use the dev server for local verification.
